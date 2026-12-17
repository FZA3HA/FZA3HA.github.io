import * as THREE from 'three';

/**
 * Hero scene: a glowing particle globe ("dot globe") that keeps reshaping
 * itself — network sphere, FZA3HA name, the brand logo, spiral galaxy, torus
 * and a double helix — on a self-running loop. No mouse / pointer input.
 *
 * Performance rules:
 *  - fewer particles and capped DPR on small screens
 *  - one draw call for the points + one for the sphere's constellation lines
 *  - paused when the canvas is off-screen or the tab is hidden
 *  - static globe frame when the user prefers reduced motion
 *  - skipped entirely on save-data / 2G / very low memory devices (main.ts)
 */

const MORPH = 1.6;
const MAX_DELAY = MORPH * 0.45;
const MORPH_DUR = MORPH - MAX_DELAY;

const POINT_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  uniform float uTime;
  uniform float uSizeMul;
  uniform float uViewScale;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * 1.4 + aPhase);
    vAlpha = aAlpha * twinkle;
    gl_PointSize = max(1.0, aSize * uSizeMul * uViewScale / max(0.001, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const POINT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.27, 0.0, d);
    float a = (halo * halo * 0.8 + core * core * 1.3) * vAlpha;
    gl_FragColor = vec4(uColor, a);
  }
`;

function gaussian(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeSphere(count: number): { positions: Float32Array; shell: number } {
  const positions = new Float32Array(count * 3);
  const shell = Math.floor(count * 0.84);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < shell; i++) {
    const t = (i + 0.5) / shell;
    const y = 1 - 2 * t;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = i * golden;
    const radius = 2.05 + (Math.random() - 0.5) * 0.16;
    positions[i * 3] = Math.cos(angle) * r * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(angle) * r * radius;
  }
  for (let i = shell; i < count; i++) {
    const radius = 2.25 + Math.random() * 0.55;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  return { positions, shell };
}

function makeNetwork(sphere: Float32Array, shellCount: number, nodeCount: number): number[] {
  const nodes: number[] = [];
  for (let k = 0; k < nodeCount; k++) {
    nodes.push(Math.floor(((k + 0.5) * shellCount) / nodeCount));
  }
  const pairs: number[] = [];
  const seen = new Set<number>();
  const maxD2 = 0.5;
  for (let a = 0; a < nodeCount; a++) {
    const i = nodes[a];
    const best: { j: number; d2: number }[] = [];
    for (let b = 0; b < nodeCount; b++) {
      if (a === b) continue;
      const j = nodes[b];
      const dx = sphere[i * 3] - sphere[j * 3];
      const dy = sphere[i * 3 + 1] - sphere[j * 3 + 1];
      const dz = sphere[i * 3 + 2] - sphere[j * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 0.001 && d2 < maxD2) best.push({ j, d2 });
    }
    best.sort((p, q) => p.d2 - q.d2);
    for (let k = 0; k < Math.min(2, best.length); k++) {
      const j = best[k].j;
      const key = i < j ? i * 100000 + j : j * 100000 + i;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push(i, j);
    }
  }
  return pairs;
}

function makeGalaxy(count: number): Float32Array {
  const positions = new Float32Array(count * 3);
  const arms = 3;
  const tilt = 0.62;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  for (let i = 0; i < count; i++) {
    const r = Math.pow(Math.random(), 0.62) * 2.55;
    const arm = i % arms;
    const angle = arm * ((Math.PI * 2) / arms) + r * 1.9 + gaussian() * (0.2 + r * 0.045);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const bulge = r < 0.55 ? gaussian() * 0.18 * (1 - r / 0.55) : 0;
    const y = gaussian() * (0.07 + r * 0.012) + bulge;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y * ct - z * st;
    positions[i * 3 + 2] = y * st + z * ct;
  }
  return positions;
}

function makeTorus(count: number): Float32Array {
  const positions = new Float32Array(count * 3);
  const R = 1.55;
  const tube = 0.48;
  const tilt = 0.72;
  const twist = 0.2;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const cw = Math.cos(twist);
  const sw = Math.sin(twist);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = Math.random() * Math.PI * 2;
    const rr = tube + gaussian() * 0.055;
    const x0 = (R + rr * Math.cos(v)) * Math.cos(u);
    const y0 = rr * Math.sin(v);
    const z0 = (R + rr * Math.cos(v)) * Math.sin(u);
    const x1 = x0 * cw - y0 * sw;
    const y1 = x0 * sw + y0 * cw;
    positions[i * 3] = x1;
    positions[i * 3 + 1] = y1 * ct - z0 * st;
    positions[i * 3 + 2] = y1 * st + z0 * ct;
  }
  return positions;
}

function makeHelix(count: number): Float32Array {
  const positions = new Float32Array(count * 3);
  const turns = 2.15;
  const height = 4.0;
  const radius = 1.02;
  const rungCount = Math.floor(count * 0.16);
  const strandTotal = count - rungCount;
  const ct = Math.cos(0.22);
  const st = Math.sin(0.22);
  const cx = Math.cos(0.16);
  const sx = Math.sin(0.16);
  for (let i = 0; i < count; i++) {
    let x: number;
    let y: number;
    let z: number;
    if (i < strandTotal) {
      const t = (i + 0.5) / strandTotal;
      const strand = i % 2;
      const angle = t * Math.PI * 2 * turns + strand * Math.PI;
      const r = radius + (Math.random() - 0.5) * 0.16;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      y = (t - 0.5) * height;
    } else {
      const t = Math.random();
      const angle = t * Math.PI * 2 * turns;
      const s = Math.random() * 2 - 1;
      x = Math.cos(angle) * radius * s + (Math.random() - 0.5) * 0.05;
      z = Math.sin(angle) * radius * s + (Math.random() - 0.5) * 0.05;
      y = (t - 0.5) * height;
    }
    const xr = x * ct - y * st;
    const yr = x * st + y * ct;
    positions[i * 3] = xr;
    positions[i * 3 + 1] = yr * cx - z * sx;
    positions[i * 3 + 2] = yr * sx + z * cx;
  }
  return positions;
}

function fillLogoShape(count: number, out: Float32Array): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const S = 256;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, S, S);
    let data: Uint8ClampedArray;
    try {
      data = ctx.getImageData(0, 0, S, S).data;
    } catch {
      return;
    }
    const pts: number[] = [];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const k = (y * S + x) * 4;
        if (data[k + 3] < 90) continue;
        const lum = 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2];
        if (lum > 74) pts.push(x, y);
      }
    }
    const total = pts.length / 2;
    if (!total) return;
    const scale = 3.05 / S;
    const order = new Uint32Array(total);
    for (let i = 0; i < total; i++) order[i] = i;
    const picks = Math.min(count, total);
    for (let i = 0; i < picks; i++) {
      const r = i + Math.floor(Math.random() * (total - i));
      const tmp = order[i];
      order[i] = order[r];
      order[r] = tmp;
    }
    for (let i = 0; i < count; i++) {
      const k = order[i % total] * 2;
      out[i * 3] = (pts[k] + (Math.random() - 0.5) - 127.5) * scale;
      out[i * 3 + 1] = -(pts[k + 1] + (Math.random() - 0.5) - 127.5) * scale;
      out[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    }
  };
  img.src = '/logo-256.webp';
}

/* The name shape copies the brush "FZA3HA" lettering straight out of the logo
   artwork, so the particles draw the same letterforms as the brand mark. */
function fillWordmarkShape(count: number, out: Float32Array): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const S = 512;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, S, S);
    let data: Uint8ClampedArray;
    try {
      data = ctx.getImageData(0, 0, S, S).data;
    } catch {
      return;
    }
    /* band of the 512x512 logo that holds only the wordmark */
    const x0 = 92;
    const x1 = 430;
    const y0 = 326;
    const y1 = 426;
    const pts: number[] = [];
    let minX = x1;
    let maxX = x0;
    let minY = y1;
    let maxY = y0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const k = (y * S + x) * 4;
        if (data[k + 3] < 120) continue;
        const lum = 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2];
        if (lum < 112) continue;
        pts.push(x, y);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const total = pts.length / 2;
    if (!total) return;

    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const scale = Math.min(5.4 / bw, 2.0 / bh);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const order = new Uint32Array(total);
    for (let i = 0; i < total; i++) order[i] = i;
    const picks = Math.min(count, total);
    for (let i = 0; i < picks; i++) {
      const r = i + Math.floor(Math.random() * (total - i));
      const tmp = order[i];
      order[i] = order[r];
      order[r] = tmp;
    }
    for (let i = 0; i < count; i++) {
      const k = order[i % total] * 2;
      const jx = (Math.random() - 0.5) * 0.7;
      const jy = (Math.random() - 0.5) * 0.7;
      out[i * 3] = (pts[k] + jx - cx) * scale;
      out[i * 3 + 1] = -(pts[k + 1] + jy - cy) * scale;
      out[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
    }
  };
  img.src = '/logo.webp';
}

export function initHeroScene(canvas: HTMLCanvasElement): () => void {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = window.matchMedia('(max-width: 860px)').matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    console.warn('[fza3ha] WebGL not available', error);
    return () => {};
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 8.6);

  const group = new THREE.Group();
  scene.add(group);

  const count = small ? 2600 : 4600;

  /* ---------- shape targets ---------- */
  const sphere = makeSphere(count);
  const spherePos = sphere.positions;
  const textPos = new Float32Array(count * 3);
  textPos.set(spherePos);
  const logoPos = new Float32Array(count * 3);
  logoPos.set(spherePos);
  const shapes: { name: string; hold: number; positions: Float32Array }[] = [
    { name: 'sphere', hold: 3.1, positions: spherePos },
    { name: 'wordmark', hold: 3.9, positions: textPos },
    { name: 'logo', hold: 3.5, positions: logoPos },
    { name: 'galaxy', hold: 2.8, positions: makeGalaxy(count) },
    { name: 'torus', hold: 2.8, positions: makeTorus(count) },
    { name: 'helix', hold: 2.7, positions: makeHelix(count) },
  ];
  fillWordmarkShape(count, textPos);
  fillLogoShape(count, logoPos);

  /* starting cloud: particles fly in and assemble the globe */
  const cloud = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const radius = 1.2 + Math.random() * 3.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    cloud[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    cloud[i * 3 + 1] = radius * Math.cos(phi);
    cloud[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }

  /* ---------- particle attributes ---------- */
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const phases = new Float32Array(count);
  const delays = new Float32Array(count);
  const fly = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    sizes[i] = 0.022 + Math.pow(Math.random(), 1.5) * 0.07;
    alphas[i] = 0.6 + Math.random() * 0.4;
    phases[i] = Math.random() * Math.PI * 2;
    delays[i] = Math.random() * MAX_DELAY;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const amp = 0.18 + Math.random() * 0.42;
    fly[i * 3] = Math.sin(phi) * Math.cos(theta) * amp;
    fly[i * 3 + 1] = Math.cos(phi) * amp;
    fly[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * amp;
  }
  positions.set(cloud);

  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pointGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  pointGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  pointGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const pointMat = new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffffff) },
      uViewScale: { value: 800 },
      uSizeMul: { value: small ? 1.85 : 1 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(pointGeo, pointMat);
  points.frustumCulled = false;
  group.add(points);

  /* ---------- constellation lines on the globe ---------- */
  const nodeCount = Math.min(sphere.shell, small ? 110 : 170);
  const linePairs = makeNetwork(spherePos, sphere.shell, nodeCount);
  const linePositions = new Float32Array(linePairs.length * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xdfe9f5,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  group.add(lines);

  /* ---------- ambient dust around the shapes ---------- */
  const dustCount = small ? 90 : 240;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSizes = new Float32Array(dustCount);
  const dustAlphas = new Float32Array(dustCount);
  const dustPhases = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const radius = 2.35 + Math.random() * 1.25;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = radius * Math.cos(phi);
    dustPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    dustSizes[i] = 0.01 + Math.random() * 0.02;
    dustAlphas[i] = 0.25 + Math.random() * 0.4;
    dustPhases[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlphas, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xcfd9e6) },
      uViewScale: { value: 800 },
      uSizeMul: { value: small ? 1.85 : 1 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  /* ---------- sizing ---------- */
  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const viewScale =
      (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    pointMat.uniforms.uViewScale.value = viewScale;
    dustMat.uniforms.uViewScale.value = viewScale;
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  let alive = true;
  let frameId = 0;

  const writeLines = () => {
    for (let p = 0; p < linePairs.length; p++) {
      const idx = linePairs[p] * 3;
      linePositions[p * 3] = positions[idx];
      linePositions[p * 3 + 1] = positions[idx + 1];
      linePositions[p * 3 + 2] = positions[idx + 2];
    }
    lineGeo.attributes.position.needsUpdate = true;
  };

  /* ---------- static frame for reduced motion ---------- */
  if (reduceMotion) {
    positions.set(spherePos);
    pointGeo.attributes.position.needsUpdate = true;
    writeLines();
    lineMat.opacity = 0.26;
    group.rotation.set(0.1, -0.35, 0);
    renderer.render(scene, camera);
    canvas.classList.add('is-live');
    const cleanupStatic = () => {
      alive = false;
      resizeObserver.disconnect();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
        else material?.dispose();
      });
      pointGeo.dispose();
      lineGeo.dispose();
      dustGeo.dispose();
      pointMat.dispose();
      lineMat.dispose();
      dustMat.dispose();
      renderer.dispose();
    };
    window.addEventListener('pagehide', cleanupStatic, { once: true });
    return cleanupStatic;
  }

  /* ---------- visibility pause ---------- */
  let visible = true;
  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      visible = entry ? entry.isIntersecting : true;
    },
    { threshold: 0.02 },
  );
  visibilityObserver.observe(canvas);

  /* ---------- timeline ---------- */
  let prev: Float32Array = cloud;
  let current = 0;
  let segStart = 0;
  let animTime = 0;
  let lineFade = 0;
  let lastFrame = performance.now();

  const tick = (now: number) => {
    if (!alive) return;
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(0.25, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!visible || document.hidden) return;
    animTime += dt;

    let segDur = MORPH + shapes[current].hold;
    while (animTime - segStart >= segDur) {
      segStart += segDur;
      prev = shapes[current].positions;
      current = (current + 1) % shapes.length;
      segDur = MORPH + shapes[current].hold;
    }
    const elapsed = animTime - segStart;
    const target = shapes[current].positions;

    for (let i = 0; i < count; i++) {
      const t = Math.min(1, Math.max(0, (elapsed - delays[i]) / MORPH_DUR));
      const e = easeInOutCubic(t);
      const bulge = Math.sin(Math.PI * t);
      const i3 = i * 3;
      const idle = 0.013;
      positions[i3] =
        prev[i3] +
        (target[i3] - prev[i3]) * e +
        fly[i3] * bulge +
        Math.sin(animTime * 0.9 + phases[i]) * idle;
      positions[i3 + 1] =
        prev[i3 + 1] +
        (target[i3 + 1] - prev[i3 + 1]) * e +
        fly[i3 + 1] * bulge +
        Math.cos(animTime * 0.8 + phases[i] * 1.3) * idle;
      positions[i3 + 2] =
        prev[i3 + 2] +
        (target[i3 + 2] - prev[i3 + 2]) * e +
        fly[i3 + 2] * bulge +
        Math.sin(animTime * 0.7 + phases[i] * 0.7) * idle;
    }
    pointGeo.attributes.position.needsUpdate = true;
    writeLines();

    const lineTarget = current === 0 && elapsed > MORPH * 0.9 ? 1 : 0;
    lineFade += (lineTarget - lineFade) * Math.min(1, dt * (lineTarget ? 2.2 : 6));
    lineMat.opacity = 0.3 * lineFade;

    pointMat.uniforms.uTime.value = animTime;
    dustMat.uniforms.uTime.value = animTime;
    group.rotation.y = Math.sin(animTime * 0.22) * 0.2;
    group.rotation.x = Math.sin(animTime * 0.17) * 0.05;
    group.position.y = Math.sin(animTime * 0.5) * 0.04;
    dust.rotation.y = -animTime * 0.012;
    dust.rotation.x = Math.sin(animTime * 0.13) * 0.06;

    renderer.render(scene, camera);
  };

  renderer.render(scene, camera);
  canvas.classList.add('is-live');
  frameId = requestAnimationFrame(tick);

  const cleanup = () => {
    alive = false;
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material?.dispose();
    });
    pointGeo.dispose();
    lineGeo.dispose();
    dustGeo.dispose();
    pointMat.dispose();
    lineMat.dispose();
    dustMat.dispose();
    renderer.dispose();
  };
  window.addEventListener('pagehide', cleanup, { once: true });
  return cleanup;
}
