import * as THREE from './lib/three.module.js';

/* =========================================================
   SIEGE OF ALESIA — 60 sec demo in Imperith style
   7 shots, 60 s, 30 fps = 1800 frames, 1920x1080
   Strategy: Lean on aerial views, timber palisades, massed formations,
   captions, grass fields — things code handles well. No character close-ups.
   ========================================================= */

const W = 1920, H = 1080, FPS = 30, TOTAL = 1800;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 6000);

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (seed) => { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- textures ---------- */
function canvasTex(w, h, drawFn, repeatU = 1, repeatV = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatU, repeatV);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const grassGroundTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4a6a2c'; g.fillRect(0, 0, w, h);
  const r = rng(33);
  for (let i = 0; i < 4000; i++) {
    const x = r() * w, y = r() * h;
    const c = r() > 0.5 ? '#3a5420' : '#6a8a3c';
    g.fillStyle = c; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
  }
}, 25, 25);

const woodTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#6a4a28'; g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let i = 0; i < 20; i++) {
    const x = r() * w;
    g.strokeStyle = `rgba(${50 + r() * 30},${30 + r() * 20},12,0.55)`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 20, h / 3, x + (r() - 0.5) * 20, h * 2 / 3, x + (r() - 0.5) * 20, h); g.stroke();
  }
});

// Roman shield — red with gold emblem (classic scutum style)
function romanShieldTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#8a1a10';
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.fill();
  // gold border
  g.strokeStyle = '#d4a848'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.stroke();
  // central emblem - eagle/thunderbolt simplified as gold starburst
  g.fillStyle = '#d4a848';
  g.beginPath(); g.arc(128, 192, 24, 0, 6.28); g.fill();
  g.fillStyle = '#8a1a10';
  g.beginPath(); g.arc(128, 192, 14, 0, 6.28); g.fill();
  // wings/rays
  g.strokeStyle = '#d4a848'; g.lineWidth = 6;
  for (let a = 0; a < 6; a++) {
    const ang = a * Math.PI / 3;
    g.beginPath();
    g.moveTo(128 + Math.cos(ang) * 30, 192 + Math.sin(ang) * 30);
    g.lineTo(128 + Math.cos(ang) * 70, 192 + Math.sin(ang) * 70);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Gaul shield — blue/green with diamond
function gaulShieldTex(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  const r = rng(seed);
  const palettes = [['#2a4e7a', '#d4a848'], ['#2a6a44', '#d4a848'], ['#5a2a24', '#d4a848']];
  const [bg, trim] = palettes[Math.floor(r() * 3)];
  g.fillStyle = bg;
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.fill();
  g.strokeStyle = trim; g.lineWidth = 8;
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.stroke();
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(128, 70); g.lineTo(200, 192); g.lineTo(128, 314); g.lineTo(56, 192); g.closePath(); g.stroke();
  g.fillStyle = trim;
  g.beginPath(); g.arc(128, 192, 20, 0, 6.28); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const romanShield = romanShieldTex();
const gaulShieldA = gaulShieldTex(11);
const gaulShieldB = gaulShieldTex(23);

/* ---------- materials ---------- */
const M = {
  grass: new THREE.MeshStandardMaterial({ map: grassGroundTex, roughness: 1.0 }),
  grassBlade: new THREE.MeshStandardMaterial({ color: 0x6a8a3c, roughness: 0.9, side: THREE.DoubleSide }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.9 }),
  woodLight: new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.8 }),
  thatch: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.95 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8a8370, roughness: 0.9 }),
  dirt: new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 1.0 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.45, metalness: 0.7 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x2a2822, roughness: 0.5, metalness: 0.6 }),
  romanRed: new THREE.MeshStandardMaterial({ color: 0x8a2018, roughness: 0.8 }),
  gaulBlue: new THREE.MeshStandardMaterial({ color: 0x2a3a6a, roughness: 0.8 }),
  gaulGreen: new THREE.MeshStandardMaterial({ color: 0x3a5a2a, roughness: 0.8 }),
  tunic: new THREE.MeshStandardMaterial({ color: 0x8a7050, roughness: 0.9 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95 }),
  skin: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 }),
  flame: null,
  smoke: null,
  romanShield: new THREE.MeshStandardMaterial({ map: romanShield, roughness: 0.7, side: THREE.DoubleSide }),
  gaulShieldA: new THREE.MeshStandardMaterial({ map: gaulShieldA, roughness: 0.7, side: THREE.DoubleSide }),
  gaulShieldB: new THREE.MeshStandardMaterial({ map: gaulShieldB, roughness: 0.7, side: THREE.DoubleSide }),
  arrow: new THREE.MeshBasicMaterial({ color: 0xe84020, fog: false, transparent: true, opacity: 0.9 }),
  overlay: null,  // set below for captions
};

const flameTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 90, 5, 64, 70, 60);
  grd.addColorStop(0, 'rgba(255,255,220,1)');
  grd.addColorStop(0.3, 'rgba(255,180,40,0.95)');
  grd.addColorStop(0.65, 'rgba(255,90,10,0.6)');
  grd.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
M.flame = new THREE.MeshBasicMaterial({ map: flameTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });

/* ---------- SKY — two modes: day and night ---------- */
const dayTex = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#5a8ccc');
  grd.addColorStop(0.45, '#aec8dc');
  grd.addColorStop(0.7, '#d4d6bc');
  grd.addColorStop(1, '#a8a09e');
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 1024);
  // scattered small cloud puffs — not big blobs
  const r = rng(11);
  g.fillStyle = 'rgba(248, 250, 252, 0.45)';
  for (let i = 0; i < 40; i++) {
    const x = r() * 2048, y = r() * 300 + 50;
    const sz = 20 + r() * 40;
    g.beginPath();
    g.ellipse(x, y, sz * 1.4, sz * 0.5, 0, 0, 6.28);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const nightTex = (() => {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 2048);
  grd.addColorStop(0, '#060a1c');
  grd.addColorStop(0.5, '#0e1636');
  grd.addColorStop(1, '#2a1832');
  g.fillStyle = grd; g.fillRect(0, 0, 4096, 2048);
  const r = rng(89);
  for (let i = 0; i < 5000; i++) {
    const x = r() * 4096, y = r() * 1200 + 20;
    const sz = r() > 0.995 ? 1.5 + r() : 0.3 + r() * 0.8;
    const bright = 180 + r() * 75;
    g.fillStyle = `rgba(${bright},${bright + 10},${bright + 20},${0.5 + r() * 0.5})`;
    g.beginPath(); g.arc(x, y, sz, 0, 6.28); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const skyMat = new THREE.MeshBasicMaterial({ map: dayTex, side: THREE.BackSide, fog: false });
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat);
scene.add(sky);

/* ---------- LIGHTING ---------- */
const hemi = new THREE.HemisphereLight(0xaac8e8, 0x3a3020, 0.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffeec0, 1.6);
sun.position.set(80, 150, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -400; sun.shadow.camera.right = 400;
sun.shadow.camera.top = 300; sun.shadow.camera.bottom = -300;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 800;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.05;
scene.add(sun);
scene.add(sun.target);
scene.fog = new THREE.Fog(0xdee8ec, 300, 2500);

/* ---------- TERRAIN ---------- */
// Big grass plain
const groundG = new THREE.PlaneGeometry(4000, 4000, 100, 100);
// gentle noise in Y
const posAttr = groundG.attributes.position;
const grNoise = rng(5);
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i), y = posAttr.getY(i);
  posAttr.setZ(i, Math.sin(x * 0.01) * 2 + Math.cos(y * 0.013) * 2);
}
groundG.computeVertexNormals();
const ground = new THREE.Mesh(groundG, M.grass);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* ---------- ALESIA HILL (central mesa) ---------- */
const ALESIA_CX = 0, ALESIA_CZ = 0;
const HILL_RADIUS = 100;
const HILL_H = 30;
// Hill as cylinder with flattened top
const hill = new THREE.Mesh(new THREE.CylinderGeometry(HILL_RADIUS * 0.85, HILL_RADIUS, HILL_H, 32), M.grass);
hill.position.set(ALESIA_CX, HILL_H / 2, ALESIA_CZ);
hill.receiveShadow = true;
hill.castShadow = true;
scene.add(hill);

/* ---------- VILLAGE on hill top ---------- */
const village = new THREE.Group();
village.position.set(ALESIA_CX, HILL_H, ALESIA_CZ);
scene.add(village);
{
  const r = rng(31);
  for (let i = 0; i < 20; i++) {
    const g = new THREE.Group();
    const a = r() * Math.PI * 2;
    const rr = r() * (HILL_RADIUS * 0.7);
    g.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    g.rotation.y = r() * Math.PI * 2;
    // hut body
    const hw = 6 + r() * 4, hd = 6 + r() * 4, hh = 3 + r() * 1.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), M.woodLight);
    body.position.y = hh / 2;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    // thatch roof (cone)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(hw, hd) * 0.7, 3.5, 6), M.thatch);
    roof.position.y = hh + 1.7;
    roof.castShadow = true;
    g.add(roof);
    village.add(g);
  }
}

/* ---------- TIMBER PALISADE builder ---------- */
// A palisade segment: row of pointed wooden stakes
function buildPalisade(centerX, centerZ, radius, segments = 120, towerEvery = 15) {
  const g = new THREE.Group();
  g.position.set(centerX, 0, centerZ);
  const stakeGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 6);
  const tipGeo = new THREE.ConeGeometry(0.55, 1.2, 6);
  // Stakes around the ring
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const stake = new THREE.Mesh(stakeGeo, M.wood);
    stake.position.set(x, 3, z);
    stake.castShadow = true;
    stake.receiveShadow = true;
    g.add(stake);
    const tip = new THREE.Mesh(tipGeo, M.wood);
    tip.position.set(x, 6.6, z);
    tip.castShadow = true;
    g.add(tip);
    // watchtower every N stakes
    if (i % towerEvery === 0) {
      const tw = buildTower();
      tw.position.set(x * 1.03, 0, z * 1.03);
      tw.rotation.y = a + Math.PI / 2;
      g.add(tw);
    }
  }
  return g;
}

function buildTower() {
  const g = new THREE.Group();
  // 4 corner posts
  const postGeo = new THREE.BoxGeometry(0.6, 10, 0.6);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = new THREE.Mesh(postGeo, M.wood);
    p.position.set(sx * 2.5, 5, sz * 2.5);
    p.castShadow = true;
    g.add(p);
  }
  // top platform
  const plat = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.6, 6.5), M.woodDark);
  plat.position.y = 10.3;
  plat.castShadow = plat.receiveShadow = true;
  g.add(plat);
  // small railing
  const railGeo = new THREE.BoxGeometry(6.5, 1.8, 0.4);
  for (let i = 0; i < 4; i++) {
    const rl = new THREE.Mesh(railGeo, M.woodDark);
    rl.position.y = 11.5;
    rl.position.set(0, 11.5, 3.1 * (i % 2 === 0 ? 1 : -1));
    if (i >= 2) { rl.rotation.y = Math.PI / 2; rl.position.set(3.1 * (i === 2 ? 1 : -1), 11.5, 0); }
    g.add(rl);
  }
  // thatch roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 3.5, 4), M.thatch);
  roof.position.y = 14.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);
  return g;
}

/* ---------- Instanced palisade: 1 draw call for N stakes ---------- */
function buildPalisadeInstanced(centerX, centerZ, radius, segments = 120, towerEvery = 15) {
  const g = new THREE.Group();
  g.position.set(centerX, 0, centerZ);
  // Combine stake and tip into one geometry (cylinder + cone stuck together)
  const stakeGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 6);
  stakeGeo.translate(0, 3, 0);
  const tipGeo = new THREE.ConeGeometry(0.55, 1.2, 6);
  tipGeo.translate(0, 6.6, 0);
  // Stakes instanced
  const stakeInst = new THREE.InstancedMesh(stakeGeo, M.wood, segments);
  const tipInst = new THREE.InstancedMesh(tipGeo, M.wood, segments);
  stakeInst.castShadow = true; stakeInst.receiveShadow = true;
  tipInst.castShadow = true;
  const mat = new THREE.Matrix4();
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    mat.makeTranslation(x, 0, z);
    stakeInst.setMatrixAt(i, mat);
    tipInst.setMatrixAt(i, mat);
  }
  g.add(stakeInst);
  g.add(tipInst);
  // Towers — small number of them so individual meshes OK
  for (let i = 0; i < segments; i += towerEvery) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const tw = buildTower();
    tw.position.set(x * 1.03, 0, z * 1.03);
    tw.rotation.y = a + Math.PI / 2;
    g.add(tw);
  }
  return g;
}

/* ---------- Inner + outer palisade rings ---------- */
const INNER_R = 150;
const OUTER_R = 230;
const innerPalisade = buildPalisadeInstanced(0, 0, INNER_R, 140, 20);
scene.add(innerPalisade);
const outerPalisade = buildPalisadeInstanced(0, 0, OUTER_R, 200, 25);
scene.add(outerPalisade);

/* ---------- INSTANCED GRASS tufts ---------- */
function makeTuftGeo() {
  const g = new THREE.BufferGeometry();
  const h = 2.4;
  const verts = [], idx = [], norms = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI;
    const dx = Math.cos(a) * 0.15, dz = Math.sin(a) * 0.15;
    const base = i * 3;
    verts.push(-0.1 - dx * 0.4, 0, -dz * 0.4);
    verts.push(0.1 - dx * 0.4, 0, dz * 0.4);
    verts.push(dx * 1.4, h + (i % 2) * 0.3, dz * 1.4);
    idx.push(base, base + 1, base + 2);
    for (let k = 0; k < 3; k++) norms.push(0, 1, 0);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  g.setIndex(idx);
  return g;
}
const grassGeo = makeTuftGeo();
const GRASS_COUNT = 12000;
const grassMesh = new THREE.InstancedMesh(grassGeo, M.grassBlade, GRASS_COUNT);
const grassMatrix = new THREE.Matrix4();
const grassColor = new THREE.Color();
{
  const rg = rng(55);
  for (let i = 0; i < GRASS_COUNT; i++) {
    // scatter around palisade radius 170-300, avoid Alesia hill
    const a = rg() * Math.PI * 2;
    const dist = 170 + rg() * 400;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    const scale = 0.8 + rg() * 1.6;
    const rot = rg() * Math.PI * 2;
    grassMatrix.makeRotationY(rot);
    grassMatrix.setPosition(x, 0.1, z);
    grassMatrix.scale(new THREE.Vector3(scale, scale * 1.2, scale));
    grassMesh.setMatrixAt(i, grassMatrix);
    grassColor.setHSL(0.26 + rg() * 0.06, 0.6 + rg() * 0.15, 0.3 + rg() * 0.1);
    grassMesh.setColorAt(i, grassColor);
  }
}
grassMesh.receiveShadow = true;
scene.add(grassMesh);

/* ---------- SOLDIER factory (low-poly, for FAR shots only) ---------- */
function makeSoldier(cloakMat, shieldMat, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 2.0, 8), M.pants);
  legs.position.y = 1.0; legs.castShadow = true;
  g.add(legs);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 1.6, 10), M.tunic);
  torso.position.y = 2.6; torso.castShadow = true; g.add(torso);
  // cloak
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.8), cloakMat);
  cloak.material = cloakMat.clone(); cloak.material.side = THREE.DoubleSide;
  cloak.position.set(0, 2.4, -0.5);
  cloak.castShadow = true;
  g.add(cloak);
  // head + helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), M.skin);
  head.position.y = 3.9; head.castShadow = true; g.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.bronze);
  helm.position.y = 4.0; helm.castShadow = true; g.add(helm);
  // shield
  const shieldGeo = new THREE.CircleGeometry(1, 24);
  shieldGeo.scale(1.0, 1.6, 1);
  const sh = new THREE.Mesh(shieldGeo, shieldMat);
  sh.position.set(0.3, 2.5, 0.65); sh.castShadow = true; g.add(sh);
  const shBack = new THREE.Mesh(shieldGeo, M.woodDark);
  shBack.position.set(0.3, 2.5, 0.62); shBack.rotation.y = Math.PI; g.add(shBack);
  // spear
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.5, 6), M.wood);
  spear.position.set(-0.55, 4.2, -0.1);
  spear.castShadow = true;
  g.add(spear);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 6), M.iron);
  tip.position.set(-0.55, 7.0, -0.1);
  g.add(tip);
  return g;
}

/* ---------- Gaul mass (OUTSIDE outer palisade) ---------- */
const gaulArmy = new THREE.Group();
scene.add(gaulArmy);
{
  const r = rng(101);
  // thick ring of Gauls outside outer palisade
  for (let i = 0; i < 90; i++) {
    const shieldMat = r() > 0.5 ? M.gaulShieldA : M.gaulShieldB;
    const cloakMat = r() > 0.5 ? M.gaulBlue : M.gaulGreen;
    const s = makeSoldier(cloakMat, shieldMat, i + 500);
    const a = r() * Math.PI * 2;
    const dist = OUTER_R + 20 + r() * 80;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    s.position.set(x, 0, z);
    // face toward Alesia center
    s.rotation.y = Math.atan2(-x, -z);
    s.userData.ring = { a, dist, baseRot: s.rotation.y };
    s.userData.stepPhase = r() * 6.28;
    gaulArmy.add(s);
  }
}

/* ---------- Roman legion (BETWEEN inner and outer palisade) ---------- */
const romanArmy = new THREE.Group();
scene.add(romanArmy);
{
  const r = rng(201);
  for (let i = 0; i < 70; i++) {
    const s = makeSoldier(M.romanRed, M.romanShield, i + 900);
    const a = r() * Math.PI * 2;
    const dist = INNER_R + 15 + r() * (OUTER_R - INNER_R - 30);
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    s.position.set(x, 0, z);
    s.rotation.y = Math.atan2(x, z);  // face outward toward attackers
    s.userData.stepPhase = r() * 6.28;
    romanArmy.add(s);
  }
}

/* ---------- Caption overlay (2D canvas texture on a plane facing camera) ---------- */
function makeCaption() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), mat);
  mesh.renderOrder = 10000;
  mesh.visible = false;
  return { mesh, canvas: c, tex };
}

const captionBox = makeCaption();
scene.add(captionBox.mesh);

function drawCaption(text, style = 'label') {
  const c = captionBox.canvas, g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  if (style === 'label') {
    // dark pill with white text
    g.fillStyle = 'rgba(18,22,30,0.85)';
    g.strokeStyle = '#d4a848'; g.lineWidth = 4;
    const pad = 36;
    g.beginPath();
    const w = Math.min(960, Math.max(400, text.length * 42 + pad * 2));
    const x0 = (1024 - w) / 2, y0 = 60;
    const h = 150;
    const rr = 20;
    g.moveTo(x0 + rr, y0);
    g.arcTo(x0 + w, y0, x0 + w, y0 + h, rr);
    g.arcTo(x0 + w, y0 + h, x0, y0 + h, rr);
    g.arcTo(x0, y0 + h, x0, y0, rr);
    g.arcTo(x0, y0, x0 + w, y0, rr);
    g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#f0e0a8';
    g.font = 'bold 72px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 512, 135);
  }
  captionBox.tex.needsUpdate = true;
}

/* ---------- RED ARROWS on tactical view (pointing inward from outside) ---------- */
const tacticalArrows = new THREE.Group();
tacticalArrows.visible = false;
scene.add(tacticalArrows);
{
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const g = new THREE.Group();
    // arrow body
    const bodyLen = 60;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 1, 6), M.arrow);
    body.position.set(0, 0, 0);
    g.add(body);
    // arrow head
    const head = new THREE.Mesh(new THREE.ConeGeometry(14, 20, 4), M.arrow);
    head.rotation.z = -Math.PI / 2;
    head.position.set(bodyLen / 2 + 10, 0, 0);
    g.add(head);
    // position on ground near outer palisade pointing inward
    const dist = OUTER_R + 40;
    g.position.set(Math.cos(a) * dist, 2, Math.sin(a) * dist);
    g.rotation.y = -a + Math.PI;  // point toward center
    tacticalArrows.add(g);
  }
}

/* ---------- Fires (torches around inner palisade at night) ---------- */
const torches = [];
{
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const g = new THREE.Group();
    const x = Math.cos(a) * (INNER_R + 3), z = Math.sin(a) * (INNER_R + 3);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), M.wood);
    pole.position.y = 1.5; g.add(pole);
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), M.flame.clone());
    flame.material.color.setHSL(0.08, 1, 0.6);
    flame.position.y = 4;
    g.add(flame);
    flame.userData.isFlame = true;
    const pl = new THREE.PointLight(0xffa860, 8, 30, 2);
    pl.position.y = 4;
    g.add(pl);
    g.position.set(x, 0, z);
    scene.add(g);
    torches.push(g);
  }
}

/* =========================================================
   TIMELINE / SHOTS — 60 seconds total
   ========================================================= */

const SHOTS = [
  // [t0, t1, name]
  { t0: 0, t1: 10, name: 'open' },        // night Gauls walking through grass
  { t0: 10, t1: 18, name: 'reveal' },     // aerial reveal of Alesia with caption
  { t0: 18, t1: 26, name: 'romans' },     // Roman formation on palisade
  { t0: 26, t1: 36, name: 'tactical' },   // Top-down with red arrows + caption
  { t0: 36, t1: 46, name: 'walls' },      // Along the wall at night
  { t0: 46, t1: 54, name: 'village' },    // Inside Alesia — DAY 30 caption
  { t0: 54, t1: 60, name: 'final' },      // High pullback
];
function shotAt(f) {
  const t = f / FPS;
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return { ...s, local: (t - s.t0) / (s.t1 - s.t0), time: t };
  const s = SHOTS[SHOTS.length - 1]; return { ...s, local: 1, time: s.t1 };
}

function updateMarch(group, f, mode = 'idle') {
  group.children.forEach((m, i) => {
    const phase = m.userData.stepPhase || 0;
    if (mode === 'march') {
      // step bob + slight forward sway
      m.position.y = Math.abs(Math.sin(f * 0.25 + phase)) * 0.15;
      m.rotation.z = Math.sin(f * 0.12 + phase) * 0.04;
    } else {
      m.position.y = Math.abs(Math.sin(f * 0.1 + phase)) * 0.05;
      m.rotation.z = Math.sin(f * 0.07 + phase) * 0.02;
    }
  });
}

function updateGaulAdvance(f, progress) {
  // Gauls advance inward: reduce dist toward OUTER_R over progress 0..1
  gaulArmy.children.forEach((s, i) => {
    const ud = s.userData.ring;
    const phase = s.userData.stepPhase || 0;
    const startDist = ud.dist;
    const curDist = startDist - progress * 40;
    s.position.x = Math.cos(ud.a) * curDist;
    s.position.z = Math.sin(ud.a) * curDist;
    s.position.y = Math.abs(Math.sin(f * 0.3 + phase)) * 0.15;
    s.rotation.z = Math.sin(f * 0.15 + phase) * 0.04;
  });
}

function animateTorches(f) {
  torches.forEach((t, i) => {
    const fl = t.children.find(c => c.userData.isFlame);
    if (fl) fl.material.opacity = 0.85 + Math.sin(f * 0.3 + i) * 0.15;
    const pl = t.children.find(c => c.isPointLight);
    if (pl) pl.intensity = 7 + Math.sin(f * 0.4 + i * 1.7) * 2;
    // billboard flame toward camera
    if (fl) fl.lookAt(camera.position);
  });
}

function animateArrows(f, visible) {
  tacticalArrows.visible = visible;
  if (!visible) return;
  // pulsing in/out motion toward center
  tacticalArrows.children.forEach((arrow, i) => {
    const pulse = (Math.sin(f * 0.08 + i * 0.5) + 1) * 0.5;
    arrow.scale.x = 1;
    arrow.scale.y = 1;
    arrow.scale.z = 1;
    arrow.children.forEach(c => c.material.opacity = 0.6 + pulse * 0.4);
  });
}

function placeCaption(text) {
  if (!text) { captionBox.mesh.visible = false; return; }
  drawCaption(text);
  captionBox.mesh.visible = true;
  // keep caption in front of camera
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const fwd = camera.position.clone().add(dir.multiplyScalar(5));
  captionBox.mesh.position.copy(fwd);
  // aim at camera
  captionBox.mesh.quaternion.copy(camera.quaternion);
  // scale with distance to be same pixel size
  const sc = 4;
  captionBox.mesh.scale.set(sc, sc, sc);
  // move caption to lower-center or upper-center
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(camera.quaternion);
  captionBox.mesh.position.add(down.multiplyScalar(1.3));
}

function shotState(f) {
  const S = shotAt(f);
  const t = S.local;

  let camPos = V3(0, 50, 300), camLook = V3(0, 20, 0), fov = 42;
  let sunPos = V3(80, 150, 60);
  let sunInt = 1.6, sunColor = 0xffeec0;
  let hemiSky = 0xaac8e8, hemiGround = 0x3a3020, hemiInt = 0.8;
  let fogN = 300, fogF = 2500, fogCol = 0xdee8ec;
  let isDay = true;
  let caption = null;
  let gaulProgress = 0;
  let arrowsOn = false;
  let marchMode = 'idle';

  if (S.name === 'open') {
    // Night Gauls walking through grass toward Alesia on horizon
    isDay = false;
    hemiInt = 0.55; hemiSky = 0x4a5e8c; hemiGround = 0x1a2030;
    sunInt = 0.6; sunColor = 0x8098c8;  // moonlight from camera side
    fogCol = 0x1a2438; fogN = 150; fogF = 1000;
    // camera behind Gauls, moonlight silhouettes them against sky
    const p0 = V3(0, 10, 360), p1 = V3(0, 14, 310);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 10, 100);
    fov = 42;
    gaulProgress = 0.0 + t * 0.15;
    marchMode = 'march';
    if (t > 0.2) caption = "MIDNIGHT — 52 BC";
  }
  else if (S.name === 'reveal') {
    // Aerial pullback revealing the whole circular fortification
    isDay = true;
    hemiInt = 0.85;
    const p0 = V3(0, 60, 340), p1 = V3(0, 450, 500);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 20, 0);
    fov = lerp(38, 55, smoothstep(0, 1, t));
    gaulProgress = 0.1;
    if (t > 0.3) caption = "ALESIA";
  }
  else if (S.name === 'romans') {
    // Tracking along Roman formation inside between the two rings
    isDay = true;
    sunPos = V3(-50, 150, 100);
    const ang0 = Math.PI * 0.3, ang1 = Math.PI * 0.55;
    const ang = lerp(ang0, ang1, smoothstep(0, 1, t));
    const rad = INNER_R + 40;
    camPos = V3(Math.cos(ang) * rad, 15, Math.sin(ang) * rad);
    camLook = V3(Math.cos(ang + 0.5) * (rad - 20), 10, Math.sin(ang + 0.5) * (rad - 20));
    fov = 40;
    gaulProgress = 0.15;
    marchMode = 'march';
    if (t > 0.2) caption = "80,000 ROMANS";
  }
  else if (S.name === 'tactical') {
    // High top-down with red arrows — the tactical overlay shot
    isDay = true;
    hemiInt = 0.95;
    const ang = lerp(Math.PI * 0.2, Math.PI * 0.45, smoothstep(0, 1, t));
    camPos = V3(Math.cos(ang) * 80, 500, Math.sin(ang) * 80);
    camLook = V3(0, 0, 0);
    fov = 48;
    arrowsOn = true;
    gaulProgress = 0.3;
    caption = "250,000 GAULS OUTSIDE";
  }
  else if (S.name === 'walls') {
    // Night along the palisade — Gauls attacking
    isDay = false;
    hemiInt = 0.35; hemiSky = 0x2a3a5a; hemiGround = 0x0a1020;
    sunInt = 0.25; sunColor = 0x8098c8;
    fogCol = 0x0a1428; fogN = 120; fogF = 900;
    // camera along the outer palisade, side tracking
    const ang = lerp(Math.PI * 0.1, Math.PI * 0.4, t);
    camPos = V3(Math.cos(ang) * (OUTER_R + 60), 20, Math.sin(ang) * (OUTER_R + 60));
    camLook = V3(Math.cos(ang + 0.15) * OUTER_R, 15, Math.sin(ang + 0.15) * OUTER_R);
    fov = 44;
    gaulProgress = 0.4 + t * 0.4;
    marchMode = 'march';
    if (t > 0.15) caption = "THE WALL HOLDS";
  }
  else if (S.name === 'village') {
    // Inside Alesia on the hill — day with smoke rising
    isDay = true;
    hemiInt = 0.7;
    sunPos = V3(60, 100, 30);
    sunColor = 0xffd0a0;  // warmer
    fogCol = 0xcfc0a4; fogN = 100; fogF = 800;
    const p0 = V3(-40, 50, 60), p1 = V3(0, 48, 20);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camPos.y += HILL_H;
    camLook = V3(0, HILL_H + 5, 0);
    fov = 42;
    gaulProgress = 0.9;
    if (t > 0.2) caption = "DAY 30 — THE GRAIN IS GONE";
  }
  else if (S.name === 'final') {
    // Dawn high-oblique revealing the complete two-ring siege
    isDay = true;
    hemiInt = 0.85; hemiSky = 0xbed0e0;
    sunPos = V3(-200, 130, -150);
    sunColor = 0xffc088;
    fogCol = 0xdcc8a8; fogN = 300; fogF = 2400;
    // less extreme pullback, more oblique angle
    const p0 = V3(100, 160, 380), p1 = V3(200, 340, 450);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 15, 0);
    fov = lerp(48, 55, smoothstep(0, 1, t));
    gaulProgress = 1.0;
  }

  return { camPos, camLook, fov, sunPos, sunColor, sunInt, hemiSky, hemiGround, hemiInt,
           fogN, fogF, fogCol, isDay, caption, gaulProgress, arrowsOn, marchMode };
}

window.renderFrame = (f) => {
  const S = shotState(f);
  camera.position.copy(S.camPos);
  camera.lookAt(S.camLook);
  camera.fov = S.fov;
  camera.updateProjectionMatrix();

  // sky mode
  skyMat.map = S.isDay ? dayTex : nightTex;
  skyMat.needsUpdate = true;

  sun.position.copy(S.sunPos);
  sun.target.position.copy(S.camLook);
  sun.intensity = S.sunInt;
  sun.color.setHex(S.sunColor);
  hemi.color.setHex(S.hemiSky);
  hemi.groundColor.setHex(S.hemiGround);
  hemi.intensity = S.hemiInt;
  scene.fog.color.setHex(S.fogCol);
  scene.fog.near = S.fogN;
  scene.fog.far = S.fogF;

  updateGaulAdvance(f, S.gaulProgress);
  updateMarch(romanArmy, f, S.marchMode);
  animateTorches(f);
  animateArrows(f, S.arrowsOn);
  placeCaption(S.caption);

  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  return true;
};

window.TOTAL = TOTAL;
window.FPS = FPS;
window.ready = true;
console.log('Alesia demo ready. Gauls:', gaulArmy.children.length, 'Romans:', romanArmy.children.length);
