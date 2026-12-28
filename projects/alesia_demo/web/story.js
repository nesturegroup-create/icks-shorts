import * as THREE from './lib/three.module.js';

/*
  ALESIA 10-SEC DEMO
  Characters: billboard sprites from Gemini-generated character sheets
  (image_1 = side walking, image_4 = side idle, image_5 = running attack, image_6 = back)
  Background: procedural grass + palisade + hill matching Imperith style
  3 shots over 10 sec = 300 frames @ 30 fps, 1920x1080
*/

const W = 1920, H = 1080, FPS = 30, TOTAL = 300;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 4000);

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (seed) => { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- SKY ---------- */
const skyTex = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#6a9ad8');
  grd.addColorStop(0.5, '#b8d2e8');
  grd.addColorStop(0.75, '#d8d8c8');
  grd.addColorStop(1, '#a8a09e');
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 1024);
  const r = rng(11);
  g.fillStyle = 'rgba(248, 250, 252, 0.55)';
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.ellipse(r() * 2048, r() * 300 + 40, 30 + r() * 60, 15 + r() * 25, 0, 0, 6.28);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat);
scene.add(sky);

/* ---------- LIGHTING ---------- */
scene.add(new THREE.HemisphereLight(0xaac8e8, 0x3a3020, 0.9));
const sun = new THREE.DirectionalLight(0xffeec0, 1.9);
sun.position.set(80, 150, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -400; sun.shadow.camera.right = 400;
sun.shadow.camera.top = 300; sun.shadow.camera.bottom = -300;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 800;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog(0xdee8ec, 350, 2500);

/* ---------- MATERIALS ---------- */
const grassTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5a7a30'; g.fillRect(0, 0, 256, 256);
  const r = rng(33);
  for (let i = 0; i < 4000; i++) {
    const x = r() * 256, y = r() * 256;
    g.fillStyle = r() > 0.5 ? '#4a6420' : '#7a9a40';
    g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 30); t.anisotropy = 8;
  return t;
})();
const M = {
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1.0 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.85 }),
  thatch: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.95 }),
};

/* ---------- GROUND (gentle undulation) ---------- */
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
hill.position.set(0, HILL_H / 2, 0);
hill.receiveShadow = true; hill.castShadow = true;
scene.add(hill);

// Village huts on top
{
  const r = rng(31);
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const a = r() * Math.PI * 2, rr = r() * (HILL_R * 0.6);
    g.position.set(Math.cos(a) * rr, HILL_H, Math.sin(a) * rr);
    const hw = 5 + r() * 3, hd = 5 + r() * 3, hh = 3 + r();
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), M.wood);
    body.position.y = hh / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(hw, hd) * 0.7, 3, 6), M.thatch);
    roof.position.y = hh + 1.5; roof.castShadow = true; g.add(roof);
    scene.add(g);
  }
}

/* ---------- INSTANCED PALISADE RINGS ---------- */
function buildPalisade(radius, segments = 120, towerEvery = 15) {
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
  // Towers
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

/* ---------- CHARACTER SPRITES (from Gemini sheets) ---------- */
const texLoader = new THREE.TextureLoader();
const CHAR_SIDE_WALK = texLoader.load('./image_1.png');  // side walking
const CHAR_SIDE_IDLE = texLoader.load('./image_4.png');  // side idle
const CHAR_RUNNING   = texLoader.load('./image_5.png');  // running attack (hero pose)
const CHAR_BACK      = texLoader.load('./image_6.png');  // back view
[CHAR_SIDE_WALK, CHAR_SIDE_IDLE, CHAR_RUNNING, CHAR_BACK].forEach(t => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
});

function makeCharSprite(tex, scale = 1, color = 0xffffff) {
  // 2D plane geometry, will billboard to camera each frame
  const geo = new THREE.PlaneGeometry(6, 8);  // tall rectangle
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 1.0,
    color: color
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;  // casts shadow (alpha-tested)
  return mesh;
}

// Gaul army advancing from outside
const gaulArmy = [];
{
  const r = rng(101);
  // formation of walking Gauls facing west (from east)
  for (let i = 0; i < 16; i++) {
    // Choose pose: most walking, some running
    const useRun = r() > 0.75;
    const tex = useRun ? CHAR_RUNNING : CHAR_SIDE_WALK;
    const scale = 1.7 + r() * 0.35;
    const s = makeCharSprite(tex, scale);
    // position: outside outer palisade, roughly east side arranged in a line
    const x = 280 + r() * 60;
    const z = -80 + i * 10 + (r() - 0.5) * 6;
    s.position.set(x, 4 * scale / 2, z);
    s.userData.baseX = x;
    s.userData.baseZ = z;
    s.userData.phase = r() * 6.28;
    s.userData.scale = scale;
    s.userData.speed = 10 + r() * 4;  // units/sec march speed
    s.userData.flipTime = r() * 1.5;  // phase for pose swap
    gaulArmy.push(s);
    scene.add(s);
  }
}

// Hero running Gaul (front-center for close-up shot)
const heroGaul = makeCharSprite(CHAR_RUNNING, 2.8);
heroGaul.position.set(260, 11, 0);
scene.add(heroGaul);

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

/* ---------- TIMELINE: 10 sec = 300 frames, 3 shots ---------- */
const SHOTS = [
  { t0: 0,   t1: 4, name: 'march' },     // side wide of Gaul formation marching
  { t0: 4,   t1: 7, name: 'hero' },      // close-up of running hero attacking
  { t0: 7,   t1: 10, name: 'aerial' },   // pullback aerial of Alesia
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
  let caption = null;

  if (S.name === 'march') {
    // Side tracking shot along the Gaul formation (SKILL: "Film battle lines from the side")
    const camZ = -20 + t * 20;
    camPos = V3(380, 8, camZ);  // off to the east side, low angle
    camLook = V3(260, 6, camZ + 10);
    fov = 36;
    if (t > 0.3) caption = "52 BC";
  }
  else if (S.name === 'hero') {
    // Close-up of the running hero — low angle, pulling slightly back as he charges
    const camX = 220 - t * 15;  // pulling back as hero charges
    camPos = V3(camX, 10, 30);
    camLook = V3(260, 10, 0);
    fov = 40;
    if (t > 0.2) caption = "GAULS ATTACK";
  }
  else if (S.name === 'aerial') {
    // Dramatic pullback to aerial view of circular Alesia
    const p0 = V3(100, 30, 300), p1 = V3(200, 320, 500);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(0, 10, 0);
    fov = lerp(42, 55, smoothstep(0, 1, t));
    if (t > 0.3) caption = "ALESIA";
  }

  return { camPos, camLook, fov, caption };
}

window.renderFrame = (f) => {
  const S = shotState(f);
  camera.position.copy(S.camPos);
  camera.lookAt(S.camLook);
  camera.fov = S.fov;
  camera.updateProjectionMatrix();

  // Update soldier positions (march forward over time)
  const timeSec = f / FPS;
  gaulArmy.forEach((s) => {
    // advance westward (reducing x toward palisade)
    const advanced = timeSec * s.userData.speed;
    s.position.x = s.userData.baseX - advanced;
    // bob to simulate walking
    s.position.y = 4 * s.userData.scale / 2 + Math.abs(Math.sin(timeSec * 6 + s.userData.phase)) * 0.4;
    // billboard to camera
    s.lookAt(camera.position.x, s.position.y, camera.position.z);
    // Ensure upright (remove pitch)
    s.rotation.x = 0;
    s.rotation.z = 0;
  });

  // Hero sprite billboards to camera
  heroGaul.position.y = 11 + Math.abs(Math.sin(timeSec * 8)) * 0.5;
  heroGaul.lookAt(camera.position.x, heroGaul.position.y, camera.position.z);
  heroGaul.rotation.x = 0; heroGaul.rotation.z = 0;
  // slight forward march of hero
  heroGaul.position.x = 260 - (timeSec - 4) * 8;

  placeCaption(S.caption);
  sky.position.copy(camera.position);

  renderer.render(scene, camera);
};

window.TOTAL = TOTAL;
window.FPS = FPS;
window.ready = true;
console.log('Alesia 10s demo: sprites loaded, soldiers:', gaulArmy.length);
