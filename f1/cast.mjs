// Renders the character sheets in cast.html. Output: output/f1/cast/
import puppeteer from 'puppeteer';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, '../output/f1/cast');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const server = http.createServer((q, s) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await browser.newPage();
p.on('console', m => console.log('[page]', m.text()));
p.on('pageerror', e => { console.error('[page error]', e); process.exit(1); });
await p.goto(`http://127.0.0.1:${server.address().port}/cast.html`, { waitUntil: 'load' });
await p.waitForFunction('window.ready === true', { timeout: 300000 });
const sheets = await p.evaluate(() => window.sheets);
for (const [n, d] of Object.entries(sheets)) fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(d.split(',')[1], 'base64'));
console.log('saved', Object.keys(sheets).length, 'sheets');
await browser.close(); server.close();
