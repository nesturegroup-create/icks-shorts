// story-blank.js — minimal story.js template for a 15-sec visual-only short
// Copy this, then fill in SHOTS, CAMS, actorsAt, and (optionally) fxAt.
// Timing: 15 sec × 30 fps = 450 frames

export const FPS = 30, TOTAL = 450, DECK = 6;

export const SHOTS = [
  { id: 'hook',     a:   0, b:  89, light: 'day' },       // 3s — opening wide
  { id: 'setup',    a:  90, b: 179, light: 'day' },       // 3s — who / where
  { id: 'rise',     a: 180, b: 299, light: 'golden' },    // 4s — tension builds
  { id: 'turn',     a: 300, b: 389, light: 'golden' },    // 3s — the twist
  { id: 'payoff',   a: 390, b: 449, light: 'day' },       // 2s — punchline
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---------- lights (reuse soldier story lights) ----------
export const LIGHTS = {
  day:    { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
            skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
            skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
            glint: '#ffe2a8', vig: 0.26, shadowExt: 18 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
// Each shot gets its own CAM keys. The engine lerps smootherstep between them.
const HERO = [-21.5, DECK, 0];
const CAMS = {
  hook:   [{ f:   0, pos: [-30, 10.8, 12], look: [-15, 5.4, -3.5], fov: 46 },
           { f:  89, pos: [-29, 10.6, 11], look: [-15, 5.4, -3.5], fov: 44 }],
  setup:  [{ f:  90, pos: [-19.3, 7.4, 1.55], look: HERO, fov: 34 },
           { f: 179, pos: [-19.5, 7.4, 1.45], look: HERO, fov: 33 }],
  rise:   [{ f: 180, pos: [-16.6, 7.4, 0.15], look: [-20.9, 7.05, -0.5], fov: 40 },
           { f: 299, pos: [-16.9, 7.4, 0.1],  look: [-20.9, 7.05, -0.5], fov: 38 }],
  turn:   [{ f: 300, pos: [-13, 7.65, 0], look: [-19.5, 6.95, 0], fov: 42 },
           { f: 389, pos: [-13, 7.6, 0],  look: [-19.5, 6.95, 0], fov: 40 }],
  payoff: [{ f: 390, pos: [-19.3, 7.5, 0.04], look: [-19.6, 6.98, 0], fov: 33 },
           { f: 449, pos: [-19.3, 7.5, 0.04], look: [-19.6, 6.98, 0], fov: 33 }],
};

export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f));
    c = { pos: lerp3(K[i].pos, K[i + 1].pos, t), look: lerp3(K[i].look, K[i + 1].look, t), fov: lerp(K[i].fov, K[i + 1].fov, t), roll: 0 };
  }
  c.flash = 0;
  return c;
};

// ---------- depth of field (simple: focus on hero, tight cinf) ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => ({ focus: dist(camAt(f).pos, HERO), cinf: 9 });

// ---------- world state ----------
// returned dict → main.js reads it to set collapsed state, banners, props, etc.
export const worldAt = (f) => ({ collapse: 0, banner: 'fall', old: false });

// ---------- actors (character cards placed in the 3D world) ----------
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const hero = (o = {}) => out.push(R(T, 'legion', { L: 'shield', expr: 'stern', seed: 3, blink: blinkAt(f, 3), ...o }, HERO));

  switch (S.id) {
    case 'hook':  hero({ look: 0.3 }); break;
    case 'setup': hero(); break;
    case 'rise':  hero({ expr: 'stubborn' }); break;
    case 'turn':  hero({ expr: 'squint', look: 0.5 }); break;
    case 'payoff': hero({ expr: 'stern' }); break;
  }
  return out;
};

// ---------- 2D FX (leaves, puffs, sparkles, etc.) ----------
export const fxAt = (f, T) => [];
