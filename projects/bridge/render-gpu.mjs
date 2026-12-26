// GPU-enabled renderer — tries hardware WebGL via ANGLE/D3D11
// Fallback: if hardware WebGL fails, retries with SwiftShader software mode
// usage: node render-gpu.mjs <outdir> <frames: "a-b" or "1,2,3"> [step] [quality]
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

const [,, outdir, spec, step = '1', qual = '0.96'] = process.argv;
fs.mkdirSync(outdir, { recursive: true });

let frames = [];
for (const part of spec.split(',')) {
  if (part.includes('-')) {
    const [a, b] = part.split('-').map(Number);
    for (let f = a; f <= b; f += +step) frames.push(f);
  } else frames.push(+part);
}

const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise(r => srv.on('listening', r));

// GPU-first mode: hardware WebGL via ANGLE/D3D11
const gpuArgs = [
  '--use-angle=d3d11',
  '--enable-gpu-rasterization',
  '--enable-zero-copy',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--enable-webgl2',
  '--enable-accelerated-2d-canvas',
  '--disable-gpu-sandbox',
];
const softArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const mode = process.env.MODE || 'gpu';
const args = mode === 'soft' ? softArgs : gpuArgs;
console.log(`MODE: ${mode}, args: ${args.join(' ')}`);

const b = await chromium.launch({ args });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });

let gpuInfo = null;
pg.on('console', m => {
  if (m.text().startsWith('GPU:')) gpuInfo = m.text();
  else if (!m.text().includes('WebGL-')) console.log('PAGE', m.text());
});
pg.on('pageerror', e => console.log('ERR', e.message));

await pg.goto(`http://localhost:${srv.address().port}/index.html${process.env.HASH || ''}`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) { console.log('page error'); process.exit(1); }

// detect what renderer we actually got
const rendererInfo = await pg.evaluate(() => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return { renderer: 'NO WEBGL' };
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    version: gl.getParameter(gl.VERSION),
  };
});
console.log('GPU:', JSON.stringify(rendererInfo));

const t0 = Date.now();
let rendered = 0;
for (const f of frames) {
  if (process.env.RESUME && fs.existsSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`))) continue;
  const d = await pg.evaluate(([f, q]) => {
    if (window.location.hash === '#nd') window.DEBUG_ND = 1;
    if (window.location.hash === '#e') window.DEBUG_E = 1;
    window.renderFrame(f);
    return document.getElementById('c').toDataURL('image/jpeg', q);
  }, [f, +qual]);
  fs.writeFileSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  rendered++;
  if (rendered % 10 === 0) {
    const sPerFrame = (Date.now() - t0) / rendered / 1000;
    console.log(`  ${rendered}/${frames.length} frames, ${sPerFrame.toFixed(2)}s/frame`);
  }
}
const totSec = (Date.now() - t0) / 1000;
const perFrame = totSec / Math.max(rendered, 1);
console.log(`DONE: ${rendered} frames in ${totSec.toFixed(1)}s, ${perFrame.toFixed(2)} s/frame`);
await b.close();
srv.close();
