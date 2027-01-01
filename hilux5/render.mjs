// node render.mjs stills            -> review stills in output/hilux5/stills
// node render.mjs frames <k> <n>    -> every frame of shard k of n into build/frames
import puppeteer from 'puppeteer';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), [mode, k = 0, n = 1] = process.argv.slice(2);
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'timings.json'))), N = Math.round(T.duration * T.fps);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const p = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const br = await puppeteer.launch(process.env.LOCAL ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-webgl'] } : { headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const pg = await br.newPage();
pg.on('console', m => console.log('[page]', m.text())); pg.on('pageerror', e => { console.error('[page error]', e.message, e.stack); process.exit(1); });
await pg.setViewport({ width: 1080, height: 1920 });
await pg.goto(`http://127.0.0.1:${srv.address().port}/scene.html${process.env.LOCAL ? '?pr=' + (process.env.PR || 0.6) : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await pg.waitForFunction('window.ready === true', { timeout: 240000 }); await pg.evaluate(t => window.setup(t), T);
const list = [], out = mode === 'stills' ? path.join(ROOT, '../output/hilux5/stills') : path.join(ROOT, mode === 'strip' ? 'build/strip' : 'build/frames');
fs.mkdirSync(out, { recursive: true });
if (mode === 'stills') T.scenes.forEach((s, j) => (!process.env.ONLY || process.env.ONLY.split(',').includes(s.id)) && (process.env.AT || '.12,.5,.92').split(',').map(Number).forEach((f, q) => list.push([Math.floor((s.start + f * (s.end - s.start)) * T.fps), `${String(j).padStart(2, '0')}-${s.id}-${'abc'[q]}`])));
else if (mode === 'strip') for (let i = 0; i < N; i += 8) list.push([i, `s${String(i).padStart(5, '0')}`]);
else for (let i = Math.floor(N * k / n); i < Math.floor(N * (+k + 1) / n); i++) list.push([i, `f${String(i).padStart(5, '0')}`]);
const mine = mode !== 'frames' ? list.filter((_, i) => i % n == k) : list, t0 = Date.now();
for (const [c, [i, name]] of mine.entries()) { const d = await pg.evaluate(i => window.renderFrame(i), i); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); if (c % 30 === 0) console.log(`${c}/${mine.length} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
console.log(`done ${mine.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`); await br.close(); srv.close();
