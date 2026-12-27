import * as THREE from './lib/three.module.js';

/* =========================================================
   SIEGE OF TYRE — 332 BC — v2 cinematic night upgrade
   5 shots, 120 s, 30 fps = 3600 frames, 1920x1080
   Night atmosphere, instanced grass, detailed soldiers, torchlight.
   ========================================================= */

const W = 1920, H = 1080, FPS = 30, TOTAL = 3600;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 4500);

/* ---------- helpers ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (seed) => { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- procedural textures ---------- */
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

const stoneTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7a7265'; g.fillRect(0, 0, w, h);
  const r = rng(7);
  for (let i = 0; i < 500; i++) {
    const x = r() * w, y = r() * h, s = 10 + r() * 50;
    const shade = 80 + r() * 60;
    g.fillStyle = `rgba(${shade},${shade - 5},${shade - 15},0.3)`;
    g.beginPath(); g.ellipse(x, y, s, s * (0.6 + r() * 0.5), r() * 6.28, 0, 6.28); g.fill();
  }
  g.strokeStyle = 'rgba(30,26,22,0.6)'; g.lineWidth = 2;
  for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let y = 0; y < h; y += 42) {
    const off = (y / 42 % 2) * 32;
    for (let x = off; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 42); g.stroke(); }
  }
});

const sandTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7a6b4a'; g.fillRect(0, 0, w, h);
  const r = rng(13);
  for (let i = 0; i < 2000; i++) {
    const x = r() * w, y = r() * h;
    const shade = 90 + r() * 70;
    g.fillStyle = `rgba(${shade},${shade - 15},${shade - 40},${0.15 + r() * 0.2})`;
    g.fillRect(x, y, 2, 2);
  }
}, 8, 8);

const grassGroundTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#2a3a1c'; g.fillRect(0, 0, w, h);
  const r = rng(33);
  for (let i = 0; i < 4000; i++) {
    const x = r() * w, y = r() * h;
    const c = r() > 0.5 ? '#1c2a12' : '#3a4e1e';
    g.fillStyle = c; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
  }
}, 25, 25);

const woodTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#5a3f28'; g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let i = 0; i < 20; i++) {
    const x = r() * w;
    g.strokeStyle = `rgba(${30 + r() * 20},${18 + r() * 15},8,0.55)`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 20, h / 3, x + (r() - 0.5) * 20, h * 2 / 3, x + (r() - 0.5) * 20, h); g.stroke();
  }
});

// oval Gallic-style shield with diamond + star pattern (Imperith reference)
function shieldTex(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; // oval shape (taller)
  const g = c.getContext('2d');
  const r = rng(seed);
  const basePalette = [
    ['#2a4a74', '#c8b060'],  // blue + gold
    ['#2a6a44', '#c8b060'],  // green + gold
    ['#6a241c', '#c8a040'],  // dark red + gold
    ['#1a3860', '#a88840'],  // navy + bronze
  ];
  const [bg, trim] = basePalette[Math.floor(r() * 4)];
  // oval background
  g.fillStyle = bg;
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.fill();
  // outer rim (thick)
  g.strokeStyle = trim; g.lineWidth = 10;
  g.beginPath(); g.ellipse(128, 192, 115, 180, 0, 0, 6.28); g.stroke();
  // inner ring
  g.lineWidth = 4;
  g.beginPath(); g.ellipse(128, 192, 95, 158, 0, 0, 6.28); g.stroke();
  // central diamond
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(128, 70); g.lineTo(200, 192); g.lineTo(128, 314); g.lineTo(56, 192);
  g.closePath(); g.stroke();
  // smaller inner diamond
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(128, 120); g.lineTo(170, 192); g.lineTo(128, 264); g.lineTo(86, 192);
  g.closePath(); g.stroke();
  // central boss (metal dome)
  g.fillStyle = trim;
  g.beginPath(); g.arc(128, 192, 22, 0, 6.28); g.fill();
  g.fillStyle = '#5a3a18';
  g.beginPath(); g.arc(128, 192, 12, 0, 6.28); g.fill();
  // decorative dots at diamond corners
  g.fillStyle = trim;
  for (const [x, y] of [[128, 70], [200, 192], [128, 314], [56, 192]]) {
    g.beginPath(); g.arc(x, y, 6, 0, 6.28); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const shieldTexA = shieldTex(11);
const shieldTexB = shieldTex(23);
const shieldTexC = shieldTex(47);
const shieldTexD = shieldTex(79);
const shieldTexes = [shieldTexA, shieldTexB, shieldTexC, shieldTexD];

// Flame sprite: radial orange with soft alpha fade
const flameTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 90, 5, 64, 70, 60);
  grd.addColorStop(0, 'rgba(255,255,220,1)');
  grd.addColorStop(0.3, 'rgba(255,180,40,0.95)');
  grd.addColorStop(0.65, 'rgba(255,90,10,0.6)');
  grd.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const smokeTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  grd.addColorStop(0, 'rgba(70,60,52,0.85)');
  grd.addColorStop(0.5, 'rgba(40,36,30,0.5)');
  grd.addColorStop(1, 'rgba(30,25,22,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Starfield for night sky — big 4096x2048 canvas so stars stay small when stretched over the sphere
const starTex = (() => {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 2048);
  grd.addColorStop(0, '#020510');
  grd.addColorStop(0.45, '#08142c');
  grd.addColorStop(0.7, '#1a1c32');
  grd.addColorStop(1, '#2a1a2e');
  g.fillStyle = grd; g.fillRect(0, 0, 4096, 2048);
  const r = rng(89);
  // dense star field (upper 60% of texture = sky above horizon) — tight pin-pricks
  for (let i = 0; i < 5000; i++) {
    const x = r() * 4096, y = r() * 1200 + 20;
    const sz = r() > 0.995 ? 1.6 + r() * 1.2 : 0.3 + r() * 0.8;
    const bright = 180 + r() * 75;
    g.fillStyle = `rgba(${bright},${bright + 10},${bright + 20},${0.5 + r() * 0.5})`;
    g.beginPath(); g.arc(x, y, sz, 0, 6.28); g.fill();
  }
  // faint milky way band
  const grd2 = g.createLinearGradient(400, 300, 3600, 900);
  grd2.addColorStop(0, 'rgba(90,110,140,0)');
  grd2.addColorStop(0.5, 'rgba(100,120,160,0.1)');
  grd2.addColorStop(1, 'rgba(90,110,140,0)');
  g.fillStyle = grd2;
  g.fillRect(0, 300, 4096, 640);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipMapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
})();

/* ---------- materials ---------- */
const M = {
  stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, metalness: 0 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x4a443c, roughness: 0.9 }),
  stoneLight: new THREE.MeshStandardMaterial({ color: 0x8a8370, roughness: 0.85 }),
  sand: new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1.0 }),
  dirt: new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 1.0 }),
  grassGround: new THREE.MeshStandardMaterial({ map: grassGroundTex, roughness: 1.0 }),
  grassBlade: new THREE.MeshStandardMaterial({ color: 0x5c7a3e, roughness: 0.9, side: THREE.DoubleSide }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.9 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.45, metalness: 0.7 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x2a2822, roughness: 0.45, metalness: 0.7 }),
  red: new THREE.MeshStandardMaterial({ color: 0x6a1812, roughness: 0.7 }),
  cloakRed: new THREE.MeshStandardMaterial({ color: 0x5a1a0e, roughness: 0.85 }),
  cloakPurple: new THREE.MeshStandardMaterial({ color: 0x2a1a3a, roughness: 0.85 }),
  tunic: new THREE.MeshStandardMaterial({ color: 0x8a7050, roughness: 0.9 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95 }),
  skin: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 }),
  plaster: new THREE.MeshStandardMaterial({ color: 0xa89670, roughness: 0.9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: 0x6a2a18, roughness: 0.8 }),
  flame: new THREE.MeshBasicMaterial({ map: flameTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
  smoke: new THREE.MeshBasicMaterial({ map: smokeTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false, opacity: 0.8 }),
  shield: [
    new THREE.MeshStandardMaterial({ map: shieldTexA, roughness: 0.7, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: shieldTexB, roughness: 0.7, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: shieldTexC, roughness: 0.7, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: shieldTexD, roughness: 0.7, side: THREE.DoubleSide }),
  ],
};

/* ---------- SKY — starry night with moon ---------- */
const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.MeshBasicMaterial({ map: starTex, side: THREE.BackSide, fog: false }));
scene.add(sky);

// Moon — dim disc high in sky (just for visual anchor; main light comes from moonLight directional)
const moonGeo = new THREE.CircleGeometry(35, 32);
const moonMat = new THREE.MeshBasicMaterial({ color: 0xdce8f4, transparent: true, fog: false, opacity: 0.9 });
const moon = new THREE.Mesh(moonGeo, moonMat);
moon.position.set(-1200, 900, -1500);
scene.add(moon);

/* ---------- WATER ---------- */
const waterU = {
  t: { value: 0 },
  deep: { value: new THREE.Color(0x05101c) },
  shal: { value: new THREE.Color(0x1a3048) },
  foam: { value: new THREE.Color(0xa0b0c8) },
  moonDir: { value: new THREE.Vector3(-0.5, 0.4, -0.75).normalize() },
};
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterU,
  vertexShader: `varying vec3 vW; varying vec3 vN;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    uniform float t;
    void main(){
      vec3 p = position;
      float w = noise(p.xz*0.03 + vec2(t*0.08,0.))*1.4 + noise(p.xz*0.08 - vec2(0.,t*0.11))*0.5;
      p.y += w*0.6;
      vN = normalize(vec3(-w*.06, 1., -w*.06));
      vec4 mv = modelMatrix*vec4(p,1.);
      vW = mv.xyz;
      gl_Position = projectionMatrix*viewMatrix*mv;
    }`,
  fragmentShader: `uniform vec3 deep,shal,foam,moonDir; uniform float t;
    varying vec3 vW; varying vec3 vN;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    void main(){
      float n = noise(vW.xz*0.04 + vec2(0.,-t*0.09))*0.6 + noise(vW.xz*0.12 + vec2(t*0.15,0.))*0.4;
      vec3 c = mix(deep, shal, 0.3 + n*0.35);
      // moon glint
      float spec = pow(max(dot(vN, normalize(moonDir)), 0.), 48.);
      c += vec3(0.6,0.75,0.95) * spec * 0.9;
      // subtle horizon lift
      c = mix(c, vec3(0.06,0.08,0.14), smoothstep(400., 2000., length(vW.xz)));
      gl_FragColor = vec4(c, 1.);
    }`
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(4500, 4500, 100, 100), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.y = 0;
scene.add(water);

/* ---------- LIGHTING ---------- */
const hemi = new THREE.HemisphereLight(0x2a3a5a, 0x0a0a14, 0.6);
scene.add(hemi);

const moonLight = new THREE.DirectionalLight(0xa8c0ff, 1.6);
moonLight.position.set(-80, 120, 180);  // from camera side so shields visible
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -260; moonLight.shadow.camera.right = 260;
moonLight.shadow.camera.top = 200; moonLight.shadow.camera.bottom = -200;
moonLight.shadow.camera.near = 1; moonLight.shadow.camera.far = 500;
moonLight.shadow.bias = -0.0005;
moonLight.shadow.normalBias = 0.05;
scene.add(moonLight);
scene.add(moonLight.target);
// cool fill light from camera direction (keyed to camera) — ensures shields are readable
const camFill = new THREE.DirectionalLight(0x6a85a8, 0.55);
camFill.position.set(0, 20, 200);
scene.add(camFill);
scene.add(camFill.target);

// Fog gives atmospheric depth / mist feeling
scene.fog = new THREE.Fog(0x0a1424, 100, 1200);

/* ---------- MAINLAND ---------- */
const mainland = new THREE.Group(); scene.add(mainland);
{
  // shore strip
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(1600, 300), M.sand);
  beach.rotation.x = -Math.PI / 2; beach.position.set(-500, 0.15, 60);
  beach.receiveShadow = true; mainland.add(beach);
  // ground behind beach
  const ground = new THREE.Mesh(new THREE.BoxGeometry(1600, 14, 900), M.grassGround);
  ground.position.set(-500, 0, -550); ground.receiveShadow = true; mainland.add(ground);
  // rolling hills — dark green so they don't flare in fog
  const r = rng(99);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x1c2e18, roughness: 1.0 });
  for (let i = 0; i < 24; i++) {
    const h = 40 + r() * 80;
    const wW = 80 + r() * 120;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(wW, 12, 8), hillMat);
    hill.scale.set(1, h / wW * 0.5, 1);
    hill.position.set(-1500 + r() * 2200, -8, -800 - r() * 500);
    mainland.add(hill);
  }
  // mainland city ruins (torn down)
  const city = new THREE.Group(); city.position.set(-700, 7, -140); city.name = 'oldCity'; mainland.add(city);
  const rc = rng(5);
  for (let i = 0; i < 24; i++) {
    const bw = 8 + rc() * 14, bd = 8 + rc() * 14, bh = 6 + rc() * 10;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), rc() > 0.4 ? M.plaster : M.stoneLight);
    b.position.set((rc() - 0.5) * 180, bh / 2, (rc() - 0.5) * 140);
    b.rotation.y = rc() * 0.5;
    b.castShadow = b.receiveShadow = true;
    b.userData.baseY = b.position.y;
    b.userData.baseH = bh;
    city.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.6, bd + 0.3), M.terracotta);
    roof.position.set(b.position.x, bh + 0.3, b.position.z);
    roof.rotation.y = b.rotation.y;
    roof.userData.parentB = b;
    city.add(roof);
  }
}

/* ---------- INSTANCED GRASS (the key Imperith detail) ---------- */
// Build one grass blade — tall thin triangle
function makeBladeGeo() {
  const geo = new THREE.BufferGeometry();
  const h = 1.2;
  const vertices = new Float32Array([
    -0.08, 0, 0,   // bottom left
     0.08, 0, 0,   // bottom right
     0.00, h, 0,   // tip
  ]);
  const idx = new Uint16Array([0, 1, 2]);
  const uvs = new Float32Array([0, 0, 1, 0, 0.5, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

// Grass tufts: cluster of 6 taller blades per tuft
function makeTuftGeo() {
  const g = new THREE.BufferGeometry();
  const h = 2.6;
  const verts = [], idx = [], norms = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const dx = Math.cos(a) * 0.18, dz = Math.sin(a) * 0.18;
    const base = i * 3;
    verts.push(-0.1 - dx * 0.4, 0, -dz * 0.4);
    verts.push(0.1 - dx * 0.4, 0, dz * 0.4);
    verts.push(dx * 1.5, h + (i % 2) * 0.4, dz * 1.5);
    idx.push(base, base + 1, base + 2);
    for (let k = 0; k < 3; k++) norms.push(0, 1, 0);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  g.setIndex(idx);
  return g;
}

const grassGeo = makeTuftGeo();
const GRASS_COUNT = 20000;
const grassMesh = new THREE.InstancedMesh(grassGeo, M.grassBlade, GRASS_COUNT);
const grassMatrix = new THREE.Matrix4();
const grassColor = new THREE.Color();
const grassColorAttr = new Float32Array(GRASS_COUNT * 3);
grassMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
scene.add(grassMesh);
// place grass on mainland area (behind shore) and some scatter on front dunes
{
  const rg = rng(55);
  let ok = 0;
  for (let i = 0; i < GRASS_COUNT; i++) {
    // Mostly behind shore (z = -50 to -800), some sides
    const zone = rg();
    let x, z;
    if (zone < 0.8) {
      // main grass field behind camp
      x = -900 + rg() * 800;
      z = -50 - rg() * 600;
    } else {
      // sparse near camp foreground
      x = -400 + rg() * 500;
      z = -20 - rg() * 100;
    }
    const scale = 0.8 + rg() * 1.4;
    const rot = rg() * Math.PI * 2;
    grassMatrix.makeRotationY(rot);
    grassMatrix.setPosition(x, 0.1, z);
    grassMatrix.scale(new THREE.Vector3(scale, scale * 1.1, scale));
    grassMesh.setMatrixAt(i, grassMatrix);
    // color variation
    const v = 0.9 + rg() * 0.35;
    grassColor.setHSL(0.26 + rg() * 0.05, 0.55 + rg() * 0.15, 0.22 * v);
    grassColorAttr[i * 3] = grassColor.r;
    grassColorAttr[i * 3 + 1] = grassColor.g;
    grassColorAttr[i * 3 + 2] = grassColor.b;
    ok++;
  }
  grassMesh.instanceColor = new THREE.InstancedBufferAttribute(grassColorAttr, 3);
  grassMesh.instanceMatrix.needsUpdate = true;
  console.log('Grass tufts placed:', ok);
}
grassMesh.castShadow = false;
grassMesh.receiveShadow = true;
// use built-in InstancedMesh color attribute via setColorAt API
grassMesh.instanceColor = null;  // remove our hack
for (let i = 0; i < GRASS_COUNT; i++) {
  grassColor.setRGB(grassColorAttr[i * 3], grassColorAttr[i * 3 + 1], grassColorAttr[i * 3 + 2]);
  grassMesh.setColorAt(i, grassColor);
}
if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;

/* ---------- ISLAND TYRE at x = +400 ---------- */
const island = new THREE.Group(); scene.add(island);
const ISLAND_X = 400, ISLAND_W = 220, ISLAND_D = 280;
{
  const base = new THREE.Mesh(new THREE.CylinderGeometry(150, 170, 14, 24), M.stoneDark);
  base.position.set(ISLAND_X, 5, 0); base.receiveShadow = true; island.add(base);
  const r0 = rng(77);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    const rr = 165 + r0() * 10;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + r0() * 4), M.stoneDark);
    rock.position.set(ISLAND_X + Math.cos(a) * rr, 1 + r0() * 2, Math.sin(a) * rr);
    rock.rotation.set(r0() * 3, r0() * 3, r0() * 3);
    rock.castShadow = true;
    island.add(rock);
  }
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(ISLAND_W - 40, 2, ISLAND_D - 40), M.sand);
  plateau.position.set(ISLAND_X, 10, 0); plateau.receiveShadow = true; island.add(plateau);
  const wallH = 32, wallT = 7;
  function wallSeg(x, z, lx, lz, name) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(lx, wallH, lz), M.stone);
    w.position.set(x, wallH / 2 + 8, z);
    w.castShadow = w.receiveShadow = true;
    w.name = name || '';
    island.add(w);
    return w;
  }
  const hw = ISLAND_W / 2 - 10, hd = ISLAND_D / 2 - 10;
  wallSeg(ISLAND_X, hd, ISLAND_W - 20, wallT, 'N');
  wallSeg(ISLAND_X, -hd, ISLAND_W - 20, wallT, 'S');
  wallSeg(ISLAND_X + hw, 0, wallT, ISLAND_D - 20, 'E');
  wallSeg(ISLAND_X - hw, 0, wallT, ISLAND_D - 20, 'W');
  const cren = new THREE.BoxGeometry(5, 4, 5);
  for (let i = -ISLAND_W / 2 + 15; i < ISLAND_W / 2 - 10; i += 10) {
    const b1 = new THREE.Mesh(cren, M.stone); b1.position.set(ISLAND_X + i, wallH + 10, hd); island.add(b1);
    const b2 = new THREE.Mesh(cren, M.stone); b2.position.set(ISLAND_X + i, wallH + 10, -hd); island.add(b2);
  }
  for (let i = -ISLAND_D / 2 + 15; i < ISLAND_D / 2 - 10; i += 10) {
    const b1 = new THREE.Mesh(cren, M.stone); b1.position.set(ISLAND_X + hw, wallH + 10, i); island.add(b1);
    const b2 = new THREE.Mesh(cren, M.stone); b2.position.set(ISLAND_X - hw, wallH + 10, i); island.add(b2);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(10, 11, 46, 14), M.stone);
    tw.position.set(ISLAND_X + sx * hw, 31, sz * hd);
    tw.castShadow = tw.receiveShadow = true;
    island.add(tw);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(11, 7, 14), M.terracotta);
    cap.position.set(ISLAND_X + sx * hw, 57, sz * hd); island.add(cap);
  }
  const ri = rng(19);
  for (let i = 0; i < 18; i++) {
    const bw = 10 + ri() * 14, bd = 10 + ri() * 14, bh = 8 + ri() * 16;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), ri() > 0.5 ? M.plaster : M.stoneLight);
    b.position.set(ISLAND_X + (ri() - 0.5) * (ISLAND_W - 60), 10 + bh / 2, (ri() - 0.5) * (ISLAND_D - 60));
    b.rotation.y = ri() * 0.4;
    b.castShadow = b.receiveShadow = true;
    island.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.8, bd + 0.4), M.terracotta);
    roof.position.set(b.position.x, 10 + bh + 0.4, b.position.z);
    roof.rotation.y = b.rotation.y;
    island.add(roof);
  }
  // Temple of Melqart
  const temple = new THREE.Group(); temple.position.set(ISLAND_X, 10, 0); island.add(temple);
  const tbase = new THREE.Mesh(new THREE.BoxGeometry(44, 3, 30), M.stoneLight);
  tbase.position.y = 1.5; temple.add(tbase);
  const tcella = new THREE.Mesh(new THREE.BoxGeometry(32, 14, 20), M.plaster);
  tcella.position.y = 10; temple.add(tcella);
  const colG = new THREE.CylinderGeometry(1.2, 1.3, 12, 12);
  for (let i = -3; i <= 3; i++) {
    const c1 = new THREE.Mesh(colG, M.plaster); c1.position.set(i * 6, 9, 14); temple.add(c1);
    const c2 = new THREE.Mesh(colG, M.plaster); c2.position.set(i * 6, 9, -14); temple.add(c2);
  }
  const troof = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 30), M.terracotta);
  troof.position.y = 17.5; temple.add(troof);
  temple.children.forEach(c => { c.castShadow = c.receiveShadow = true; });
}

/* ---------- CAUSEWAY ---------- */
const CAUSE_START = -80, CAUSE_END = ISLAND_X - 125;
const CAUSE_LEN = CAUSE_END - CAUSE_START;
const causeway = new THREE.Group(); scene.add(causeway);
const causewayMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 36), M.stoneDark);
causewayMesh.position.set(0, 1.5, 0);
causewayMesh.castShadow = causewayMesh.receiveShadow = true;
causeway.add(causewayMesh);
function setCauseway(progress, widthMult = 1, charred = false) {
  const len = CAUSE_LEN * clamp(progress, 0, 1);
  causewayMesh.scale.x = len / 1;
  causewayMesh.scale.z = widthMult;
  causewayMesh.position.x = CAUSE_START + len / 2;
  causewayMesh.material = charred ? M.woodDark : M.stoneDark;
}

/* ---------- SIEGE TOWERS ---------- */
function makeTower() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(10, 36, 10), M.wood);
  body.position.y = 18; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 12), M.woodDark);
  top.position.y = 37; g.add(top);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 12), M.iron);
  parapet.position.y = 40.5; g.add(parapet);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.6, 20, 0.6), M.woodDark);
  brace.position.set(0, 18, 5.1); brace.rotation.z = Math.PI / 4; g.add(brace);
  const brace2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 20, 0.6), M.woodDark);
  brace2.position.set(0, 18, 5.1); brace2.rotation.z = -Math.PI / 4; g.add(brace2);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
const tower1 = makeTower(); tower1.visible = false; scene.add(tower1);
const tower2 = makeTower(); tower2.visible = false; scene.add(tower2);

/* ---------- SHIPS (Phoenician fire ships) ---------- */
function makeShip() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(18, 3, 5), M.woodDark);
  hull.position.y = 1.5; g.add(hull);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(2.5, 6, 4), M.woodDark);
  prow.rotation.z = -Math.PI / 2; prow.position.set(11, 1.5, 0); g.add(prow);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 14, 8), M.wood);
  mast.position.y = 10; g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), M.red);
  sail.position.set(0, 12, 0); sail.rotation.y = Math.PI / 2;
  sail.material = sail.material.clone(); sail.material.side = THREE.DoubleSide;
  g.add(sail);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}
const ships = [];
for (let i = 0; i < 4; i++) {
  const s = makeShip();
  s.visible = false; scene.add(s); ships.push(s);
}

/* ---------- DETAILED SOLDIER MODEL ----------
   Reusable factory: torso + legs + head + helm + shield + spear.
   Each soldier is one THREE.Group — about 8 meshes, ~500 tris total.
   For 50 soldiers = 25k tris. Fine for performance.
*/
function makeSoldier(cloakMat, shieldMat, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  // Make soldiers visibly bigger and more detailed
  // legs — tapered cylinder
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 2.0, 8), M.pants);
  legs.position.y = 1.0; legs.castShadow = true;
  legs.userData.isLegs = true;
  g.add(legs);
  // torso — wider
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 1.6, 12), M.tunic);
  torso.position.y = 2.6; torso.castShadow = true; g.add(torso);
  // cloak — bigger flowing cape visible behind
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.8), cloakMat);
  cloak.material = cloakMat.clone(); cloak.material.side = THREE.DoubleSide;
  cloak.position.set(0, 2.4, -0.55); cloak.castShadow = true; g.add(cloak);
  // neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 8), M.skin);
  neck.position.y = 3.55; neck.castShadow = true; g.add(neck);
  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), M.skin);
  head.position.y = 3.95; head.castShadow = true; g.add(head);
  // helmet
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.bronze);
  helm.position.y = 4.0; helm.castShadow = true; g.add(helm);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 6, 20), M.bronze);
  rim.position.y = 4.0; rim.rotation.x = Math.PI / 2; g.add(rim);
  // tall crest — more visible
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.2), M.red);
  crest.position.y = 4.55; g.add(crest);
  // SHIELD — oval, large, held in front of body (visible from front)
  const shieldW = 1.1, shieldH = 1.7;
  const shieldGeo = new THREE.CircleGeometry(1, 32);
  // scale to oval
  shieldGeo.scale(shieldW, shieldH, 1);
  const shieldFront = new THREE.Mesh(shieldGeo, shieldMat);
  shieldFront.position.set(0.3, 2.5, 0.65);  // in front of body, slightly right arm
  shieldFront.rotation.set(0, 0, 0);  // facing camera when soldier faces away
  shieldFront.castShadow = true;
  g.add(shieldFront);
  // shield back (so visible from behind too)
  const shieldBack = new THREE.Mesh(shieldGeo, M.woodDark);
  shieldBack.position.set(0.3, 2.5, 0.62);
  shieldBack.rotation.y = Math.PI;
  g.add(shieldBack);
  // shield rim (thick bronze border)
  const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 32), M.bronze);
  shieldRim.position.set(0.3, 2.5, 0.65);
  shieldRim.scale.set(shieldW, shieldH, 1);
  g.add(shieldRim);
  // spear — tall, visible above crest
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.5, 6), M.wood);
  spear.position.set(-0.55, 4.2, -0.1);
  spear.castShadow = true;
  g.add(spear);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 6), M.iron);
  tip.position.set(-0.55, 7.0, -0.1);
  g.add(tip);
  return g;
}

/* ---------- SOLDIER CROWDS ---------- */
// Prominent Macedonian camp — 80 soldiers in formation facing camera (shields visible)
const crowdMainland = new THREE.Group();
scene.add(crowdMainland);
{
  const r = rng(101);
  // Front row — tight formation facing camera (south-east, toward viewer)
  for (let i = 0; i < 80; i++) {
    const cloak = r() > 0.4 ? M.cloakRed : M.cloakPurple;
    const shieldM = M.shield[Math.floor(r() * 4)];
    const s = makeSoldier(cloak, shieldM, i + 1);
    // Arrange in 4 rows of 20 — grid formation
    const row = Math.floor(i / 20);
    const col = i % 20;
    const x = -300 + col * 14 + (r() - 0.5) * 3;
    const z = 40 + row * 10 + (r() - 0.5) * 2;
    s.position.set(x, 0, z);
    // Face camera (south, +z direction looking at viewer = rotate 0)
    s.rotation.y = (r() - 0.5) * 0.15;  // small variation, mostly facing forward
    s.userData.sway = r() * 6.28;
    s.userData.stepPhase = r() * 6.28;
    s.userData.baseY = 0;
    crowdMainland.add(s);
  }
}

/* ---------- TORCH LIGHTS (point lights on poles) ---------- */
const torches = [];
function makeTorchPole(x, z) {
  const g = new THREE.Group();
  // pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.5, 8), M.wood);
  pole.position.y = 1.75; pole.castShadow = true;
  g.add(pole);
  // flame
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), M.flame.clone());
  flame.material.color.setHSL(0.08, 1, 0.6);
  flame.position.y = 3.8;
  g.add(flame);
  flame.userData.isFlame = true;
  // point light
  const pl = new THREE.PointLight(0xffb060, 8, 40, 2);
  pl.position.y = 3.8;
  g.add(pl);
  g.position.set(x, 0, z);
  return g;
}
// Place 10 torches between soldier rows + front + sides
const torchPositions = [
  [-310, 55], [-250, 55], [-180, 55], [-110, 55], [-40, 55],  // front line
  [-290, 90], [-220, 90], [-150, 90], [-80, 90], [-10, 90],  // back line
];
for (const [tx, tz] of torchPositions) {
  const t = makeTorchPole(tx, tz);
  scene.add(t);
  torches.push(t);
}

/* ---------- WORKERS ON CAUSEWAY ---------- */
const workers = [];
for (let i = 0; i < 24; i++) {
  const w = makeSoldier(M.tunic, M.shield[i % 3], i + 200);
  w.scale.setScalar(0.85);
  w.visible = false;
  scene.add(w);
  workers.push(w);
}

/* ---------- FIRES + SMOKE ---------- */
const fires = [];
function makeFire() {
  const g = new THREE.Group();
  const r = rng(Math.floor(Math.random() * 1000));
  for (let i = 0; i < 10; i++) {
    const sz = 8 + r() * 10;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz * 1.4), M.flame.clone());
    const hue = 0.02 + r() * 0.08;
    f.material.color.setHSL(hue, 1, 0.6);
    f.position.set((r() - 0.5) * 6, 4 + r() * 10, (r() - 0.5) * 4);
    f.userData.baseY = f.position.y;
    f.userData.baseX = f.position.x;
    f.userData.phase = r() * 6.28;
    g.add(f);
  }
  for (let i = 0; i < 8; i++) {
    const sz = 22 + r() * 20;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), M.smoke.clone());
    s.material.opacity = 0.55 + r() * 0.35;
    s.position.set((r() - 0.5) * 8, 18 + i * 8 + r() * 4, (r() - 0.5) * 6);
    s.userData.baseY = s.position.y;
    s.userData.phase = r() * 6.28;
    s.userData.isSmoke = true;
    g.add(s);
  }
  return g;
}
for (let i = 0; i < 5; i++) {
  const f = makeFire(); f.visible = false; scene.add(f); fires.push(f);
}

/* ---------- VOLUMETRIC MIST (planes at different depths) ---------- */
const mistTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grd.addColorStop(0, 'rgba(180,200,220,0.5)');
  grd.addColorStop(1, 'rgba(180,200,220,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
})();
const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, fog: false, opacity: 0.35 });
const mistPlanes = [];
{
  const rm = rng(66);
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(80 + rm() * 80, 30 + rm() * 40), mistMat.clone());
    m.material.opacity = 0.08 + rm() * 0.18;
    const x = -400 + rm() * 1200;
    const y = 3 + rm() * 10;
    const z = -200 + rm() * 400;
    m.position.set(x, y, z);
    m.userData.baseX = x;
    m.userData.phase = rm() * 6.28;
    scene.add(m);
    mistPlanes.push(m);
  }
}

/* =========================================================
   SHOTS / TIMELINE
   ========================================================= */

const SHOTS = [
  { t0: 0, t1: 22, name: 'hook' },
  { t0: 22, t1: 48, name: 'decision' },
  { t0: 48, t1: 74, name: 'enemy' },
  { t0: 74, t1: 98, name: 'response' },
  { t0: 98, t1: 120, name: 'ending' },
];
function shotAt(f) {
  const t = f / FPS;
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return { ...s, local: (t - s.t0) / (s.t1 - s.t0), time: t };
  const s = SHOTS[SHOTS.length - 1]; return { ...s, local: 1, time: s.t1 };
}

function updateCrowd(group, f) {
  group.children.forEach((m, i) => {
    // breathing + slight step/sway
    const phase = m.userData.stepPhase || 0;
    m.position.y = m.userData.baseY + Math.abs(Math.sin(f * 0.15 + phase)) * 0.06;
    // head/body sway side to side (shield rocks visibly)
    m.rotation.z = Math.sin(f * 0.08 + phase) * 0.03;
    // whole body subtle turn
    m.rotation.y = m.userData.baseRotY || m.rotation.y;
    if (m.userData.baseRotY === undefined) m.userData.baseRotY = m.rotation.y;
    m.rotation.y = m.userData.baseRotY + Math.sin(f * 0.04 + phase * 0.5) * 0.05;
  });
}

function updateWorkers(progress, visible) {
  if (!visible) { workers.forEach(w => w.visible = false); return; }
  const len = CAUSE_LEN * clamp(progress, 0, 1);
  workers.forEach((w, i) => {
    const t = i / workers.length;
    const x = CAUSE_START + t * len + (Math.random() - 0.5) * 2;
    const z = (i % 2 ? 1 : -1) * (6 + (i % 5));
    w.position.set(x, 6, z);
    w.visible = true;
    w.rotation.y = Math.PI / 2;
  });
}

function animateFire(group, f) {
  group.children.forEach((c) => {
    if (c.userData.isSmoke) {
      c.position.y = c.userData.baseY + Math.sin(f * 0.04 + c.userData.phase) * 2;
    } else {
      c.position.y = c.userData.baseY + Math.sin(f * 0.25 + c.userData.phase) * 0.6;
      c.position.x = c.userData.baseX + Math.sin(f * 0.18 + c.userData.phase) * 0.4;
      c.material.opacity = 0.75 + Math.sin(f * 0.35 + c.userData.phase) * 0.25;
    }
  });
}

function animateTorches(f) {
  torches.forEach((t, i) => {
    const fl = t.children.find(c => c.userData.isFlame);
    if (fl) {
      fl.material.opacity = 0.8 + Math.sin(f * 0.3 + i) * 0.2;
      fl.scale.y = 1 + Math.sin(f * 0.25 + i * 1.3) * 0.1;
    }
    // point light flicker
    const pl = t.children.find(c => c.isPointLight);
    if (pl) pl.intensity = 7 + Math.sin(f * 0.4 + i * 1.7) * 2;
  });
}

function animateMist(f) {
  mistPlanes.forEach((m, i) => {
    m.position.x = m.userData.baseX + Math.sin(f * 0.012 + m.userData.phase) * 15;
    m.lookAt(camera.position);
  });
}

function shotState(f) {
  const S = shotAt(f);
  const t = S.local;

  let camPos = V3(-200, 40, 100), camLook = V3(ISLAND_X, 30, 0), fov = 42;
  let moonPos = V3(-200, 300, -400);
  let hemiInt = 0.6, hemiSky = 0x2a3a5a, hemiGround = 0x0a0a14;
  let moonInt = 1.6;
  let fogN = 100, fogF = 1200, fogCol = 0x0a1424;
  let causeP = 0, causeW = 1, causeCharred = false;
  let fireOn = [false, false, false, false, false];
  let fireAt = [null, null, null, null, null];
  let shipConfig = [], towerOn = [false, false], towerAt = [null, null];
  let crowdML = false, workersOn = false, oldCityCrumble = 0;

  if (S.name === 'hook') {
    // Hero shot — camera low-angle looking across formation TOWARD Tyre on horizon
    // Soldiers in foreground, fortress on horizon
    const p0 = V3(-150, 6, 110), p1 = V3(-150, 10, 95);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(ISLAND_X - 50, 18, 0);  // look over formation toward Tyre
    fov = 38;
    crowdML = true;
    hemiInt = 0.85; hemiSky = 0x4260a0;
    fogN = 180; fogF = 1400;  // keep fortress visible in haze
    moonInt = 1.8;
  }
  else if (S.name === 'decision') {
    const p0 = V3(-700, 110, 300), p1 = V3(-500, 90, 220);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(-250, 10, 0);
    fov = 48;
    oldCityCrumble = t;
    causeP = 0.35 * t;
    workersOn = t > 0.1;
    crowdML = true;
  }
  else if (S.name === 'enemy') {
    const p0 = V3(100, 50, 220), p1 = V3(160, 40, 160);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(100, 8, 0);
    fov = 44;
    moonInt = 0.7;  // moon mostly obscured by smoke
    hemiInt = 0.3; hemiSky = 0x4a2820;
    fogCol = 0x3a1a14; fogN = 80; fogF = 1000;
    causeP = 0.55;
    oldCityCrumble = 1;
    for (let i = 0; i < 4; i++) {
      const start = V3(300 - i * 20, 0, 200 - i * 30);
      const end = V3(100 + i * 10, 0, 20);
      shipConfig.push({ pos: lerpV(start, end, clamp(t * 1.2 - i * 0.1, 0, 1)), angle: Math.atan2(end.z - start.z, end.x - start.x) + Math.PI, visible: t > i * 0.08 });
    }
    const fireT = smoothstep(0.35, 0.65, t);
    if (fireT > 0) {
      for (let i = 0; i < 4; i++) {
        fireOn[i] = true;
        fireAt[i] = V3(50 + i * 60, 6, (i % 2 ? 1 : -1) * 4);
      }
    }
    causeCharred = t > 0.5;
  }
  else if (S.name === 'response') {
    const ang = Math.PI * 0.6 + t * Math.PI * 0.25;
    const rad = 180;
    camPos = V3(-50 + Math.cos(ang) * rad, 45, Math.sin(ang) * rad);
    camLook = V3(120, 20, 0);
    fov = 42;
    causeP = 0.55 + 0.35 * smoothstep(0, 1, t);
    causeW = 1 + t * 0.6;
    causeCharred = false;
    oldCityCrumble = 1;
    workersOn = true;
    if (t > 0.3) {
      towerOn[0] = true;
      const tp = (t - 0.3) / 0.7;
      towerAt[0] = V3(lerp(50, 230, tp), 6, 10);
    }
    if (t > 0.5) {
      towerOn[1] = true;
      const tp = (t - 0.5) / 0.5;
      towerAt[1] = V3(lerp(30, 200, tp), 6, -12);
    }
    const sT = 1 - t;
    if (sT > 0.1) {
      fireOn[0] = true;
      fireAt[0] = V3(80, 6, 4);
    }
  }
  else if (S.name === 'ending') {
    const p0 = V3(0, 60, 180), p1 = V3(-300, 600, 900);
    camPos = lerpV(p0, p1, smoothstep(0, 1, t));
    camLook = V3(ISLAND_X - 100, 14, 0);
    fov = lerp(40, 58, smoothstep(0, 1, t));
    // slow dawn creep
    hemiInt = 0.6 + t * 0.4;
    hemiSky = 0x2a3a5a;
    fogCol = 0x1a2a3a; fogN = 180; fogF = 2000;
    causeP = 1.0;
    causeW = 1.8;
    causeCharred = false;
    oldCityCrumble = 1;
    towerOn[0] = true; towerAt[0] = V3(260, 6, 10);
    towerOn[1] = true; towerAt[1] = V3(250, 6, -12);
  }

  return { camPos, camLook, fov, moonPos, moonInt, hemiInt, hemiSky, hemiGround,
           fogN, fogF, fogCol, causeP, causeW, causeCharred,
           fireOn, fireAt, shipConfig, towerOn, towerAt,
           crowdML, workersOn, oldCityCrumble };
}

window.renderFrame = (f) => {
  const S = shotState(f);
  camera.position.copy(S.camPos);
  camera.lookAt(S.camLook);
  camera.fov = S.fov;
  camera.updateProjectionMatrix();

  moonLight.position.copy(S.moonPos);
  moonLight.target.position.copy(S.camLook);
  moonLight.intensity = S.moonInt;
  // camFill always comes from camera side
  const camDir = S.camPos.clone().sub(S.camLook).normalize();
  camFill.position.copy(S.camLook).add(camDir.multiplyScalar(300)).add(V3(0, 60, 0));
  camFill.target.position.copy(S.camLook);
  hemi.color.setHex(S.hemiSky);
  hemi.groundColor.setHex(S.hemiGround);
  hemi.intensity = S.hemiInt;

  scene.fog.color.setHex(S.fogCol);
  scene.fog.near = S.fogN;
  scene.fog.far = S.fogF;

  waterU.t.value = f / FPS;
  setCauseway(S.causeP, S.causeW, S.causeCharred);
  crowdMainland.visible = S.crowdML;
  if (S.crowdML) updateCrowd(crowdMainland, f);
  updateWorkers(S.causeP, S.workersOn);

  ships.forEach((s, i) => {
    const cfg = S.shipConfig[i];
    if (!cfg || !cfg.visible) { s.visible = false; return; }
    s.visible = true;
    s.position.copy(cfg.pos); s.position.y = 0.3;
    s.rotation.y = cfg.angle;
  });

  fires.forEach((fire, i) => {
    if (!S.fireOn[i] || !S.fireAt[i]) { fire.visible = false; return; }
    fire.visible = true;
    fire.position.copy(S.fireAt[i]);
    fire.children.forEach(c => c.quaternion.copy(camera.quaternion));
    animateFire(fire, f);
  });

  [tower1, tower2].forEach((tw, i) => {
    if (!S.towerOn[i] || !S.towerAt[i]) { tw.visible = false; return; }
    tw.visible = true; tw.position.copy(S.towerAt[i]);
  });

  animateTorches(f);
  animateMist(f);

  // mainland city crumble
  const city = mainland.getObjectByName('oldCity');
  if (city) {
    const k = S.oldCityCrumble;
    city.children.forEach((c, idx) => {
      if (c.userData.baseH) {
        const localT = clamp(k * 1.3 - (idx * 0.015), 0, 1);
        c.scale.y = 1 - localT * 0.8;
        c.position.y = c.userData.baseY * (1 - localT * 0.8);
      } else if (c.userData.parentB) {
        const p = c.userData.parentB;
        c.position.y = p.userData.baseY * (1 - (1 - p.scale.y) * 1.25) + p.userData.baseH * 0.5 * p.scale.y + 0.3;
      }
    });
  }

  sky.position.copy(camera.position);
  moon.lookAt(camera.position);

  renderer.render(scene, camera);
  return true;
};

window.TOTAL = TOTAL;
window.FPS = FPS;
window.ready = true;
console.log('Tyre v2 scene ready. Soldiers:', crowdMainland.children.length, 'Grass:', GRASS_COUNT);
