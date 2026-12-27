import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone as skelClone } from './lib/SkeletonUtils.js';

/* Alesia 30-sec demo with REAL humanoid soldiers (SKILL.md section 8 — not cylinders) */

const W = 1920, H = 1080, FPS = 30, TOTAL = 900;  // 30 seconds @ 30fps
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

/* ---------- SKY ---------- */
const dayTex = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#5a8ccc');
  grd.addColorStop(0.45, '#aec8dc');
  grd.addColorStop(0.7, '#d4d6bc');
  grd.addColorStop(1, '#a8a09e');
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 1024);
  const r = rng(11);
  g.fillStyle = 'rgba(248, 250, 252, 0.45)';
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.ellipse(r() * 2048, r() * 300 + 50, 30 + r() * 50, 15 + r() * 25, 0, 0, 6.28);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const nightTex = (() => {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 2048);
  grd.addColorStop(0, '#060a1c'); grd.addColorStop(0.5, '#0e1636'); grd.addColorStop(1, '#2a1832');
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
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog(0xdee8ec, 300, 2500);

/* ---------- MATERIALS ---------- */
const grassTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4a6a2c'; g.fillRect(0, 0, 256, 256);
  const r = rng(33);
  for (let i = 0; i < 4000; i++) {
    const x = r() * 256, y = r() * 256;
    g.fillStyle = r() > 0.5 ? '#3a5420' : '#6a8a3c';
    g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(25, 25); t.anisotropy = 8;
  return t;
})();
const M = {
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1.0 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: 0.85 }),
  thatch: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.95 }),
  romanRed: new THREE.MeshStandardMaterial({ color: 0x9a2018, roughness: 0.8 }),
  gaulBlue: new THREE.MeshStandardMaterial({ color: 0x2a3a6a, roughness: 0.8 }),
  arrow: new THREE.MeshBasicMaterial({ color: 0xe84020, fog: false, transparent: true, opacity: 0.9 }),
};

/* ---------- GROUND ---------- */
const groundG = new THREE.PlaneGeometry(4000, 4000, 100, 100);
const posAttr = groundG.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i), y = posAttr.getY(i);
  posAttr.setZ(i, Math.sin(x * 0.01) * 2 + Math.cos(y * 0.013) * 2);
}
groundG.computeVertexNormals();
const ground = new THREE.Mesh(groundG, M.grass);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* ---------- ALESIA HILL ---------- */
const HILL_R = 100, HILL_H = 30;
const hill = new THREE.Mesh(new THREE.CylinderGeometry(HILL_R * 0.85, HILL_R, HILL_H, 32), M.grass);
hill.position.set(0, HILL_H / 2, 0); hill.receiveShadow = true; hill.castShadow = true;
scene.add(hill);

// Huts
{
  const r = rng(31);
  for (let i = 0; i < 15; i++) {
    const g = new THREE.Group();
    const a = r() * Math.PI * 2, rr = r() * (HILL_R * 0.65);
    g.position.set(Math.cos(a) * rr, HILL_H, Math.sin(a) * rr);
    const hw = 5 + r() * 3, hd = 5 + r() * 3, hh = 3 + r();
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), M.wood);
    body.position.y = hh / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(hw, hd) * 0.7, 3, 6), M.thatch);
    roof.position.y = hh + 1.5; roof.castShadow = true; g.add(roof);
    scene.add(g);
  }
}

/* ---------- PALISADE (instanced) ---------- */
function buildPalisade(radius, segments, towerEvery) {
  const g = new THREE.Group();
  const stakeGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 6);
  stakeGeo.translate(0, 3, 0);
  const tipGeo = new THREE.ConeGeometry(0.55, 1.2, 6);
  tipGeo.translate(0, 6.6, 0);
  const stakeInst = new THREE.InstancedMesh(stakeGeo, M.wood, segments);
  const tipInst = new THREE.InstancedMesh(tipGeo, M.wood, segments);
  stakeInst.castShadow = stakeInst.receiveShadow = true;
  tipInst.castShadow = true;
  const mat = new THREE.Matrix4();
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    mat.makeTranslation(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    stakeInst.setMatrixAt(i, mat); tipInst.setMatrixAt(i, mat);
  }
  g.add(stakeInst); g.add(tipInst);
  for (let i = 0; i < segments; i += towerEvery) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    const tw = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.6, 10, 0.6);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(postGeo, M.wood); p.position.set(sx * 2.5, 5, sz * 2.5); p.castShadow = true; tw.add(p);
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.6, 6.5), M.wood);
    plat.position.y = 10.3; plat.castShadow = plat.receiveShadow = true; tw.add(plat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 3.5, 4), M.thatch);
    roof.position.y = 14.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; tw.add(roof);
    tw.position.set(x * 1.03, 0, z * 1.03); tw.rotation.y = a + Math.PI / 2;
    g.add(tw);
  }
  return g;
}

const INNER_R = 150, OUTER_R = 230;
scene.add(buildPalisade(INNER_R, 140, 20));
scene.add(buildPalisade(OUTER_R, 200, 25));

/* ---------- Red attack arrows (tactical overlay) ---------- */
const tacticalArrows = new THREE.Group();
tacticalArrows.visible = false;
scene.add(tacticalArrows);
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 6), M.arrow);
  g.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(14, 20, 4), M.arrow);
  head.rotation.z = -Math.PI / 2; head.position.set(40, 0, 0); g.add(head);
  const dist = OUTER_R + 40;
  g.position.set(Math.cos(a) * dist, 2, Math.sin(a) * dist);
  g.rotation.y = -a + Math.PI;
  tacticalArrows.add(g);
}

/* ---------- Caption overlay ---------- */
function makeCaption() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), mat);
  mesh.renderOrder = 10000; mesh.visible = false;
  return { mesh, canvas: c, tex };
}
const captionBox = makeCaption();
scene.add(captionBox.mesh);
function drawCaption(text) {
  const c = captionBox.canvas, g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = 'rgba(18,22,30,0.88)';
  g.strokeStyle = '#d4a848'; g.lineWidth = 4;
  const pad = 36;
  const w = Math.min(960, Math.max(400, text.length * 42 + pad * 2));
  const x0 = (1024 - w) / 2, y0 = 60, h = 150, rr = 20;
  g.beginPath();
  g.moveTo(x0 + rr, y0);
  g.arcTo(x0 + w, y0, x0 + w, y0 + h, rr);
  g.arcTo(x0 + w, y0 + h, x0, y0 + h, rr);
  g.arcTo(x0, y0 + h, x0, y0, rr);
  g.arcTo(x0, y0, x0 + w, y0, rr);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f0e0a8';
  g.font = 'bold 72px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 135);
  captionBox.tex.needsUpdate = true;
}
function placeCaption(text) {
  if (!text) { captionBox.mesh.visible = false; return; }
  drawCaption(text);
  captionBox.mesh.visible = true;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const fwd = camera.position.clone().add(dir.multiplyScalar(5));
  captionBox.mesh.position.copy(fwd);
  captionBox.mesh.quaternion.copy(camera.quaternion);
  captionBox.mesh.scale.set(4, 4, 4);
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(camera.quaternion);
  captionBox.mesh.position.add(down.multiplyScalar(1.3));
}

/* ---------- Load Soldier.glb and build crowds ---------- */
let baseSoldier = null;
let walkClip = null, idleClip = null, runClip = null;
const soldiers = [];  // { mesh, mixer, action, baseRot, basePos, type }
const SOLDIER_SCALE = 2.0;

const loader = new GLTFLoader();
loader.load('./soldier.glb', (gltf) => {
  console.log('GLB loaded. Anims:', gltf.animations.map(a => a.name).join(','));
  baseSoldier = gltf.scene;
  walkClip = gltf.animations.find(a => /walk/i.test(a.name));
  idleClip = gltf.animations.find(a => /idle/i.test(a.name));
  runClip = gltf.animations.find(a => /run/i.test(a.name));

  // Darken the body texture to something more "generic" so we don't read as modern military
  baseSoldier.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
    }
  });

  // Place Gaul mass OUTSIDE outer palisade (facing inward toward center)
  const r = rng(101);
  const GAUL_COUNT = 24;
  for (let i = 0; i < GAUL_COUNT; i++) {
    const inst = skelClone(baseSoldier);
    // tint toward blue (Gaul)
    inst.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        if (m.color) m.color.setHSL(0.6 + r() * 0.1, 0.35, 0.3);  // blue-ish
        o.material = m;
      }
    });
    const a = (i / GAUL_COUNT) * Math.PI * 2 + (r() - 0.5) * 0.2;
    const dist = OUTER_R + 15 + r() * 40;
    inst.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    inst.scale.setScalar(SOLDIER_SCALE);
    // face inward toward center
    inst.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    inst.userData.ringA = a;
    inst.userData.ringDist = dist;
    const mixer = new THREE.AnimationMixer(inst);
    const action = mixer.clipAction(walkClip);
    action.play();
    action.timeScale = 1.0;
    soldiers.push({ mesh: inst, mixer, action, offset: r() * walkClip.duration, type: 'gaul', baseA: a, baseDist: dist });
    scene.add(inst);
  }

  // Place Roman garrison BETWEEN inner and outer palisade
  const ROMAN_COUNT = 18;
  for (let i = 0; i < ROMAN_COUNT; i++) {
    const inst = skelClone(baseSoldier);
    inst.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        if (m.color) m.color.setHSL(0.02, 0.45, 0.35);  // red
        o.material = m;
      }
    });
    const a = (i / ROMAN_COUNT) * Math.PI * 2;
    const dist = INNER_R + 20 + r() * 30;
    inst.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    inst.scale.setScalar(SOLDIER_SCALE);
    inst.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));  // face outward
    const mixer = new THREE.AnimationMixer(inst);
    const action = mixer.clipAction(idleClip || walkClip);
    action.play();
    soldiers.push({ mesh: inst, mixer, action, offset: r() * (idleClip || walkClip).duration, type: 'roman', baseA: a, baseDist: dist });
    scene.add(inst);
  }

  console.log('Soldiers placed:', soldiers.length);
  window.ready = true;
}, undefined, (err) => {
  console.log('GLB load err:', err);
  window.err = String(err);
});

/* ---------- Shots over 30 seconds ---------- */
const SHOTS = [
  { t0: 0, t1: 6, name: 'open' },      // night, wide of Gauls walking to palisade
  { t0: 6, t1: 12, name: 'reveal' },   // aerial reveal — day
  { t0: 12, t1: 18, name: 'ground' },  // ground-level inside palisade
  { t0: 18, t1: 24, name: 'tactical' },// top-down with arrows + caption
  { t0: 24, t1: 30, name: 'final' },   // high pullback dawn
];
function shotAt(f) {
  const t = f / FPS;
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return { ...s, local: (t - s.t0) / (s.t1 - s.t0), time: t };
  const s = SHOTS[SHOTS.length - 1]; return { ...s, local: 1, time: s.t1 };
}

function shotState(f) {
  const S = shotAt(f);
  const t = S.local;
  let camPos = V3(0, 50, 300), camLook = V3(0, 20, 0), fov = 42;
  let isDay = true, caption = null, arrowsOn = false;
  let hemiSky = 0xaac8e8, hemiGround = 0x3a3020, hemiInt = 0.8;
  let sunColor = 0xffeec0, sunInt = 1.6;
  let fogN = 300, fogF = 2500, fogCol = 0xdee8ec;
  let sunPos = V3(80, 150, 60);

  if (S.name === 'open') {
    // Night — camera low behind/beside the Gaul mass walking toward palisade
    isDay = false;
    hemiInt = 0.55; hemiSky = 0x4a5e8c; hemiGround = 0x1a2030;
    sunInt = 0.6; sunColor = 0x8098c8;
    fogCol = 0x1a2438; fogN = 100; fogF = 900;
    // Side-tracking camera — SKILL rule: "Film battle lines from the side"
    const ang = lerp(Math.PI * 1.2, Math.PI * 1.4, smoothstep(0, 1, t));
    camPos = V3(Math.cos(ang) * 320, 8, Math.sin(ang) * 320);
    camLook = V3(Math.cos(ang + 0.3) * OUTER_R, 5, Math.sin(ang + 0.3) * OUTER_R);
    fov = 42;
    if (t > 0.3) caption = "MIDNIGHT — 52 BC";
  }
  else if (S.name === 'reveal') {
    // Aerial pullback revealing the whole thing
    isDay = true; hemiInt = 0.85;
    const p0 = V3(0, 60, 340), p1 = V3(100, 350, 450);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 15, 0);
    fov = lerp(40, 55, smoothstep(0, 1, t));
    if (t > 0.3) caption = "ALESIA — 52 BC";
  }
  else if (S.name === 'ground') {
    // Side tracking along Roman garrison
    isDay = true; hemiInt = 0.85;
    const ang0 = Math.PI * 0.4, ang1 = Math.PI * 0.55;
    const ang = lerp(ang0, ang1, smoothstep(0, 1, t));
    const rad = INNER_R + 30;
    camPos = V3(Math.cos(ang) * rad, 10, Math.sin(ang) * rad);
    camLook = V3(Math.cos(ang + 0.3) * (rad - 10), 8, Math.sin(ang + 0.3) * (rad - 10));
    fov = 38;
    if (t > 0.2) caption = "80,000 ROMANS";
  }
  else if (S.name === 'tactical') {
    // Top-down with arrows
    isDay = true; hemiInt = 0.95;
    const ang = lerp(Math.PI * 0.2, Math.PI * 0.4, smoothstep(0, 1, t));
    camPos = V3(Math.cos(ang) * 80, 500, Math.sin(ang) * 80);
    camLook = V3(0, 0, 0);
    fov = 50;
    arrowsOn = true;
    caption = "250,000 GAULS OUTSIDE";
  }
  else if (S.name === 'final') {
    // Dawn high-oblique
    isDay = true; hemiInt = 0.85;
    sunPos = V3(-200, 130, -150); sunColor = 0xffc088;
    fogCol = 0xdcc8a8; fogN = 300; fogF = 2400;
    const p0 = V3(100, 160, 380), p1 = V3(250, 340, 450);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 15, 0);
    fov = lerp(48, 55, smoothstep(0, 1, t));
  }

  return { camPos, camLook, fov, isDay, caption, arrowsOn, hemiSky, hemiGround, hemiInt, sunColor, sunInt, fogN, fogF, fogCol, sunPos };
}

window.renderFrame = (f) => {
  if (!baseSoldier) return;  // not loaded yet
  const S = shotState(f);
  camera.position.copy(S.camPos);
  camera.lookAt(S.camLook);
  camera.fov = S.fov;
  camera.updateProjectionMatrix();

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

  // drive animations deterministically from f
  const timeSec = f / FPS;
  soldiers.forEach((s) => {
    // setTime is on mixer — advances to absolute time with offset per soldier
    s.mixer.setTime(timeSec + s.offset);
    // Gauls advance inward slightly over 30 sec
    if (s.type === 'gaul') {
      const advance = Math.min(timeSec / 30, 1) * 25;  // walk 25 units inward
      const newDist = s.baseDist - advance;
      s.mesh.position.x = Math.cos(s.baseA) * newDist;
      s.mesh.position.z = Math.sin(s.baseA) * newDist;
    }
  });

  tacticalArrows.visible = S.arrowsOn;
  placeCaption(S.caption);
  sky.position.copy(camera.position);

  renderer.render(scene, camera);
};

window.TOTAL = TOTAL;
window.FPS = FPS;
console.log('Alesia story.js loaded, waiting for GLB...');
