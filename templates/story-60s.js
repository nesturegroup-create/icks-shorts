// story-60s.js — 60-second Rick's Clips short template (1800 frames at 30 fps)
// Structure: 12 shots, 3-6 sec each, matching the channel's pacing.
// Replace per-shot cameras, actors, and lights to tell YOUR story.

export const FPS = 30, TOTAL = 1800, DECK = 6;

export const SHOTS = [
  // ---- Hook (0-6s): pull the viewer in immediately ----
  { id: 'hook_wide',    a:    0, b:   89, light: 'day' },     // 3s — wide establishing
  { id: 'hook_close',   a:   90, b:  179, light: 'day' },     // 3s — close on the subject

  // ---- Setup (6-18s): who, where, why ----
  { id: 'setup_scene',  a:  180, b:  299, light: 'day' },     // 4s — the world
  { id: 'setup_char',   a:  300, b:  389, light: 'day' },     // 3s — the character
  { id: 'setup_stakes', a:  390, b:  539, light: 'golden' },  // 5s — what's at stake

  // ---- Rise (18-36s): tension builds, 3 escalations ----
  { id: 'rise_1',       a:  540, b:  689, light: 'golden' },  // 5s — first beat
  { id: 'rise_2',       a:  690, b:  839, light: 'golden' },  // 5s — second beat
  { id: 'rise_3',       a:  840, b: 1049, light: 'golden' },  // 7s — third beat (biggest)

  // ---- Turn (36-48s): the revelation ----
  { id: 'turn_setup',   a: 1050, b: 1199, light: 'day' },     // 5s — moment before truth
  { id: 'turn_reveal',  a: 1200, b: 1409, light: 'day' },     // 7s — the twist itself

  // ---- Payoff (48-60s): meaning + punchline ----
  { id: 'payoff_impact', a: 1410, b: 1649, light: 'day' },    // 8s — consequence lands
  { id: 'payoff_final',  a: 1650, b: 1799, light: 'golden' }, // 5s — final shot
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));

// ---------- lights ----------
export const LIGHTS = {
  day:    { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
            skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
            skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
            glint: '#ffe2a8', vig: 0.26, shadowExt: 18 },
  dusk:   { az: 100, el: 12, sky: '#8c7aa8', ground: '#4a3a40', hemi: 0.9, sun: '#ff8c5c', sunI: 2.0, fog: '#b48c80', fogNear: 50, fogFar: 650,
            skyTop: '#4a3f6f', skyHor: '#b86c5e', sat: 1.0, waterDeep: '#2a3858', waterShal: '#705060', glint: '#ffa888', vig: 0.3, shadowExt: 20 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
const HERO = [-21.5, DECK, 0];

// Per-shot camera keys. Smoother motion = at least 2 keys per shot with slight drift.
const CAMS = {
  hook_wide:    [{ f:    0, pos: [-30, 10.8, 12], look: [-15, 5.4, -3.5], fov: 46 },
                 { f:   89, pos: [-29, 10.6, 11], look: [-15, 5.4, -3.5], fov: 44 }],
  hook_close:   [{ f:   90, pos: [-19.3, 7.4, 1.55], look: HERO, fov: 34 },
                 { f:  179, pos: [-19.5, 7.4, 1.45], look: HERO, fov: 33 }],

  setup_scene:  [{ f:  180, pos: [-14, 7.5, 2.0], look: [-20, 7.0, 0], fov: 38 },
                 { f:  299, pos: [-14.5, 7.4, 1.8], look: [-20, 7.0, 0], fov: 36 }],
  setup_char:   [{ f:  300, pos: [-19.3, 7.75, 0.2], look: [-21.5, 7.15, 0], fov: 33 },
                 { f:  389, pos: [-19.6, 7.7, 0.2], look: [-21.5, 7.25, 0], fov: 32 }],
  setup_stakes: [{ f:  390, pos: [-16.6, 7.42, 0.15], look: [-20.9, 7.05, -0.5], fov: 40 },
                 { f:  539, pos: [-17.1, 7.4, 0.1],  look: [-20.9, 7.05, -0.5], fov: 38 }],

  rise_1: [{ f:  540, pos: [-13, 7.65, 0], look: [-19.5, 6.95, 0], fov: 42 },
           { f:  689, pos: [-13.4, 7.6, 0], look: [-19.5, 6.95, 0], fov: 40 }],
  rise_2: [{ f:  690, pos: [-26.6, 7.25, 1.6], look: [30, 12.5, -12], fov: 22 },
           { f:  839, pos: [-26.6, 7.25, 1.6], look: [30, 12.8, -12], fov: 20.5 }],
  rise_3: [{ f:  840, pos: [-24, 7.4, 0.9], look: [-21.5, 7.3, -0.15], fov: 30 },
           { f: 1049, pos: [-24.25, 7.4, 0.85], look: [-21.5, 7.3, -0.15], fov: 28.5 }],

  turn_setup:  [{ f: 1050, pos: [-18.75, 7.9, 0.15], look: [-19.6, 6.95, 0], fov: 40 },
                { f: 1199, pos: [-19.0, 7.75, 0.08], look: [-19.6, 6.98, 0], fov: 38 }],
  turn_reveal: [{ f: 1200, pos: [-19.25, 7.6, 0.05], look: [-19.6, 6.98, 0], fov: 36, roll: -3 },
                { f: 1409, pos: [-19.36, 7.5, 0.04], look: [-19.6, 6.98, 0], fov: 33, roll: -4.5 }],

  payoff_impact: [{ f: 1410, pos: [-16.2, 7.5, 0.15], look: [-21.5, 7.3, 0], fov: 30 },
                  { f: 1649, pos: [-16.9, 7.48, 0.15], look: [-21.5, 7.3, 0], fov: 29 }],
  payoff_final:  [{ f: 1650, pos: [-15.5, 7.2, 5.6], look: [-11, 5.9, 0.5], fov: 42 },
                  { f: 1799, pos: [-10.6, 2.7, 6.4], look: [-5.6, 3.6, 0], fov: 42 }],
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
export const dofAt = (f) => ({ focus: dist(camAt(f).pos, HERO), cinf: 10 });

// ---------- world state ----------
export const worldAt = (f) => ({ collapse: 0, banner: 'fall', old: false });

// ---------- actors ----------
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const hero = (o = {}) => out.push(R(T, 'legion', { L: 'shield', expr: 'stern', seed: 3, blink: blinkAt(f, 3), ...o }, HERO));

  switch (S.id) {
    case 'hook_wide':    hero({ look: 0.3 }); break;
    case 'hook_close':   hero(); break;
    case 'setup_scene':  hero(); break;
    case 'setup_char':   hero({ expr: 'stubborn' }); break;
    case 'setup_stakes': hero({ expr: 'stubborn', look: 0.4 }); break;
    case 'rise_1':       hero({ expr: 'squint' }); break;
    case 'rise_2':       hero({ expr: 'stern' }); break;
    case 'rise_3':       hero({ expr: 'shock', look: 0.5 }); break;
    case 'turn_setup':   hero({ expr: 'neutral' }); break;
    case 'turn_reveal':  hero({ expr: 'shock' }); break;
    case 'payoff_impact': hero({ expr: 'stern' }); break;
    case 'payoff_final':  hero({ expr: 'grin', look: 0 }); break;
  }
  return out;
};

// ---------- 2D FX ----------
export const fxAt = (f, T) => [];
