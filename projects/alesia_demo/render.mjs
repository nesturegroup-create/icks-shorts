// Tyre render: Playwright headless Chrome, frame by frame, 1920x1080
// usage: node render.mjs <outdir> <range>
//   range: "a-b" or "1,2,3" (comma-separated or single)
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';

const [, , outdir, spec, step = '1', qual = '0.92'] = process.argv;
if (!outdir || !spec) { console.error('usage: node render.mjs <outdir> <range>'); process.exit(1); }
fs.mkdirSync(outdir, { recursive: true });

let frames = [];
for (const part of spec.split(',')) {
  if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let f = a; f <= b; f += +step) frames.push(f); }
  else frames.push(+part);
}

const root = process.env.WEB || path.resolve('web');
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  const ext = path.extname(p);
  const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html' : 'application/octet-stream';
  s.writeHead(200, { 'Content-Type': ct });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise(r => srv.on('listening', r));

const b = await chromium.launch({
  args: ['--use-angle=default', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-gl=angle']
});
const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
pg.on('console', m => { if (m.type() !== 'debug') console.log('PAGE', m.text()); });
pg.on('pageerror', e => console.log('ERR', e.message));

await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 180000 });
if (await pg.evaluate(() => window.err)) {
  console.log('page error:', await pg.evaluate(() => window.err));
  await b.close(); srv.close(); process.exit(1);
}

const t0 = Date.now();
let i = 0;
for (const f of frames) {
  if (process.env.RESUME && fs.existsSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`))) { i++; continue; }
  const d = await pg.evaluate(([f, q]) => {
    window.renderFrame(f);
    return document.getElementById('c').toDataURL('image/jpeg', q);
  }, [f, +qual]);
  // 4-digit padding to match GitHub Actions workflow ffmpeg pattern (f%04d.jpg)
  fs.writeFileSync(path.join(outdir, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  i++;
  if (i % 60 === 0) {
    const el = (Date.now() - t0) / 1000;
    const spf = el / i;
    const rem = (frames.length - i) * spf;
    console.log(`  ${i}/${frames.length}  ${spf.toFixed(2)} s/frame  ETA ${Math.round(rem / 60)}m`);
  }
}
const total = (Date.now() - t0) / 1000;
console.log(`done ${frames.length} frames in ${total.toFixed(1)}s = ${(total / frames.length).toFixed(2)} s/frame`);
await b.close();
srv.close();
