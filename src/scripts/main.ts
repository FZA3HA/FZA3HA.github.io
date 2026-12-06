const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- nav ---------- */
const nav = document.getElementById('siteNav');
const burger = nav?.querySelector<HTMLButtonElement>('.burger');
const panel = document.getElementById('navPanel');

const onScroll = () => nav?.toggleAttribute('data-scrolled', window.scrollY > 8);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- mobile app bar: hide on scroll down, reveal on scroll up ---------- */
const compactNav = window.matchMedia('(max-width: 860px)');
let lastScrollY = window.scrollY;

const onCompactScroll = () => {
  const y = window.scrollY;
  if (!compactNav.matches || nav?.hasAttribute('data-open')) {
    nav?.removeAttribute('data-hidden');
    lastScrollY = y;
    return;
  }
  const delta = y - lastScrollY;
  if (y < 120) nav?.removeAttribute('data-hidden');
  else if (delta > 7) nav?.setAttribute('data-hidden', '');
  else if (delta < -7) nav?.removeAttribute('data-hidden');
  if (Math.abs(delta) > 7) lastScrollY = y;
};

window.addEventListener('scroll', onCompactScroll, { passive: true });
compactNav.addEventListener('change', () => {
  nav?.removeAttribute('data-hidden');
  lastScrollY = window.scrollY;
});

const closeMenu = () => {
  nav?.removeAttribute('data-open');
  burger?.setAttribute('aria-expanded', 'false');
  document.body.style.removeProperty('overflow');
};

burger?.addEventListener('click', () => {
  if (!nav) return;
  const open = !nav.hasAttribute('data-open');
  nav.toggleAttribute('data-open', open);
  burger.setAttribute('aria-expanded', String(open));
  if (open) document.body.style.setProperty('overflow', 'hidden');
  else document.body.style.removeProperty('overflow');
});

panel?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});
window.addEventListener('resize', () => {
  if (window.innerWidth > 1024) closeMenu();
});

/* ---------- entry gate ---------- */
const gate = document.querySelector<HTMLElement>('[data-gate]');
if (gate) {
  const forceGate = /[?&]gate\b/.test(location.search);
  if (forceGate) document.documentElement.classList.remove('is-entered');

  if (document.documentElement.classList.contains('is-entered')) {
    gate.remove();
  } else {
    const enterBtn = gate.querySelector<HTMLButtonElement>('[data-gate-enter]');
    let entered = false;

    const enter = () => {
      if (entered) return;
      entered = true;
      try {
        sessionStorage.setItem('fz:world', '1');
      } catch {
        /* ignore */
      }
      gate.classList.add('is-out');
      document.body.style.removeProperty('overflow');
      window.setTimeout(() => {
        gate.remove();
        document.documentElement.classList.add('is-entered');
        window.dispatchEvent(new Event('scroll'));
      }, 720);
    };

    enterBtn?.addEventListener('click', enter);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === 'Escape' || event.key === ' ') enter();
    });
    document.body.style.setProperty('overflow', 'hidden');
    enterBtn?.focus({ preventScroll: true });
    window.setTimeout(enter, reduceMotion ? 900 : 4600);
  }
}

/* ---------- world router ----------
   Every place is rendered in the page for search engines and for the no JavaScript
   fallback. With JavaScript, one place is shown at a time and travel between them
   goes through a short chrome flash instead of a long scroll. */
const root = document.documentElement;
const PLACES = ['about', 'citizens', 'programs', 'sites', 'links', 'skills', 'contact'];
const locationEls = Array.from(document.querySelectorAll<HTMLElement>('[data-location]'));
const atriumEl = document.querySelector<HTMLElement>('[data-atrium]');
const travelEl = document.querySelector<HTMLElement>('[data-travel]');
const hudSector = document.querySelector<HTMLElement>('[data-hud-sector]');
const homeLabel = atriumEl?.dataset.label || '';
let atriumScroll = window.scrollY;
let travelTimer = 0;

const setHud = (label: string) => {
  if (hudSector) hudSector.textContent = label;
};

const applyView = (id: string | null) => {
  if (!atriumEl) return;

  if (!id) {
    root.dataset.view = 'atrium';
    delete root.dataset.location;
    for (const el of locationEls) el.classList.remove('is-location-active');
    setHud(homeLabel);
    return;
  }

  const target = locationEls.find((el) => el.dataset.location === id);
  if (!target) {
    applyView(null);
    return;
  }

  root.dataset.view = 'location';
  root.dataset.location = id;
  for (const el of locationEls) el.classList.toggle('is-location-active', el === target);
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  setHud(target.dataset.label || id);
};

const swapView = (id: string | null) => {
  applyView(id);
  window.scrollTo(0, id ? 0 : atriumScroll);
  window.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('resize'));
};

const travelTo = (id: string | null, push = true) => {
  if (!atriumEl) return;
  const current = root.dataset.location || null;
  if (root.dataset.view === 'location' && current === id) return;
  if (root.dataset.view === 'atrium' && id === null) {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    return;
  }

  if (push) {
    if (root.dataset.view === 'atrium') atriumScroll = window.scrollY;
    history.pushState({ world: id }, '', id ? `#${id}` : location.pathname);
  }

  window.clearTimeout(travelTimer);
  if (reduceMotion || !travelEl) {
    swapView(id);
    return;
  }

  travelEl.classList.add('is-on');
  travelTimer = window.setTimeout(() => {
    swapView(id);
    travelEl.classList.remove('is-on');
  }, 230);
};

if (atriumEl && locationEls.length > 0) {
  const initial = (location.hash || '').replace('#', '');
  if (PLACES.includes(initial)) {
    applyView(initial);
    window.scrollTo(0, 0);
  } else {
    applyView(null);
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download')) return;

    if (link.hasAttribute('data-world-home')) {
      try {
        if (new URL(link.href).pathname === location.pathname) {
          event.preventDefault();
          travelTo(null);
        }
      } catch {
        /* ignore */
      }
      return;
    }

    const href = link.getAttribute('href') || '';
    if (!href.startsWith('#')) return;
    const id = href.slice(1);
    if (PLACES.includes(id)) {
      event.preventDefault();
      travelTo(id);
    } else if (id === 'world') {
      event.preventDefault();
      travelTo(null);
    }
  });

  const syncFromUrl = () => {
    const id = (location.hash || '').replace('#', '');
    if (PLACES.includes(id)) {
      applyView(id);
      window.scrollTo(0, 0);
    } else {
      applyView(null);
      window.scrollTo(0, atriumScroll);
    }
    window.dispatchEvent(new Event('scroll'));
  };

  window.addEventListener('popstate', syncFromUrl);
  window.addEventListener('hashchange', syncFromUrl);
}

/* ---------- world clock ---------- */
const clockEls = Array.from(
  document.querySelectorAll<HTMLElement>('[data-world-clock], [data-hud-clock]'),
);
if (clockEls.length > 0) {
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const tick = () => {
    const value = timeFormat.format(new Date());
    for (const el of clockEls) el.textContent = value;
  };
  tick();
  window.setInterval(tick, 1000);
}

/* ---------- citizen join ---------- */
for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-citizen-enter]'))) {
  button.addEventListener('click', () => {
    const form = document.getElementById(button.getAttribute('aria-controls') || '');
    if (!form) return;
    const open = form.hasAttribute('hidden');
    if (open) {
      form.removeAttribute('hidden');
      form.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
    } else {
      form.setAttribute('hidden', '');
    }
    button.setAttribute('aria-expanded', String(open));
  });
}

/* ---------- citizen join submit ----------
   Sends name + description to the owner. Nothing is added to #citizens
   automatically; the owner approves or rejects. Nothing is persisted here. */
for (const joinForm of Array.from(document.querySelectorAll<HTMLFormElement>('[data-citizen-join]'))) {
  joinForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = joinForm.querySelector<HTMLElement>('[data-citizen-status]');
    const data = new FormData(joinForm);
    const name = (data.get('name') || '').toString().trim();
    const description = (data.get('description') || '').toString().trim();
    const text = `طلب انضمام للسكان (FZA3HA)\nالاسم: ${name}\nالوصف: ${description}`;
    const submitBtn = joinForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    if (status) status.textContent = '';

    const tasks: Promise<unknown>[] = [];
    let ok = false;

    const endpoint = joinForm.dataset.endpoint?.trim() || '';
    if (endpoint) {
      tasks.push(
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ name, description, kind: 'citizen-join', message: text, _subject: 'FZA3HA — طلب انضمام للسكان' }),
        })
          .then((r) => { if (r.ok) ok = true; })
          .catch(() => {}),
      );
    }

    const tgToken = joinForm.dataset.tgToken?.trim() || '';
    const tgChat = joinForm.dataset.tgChat?.trim() || '';
    const tgEndpoint = joinForm.dataset.tgEndpoint?.trim() || '';
    const tgUrl = tgEndpoint || (tgToken && tgChat ? `https://api.telegram.org/bot${tgToken}/sendMessage` : '');
    if (tgUrl) {
      tasks.push(
        fetch(tgUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: tgChat, text, disable_web_page_preview: true }),
        })
          .then((r) => { if (r.ok) ok = true; })
          .catch(() => {}),
      );
    }

    try {
      await Promise.all(tasks);
    } catch {
      /* ok stays false */
    }

    if (ok) {
      if (status) status.textContent = joinForm.dataset.sent || '';
      joinForm.reset();
    } else {
      if (status) status.textContent = joinForm.dataset.error || '';
    }
    if (submitBtn) submitBtn.disabled = false;
  });
}

/* ---------- language preference ---------- */
document.querySelectorAll<HTMLElement>('[data-lang-switch]').forEach((el) => {
  el.addEventListener('click', () => {
    try {
      localStorage.setItem('fz:lang', el.dataset.langSwitch || 'ar');
    } catch {
      /* ignore */
    }
  });
});

/* ---------- pointer spotlight ---------- */
if (finePointer && !reduceMotion) {
  const root = document.documentElement;
  root.classList.add('has-pointer');
  let raf = 0;
  let mx = 0;
  let my = 0;
  window.addEventListener(
    'pointermove',
    (event) => {
      mx = event.clientX;
      my = event.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        root.style.setProperty('--mx', `${mx}px`);
        root.style.setProperty('--my', `${my}px`);
        root.style.setProperty('--px', ((mx / window.innerWidth) * 2 - 1).toFixed(3));
        root.style.setProperty('--py', ((my / window.innerHeight) * 2 - 1).toFixed(3));
      });
    },
    { passive: true },
  );
}

/* ---------- scroll reveal ----------
   Simple rect check on scroll instead of IntersectionObserver:
   deterministic, works in every renderer, and cheap for ~20 nodes. */
const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

if (reduceMotion) {
  revealEls.forEach((el) => el.classList.add('is-in'));
} else {
  let queued = false;

  const reveal = () => {
    queued = false;
    const limit = window.innerHeight * 0.94;
    for (const el of revealEls) {
      if (el.classList.contains('is-in')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top < limit && rect.bottom > 0) el.classList.add('is-in');
    }
  };

  const requestReveal = () => {
    if (queued) return;
    queued = true;
    window.setTimeout(reveal, 50);
  };

  requestReveal();
  window.addEventListener('scroll', requestReveal, { passive: true });
  window.addEventListener('resize', requestReveal);
  window.addEventListener('load', requestReveal);

  /* Safety net: some embedded/webview browsers never fire `scroll` for
     programmatic jumps. A few timed passes keep content from staying hidden. */
  window.setTimeout(requestReveal, 260);
  window.setTimeout(requestReveal, 1100);
  window.setTimeout(requestReveal, 2400);
}

/* ---------- scheduled cards ----------
   Items with `visibleFrom` / `visibleUntil` are hidden by the build; this keeps
   them in sync while a tab stays open, so a card appears the moment its window
   opens (no rebuild, no cron job needed). */
const scheduledEls = Array.from(
  document.querySelectorAll<HTMLElement>('[data-visible-from], [data-visible-until]'),
);

if (scheduledEls.length > 0) {
  const syncSchedule = () => {
    const now = Date.now();
    for (const el of scheduledEls) {
      const from = el.dataset.visibleFrom ? Date.parse(el.dataset.visibleFrom) : Number.NaN;
      const until = el.dataset.visibleUntil ? Date.parse(el.dataset.visibleUntil) : Number.NaN;
      const visible = (Number.isNaN(from) || now >= from) && (Number.isNaN(until) || now < until);
      if (el.hidden !== visible) continue;
      el.hidden = !visible;
      if (visible) el.classList.add('is-in');
    }
  };

  syncSchedule();
  window.setInterval(syncSchedule, 20000);
  document.addEventListener('visibilitychange', syncSchedule);
}

/* ---------- mobile tab bar: active place ---------- */
const tabbar = document.querySelector<HTMLElement>('.tabbar');
if (tabbar) {
  const links = Array.from(tabbar.querySelectorAll<HTMLAnchorElement>('a[data-tab]'));

  const syncTabs = () => {
    const activeId = root.dataset.view === 'location' ? root.dataset.location : null;
    for (const link of links) {
      link.classList.toggle('is-active', activeId !== null && link.getAttribute('href') === `#${activeId}`);
    }
  };

  syncTabs();
  window.addEventListener('scroll', syncTabs, { passive: true });
  window.addEventListener('resize', syncTabs);
}

/* ---------- 3d tilt (desktop only) ---------- */
if (finePointer && !reduceMotion) {
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    let rect: DOMRect | null = null;
    const strength = 9;
    el.addEventListener('pointerenter', () => {
      rect = el.getBoundingClientRect();
    });
    el.addEventListener('pointermove', (event) => {
      if (!rect) rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty('--tx', `${(px * 100 + 50).toFixed(1)}%`);
      el.style.setProperty('--ty', `${(py * 100 + 50).toFixed(1)}%`);
      el.style.transform = `perspective(900px) rotateY(${(px * strength).toFixed(2)}deg) rotateX(${(-py * strength).toFixed(2)}deg) translate3d(0, -5px, 14px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
      rect = null;
    });
  });
}

/* ---------- copy to clipboard ---------- */
document.querySelectorAll<HTMLElement>('[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    const text = button.dataset.copy || '';
    const copied = button.dataset.copied || 'Copied';
    const original = button.getAttribute('aria-label') || '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    button.setAttribute('aria-label', copied);
    button.classList.add('is-copied');
    window.setTimeout(() => {
      button.setAttribute('aria-label', original);
      button.classList.remove('is-copied');
    }, 1600);
  });
});

/* ---------- contact form ---------- */
const form = document.querySelector<HTMLFormElement>('[data-contact-form]');
if (form) {
  const status = form.querySelector<HTMLElement>('[data-status]');
  const fallback = form.querySelector<HTMLAnchorElement>('[data-gmail-fallback]');
  const email = form.dataset.email?.trim() || '';
  const tgEndpoint = form.dataset.tgEndpoint?.trim() || '';
  const tgToken = form.dataset.tgToken?.trim() || '';
  const tgChat = form.dataset.tgChat?.trim() || '';
  const openedAt = Date.now();
  let messages: Record<string, string> = {};
  try {
    messages = JSON.parse(form.dataset.messages || '{}');
  } catch {
    messages = {};
  }

  const sendTelegram = async (data: FormData) => {
    const name = String(data.get('name') || '');
    const from = String(data.get('email') || '');
    const message = String(data.get('message') || '');
    const replyMarkup = {
      inline_keyboard: [[
        {
          text: '✉️ رد على الإيميل',
          url: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(from)}&su=${encodeURIComponent('رد: FZA3HA — ' + name)}`,
        },
      ]],
    };
    const text = `📩 رسالة جديدة من موقع FZA3HA\n\n👤 الاسم: ${name}\n✉️ الإيميل: ${from}\n\n${message}`;
    const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgChat, text, disable_web_page_preview: true, reply_markup: replyMarkup }),
    });
    const json = await res.json().catch(() => null);
    if (!json || json.ok !== true) {
      throw new Error(json?.description || 'telegram failed');
    }
  };

  /**
   * Preferred path: the Cloudflare Worker holds the bot token server-side, so
   * nothing secret ever ships to the browser.
   */
  const sendViaWorker = async (data: FormData) => {
    const res = await fetch(tgEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(data.get('name') || ''),
        email: String(data.get('email') || ''),
        message: String(data.get('message') || ''),
        company: String(data.get('company') || ''),
        elapsed: Date.now() - openedAt,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.ok !== true) {
      throw new Error(json?.error || 'worker failed');
    }
  };

  const gmailLink = (data: FormData) => {
    const name = String(data.get('name') || '');
    const from = String(data.get('email') || '');
    const message = String(data.get('message') || '');
    const subject = `FZA3HA — ${name}`;
    const body = `${message}\n\n— ${name} (${from})`;
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const showFallback = (data: FormData) => {
    if (!fallback) return;
    fallback.href = gmailLink(data);
    fallback.classList.add('is-on');
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!status) return;

    const data = new FormData(form);
    if (data.get('company')) return; // honeypot

    if (!email && !tgEndpoint && !(tgToken && tgChat)) {
      status.dataset.state = 'err';
      status.textContent = messages.none || 'Not configured';
      return;
    }

    if (tgEndpoint || (tgToken && tgChat)) {
      status.dataset.state = '';
      status.textContent = messages.sending || '…';
      fallback?.classList.remove('is-on');
      try {
        if (tgEndpoint) await sendViaWorker(data);
        else await sendTelegram(data);
        status.dataset.state = 'ok';
        status.textContent = messages.ok || 'OK';
        form.reset();
      } catch {
        status.dataset.state = 'err';
        status.textContent = messages.fallback || messages.err || 'Error';
        if (email) showFallback(data);
      }
      return;
    }

    const url = gmailLink(data);
    let opened = false;
    try {
      const win = window.open(url, '_blank');
      if (win) {
        opened = true;
        try {
          win.opener = null;
        } catch {
          /* ignore */
        }
      }
    } catch {
      opened = false;
    }

    showFallback(data);
    status.dataset.state = opened ? 'ok' : 'err';
    status.textContent = opened
      ? messages.opened || messages.gmail || 'Opened Gmail'
      : messages.fallback || messages.err || 'Error';
    if (opened) form.reset();
  });
}

/* ---------- current year ---------- */
document.querySelectorAll<HTMLElement>('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

/* ---------- hero 3d scene (lazy) ---------- */
const canvas = document.getElementById('heroCanvas') as HTMLCanvasElement | null;
const compact = window.matchMedia('(max-width: 860px)').matches;
const net = (navigator as Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
}).connection;
const lowPower =
  Boolean(net?.saveData) ||
  /(^|-)2g$/.test(net?.effectiveType || '') ||
  (compact && typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as { deviceMemory?: number }).deviceMemory as number) <= 2);

if (canvas && !lowPower) {
  const load = () => {
    import('./scene')
      .then(({ initHeroScene }) => initHeroScene(canvas))
      .catch((error) => console.warn('[fza3ha] 3D scene unavailable', error));
  };

  if ('requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
      load,
      { timeout: 2200 },
    );
  } else {
    window.setTimeout(load, 700);
  }
}
