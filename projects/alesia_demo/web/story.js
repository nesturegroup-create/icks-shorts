/*
  ALESIA 10-SEC CINEMATIC CLIP
  Built using the three.js Cinematic Skill for Agents pattern (michaelheina):
    - Shots as { name, dur, fov, dof, cam(u, ctx) } with u = 0..1 in-shot
    - Everything = pure function of trailer time (seekable, deterministic)
    - Film-lens post chain: RenderPass -> UnrealBloom -> Film -> Output
    - Golden-hour sun with transmittance-derived colour
    - 21:9 picture inside 16:9 stage (for shorts we use full 16:9)
  Characters: Gemini-generated Gaul warrior sheets as billboard sprites
  Scene: timber palisade + Alesia hill + grass field
*/
import * as THREE from './lib/three.module.js';
import { EffectComposer } from './lib/EffectComposer.js';
import { RenderPass } from './lib/RenderPass.js';
import { UnrealBloomPass } from './lib/UnrealBloomPass.js';
import { FilmPass } from './lib/FilmPass.js';
import { OutputPass } from './lib/OutputPass.js';

const W = 1920, H = 1080, FPS = 30, TOTAL = 300;   // 10 sec
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;   // tonemapping done in post chain

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35.6, W / H, 0.5, 6000);

/* ---------- tiny helpers ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const ease = (u) => u * u * (3 - 2 * u);
const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (seed) => { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- SKY — procedural atmospheric gradient ---------- */
const skyUniforms = {
  topColor: { value: new THREE.Color(0x5a8ac8) },
  horColor: { value: new THREE.Color(0xd8b878) },
  sunDir: { value: new THREE.Vector3(0.4, 0.3, 0.85).normalize() },
  sunCol: { value: new THREE.Color(0xffc088) },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(3000, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 topColor, horColor, sunDir, sunCol; varying vec3 vP;
      void main(){
        float h = clamp(vP.y, 0., 1.);
        vec3 c = mix(horColor, topColor, pow(h, 0.55));
        if (vP.y < 0.) c = horColor * 0.75;
        float s = dot(normalize(vP), normalize(sunDir));
        c += sunCol * smoothstep(0.996, 0.9995, s) * 1.3;
        c += sunCol * 0.18 * pow(max(s, 0.), 28.);
        gl_FragColor = vec4(c, 1.);
      }`
  })
);
scene.add(sky);

/* ---------- LIGHTING (golden hour, cinematic skill §1) ---------- */
// Sun elevation 13 deg, transmittance colour ~(1, 0.76, 0.47)
const SUN_EL = 13 * Math.PI / 180;
const SUN_AZ = 220 * Math.PI / 180;   // behind-left of hero
const sunDirVec = new THREE.Vector3(Math.cos(SUN_EL) * Math.cos(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.sin(SUN_AZ)).normalize();
skyUniforms.sunDir.value.copy(sunDirVec);

scene.add(new THREE.HemisphereLight(0xb8c8d8, 0x5a4830, 0.55));
const sun = new THREE.DirectionalLight(0xffc088, 2.2);   // warm low sun
sun.position.copy(sunDirVec).multiplyScalar(200);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -300; sun.shadow.camera.right = 300;
sun.shadow.camera.top = 220; sun.shadow.camera.bottom = -220;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 600;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun); scene.add(sun.target);

// Atmospheric haze colour away from the sun
scene.fog = new THREE.Fog(0x9db3bf, 280, 2400);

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

/* ---------- GROUND with gentle undulation ---------- */
const groundG = new THREE.PlaneGeometry(4500, 4500, 100, 100);
const posA = groundG.attributes.position;
for (let i = 0; i < posA.count; i++) {
  posA.setZ(i, Math.sin(posA.getX(i) * 0.011) * 2 + Math.cos(posA.getY(i) * 0.013) * 2);
}
groundG.computeVertexNormals();
const ground = new THREE.Mesh(groundG, M.grass);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* ---------- ALESIA HILL + village huts ---------- */
const HILL_R = 100, HILL_H = 30;
const hill = new THREE.Mesh(new THREE.CylinderGeometry(HILL_R * 0.85, HILL_R, HILL_H, 32), M.grass);
hill.position.set(0, HILL_H / 2, 0);
hill.receiveShadow = true; hill.castShadow = true;
scene.add(hill);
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

/* ---------- INSTANCED PALISADE + towers ---------- */
function buildPalisade(radius, segments = 120, towerEvery = 15) {
  const g = new THREE.Group();
  const stakeGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 6); stakeGeo.translate(0, 3, 0);
  const tipGeo = new THREE.ConeGeometry(0.55, 1.2, 6); tipGeo.translate(0, 6.6, 0);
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
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10, 0.6), M.wood);
      p.position.set(sx * 2.5, 5, sz * 2.5); p.castShadow = true; tw.add(p);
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

/* ---------- CHARACTER BILLBOARDS from Gemini sheets ---------- */
const texLoader = new THREE.TextureLoader();
const CHAR = {
  walk: texLoader.load('./image_1.png'),
  idle: texLoader.load('./image_4.png'),
  run:  texLoader.load('./image_5.png'),
  back: texLoader.load('./image_6.png'),
};
Object.values(CHAR).forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });

function makeCharSprite(tex, scale = 1) {
  const geo = new THREE.PlaneGeometry(6, 8);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1.0
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  return mesh;
}

// Gaul army advancing on the east side (march toward Alesia)
const gaulArmy = [];
{
  const r = rng(101);
  for (let i = 0; i < 24; i++) {
    const useRun = r() > 0.7;
    const tex = useRun ? CHAR.run : CHAR.walk;
    const scale = 1.7 + r() * 0.35;
    const s = makeCharSprite(tex, scale);
    const x = 280 + r() * 90;
    const z = -100 + i * 10 + (r() - 0.5) * 6;
    s.position.set(x, 4 * scale / 2, z);
    s.userData.baseX = x; s.userData.baseZ = z;
    s.userData.phase = r() * 6.28;
    s.userData.scale = scale;
    s.userData.speed = 8 + r() * 4;
    gaulArmy.push(s);
    scene.add(s);
  }
}
// Hero running forward (image_5)
const hero = makeCharSprite(CHAR.run, 2.6);
hero.position.set(260, 10.4, 0);
scene.add(hero);

/* ---------- CAPTION — ornate red parchment style (Imperith look) ---------- */
function makeCaption() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 220;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.21), mat);
  mesh.renderOrder = 10000; mesh.visible = false;
  return { mesh, canvas: c, tex };
}
const caption = makeCaption();
scene.add(caption.mesh);

function drawCaption(line1, line2) {
  const c = caption.canvas, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  // red parchment card
  const x0 = 200, y0 = 30, w = 624, h = 160;
  g.save();
  // outer gold border
  g.fillStyle = '#c89830'; g.fillRect(x0 - 6, y0 - 6, w + 12, h + 12);
  // red parchment body
  const grd = g.createLinearGradient(x0, y0, x0, y0 + h);
  grd.addColorStop(0, '#8a1a18'); grd.addColorStop(0.5, '#6a1210'); grd.addColorStop(1, '#4a0a08');
  g.fillStyle = grd; g.fillRect(x0, y0, w, h);
  // inner thin gold border
  g.strokeStyle = '#d4a848'; g.lineWidth = 2;
  g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16);
  // decorative flourishes (left/right small V)
  g.strokeStyle = '#d4a848'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x0 + 24, y0 + 80); g.lineTo(x0 + 48, y0 + 80); g.stroke();
  g.beginPath(); g.moveTo(x0 + w - 48, y0 + 80); g.lineTo(x0 + w - 24, y0 + 80); g.stroke();
  // text
  g.fillStyle = '#f0e0a8';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (line1) { g.font = '400 24px "Cinzel", "Trajan Pro", serif'; g.fillText(line1, x0 + w / 2, y0 + 55); }
  if (line2) { g.font = 'bold 54px "Cinzel", "Trajan Pro", serif'; g.fillText(line2, x0 + w / 2, y0 + 110); }
  g.restore();
  caption.tex.needsUpdate = true;
}

function placeCaption(l1, l2) {
  if (!l1 && !l2) { caption.mesh.visible = false; return; }
  drawCaption(l1, l2);
  caption.mesh.visible = true;
  // position in TOP-LEFT of frame (Imperith style)
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const fwd = camera.position.clone().add(dir.multiplyScalar(5));
  caption.mesh.position.copy(fwd);
  caption.mesh.quaternion.copy(camera.quaternion);
  caption.mesh.scale.set(2.8, 2.8, 2.8);
  // shift up-left
  const left = new THREE.Vector3(-1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  caption.mesh.position.add(left.multiplyScalar(1.3));
  caption.mesh.position.add(up.multiplyScalar(0.9));
}

/* =========================================================
   SHOTS (cinematic skill pattern)
   { name, dur, fov, dof, cam(u, ctx) } where u = 0..1 in-shot
   ========================================================= */
const SHOTS = [
  // 1. Opening wide (0-4s): side tracking shot of Gaul formation marching toward Alesia
  // "Film battle lines from the side" (SKILL §9)
  { name: 'wide', dur: 4, fov: 32, cam: (u) => {
      // side shot moving along the army, slow push
      const ax = 380 + u * 20, ay = 12 + u * 2, az = -30 + u * 20;
      return { pos: V3(ax, ay, az), look: V3(260, 8, 20) };
    } },
  // 2. Hero close-up (4-7s): slow push-in on running Gaul warrior
  { name: 'hero', dur: 3, fov: 35, cam: (u) => {
      // low angle close pushing in
      const px = 230 - u * 6, py = 9, pz = 40 - u * 8;
      return { pos: V3(px, py, pz), look: V3(260, 9, 0) };
    } },
  // 3. Aerial reveal (7-10s): dramatic pullback to show the full concentric Alesia layout
  { name: 'aerial', dur: 3, fov: lerp.bind(null, 42, 55), cam: (u) => {
      const p0 = V3(100, 60, 300), p1 = V3(200, 350, 500);
      const pos = lerpV(p0, p1, ease(u));
      return { pos, look: V3(0, 15, 0) };
    } },
];
// compute cumulative start times (skill pattern)
{ let t = 0; for (const s of SHOTS) { s.t0 = t; t += s.dur; } }
const LENGTH = SHOTS.reduce((a, s) => a + s.dur, 0);   // 10 sec

function shotAt(T) {
  for (const s of SHOTS) if (T >= s.t0 && T < s.t0 + s.dur) {
    return { shot: s, u: (T - s.t0) / s.dur };
  }
  const last = SHOTS[SHOTS.length - 1];
  return { shot: last, u: 1 };
}

/* ---------- POST-PROCESSING CHAIN (cinematic skill §3) ----------
   Simplified from the full skill chain:
   RenderPass -> UnrealBloomPass -> FilmPass (grain + scanline) -> OutputPass
*/
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.6, 0.85);
composer.addPass(bloom);
const film = new FilmPass(0.25, false);  // intensity 0.25, no grayscale
composer.addPass(film);
const output = new OutputPass();
composer.addPass(output);

/* ---------- FRAME RENDER (pure function of trailer time T) ---------- */
window.renderFrame = (f) => {
  const T = f / FPS;
  const { shot, u } = shotAt(T);
  const camState = shot.cam(u);

  camera.position.copy(camState.pos);
  camera.lookAt(camState.look);
  camera.fov = typeof shot.fov === 'function' ? shot.fov(u) : shot.fov;
  camera.updateProjectionMatrix();

  // slight operator hand (SKILL §9): tremor ±5cm, roll ±0.2 deg
  const hand = 0.3;   // overall hand weight
  camera.position.x += Math.sin(T * 1.7) * 0.05 * hand;
  camera.position.y += Math.sin(T * 1.3 + 1.0) * 0.04 * hand;
  camera.rotateZ(Math.sin(T * 0.9) * 0.0035 * hand);

  // update gaul billboards (SkeletonUtils pattern — but these are sprites)
  gaulArmy.forEach((s) => {
    const advanced = T * s.userData.speed;
    s.position.x = s.userData.baseX - advanced;
    s.position.y = 4 * s.userData.scale / 2 + Math.abs(Math.sin(T * 6 + s.userData.phase)) * 0.4;
    s.lookAt(camera.position.x, s.position.y, camera.position.z);
    s.rotation.x = 0; s.rotation.z = 0;
  });
  hero.position.x = 260 - (T - 4) * 10;
  hero.position.y = 10.4 + Math.abs(Math.sin(T * 8)) * 0.6;
  hero.lookAt(camera.position.x, hero.position.y, camera.position.z);
  hero.rotation.x = 0; hero.rotation.z = 0;

  // caption schedule
  if (shot.name === 'wide' && u > 0.2) placeCaption('AD 52', 'GAUL');
  else if (shot.name === 'hero' && u > 0.1) placeCaption('250,000', 'ATTACKING');
  else if (shot.name === 'aerial' && u > 0.1) placeCaption('ALESIA', '80,000 TRAPPED');
  else placeCaption(null, null);

  sky.position.copy(camera.position);

  // composer render (post chain)
  composer.render();
};

window.TOTAL = TOTAL;
window.FPS = FPS;
window.ready = true;
console.log('Alesia cinematic clip: shots=' + SHOTS.length + ' length=' + LENGTH + 's');
