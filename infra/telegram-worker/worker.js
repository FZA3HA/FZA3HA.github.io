/**
 * FZA3HA — Telegram relay (Cloudflare Worker)
 *
 * The site posts { name, email, message, elapsed, company } here.
 * The bot token lives ONLY in this Worker's encrypted secrets, never in the
 * public page, so a visitor can never read the bot, reconfigure it, or use it.
 *
 * Required secrets (Dashboard → Settings → Variables and Secrets, type: Secret):
 *   BOT_TOKEN  — Telegram bot token from @BotFather
 *   CHAT_ID    — the chat id that receives the messages
 *
 * Optional bindings:
 *   RATE       — KV namespace used for a per-IP rate limit (optional)
 *
 * Optional vars:
 *   ALLOWED    — comma separated extra origins, e.g. "http://localhost:4321"
 */

const ORIGINS = [
  'https://fza3ha.github.io',
  'http://localhost:4321',
  'http://127.0.0.1:4321',
];

const MAX = { name: 80, email: 120, message: 3000 };
const LIMIT = { count: 6, window: 3600 }; // 6 messages / hour / IP

const json = (data, status, cors) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
  });

const clean = (value, max) =>
  String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

const escapeHtml = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const list = [...ORIGINS, ...allowed];

    // Only answer preflight/flight from origins we know; unknown origins get no
    // CORS grant, so a random site cannot quietly use this endpoint.
    const cors = {
      'Access-Control-Allow-Origin': list.includes(origin) ? origin : list[0],
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (request.method === 'GET') {
      // Lightweight health probe — no secrets in the response.
      return json({ ok: true, service: 'fza3ha-contact', ready: Boolean(env.BOT_TOKEN && env.CHAT_ID) }, 200, cors);
    }

    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, cors);

    if (origin && !list.includes(origin)) return json({ ok: false, error: 'forbidden_origin' }, 403, cors);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'bad_json' }, 400, cors);
    }
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad_body' }, 400, cors);

    const name = clean(body.name, MAX.name);
    const email = clean(body.email, MAX.email);
    const message = clean(body.message, MAX.message);
    const trap = clean(body.company, 32);
    const elapsed = Number(body.elapsed) || 0;

    // Honeypot filled in, or submitted faster than a human could type:
    // answer "ok" so bots do not learn they were filtered.
    if (trap) return json({ ok: true }, 200, cors);
    if (elapsed > 0 && elapsed < 2500) return json({ ok: true }, 200, cors);

    if (!name || !email || !message) return json({ ok: false, error: 'missing_fields' }, 400, cors);
    if (!isEmail(email)) return json({ ok: false, error: 'bad_email' }, 400, cors);
    if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ ok: false, error: 'not_configured' }, 500, cors);

    // Per-IP throttle so an exposed endpoint cannot be used to flood the chat.
    if (env.RATE && typeof env.RATE.get === 'function') {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const key = `contact:${ip}`;
      const used = Number((await env.RATE.get(key)) || 0);
      if (used >= LIMIT.count) return json({ ok: false, error: 'rate_limited' }, 429, cors);
      await env.RATE.put(key, String(used + 1), { expirationTtl: LIMIT.window });
    }

    const reply = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(
      `رد: FZA3HA — ${name}`,
    )}`;

    const text = [
      '📩 رسالة جديدة من موقع FZA3HA',
      '',
      `👤 الاسم: ${escapeHtml(name)}`,
      `✉️ الإيميل: ${escapeHtml(email)}`,
      '',
      escapeHtml(message),
    ].join('\n');

    // HTML escape + no parse_mode keeps message content inert: nothing a visitor
    // types can style, link or inject anything into the Telegram message.
    const payload = {
      chat_id: env.CHAT_ID,
      text,
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [[{ text: '✉️ رد على الإيميل', url: reply }]] },
    };

    let response;
    try {
      response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      return json({ ok: false, error: 'upstream_unreachable' }, 502, cors);
    }

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.ok !== true) {
      // Never forward the raw Telegram error: it can echo the request URL.
      console.error('telegram rejected', response.status, result?.description || '');
      return json({ ok: false, error: 'delivery_failed' }, 502, cors);
    }

    return json({ ok: true }, 200, cors);
  },
};
