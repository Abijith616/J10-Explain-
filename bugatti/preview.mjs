// node preview.mjs <k> <n>  -> asset stills in ../output/bugatti/assets
import puppeteer from 'puppeteer';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), [k = 0, n = 1] = process.argv.slice(2), out = path.join(ROOT, '../output/bugatti/assets'); fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const p = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const br = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] }), pg = await br.newPage();
pg.on('console', m => console.log('[page]', m.text())); pg.on('pageerror', e => { console.error('[page error]', e.message, e.stack); process.exit(1); });
await pg.goto(`http://127.0.0.1:${srv.address().port}/preview.html`); await pg.waitForFunction('window.ready === true', { timeout: 120000 });
for (const [i, s] of (await pg.evaluate(() => window.list)).entries()) if (i % n == k) { fs.writeFileSync(path.join(out, s + '.jpg'), Buffer.from((await pg.evaluate(s => window.shot(s), s)).split(',')[1], 'base64')); console.log(s); }
await br.close(); srv.close();
