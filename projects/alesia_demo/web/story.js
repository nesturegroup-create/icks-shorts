/*
  ALESIA 10-SEC CINEMATIC CLIP — real rigged 3D characters
  Fixes the flat-billboard mistake: now uses Soldier.glb (CC0 rigged skinned mesh)
  with baked walk/run/idle animations, cloned via SkeletonUtils.clone and driven by
  AnimationMixer.setTime(f/fps) — deterministic, per the cinematic-skill pattern.
  Characters MOVE (legs step, body rotates in 3D) — not slid as flat planes.
*/
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone as skelClone } from './lib/SkeletonUtils.js';
import { EffectComposer } from './lib/EffectComposer.js';
import { RenderPass } from './lib/RenderPass.js';
import { UnrealBloomPass } from './lib/UnrealBloomPass.js';
import { FilmPass } from './lib/FilmPass.js';
import { OutputPass } from './lib/OutputPass.js';

const W = 1920, H = 1080, FPS = 30, TOTAL = 300;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35.6, W / H, 0.5, 6000);

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const ease = (u) => u * u * (3 - 2 * u);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (seed) => { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- SKY ---------- */
const skyUniforms = {
  topColor: { value: new THREE.Color(0x5a8ac8) },
  horColor: { value: new THREE.Color(0xd8b878) },
  sunDir:   { value: new THREE.Vector3(0.4, 0.3, 0.85).normalize() },
  sunCol:   { value: new THREE.Color(0xffc088) },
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

/* ---------- LIGHTING (golden hour, 13° elev) ---------- */
const SUN_EL = 13 * Math.PI / 180;
const SUN_AZ = 220 * Math.PI / 180;
const sunDirVec = new THREE.Vector3(
  Math.cos(SUN_EL) * Math.cos(SUN_AZ),
  Math.sin(SUN_EL),
  Math.cos(SUN_EL) * Math.sin(SUN_AZ)
).normalize();
skyUniforms.sunDir.value.copy(sunDirVec);

scene.add(new THREE.HemisphereLight(0xb8c8d8, 0x5a4830, 0.55));
const sun = new THREE.DirectionalLight(0xffc088, 2.2);
sun.position.copy(sunDirVec).multiplyScalar(200);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -300; sun.shadow.camera.right = 300;
sun.shadow.camera.top = 220; sun.shadow.camera.bottom = -220;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 600;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun); scene.add(sun.target);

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
  wood:  new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.85 }),
  thatch: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.95 }),
};

/* ---------- GROUND ---------- */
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

/* ---------- ALESIA HILL + huts ---------- */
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

/* ---------- PALISADE RINGS (instanced) ---------- */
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

/* ---------- CAPTION — Imperith-style red parchment ---------- */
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
  const x0 = 200, y0 = 30, w = 624, h = 160;
  g.fillStyle = '#c89830'; g.fillRect(x0 - 6, y0 - 6, w + 12, h + 12);
  const grd = g.createLinearGradient(x0, y0, x0, y0 + h);
  grd.addColorStop(0, '#8a1a18'); grd.addColorStop(0.5, '#6a1210'); grd.addColorStop(1, '#4a0a08');
  g.fillStyle = grd; g.fillRect(x0, y0, w, h);
  g.strokeStyle = '#d4a848'; g.lineWidth = 2;
  g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16);
  g.beginPath(); g.moveTo(x0 + 24, y0 + 80); g.lineTo(x0 + 48, y0 + 80); g.stroke();
  g.beginPath(); g.moveTo(x0 + w - 48, y0 + 80); g.lineTo(x0 + w - 24, y0 + 80); g.stroke();
  g.fillStyle = '#f0e0a8';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (line1) { g.font = '400 24px "Cinzel", serif'; g.fillText(line1, x0 + w / 2, y0 + 55); }
  if (line2) { g.font = 'bold 54px "Cinzel", serif'; g.fillText(line2, x0 + w / 2, y0 + 110); }
  caption.tex.needsUpdate = true;
}
function placeCaption(l1, l2) {
  if (!l1 && !l2) { caption.mesh.visible = false; return; }
  drawCaption(l1, l2);
  caption.mesh.visible = true;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const fwd = camera.position.clone().add(dir.multiplyScalar(5));
  caption.mesh.position.copy(fwd);
  caption.mesh.quaternion.copy(camera.quaternion);
  caption.mesh.scale.set(2.8, 2.8, 2.8);
  const left = new THREE.Vector3(-1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  caption.mesh.position.add(left.multiplyScalar(1.3));
  caption.mesh.position.add(up.multiplyScalar(0.9));
}

/* =========================================================
   REAL 3D RIGGED CHARACTERS (Soldier.glb — CC0 skinned mesh)
   Loaded async, then cloned with SkeletonUtils.clone.
   Each clone gets its own AnimationMixer.
   Walk animation driven by mixer.setTime(T + offset) — DETERMINISTIC,
   proper leg stepping + body rotation in 3D.
   ========================================================= */

let baseSoldier = null;
let walkClip = null, runClip = null, idleClip = null;
const soldiers = [];   // { mesh, mixer, action, baseA, baseDist, speed, offset }
const SOLDIER_SCALE = 2.6;   // scale up to be visible at distance

const loader = new GLTFLoader();
loader.load('./soldier.glb', (gltf) => {
  console.log('GLB loaded. Animations:', gltf.animations.map(a => a.name).join(','));
  baseSoldier = gltf.scene;
  walkClip  = gltf.animations.find(a => /walk/i.test(a.name));
  runClip   = gltf.animations.find(a => /run/i.test(a.name));
  idleClip  = gltf.animations.find(a => /idle/i.test(a.name));

  // Re-colour to a warm-toned ancient look (less modern)
  baseSoldier.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      if (o.material) {
        const m = o.material.clone();
        // Warm desaturated colour — reads as leather/bronze from distance
        if (m.color) m.color.setRGB(0.42, 0.32, 0.22);
        m.roughness = 0.85;
        if ('metalness' in m) m.metalness = 0.15;
        o.material = m;
      }
    }
  });

  // Large formation of Gauls advancing toward the palisade from the EAST
  // Arranged in a wedge, all walking westward (toward -X)
  const r = rng(101);
  const N = 36;
  for (let i = 0; i < N; i++) {
    const inst = skelClone(baseSoldier);
    inst.traverse(o => {
      if (o.isMesh && o.material) {
        // Slight per-soldier colour variation
        const m = o.material.clone();
        const tint = 0.85 + r() * 0.25;
        if (m.color) m.color.multiplyScalar(tint);
        o.material = m;
      }
    });

    // wedge formation: rows and cols, east side of the fortification
    const row = Math.floor(i / 6);
    const col = i % 6;
    const baseX = 320 + row * 12 + (r() - 0.5) * 4;
    const baseZ = -40 + (col - 2.5) * 10 + (r() - 0.5) * 4;

    inst.position.set(baseX, 0, baseZ);
    inst.scale.setScalar(SOLDIER_SCALE);
    // facing west — toward -X direction (toward Alesia)
    inst.rotation.y = -Math.PI / 2;

    const mixer = new THREE.AnimationMixer(inst);
    const clip = (i % 7 === 0 && runClip) ? runClip : walkClip;
    const action = mixer.clipAction(clip);
    action.play();

    soldiers.push({
      mesh: inst,
      mixer,
      action,
      offset: r() * clip.duration,       // phase variation so they aren't in-sync
      baseX, baseZ,
      speed: 3 + r() * 1.5,              // march speed (units per sec)
      isRunning: clip === runClip,
    });
    scene.add(inst);
  }

  // Hero (slightly larger, running pose, forward of the formation)
  const hero = skelClone(baseSoldier);
  hero.traverse(o => {
    if (o.isMesh && o.material) {
      const m = o.material.clone();
      if (m.color) m.color.setRGB(0.55, 0.35, 0.18);   // more reddish — commander
      o.material = m;
    }
  });
  hero.position.set(290, 0, 0);
  hero.scale.setScalar(SOLDIER_SCALE * 1.15);
  hero.rotation.y = -Math.PI / 2;
  const heroMix = new THREE.AnimationMixer(hero);
  const heroClip = runClip || walkClip;
  const heroAct = heroMix.clipAction(heroClip);
  heroAct.play();
  soldiers.push({ mesh: hero, mixer: heroMix, action: heroAct, offset: 0, baseX: 290, baseZ: 0, speed: 6, isRunning: true, isHero: true });
  scene.add(hero);

  console.log('Soldiers placed:', soldiers.length);
  window.ready = true;
}, undefined, (err) => {
  console.log('GLB load err:', err);
  window.err = String(err);
});

/* ---------- SHOTS ---------- */
const SHOTS = [
  // 1. Side wide — tracking along the army as they march
  { name: 'wide', dur: 4, fov: 32, cam: (u) => {
      const camX = 390 + u * 5, camY = 10, camZ = -30 + u * 20;
      return { pos: V3(camX, camY, camZ), look: V3(280, 7, 10) };
    } },
  // 2. Hero close-up — push-in on the hero running
  { name: 'hero', dur: 3, fov: 38, cam: (u) => {
      // hero advances westward too, so track him; camera on his right-rear
      const tSec = 4 + u * 3;
      const heroX = 290 - tSec * 6;
      const px = heroX + 18 - u * 4, py = 7, pz = 14 - u * 2;
      return { pos: V3(px, py, pz), look: V3(heroX - 2, 7, 0) };
    } },
  // 3. Aerial pullback
  { name: 'aerial', dur: 3, fov: 50, cam: (u) => {
      const p0 = V3(60, 60, 280), p1 = V3(180, 320, 440);
      return { pos: lerpV(p0, p1, ease(u)), look: V3(0, 15, 0) };
    } },
];
{ let t = 0; for (const s of SHOTS) { s.t0 = t; t += s.dur; } }
function shotAt(T) {
  for (const s of SHOTS) if (T >= s.t0 && T < s.t0 + s.dur) return { shot: s, u: (T - s.t0) / s.dur };
  const last = SHOTS[SHOTS.length - 1]; return { shot: last, u: 1 };
}

/* ---------- POST-PROCESSING CHAIN ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.6, 0.85));
composer.addPass(new FilmPass(0.25, false));
composer.addPass(new OutputPass());

/* ---------- RENDER FRAME ---------- */
window.renderFrame = (f) => {
  if (!baseSoldier) return;
  const T = f / FPS;
  const { shot, u } = shotAt(T);
  const camState = shot.cam(u);
  camera.position.copy(camState.pos);
  camera.lookAt(camState.look);
  camera.fov = shot.fov;
  camera.updateProjectionMatrix();

  // Operator hand (SKILL §9)
  const hand = 0.3;
  camera.position.x += Math.sin(T * 1.7) * 0.05 * hand;
  camera.position.y += Math.sin(T * 1.3 + 1.0) * 0.04 * hand;
  camera.rotateZ(Math.sin(T * 0.9) * 0.0035 * hand);

  // Drive each soldier: animation mixer at deterministic time, and 3D forward motion
  for (const s of soldiers) {
    s.mixer.setTime(T + s.offset);   // walks with real leg stepping — deterministic
    // move forward (west, -X direction) with time
    const advanced = T * s.speed;
    s.mesh.position.x = s.baseX - advanced;
    s.mesh.position.z = s.baseZ;
    // facing west (already set at construction); no billboard — true 3D
  }

  // Captions
  if (shot.name === 'wide' && u > 0.2) placeCaption('AD 52', 'GAUL');
  else if (shot.name === 'hero' && u > 0.1) placeCaption('250,000', 'ATTACKING');
  else if (shot.name === 'aerial' && u > 0.1) placeCaption('ALESIA', '80,000 TRAPPED');
  else placeCaption(null, null);

  sky.position.copy(camera.position);
  composer.render();
};

window.TOTAL = TOTAL;
window.FPS = FPS;
console.log('Alesia cinematic clip: shots=' + SHOTS.length);
