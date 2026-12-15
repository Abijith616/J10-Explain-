// Model sheet + key-frame stills (no full render). Output: output/defender/preview/
import puppeteer from 'puppeteer';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, '../output/', process.env.VARIANT ? `defender-v${process.env.VARIANT}/preview` : 'defender/preview');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const server = http.createServer((q, s) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const save = (n, d) => fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(d.split(',')[1], 'base64'));
async function open(url) {
  const p = await browser.newPage();
  p.on('console', m => console.log('[page]', m.text()));
  p.on('pageerror', e => { console.error('[page error]', e); process.exit(1); });
  await p.goto(`${base}/${url}`, { waitUntil: 'load' });
  await p.waitForFunction('window.ready === true', { timeout: 120000 });
  return p;
}
const back = [-6, 12, 8];
const SHOTS = {
  '1-front': { pos: [-6.6, 3.2, -10.2] }, '2-rear': { pos: [-7.2, 3.6, 10], light: back }, '3-side': { pos: [-13, 2.2, -0.6] },
  '4-top': { pos: [7, 7.2, -9], light: [6, 12, -7] }, '5-rear-top': { pos: [8, 7.4, 8.6], light: [6, 12, 8] }, '6-nose': { pos: [-1.6, 1.8, -12.5] },
  'd1-face': { pos: [-2.6, 1.9, -6.6], look: [-0.1, 1.15, -1.8], fov: 26 }, 'd2-tail': { pos: [-2.6, 2.1, 6.9], look: [0, 1.2, 2], fov: 28, light: back },
};
let p = await open('preview.html');
if (!process.env.VARIANT) for (const [n, s] of Object.entries(SHOTS)) save('model-' + n, await p.evaluate(s => window.shot(s), s));
await p.close();
p = await open('scene.html' + (process.env.VARIANT ? `?v=${process.env.VARIANT}` : ''));
const T = JSON.parse(fs.readFileSync(path.join(ROOT, '../output/defender/timings.json'), 'utf8'));
await p.evaluate(t => window.setup(t), T);
const t0 = Date.now(); let n = 0;
for (const sc of T.scenes) for (const u of [0, 0.15, 0.22, 0.4, 0.55, 0.7, 0.85, 0.97]) {
  const i = Math.min(Math.round(T.duration * T.fps) - 1, Math.round((sc.start + (sc.end - sc.start) * u) * T.fps));
  save(`scene-${T.scenes.indexOf(sc)}-${sc.id}-${String(i).padStart(4, '0')}`, await p.evaluate(i => window.renderFrame(i), i)); n++;
}
console.log(`stills: ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
await browser.close(); server.close();
