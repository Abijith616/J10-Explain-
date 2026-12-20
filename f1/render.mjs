// Renders the F1 episode (scene.html) frame by frame in headless Chrome (software WebGL).
import puppeteer from 'puppeteer';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const timings = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/timings.json'), 'utf8'));
const N = Math.round(timings.duration * timings.fps);
const framesDir = path.join(ROOT, 'build/frames');
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  protocolTimeout: 600000,
});
const page = await browser.newPage();
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => { console.error('[page error]', e); process.exit(1); });
await page.setViewport({ width: 1080, height: 1920 });
await page.goto(`http://127.0.0.1:${port}/scene.html`, { waitUntil: 'load' });
await page.waitForFunction('window.ready === true', { timeout: 120000 });
await page.evaluate(t => window.setup(t), timings);

const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const data = await page.evaluate(i => window.renderFrame(i), i);
  fs.writeFileSync(path.join(framesDir, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
  if (i % 60 === 0) console.log(`frame ${i}/${N}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
console.log(`rendered ${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
await browser.close();
server.close();
