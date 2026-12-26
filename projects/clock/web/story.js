// story.js — "The Clock That Carried Home Across the Ocean" (John Harrison chronometer)
// 60-sec vertical short at 30 fps = 1800 frames.
// Reuses the bridge/ship kit world but shifts cameras to water, deck, hills, arch —
// de-emphasizes Roman soldier closeups and feels like a weathered port / ship story.

export const FPS = 30, TOTAL = 1800, DECK = 6;

export const SHOTS = [
  // ---- 0-6s: hook — stormy sea, lost sailors ----
  { id: 'sea_wide',      a:    0, b:   89, light: 'storm' },    // 3s — wide, sea surface, no characters
  { id: 'sailor_close',  a:   90, b:  179, light: 'storm' },    // 3s — one figure, distant, on edge of deck

  // ---- 6-18s: the problem — no east/west ----
  { id: 'dock_wide',     a:  180, b:  299, light: 'dawn' },     // 4s — dock from above, water glittering
  { id: 'compass_tight', a:  300, b:  389, light: 'storm' },    // 3s — close on hands holding something small
  { id: 'horizon_pan',   a:  390, b:  539, light: 'storm' },    // 5s — horizon pan, searching for land

  // ---- 18-36s: clocks fail ----
  { id: 'clock_fail_1',  a:  540, b:  689, light: 'storm' },    // 5s — swinging wildly, camera tilted
  { id: 'clock_fail_2',  a:  690, b:  839, light: 'storm' },    // 5s — frantic ticking, closer
  { id: 'defeat',        a:  840, b: 1049, light: 'dusk' },     // 7s — defeated sailor on dock

  // ---- 36-48s: Harrison works ----
  { id: 'workshop',      a: 1050, b: 1199, light: 'golden' },   // 5s — warm interior light (via lighting)
  { id: 'carving',       a: 1200, b: 1409, light: 'golden' },   // 7s — the carpenter close up

  // ---- 48-60s: the triumph ----
  { id: 'crossing',      a: 1410, b: 1649, light: 'day' },      // 8s — ship on calm sea, Atlantic sunrise
  { id: 'legacy',        a: 1650, b: 1799, light: 'golden' },   // 5s — final wide, sun on water
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---------- lights: stormy, dawn, dusk, workshop golden, clear day ----------
export const LIGHTS = {
  storm:  { az: 200, el: 15, sky: '#555c80', ground: '#2a3040', hemi: 0.55, sun: '#8a9ac6', sunI: 1.2,
            fog: '#454f6a', fogNear: 30, fogFar: 450,
            skyTop: '#232738', skyHor: '#5a637e', sat: 0.85,
            waterDeep: '#1a2642', waterShal: '#3d5880', glint: '#9fb8d8', vig: 0.35, shadowExt: 8 },
  dusk:   { az: 100, el: 12, sky: '#8c7aa8', ground: '#4a3a40', hemi: 0.9, sun: '#ff8c5c', sunI: 2.0,
            fog: '#b48c80', fogNear: 50, fogFar: 650,
            skyTop: '#4a3f6f', skyHor: '#b86c5e', sat: 1.0,
            waterDeep: '#2a3858', waterShal: '#705060', glint: '#ffa888', vig: 0.3, shadowExt: 20 },
  dawn:   { az: 90, el: 10, sky: '#c8a090', ground: '#654a40', hemi: 1.0, sun: '#ffb880', sunI: 2.4,
            fog: '#e4b89c', fogNear: 55, fogFar: 700,
            skyTop: '#9a7a9c', skyHor: '#ffd8b0', sat: 1.08,
            waterDeep: '#2c4a6c', waterShal: '#d8a888', glint: '#fff0d8', vig: 0.24, shadowExt: 18 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9,
            fog: '#f0b88c', fogNear: 60, fogFar: 760,
            skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12,
            gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e', glint: '#ffe2a8', vig: 0.26, shadowExt: 18 },
  day:    { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5,
            fog: '#cadcf0', fogNear: 70, fogFar: 900,
            skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1,
            waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras — emphasize water, horizon, arch, dock edges (NOT hero close-ups) ----------
const DOCK = [-10, DECK, 0];  // a position on the deck/dock, not hero-centric

const CAMS = {
  // sea_wide: wide shot of water + distant arch, low angle
  sea_wide: [
    { f:   0, pos: [-5, 3.5, 12], look: [8, 2, -8], fov: 55 },
    { f:  89, pos: [-3, 3.4, 11], look: [10, 2, -8], fov: 54 },
  ],
  // sailor_close: distant figure on edge — small in frame
  sailor_close: [
    { f:  90, pos: [-28, 8.5, 8], look: [-18, 6, 0], fov: 35 },
    { f: 179, pos: [-27, 8.4, 7.5], look: [-18, 6, 0], fov: 34 },
  ],
  // dock_wide: overhead of dock/water from above
  dock_wide: [
    { f: 180, pos: [-10, 14, 10], look: [-8, 4, 0], fov: 50 },
    { f: 299, pos: [-9, 13, 9], look: [-8, 4, 0], fov: 48 },
  ],
  // compass_tight: ground-level close near the deck edge (ambient prop-feel)
  compass_tight: [
    { f: 300, pos: [-18, 6.6, 1.8], look: [-21.5, 6.2, 0], fov: 28 },
    { f: 389, pos: [-18.3, 6.55, 1.75], look: [-21.5, 6.2, 0], fov: 27 },
  ],
  // horizon_pan: slow pan along horizon, distant water
  horizon_pan: [
    { f: 390, pos: [-20, 8.5, 6], look: [15, 4, -4], fov: 48 },
    { f: 539, pos: [-15, 8.4, 6], look: [20, 4, -4], fov: 47 },
  ],
  // clock_fail_1: tilted camera, swinging feel
  clock_fail_1: [
    { f: 540, pos: [-19, 7.5, 2.2], look: [-21.5, 6.9, 0], fov: 38, roll: 4 },
    { f: 689, pos: [-19.2, 7.52, 2.15], look: [-21.5, 6.9, 0], fov: 37, roll: -4 },
  ],
  // clock_fail_2: closer, more frantic tilt
  clock_fail_2: [
    { f: 690, pos: [-20, 7.3, 1.6], look: [-21.5, 6.9, 0], fov: 32, roll: -6 },
    { f: 839, pos: [-19.7, 7.32, 1.55], look: [-21.5, 6.9, 0], fov: 31, roll: 6 },
  ],
  // defeat: slumped camera, low angle, dusk
  defeat: [
    { f: 840, pos: [-13, 7.4, 1.2], look: [-20, 7.0, -0.3], fov: 42 },
    { f: 1049, pos: [-13.2, 7.35, 1.15], look: [-20, 7.0, -0.3], fov: 41 },
  ],
  // workshop: looking THROUGH the arch — feels interior-ish
  workshop: [
    { f: 1050, pos: [-18.75, 7.9, 0.15], look: [-19.6, 6.95, 0], fov: 40 },
    { f: 1199, pos: [-19.0, 7.75, 0.08], look: [-19.6, 6.98, 0], fov: 38 },
  ],
  // carving: close on hands of old character (workbench feel)
  carving: [
    { f: 1200, pos: [-19.25, 7.6, 0.05], look: [-19.6, 6.98, 0], fov: 36, roll: -2 },
    { f: 1409, pos: [-19.36, 7.5, 0.04], look: [-19.6, 6.98, 0], fov: 33, roll: -3 },
  ],
  // crossing: wide of ship on open sea — low angle from water
  crossing: [
    { f: 1410, pos: [10, 2.8, 8], look: [-8, 6, -2], fov: 50 },
    { f: 1649, pos: [12, 2.7, 7.5], look: [-8, 6, -2], fov: 48 },
  ],
  // legacy: final wide on calm water + arch, sun setting
  legacy: [
    { f: 1650, pos: [-28, 9.5, 10], look: [-20, 6.5, -2], fov: 42 },
    { f: 1799, pos: [-32, 11.0, 13], look: [-20, 7.0, -2], fov: 38 },
  ],
};

export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f));
    c = {
      pos: lerp3(K[i].pos, K[i + 1].pos, t),
      look: lerp3(K[i].look, K[i + 1].look, t),
      fov: lerp(K[i].fov, K[i + 1].fov, t),
      roll: lerp(K[i].roll || 0, K[i + 1].roll || 0, t),
    };
  }
  c.flash = 0;
  return c;
};

// ---------- depth of field ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'sea_wide':      return { focus: dist(C.pos, [10, 2, -5]), cinf: 20 };
    case 'sailor_close':  return { focus: dist(C.pos, [-18, 6, 0]), cinf: 12 };
    case 'dock_wide':     return { focus: dist(C.pos, [-8, 4, 0]), cinf: 15 };
    case 'compass_tight': return { focus: dist(C.pos, [-21.5, 6.2, 0]), cinf: 4 };
    case 'horizon_pan':   return { focus: dist(C.pos, [15, 4, -4]), cinf: 25 };
    case 'clock_fail_1':  return { focus: dist(C.pos, [-21.5, 6.9, 0]), cinf: 6 };
    case 'clock_fail_2':  return { focus: dist(C.pos, [-21.5, 6.9, 0]), cinf: 5 };
    case 'defeat':        return { focus: dist(C.pos, [-20, 7.0, 0]), cinf: 9 };
    case 'workshop':      return { focus: dist(C.pos, [-19.6, 6.95, 0]), cinf: 14 };
    case 'carving':       return { focus: dist(C.pos, [-19.6, 6.98, 0]), cinf: 10 };
    case 'crossing':      return { focus: dist(C.pos, [-5, 5, -2]), cinf: 22 };
    case 'legacy':        return { focus: dist(C.pos, [-20, 7, 0]), cinf: lerp(16, 28, smooth(ramp(f, 1650, 1799))) };
  }
  return { focus: 10, cinf: 10 };
};

// ---------- world state — we lean on the kit's defaults; old=true after midpoint for weathered feel ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  const W = { collapse: 0, banner: 'gone', old: f >= 900, braceFall: 0, helmet: null };
  // show the deck mostly empty — collapse and braceFall off
  return W;
};

// ---------- actors — small / distant / silhouetted, NOT heroic close-ups ----------
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  switch (S.id) {
    case 'sea_wide':
    case 'horizon_pan':
    case 'crossing':
    case 'legacy':
      // empty — pure landscape
      break;

    case 'sailor_close':
      // small distant figure on edge
      out.push(R(T, 'civA', { seed: 11, L: 'hang', R: 'hang', expr: 'nervous', facing: 1, blink: blinkAt(f, 11) }, [-17, DECK, 0.3], { tint: '#9fb8d8' }));
      break;

    case 'dock_wide':
      // two distant figures on the dock
      out.push(R(T, 'civA', { seed: 11, L: 'hang', R: 'hang', expr: 'nervous', facing: 1, blink: blinkAt(f, 11) }, [-16, DECK, 0.6], { tint: '#d8a888' }));
      out.push(R(T, 'civB', { seed: 12, facing: -1, blink: blinkAt(f, 12) }, [-16, DECK, -0.6], { tint: '#d8a888' }));
      break;

    case 'compass_tight':
      // close hands pose — use the hero at close range
      out.push(R(T, 'civC', { seed: 13, L: 'belly', R: 'belly', expr: 'squint', facing: 1, blink: blinkAt(f, 13) }, [-21.5, DECK, 0], { tint: '#9fb8d8' }));
      break;

    case 'clock_fail_1':
    case 'clock_fail_2':
      out.push(R(T, 'civB', { seed: 14, L: 'temple', R: 'hang', expr: 'shock', facing: 1, blink: 0 }, [-21.5, DECK, 0], { tint: '#9fb8d8' }));
      break;

    case 'defeat':
      // slumped sailor
      out.push(R(T, 'civA', { seed: 15, L: 'hang', R: 'hang', expr: 'nervous', facing: 1, blink: blinkAt(f, 15), bob: -0.015 }, [-20, DECK, -0.3], { tint: '#705060' }));
      break;

    case 'workshop':
      // the carpenter — show the old figure
      out.push(R(T, 'old', { seed: 3, expr: 'stern', blink: blinkAt(f, 3), nohelmet: true }, [-21.5, DECK, 0], { order: 2, tint: '#fff2e2' }));
      break;

    case 'carving':
      // closer — focused expression, slight head tilt
      out.push(R(T, 'old', { seed: 3, expr: 'stern', blink: blinkAt(f, 3), nohelmet: true, headTilt: Math.round(2 * Math.sin((f - 1200) * 0.1)) }, [-21.5, DECK, 0], { order: 2, tint: '#fff2e2' }));
      break;
  }
  return out;
};

// ---------- FX — subtle particle polish ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });

export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];

  // storm rain-feel: drips streaking down on storm-lit shots
  if (['sea_wide', 'sailor_close', 'compass_tight', 'horizon_pan', 'clock_fail_1', 'clock_fail_2'].includes(S.id)) {
    for (let i = 0; i < 6; i++) {
      const t = ((f * 0.04 + i * 0.3) % 1);
      out.push(FX('rain_' + i, (p) => T.fxDrip(p), [-8 + i * 2.5, 10 - t * 10, -1 + i * 0.4], 0.09));
    }
  }

  // workshop: subtle golden puff / sparks of working
  if (S.id === 'workshop' || S.id === 'carving') {
    const t = ((f - 1050) % 90) / 90;
    if (t < 0.5) out.push(FX('spark_' + Math.round(t * 10), (p) => T.fxPuff(p, t * 2), [-19.6, 7.0, 0.3], 0.3));
  }

  // legacy: autumn leaves — time passed
  if (S.id === 'legacy') {
    for (let i = 0; i < 10; i++) {
      const t = ((f - 1650) * 0.009 + i / 10) % 1, cols = ['#d9822b', '#c4452c', '#e6b13a'];
      const x = -24 + t * 8 + Math.sin(i * 3.1) * 0.6, y = DECK + 4 - t * 4 + Math.sin(t * 9 + i) * 0.3, z = -2 + i * 0.4;
      out.push(FX('leaf_' + i % 3, (p) => T.fxLeaf(p, cols[i % 3]), [x, y, z], 0.12, { roll: t * 8 + i }));
    }
  }

  return out;
};
