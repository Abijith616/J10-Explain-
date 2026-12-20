// F1 model sheet: still renders of the car from several angles. Output: output/f1/preview/
import puppeteer from 'puppeteer';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, '../output/f1/preview');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((q, s) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const save = (n, d) => fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(d.split(',')[1], 'base64'));
const p = await browser.newPage();
p.on('console', m => console.log('[page]', m.text()));
p.on('pageerror', e => { console.error('[page error]', e); process.exit(1); });
await p.goto(`${base}/preview.html`, { waitUntil: 'load' });
await p.waitForFunction('window.ready === true', { timeout: 120000 });
const SHOTS = {
  '1-front-three-quarter': { pos: [6.2, 2.4, -8.2] },
  '2-side': { pos: [13.5, 0.9, -0.25], look: [0, 0.45, -0.25], fov: 26 },
  '3-rear-three-quarter': { pos: [-6.4, 2.6, 8.4], light: [-5, 10, 6] },
  '4-front-wing-closeup': { pos: [2.3, 0.8, -6.0], look: [0, 0.22, -2.6], fov: 26 },
  '5-front-low': { pos: [0.6, 0.55, -9.5], look: [0, 0.4, -1], fov: 22 },
  '6-top': { pos: [0, 13, 0.4], look: [0, 0, -0.25], fov: 30, light: [-3, 12, -2] },
  '7-cockpit-halo': { pos: [2.4, 1.7, -2.9], look: [0, 0.8, -0.5], fov: 28 },
  '8-hero-left': { pos: [-6.6, 2.1, -7.4], look: [0, 0.4, -0.3] },
  '9-low-hero': { pos: [6.2, 0.85, -6.9], look: [0, 0.45, -0.4], fov: 26 },
};
for (const [n, s] of Object.entries(SHOTS)) save(n, await p.evaluate(s => window.shot(s), s));
console.log('saved', Object.keys(SHOTS).length, 'stills');
await browser.close(); server.close();
