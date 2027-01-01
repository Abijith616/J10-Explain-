// "Pick any vehicle on Earth, and you pick a Toyota?" Hilux v5. Realistic trucks in the usual cartoon world, mostly wide, no on-screen text.
// Deterministic: renderFrame(i) depends only on i. Metres, y up, vehicles face +x. C.<name> = time a word is spoken.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, M, mesh, box, bake, makeHatch } from './kit.js';
import { buildChiron } from './chiron.js';
import { buildNewHilux } from './real/new-hilux.js';
import { buildOldHilux } from './real/old-hilux.js';
import { makeEnv } from './real/look.js';
import { loadChars, makeChar, pose } from './people.js';
import { addFace, setMood as mood, drawFace } from './expr.js';
import { buildSets, makeBoxy, PROP, cyl } from './world.js';
import { buildSets5, makeTank, makeHeli, makeMonster, makeBus, makeCrane, makeCaravan, makeFireEngine, makeFallTree, makeGull, makeRoach, caseOf, makeCash, makeMug, makeNuke } from './sets5.js';

const W = 720, H = 1280, PR = +(new URLSearchParams(location.search).get('pr') || 1.5), PI = Math.PI;
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(); scene.background = new THREE.Color(); scene.fog = new THREE.Fog('#fff', 50, 260);
const camera = new THREE.PerspectiveCamera(47, W / H, .15, 1400), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025;
const beam = new THREE.SpotLight('#fff1cf', 0, 60, .5, .6, 1.2), glow = new THREE.PointLight('#ff8a3a', 0, 16, 1.4); scene.add(beam, beam.target, glow);
// sky, haze and light for each mood; r = how strongly the sky reflects in the trucks
const ENV = {
  day: { haze: '#e2e6dc', top: '#6fa9cf', sky: '#f6f4ea', gnd: '#a3967c', hi: 1.55, sun: '#fff3dc', si: 2.6, d: [12, 22, 17], near: 60, far: 280, r: 1 },
  back: { haze: '#e2e6dc', top: '#6fa9cf', sky: '#f6f4ea', gnd: '#a3967c', hi: 1.75, sun: '#fff3dc', si: 2.5, d: [12, 22, -15], near: 60, far: 280, r: 1 },
  doom: { haze: '#f08a4a', top: '#7a3040', sky: '#ffc4a0', gnd: '#8a5a50', hi: 1.45, sun: '#ff9a5a', si: 2.4, d: [-10, 14, -12], near: 40, far: 260, r: .7 },
  past: { haze: '#d8e2e2', top: '#7fa9c4', sky: '#f0f5f4', gnd: '#94a084', hi: 1.55, sun: '#fff6e6', si: 2.5, d: [13, 23, 16], near: 70, far: 300, r: .95 },
  dusk: { haze: '#d98a6a', top: '#3f3a66', sky: '#c9a3b4', gnd: '#5e4a5a', hi: 1.0, sun: '#ff9a62', si: 1.5, d: [-16, 9, 10], near: 50, far: 260, r: .4 },
  high: { haze: '#d8e2e2', top: '#7fa9c4', sky: '#f0f5f4', gnd: '#94a084', hi: 1.55, sun: '#fff6e6', si: 2.5, d: [15, 25, 19], near: 130, far: 620, r: .95 },
  night: { haze: '#2c3a5c', top: '#0d1530', sky: '#7f96cc', gnd: '#2c334c', hi: 1.55, sun: '#b8ccf6', si: 1.7, d: [-9, 20, 13], near: 40, far: 210, r: .28 },
  dusty: { haze: '#e6c795', top: '#9aa0a0', sky: '#fff0d6', gnd: '#a08a6c', hi: 1.6, sun: '#ffe2b0', si: 2.5, d: [9, 20, 18], near: 40, far: 210, r: .85 },
  golden: { haze: '#fbdca4', top: '#7fb4cf', sky: '#fff0d6', gnd: '#a59a70', hi: 1.45, sun: '#ffdc9e', si: 2.9, d: [13, 15, 14], near: 60, far: 290, r: .95 },
  blast: { haze: '#f7b46a', top: '#a0553f', sky: '#ffd9a8', gnd: '#a07a58', hi: 1.6, sun: '#ffb45e', si: 3.0, d: [22, 12, 6], near: 70, far: 330, r: .8 },
  dawn: { haze: '#ffd2a0', top: '#6f9ccc', sky: '#ffeeda', gnd: '#a59680', hi: 1.5, sun: '#ffd6a0', si: 2.9, d: [14, 13, 17], near: 60, far: 300, r: 1 },
};
const domeG = new THREE.SphereGeometry(1100, 24, 16); domeG.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(domeG.attributes.position.count * 3), 3));
const dome = new THREE.Mesh(domeG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); dome.renderOrder = -1; scene.add(dome);
const { ST, X } = buildSets(scene), B = buildSets5(scene); Object.assign(ST, B.ST); const Y = B.X; Y.fl; scene.attach(Y.tw);

// ============================================================ actors
const add = o => { scene.add(o); return o; };
const env = makeEnv(renderer), truck = add(buildNewHilux()), old = add(buildOldHilux());
const TM = []; for (const c of [truck, old]) c.traverse(o => { if (!o.isMesh) return; o.castShadow = !o.material.transparent; o.receiveShadow = true; const m = o.material; if (m.isMeshStandardMaterial && !TM.includes(m)) { m.envMap = env; m.userData.k = m.envMapIntensity; TM.push(m); } });
const GL = [truck, old].map(c => [c.userData.mats.glass, c.userData.mats.glass.opacity]), RED = [truck, old].map(c => [c.userData.mats.red, c.userData.mats.red.userData.weather, c.userData.mats.red.userData.weather.clone(), c.userData.mats.red.color.clone()]);
const sport = add(buildChiron({ paint: '#3d8f95' })), boxy = add(makeBoxy()), hatch = add(makeHatch('#7d95a8')), tank = add(makeTank()), heli = add(makeHeli()), monster = add(makeMonster()), bus = add(makeBus());
const crane = add(makeCrane()), caravan = add(makeCaravan()), engine = add(makeFireEngine()), ftree = add(makeFallTree()), gull = add(makeGull()), nuke = add(makeNuke()), cash = add(makeCash()), mug = add(makeMug());
const wball = add(new THREE.Group()); mesh(wball, new THREE.SphereGeometry(.95, 16, 12), '#3a3f45'); mesh(wball, new THREE.TorusGeometry(.2, .06, 6, 12), '#59636b', 0, 1.05, 0); bake(wball);
const roach = [['#8a4a24', null], ['#a05a2a', 'sun'], ['#7a3f20', 'shades'], ['#96522a', null], ['#8a4a24', 'sun']].map(([c, h]) => add(makeRoach(c, h))), cases = ['#c9473a', '#3d7fb5', '#e0a92e', '#4f8a72'].map(c => add(caseOf(c)));
const torch = add(new THREE.Group()); cyl(torch, .035, .9, '#6d4a36', 0, 0, 0, 'y', 7); cyl(torch, .07, .16, '#3a2618', 0, .48, 0, 'y', 8); bake(torch);
const spanner = add(PROP.spanner()), toolbox = add(PROP.toolbox()), revL = [-.71, .71].map(z => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(.03, .13, .15), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }))); m.userData.z = z; return m; });
await loadChars(['male-f', 'worker', 'female-f', 'male-b', 'female-d', 'male-a', 'male-c', 'female-a', 'female-b', 'male-d', 'male-e']);
const you = add(makeChar('male-f', { height: 1.75 })), folk = ['worker', 'female-f', 'male-b', 'female-d', 'male-a', 'female-a', 'male-c'].map(n => add(makeChar(n, { height: 1.72 })));
const tint = (c, col) => { c.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(col); } }); return c; };
const Z = ['male-a', 'female-b', 'male-c', 'female-a', 'male-d', 'female-d', 'male-e', 'male-b', 'female-f', 'male-a', 'female-b', 'male-d', 'male-c', 'female-a', 'male-e', 'male-b'].map((n, i) => tint(add(makeChar(n, { height: 1.62 + .2 * hash(i) })), ['#8fc07a', '#a3c98a', '#7fae78'][i % 3]));
for (const c of [you, ...folk, ...Z]) addFace(c);
// the driver: same man with a smaller head, hung from his head so it always sits in the right place
const mate = (() => { const c = makeChar('male-f', { height: 1.3 }); addFace(c); const u = c.userData, g = new THREE.Group(); u.bones.head.scale.setScalar(.66); c.rotation.y = PI / 2; g.add(c); pose(c, 'drive', .3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z); g.userData = { c }; return add(g); })();
// the sheet over the truck: a grid that always rests on whatever is under it
const shG = new THREE.PlaneGeometry(1, 1, 64, 34), sheet = add(new THREE.Mesh(shG, new THREE.MeshStandardMaterial({ color: '#b9a888', roughness: .95, side: THREE.DoubleSide, flatShading: true }))); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false;
function setSheet(x0, z0, pull) { // truck faces +z; the sheet slides off towards -z
  const body = (a, b) => { if (Math.abs(a) > 3.08) return .05; const top = a > 1.7 ? 1.40 : a > .5 ? lerp(1.96, 1.42, (a - .5) / 1.2) : a > -1.3 ? 1.98 : a > -1.8 ? lerp(1.98, 1.5, (-1.3 - a) / .5) : 1.5, e = Math.abs(b) < 1.16 ? 1 : 1 - smooth(1.16, 1.34, Math.abs(b)), f = 1 - smooth(2.9, 3.08, Math.abs(a)); return lerp(.05, top, Math.min(e, f)); }; const p = shG.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = (i % 65) / 64, v = Math.floor(i / 65) / 34, a0 = lerp(-3.6, 3.5, u), b = lerp(-1.95, 1.95, v), a = a0 - pull * (1 + .1 * Math.sin(v * 9)), fold = .05 * Math.sin(u * 46 + v * 8) * Math.sin(v * 21), h = body(a, b) + .04 + Math.abs(fold) * .9 + (pull > .05 ? .22 * Math.abs(Math.sin(u * 15 - pull * 3)) * Math.min(1, pull) * (a < -2.7 ? .6 : 1) : 0); p.setXYZ(i, x0 + b * (Math.abs(b) > 1.2 ? .9 : 1), h, z0 + a); } p.needsUpdate = true; shG.computeVertexNormals(); }

const ropes = Array.from({ length: 10 }, () => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), M('#2d3135'))); m.castShadow = true; return m; }); let ri = 0;
function rope(a, b, r = .03, c = '#2d3135') { const m = ropes[ri++]; if (!m) return; m.visible = true; m.material = M(c); m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(r, a.distanceTo(b), r); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); }
const pool = Array.from({ length: 760 }, () => add(new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })))); let pi = 0;
function part(x, y, z, s, c, o = 1, sy = 1, em = .35) { if (pi >= pool.length || s <= 0 || o <= .01) return; const m = pool[pi++]; m.visible = true; m.castShadow = o > .9; m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.material.color.set(c); m.material.opacity = Math.min(1, o); m.material.emissive.set(o < 1 || em > .35 ? c : '#000'); m.material.emissiveIntensity = em; m.rotation.set(x * 2, y * 2, z); }
function dust(x, y, z, age, n = 10, R = 2, s = .8, life = .7, c = '#d9c8a4') { if (age < 0 || age > life) return; const k = age / life; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + x; part(x + Math.cos(a) * R * ease(k), y + .12 + k * .6 * s, z + Math.sin(a) * R * ease(k), s * lerp(.5, 1.3, k), c, .8 * (1 - k)); } }
const trail = (x, y, z, dx, dz, t, n = 14, s = .8, o = .55, c = '#cdb78e') => { for (let i = 0; i < n; i++) { const a = (t * .9 + i / n) % 1, q = i % 2 ? .75 : -.75; part(x + dx * a * 3.4 - dz * q, y + .15 + a * .8, z + dz * a * 3.4 + dx * q, s * (.3 + a), c, o * (1 - a) * Math.min(1, a * 7)); } };
function smokeCol(x, y, z, t, h = 8, n = 14, s = 1.4, c = '#4b4644', o = .5) { for (let i = 0; i < n; i++) { const a = (t * .22 + i / n) % 1; part(x + a * a * h * .35 + Math.sin(i * 4 + a * 5) * .3, y + a * h, z + Math.cos(i * 3) * .3, s * (.35 + a * 1.5), c, o * (1 - a) * Math.min(1, a * 9)); } }
function flames(x, y, z, t, w, d, n, h, k = 1) { for (let i = 0; i < n; i++) { const a = (t * (1.5 + .7 * hash(i)) + hash(i + 7)) % 1, px = x + (hash(i * 3) - .5) * w, pz = z + (hash(i * 5 + 1) - .5) * d; part(px + .12 * Math.sin(t * 9 + i), y + a * h * (.6 + .6 * hash(i + 2)), pz, k * (.65 * (1 - a) + .08), a < .3 ? '#ffe07a' : a < .6 ? '#fb8a1c' : '#d9480f', .97, 1.6, .42); } }
function burst(x, y, z, a, s = 3, n = 26) { if (a < 0 || a > 1.6) return; for (let i = 0; i < n; i++) { const u = hash(i) * 6.283, v = hash(i + 3), q = 1 - Math.exp(-a * 5), R = s * (.4 + .8 * hash(i + 6)) * q; if (a < .35) part(x + Math.cos(u) * R, y + v * s * q, z + Math.sin(u) * R, s * .55 * (1 - a / .35), i % 2 ? '#ffd35a' : '#ff7a2e', 1, 1, 1.3); part(x + Math.cos(u) * R * 1.3, y + v * s * 1.5 * q + a, z + Math.sin(u) * R * 1.3, s * (.3 + .5 * q), ['#5a4a46', '#7a625a', '#463c3c'][i % 3], .7 * (1 - a / 1.6)); } }
// a meteor on its way from p0 to p1; k > 1 = it has landed, a = seconds since
function meteor(p0, p1, k, T, s = 1) { if (k < 0) return; if (k >= 1) { burst(p1.x, p1.y, p1.z, (k - 1) * T, 4.2 * s, 20); return; } const q = vlerp(p0, p1, k), d = p0.clone().sub(p1).normalize(); for (let i = 0; i < 15; i++) part(q.x + d.x * i * 1.1 * s, q.y + d.y * i * 1.1 * s, q.z + d.z * i * 1.1 * s, s * (1.5 - i * .085), i < 1 ? '#fff2c0' : i < 4 ? '#ffc04a' : i < 9 ? '#ff7a2e' : '#8a4a40', i < 9 ? .95 : .55, 1, i < 9 ? 1.4 : .4); }

// ============================================================ helpers
const setCam = (p, l, f = 47) => { camera.position.copy(p); camera.fov = f; camera.updateProjectionMatrix(); camera.lookAt(l); };
const shake = (k, t) => camera.position.add(V(k * Math.sin(t * 71), k * Math.cos(t * 83), 0)), show = k => { ST[k].g.visible = true; };
function put(c, x = 0, z = 0, ry = 0, { y = 0, pitch = 0, tilt = 0, d = 0 } = {}) { c.visible = true; c.position.set(x, y, z); c.rotation.set(tilt, ry, pitch, 'YXZ'); if (c.userData.roll) c.userData.roll(d); return c; }
const see = (c, o) => { c.userData.mats.glass.opacity = o; };
function drive(c, { look = 0, nod = 0, arm = null } = {}) { mate.visible = true; c.add(mate); mate.position.copy(c === old ? V(-.10, 1.28, -.33) : V(.16, 1.33, -.38)); mate.position.y += c.userData.body.position.y; see(c, .22); pose(mate.userData.c, 'drive', .3, { head: [nod, look, 0], ...(arm ? { 'arm-right': arm } : {}) }); return mate.userData.c; }
function person(c, x, z, ry, clip = 'idle', t = 0, tw, y = 0) { c.visible = true; c.position.set(x, y, z); c.rotation.set(0, ry, 0); pose(c, clip, t, tw); return c; }
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), cheer = k => ({ 'arm-right': [0, 0, -2.1 * k], 'arm-left': [0, 0, 2.1 * k] });
const idle = t => t % 1.33, walk = d => (d / 1.35 * .667) % .667, panic = (t, i) => ({ 'arm-right': [0, 0, -2.3 + .4 * Math.sin(t * 17 + i)], 'arm-left': [0, 0, 2.3 + .4 * Math.sin(t * 15 + i)] });
const sag = (c, dy, rz = 0) => { c.userData.body.position.y = dy; c.userData.body.rotation.z = rz; };
const lamps = (c, k) => { const m = c.userData.mats; m.lamp.emissiveIntensity = lerp(.35, 3.2, k); m.core.emissiveIntensity = lerp(.16, 2.6, k); m.guide.emissiveIntensity = lerp(.05, 2.2, k); }, brake = (c, k) => { c.userData.mats.tail.emissiveIntensity = lerp(.12, 2.2, k); };
const at = (c, x, y, z) => { c.updateMatrixWorld(true); return c.localToWorld(V(x, y, z)); };
const obj = (p, x, y, z, ry = 0, s = 1) => { p.visible = true; p.position.set(x, y, z); p.rotation.set(0, ry, 0); p.scale.setScalar(s); return p; };
function exhaust(c, t, n = 6, k = 1, col = '#8f8a84') { const q = at(c, -2.6, .42, .45), b = at(c, -3.6, .7, .45).sub(q); for (let i = 0; i < n; i++) { const a = (t * 1.5 + i / n) % 1; part(q.x + b.x * a, q.y + .5 * a, q.z + b.z * a, .16 + .42 * a, col, .5 * k * (1 - a)); } }
// how battered the old truck is: soot, rust, faded and darkened paint
const batter = (k, c = old) => { const R = RED[c === old ? 1 : 0], w = R[1]; w.copy(R[2]); w.x = lerp(w.x, .75, k); w.y = lerp(w.y, 1.0, k); w.z = lerp(w.z, .8, k); w.w = lerp(w.w, 1.6, k); R[0].color.copy(R[3]).multiplyScalar(lerp(1, .55, k)); };
const actors = [truck, old, sport, boxy, hatch, tank, heli, monster, bus, crane, caravan, engine, ftree, gull, nuke, cash, mug, wball, torch, spanner, toolbox, sheet, mate, you, ...folk, ...Z, ...roach, ...cases, ...revL];
function reset() {
  for (const k in ST) ST[k].g.visible = false; for (const o of actors) o.visible = false; for (const p of pool) p.visible = false; for (const r of ropes) r.visible = false; pi = ri = 0; scene.add(mate); beam.intensity = glow.intensity = 0; glow.distance = 16; glow.color.set('#ff8a3a'); Y.tw.visible = Y.green.visible = false; Y.stump.visible = false; Y.tw.position.set(0, 0, 0);
  for (const c of [truck, old]) { sag(c, 0); c.userData.steer(0); c.userData.tailgate.rotation.z = 0; lamps(c, 0); brake(c, 0); batter(0, c); } GL.forEach(([m, o]) => { m.opacity = o; });
  X.tower.visible = false; X.heap.g.visible = false; X.gauge.userData.set(0); X.glow.emissiveIntensity = 0; Y.fl.forEach((f, i) => { f.visible = true; f.position.set(0, i * Y.TH, 0); f.rotation.set(0, 0, 0); }); for (const b of Y.bl) { b.p.rotation.set(0, 0, 0); b.p.visible = true; }
  for (const o of [ftree, caravan, wball, engine, hatch, boxy, sport, crane, tank, heli, monster, bus, gull, spanner, torch, ...roach, ...cases]) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); } caravan.userData.burst(0); tank.userData.turret.rotation.y = 0; tint; for (const c of [you, ...folk, ...Z, mate.userData.c]) mood(c, 'calm'); for (const r of roach) { r.userData.head.rotation.set(0, 0, 0); r.userData.arms.forEach(a => a.rotation.set(0, 0, 0)); }
}
const heapY = d => 1.72 * (1 - smooth(1.2, 6.6, Math.abs(d))), SEA = x => -.24 - .0751 * x;
// the crane hangs its ball at p (world) by a cable from the boom tip
const hang = p => { const a = at(crane, ...crane.userData.tip.toArray()); wball.visible = true; wball.position.copy(p); rope(a, p.clone().add(V(0, 1.1, 0)), .035); };
// every vehicle on Earth (or most of them): an aisle down the airfield
function fleet(t) { put(sport, -7.2, 1, .25); put(heli, -7.4, -9, .3); put(tank, -7.0, -20, .12); put(monster, 7.2, 0, PI - .25); put(bus, 8.2, -9, PI - .15); put(boxy, 6.9, -18.5, PI - .2); heli.userData.rotor.rotation.y = t * 2.2; }
const HZ = -31;                                                          // where the sheet is waiting
const birds = (x, y, z, t, n = 9) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + t * .5; part(x + Math.cos(a) * 4 + i * .5, y + Math.sin(a * 2) * 1.2 + i * .25, z + Math.sin(a) * 3, .32, '#3c3a3a', 1, .25 + .25 * Math.abs(Math.sin(t * 11 + i))); } };
// things that stay lying around on the test field
function field({ treeDown = 0, van = null } = {}) { show('field'); obj(ftree, 7.6, 0, 0); ftree.rotation.z = -treeDown * 1.47; if (van) { obj(caravan, ...van, .2); caravan.userData.burst(3); } }
let C = {};

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  begun(lt, d, t) {                                                        // an ordinary street, until it isn't
    show('town'); const k = smooth(.35, .95, lt); meteor(V(-34, 78, -60), V(-8, 9, -66), (lt - .15) / .75, .75, 1.3); meteor(V(36, 84, -50), V(7, 0, -36), (lt - .5) / .75, .75, 1.1); meteor(V(-8, 90, -110), V(14, 12, -92), (lt - .35) / .9, .9, 1.7); meteor(V(-40, 70, -40), V(-4, 0, -20), (lt - .95) / .7, .7, 1); meteor(V(18, 80, -70), V(2, 40, -84), (lt - .95) / 1.5, 1.5, 1.4);
    folk.slice(0, 6).forEach((c, i) => { const go = smooth(.3, .55, lt - i * .04), run = Math.max(0, lt - .42 - i * .04), x = [-3.0, 2.6, -1.4, 3.6, .2, -4.2][i], z = [-3, -6, 1, -1, -10, -13][i] + run * 6.4; person(c, x, z, lerp([1.2, -2.2, 2.6, -1, 3, 2][i], 0, go), run > 0 ? 'sprint' : 'idle', run > 0 ? (run * 1.1) % .6 : idle(t + i), run > 0 ? panic(t, i) : {}); mood(c, 'calm', 'scared', go * 2); });
    person(you, 1.5, 8.4, PI * (1 - smooth(1.2, 1.5, lt)) + .1, 'idle', idle(t), { head: [-.35 * (1 - smooth(1.1, 1.4, lt)), 0, 0] }); mood(you, 'shock'); setCam(vlerp(V(.6, 3.6, 21.5), V(.4, 3.0, 19.2), inOut(lt / d)), V(0, 6.4, -12)); shake(.05 * smooth(.9, 1.1, lt), t); return { f: V(0, 0, 0), e: 24, env: 'day', to: 'doom', k };
  },
  any(lt, d, t) {
    show('air'); fleet(t); put(truck, 0, HZ, -PI / 2); truck.visible = false; sheet.visible = true; setSheet(0, HZ, 0); person(you, 0, 13.4 - 1.5 * lt, PI, 'walk', walk(lt * 1.5), { head: [0, .55 * Math.sin(lt * 3.1), 0] });
    setCam(vlerp(V(0, 7.4, 31), V(0, 10.6, 37), inOut(lt / d)), V(0, 2.4, -9)); return { f: V(0, 0, -6), e: 30, env: 'day' };
  },
  walkby(lt, d, t) {                                                       // straight past all of it
    show('air'); fleet(t); sheet.visible = true; setSheet(0, HZ, 0); const z = -12.4 - 5.2 * lt; person(you, -1.4, z, PI, 'walk', walk(lt * 5.2 * .8), {}); you.rotation.y = PI; const g = at(tank, -.5, 2.42, .3); person(folk[2], g.x, g.z, face(g.x, g.z, -1.4, z), 'idle', idle(t), { head: [.12, 0, 0] }, g.y - .55); mood(folk[2], 'think', 'shock', smooth(1.1, 1.5, lt)); tank.userData.turret.rotation.y = -Math.atan2(z + 20, 5.6) * .35;
    setCam(vlerp(V(2.9, 5.0, -2.2), V(2.5, 4.4, -5.6), inOut(lt / d)), vlerp(V(-2.0, 1.9, -19), V(-1.3, 1.6, -25), inOut(lt / d))); return { f: V(0, 0, -20), e: 16, env: 'day' };
  },
  sheet(lt, d, t) {
    show('air'); put(truck, 0, HZ, -PI / 2); const k = Math.pow(clamp((lt - .42) / .95), 1.7), pull = 8.2 * k; sheet.visible = true; setSheet(0, HZ, pull); const z = HZ - 3.75 - 4.4 * k; person(you, 0, z, 0, k > 0 && k < 1 ? 'walk' : 'idle', k > 0 && k < 1 ? walk(-4.4 * k + 9) : idle(t), { 'arm-right': [-1.45, 0, .1], 'arm-left': [-1.45, 0, -.1] }); mood(you, 'calm', 'joy', k * 2); if (k > .05) for (let i = 0; i < 46; i++) { const a = clamp((lt - .45 - hash(i) * .6) / .9); if (a > 0) part((hash(i + 2) - .5) * 3, .8 + 1.5 * hash(i + 3) + a * .9, HZ + 2.6 - 5.4 * hash(i + 4) - a * 1.2, .25 + .8 * a, '#ddd0b2', .5 * (1 - a)); }
    setCam(vlerp(V(5.6, 2.9, HZ + 11.6), V(4.7, 2.4, HZ + 10.4), inOut(lt / d)), V(.1, 1.7, HZ)); return { f: V(0, 0, HZ), e: 9, env: 'day' };
  },
  hilux(lt, d, t) {                                                        // the face
    show('air'); put(truck, 0, HZ, -PI / 2); const a = t - C.hilux, on = a < -.05 ? 0 : a < .06 ? 1 : a < .12 ? .2 : 1; lamps(truck, on); sag(truck, a > 0 ? -.012 * Math.sin(a * 26) * Math.exp(-a * 5) : 0); const k = lt / d, p = at(truck, lerp(5.9, 5.3, k), 1.25, lerp(2.1, 1.5, k)), l = at(truck, 2.0, .98, .12); setCam(p, l, 40); return { f: V(0, 0, HZ), e: 6, env: 'day' };
  },
  farm(lt, d, t) {                                                         // the best thousand pounds ever spent
    show('farm'); put(old, .4, -.6, -.72); const give = smooth(C.pounds - .9, C.pounds - .35, t), yay = smooth(C.pounds - .3, C.pounds - .05, t), hop = yay * .35 * Math.abs(Math.sin((t - C.pounds) * 8)); const bx = -1.55, sx = .15, z = 4.5; person(folk[4], bx, z, PI / 2 - .35, 'idle', idle(t), { 'arm-right': [-1.35 * (1 - yay), 0, .1], head: [0, lerp(.0, -.3, yay), 0] }); mood(folk[4], 'calm', 'happy', smooth(.5, 1, lt));
    person(folk[0], sx + .5 * yay, z - .1, -PI / 2 + .45 + yay * 1.2, 'idle', idle(t + .4), yay > .05 ? cheer(yay * 1.05) : { 'arm-left': [-1.2 * give, 0, 0] }, hop); mood(folk[0], yay > .05 ? 'happy' : 'think', yay > .05 ? 'joy' : 'happy', yay > .05 ? yay : give); const q = vlerp(V(bx + .62, 1.0, z + .1), V(sx - .5, 1.0, z + .1), give); if (yay > .05) q.set(sx + .5, 2.05 + hop, z + .25); obj(cash, q.x, q.y, q.z, .3, 1.25); cash.rotation.z = yay * .4 * Math.sin(t * 9); birds(-8 + 2 * lt, 13, -18, t, 6);
    setCam(vlerp(V(4.6, 4.2, 19.5), V(1.6, 2.7, 14.4), inOut(lt / d)), vlerp(V(-.2, 3.0, -3), V(-.1, 1.8, 0), inOut(lt / d))); return { f: V(0, 0, 0), e: 15, env: 'past' };
  },
  murder(lt, d, t) {                                                       // it didn't do anything
    field(); put(old, 0, 0, -PI / 2 + .25); const k = ease(lt / 1.25); put(crane, lerp(-17, -9.4, k), -6.5, 0); const b = at(crane, ...crane.userData.tip.toArray()); hang(V(b.x + .7 * Math.sin(t * 3.4), 6.4, b.z)); put(hatch, lerp(24, 9.6, k), -5.4, -.1); put(caravan, lerp(19, 4.7, k), -5.0, -.1); put(engine, lerp(-16, -5.6, k), 5.4, -.2, {}); person(folk[1], lerp(9, 3.7, k), 4.6, face(3.7, 4.6, 0, 0) + .2, k < .98 ? 'walk' : 'idle', k < .98 ? walk(5 * k) : idle(t), { 'arm-right': [-2.3, 0, 0] }); mood(folk[1], 'smug'); const h = at(folk[1], -.34, 1.75, .35); obj(torch, h.x, h.y, h.z); flames(h.x, h.y + .55, h.z, t, .1, .1, 9, .6, .36);
    setCam(vlerp(V(.6, 7.2, 23.5), V(.3, 9.6, 26.5), inOut(lt / d)), V(0, 2.6, -2)); return { f: V(0, 0, 0), e: 18, env: 'past' };
  },
  tree(lt, d, t) {
    const a = t - C.treehit, hx = 4.55, v = 15, x = a < 0 ? hx + v * a : hx - .35 * ease(a * 3), f = a > 0 ? clamp(Math.pow(a / .68, 2)) : 0; field({ treeDown: a > .0 ? Math.max(.04, f) - (f >= 1 ? .03 * Math.exp(-(a - .68) * 6) * Math.abs(Math.sin((a - .68) * 18)) : 0) : 0 }); put(old, x, 0, 0, { d: x, pitch: a > 0 ? -.07 * Math.exp(-a * 6) * Math.cos(a * 20) : 0 }); drive; if (a < 0) trail(x - 2, 0, 0, -1, 0, t, 16, .9, .5); dust(6.4, .3, 0, a, 12, 2.2, .9, .8); if (a > 0) for (let i = 0; i < 34; i++) { const b = a * (1 + hash(i)); part(7 + (hash(i + 1) - .5) * 4 + b * 2, 5.6 + 2 * hash(i + 2) - 3.4 * b * b, (hash(i + 3) - .5) * 4, .24, ['#6f9a4a', '#82a854'][i % 2], 1, .4); } if (f >= 1) dust(13, .2, 0, a - .68, 18, 3.4, 1.4, .8);
    setCam(vlerp(V(3.0, 4.2, 21.5), V(5.2, 4.0, 21.5), inOut(lt / d)), vlerp(V(3.0, 2.9, 0), V(6.4, 2.7, 0), inOut(lt / d))); shake(a > 0 ? .14 * Math.exp(-a * 6) : 0, t); return { f: V(6, 0, 0), e: 14, env: 'past' };
  },
  sea(lt, d, t) {                                                          // the gull had the better seat
    show('sea'); const lvl = lerp(-.55, 2.15, inOut((lt + .05) / (d * .86))); X.setSea(lvl, t); const fl = smooth(.9, 1.9, lvl) * .1; put(old, -.6, 0, .0, { y: SEA(-.6) + .12 + fl, pitch: -.075 + .03 * Math.sin(t * 3) * fl * 6, tilt: .05 * Math.sin(t * 2.6) * fl * 6 }); lamps(old, .6); const roof = at(old, -.2, 1.77, 0), w = lvl + X.wave(roof.x, roof.z, t) * .7 - .08; obj(gull, roof.x, Math.max(roof.y, w), roof.z, -.7 + .25 * Math.sin(t * 2.4), 1.5); gull.rotation.z = w > roof.y ? .1 * Math.sin(t * 5) : 0;
    for (let i = 0; i < 46; i++) { const a = (t * 1.4 + hash(i)) % 1, s = i % 2 ? 1 : -1; if (lvl < 1.75) part(-.6 + (hash(i + 3) - .5) * 5, lvl + .1 + 1.3 * a * (1 - a) * 2.2 * hash(i + 9), s * (.95 + a * .8), .1 + .2 * hash(i + 5), '#eef7f8', .85 * (1 - a)); } for (let i = 0; i < 16; i++) { const a = (t * .9 + i / 16) % 1; part(-.8 + hash(i) * 2.4, lvl + .05 + a * .3, (hash(i + 2) - .5) * 1.6, .1 + .22 * a, '#ffffff', .8 * (1 - a)); }
    setCam(vlerp(V(9.6, 5.6, 13.0), V(8.4, 5.0, 11.6), lt / d), V(-.8, 1.7, 0)); return { f: V(0, 0, 0), e: 12, env: 'past' };
  },
  caravan(lt, d, t) {
    const a = t - C.drop; field({ treeDown: 1 }); put(old, 0, 0, -.5, { y: 0 }); const s = a > 0 ? -.13 * Math.exp(-a * 5) * Math.cos(a * 22) : 0; sag(old, s); obj(caravan, 0, a < 0 ? 1.25 + 30 * a * a : 1.25, 0, -.35); if (a < 0) caravan.rotation.z = -.12 * a * 5; caravan.userData.burst(Math.max(0, a)); dust(0, 1.2, 0, a, 20, 4.5, 1.7, .9, '#e6dcc6'); dust(0, .1, 0, a, 18, 5.5, 1.3, .9);
    for (let i = 0; i < 14 && a > 0; i++) part((hash(i) - .5) * 7 * ease(a * 2), 2.2 + 3 * hash(i + 3) * a * 2 - 4.5 * a * a, (hash(i + 5) - .5) * 7 * ease(a * 2), .16, ['#5f9aa8', '#efe6d2', '#c9704a'][i % 3], 1); setCam(vlerp(V(5.8, 4.2, 19.6), V(5.4, 3.8, 18.6), lt / d), V(0, 3.6, 0)); shake(a > 0 ? .2 * Math.exp(-a * 5) : 0, t); return { f: V(0, 0, 0), e: 13, env: 'past' };
  },
  ball(lt, d, t) {
    const a = t - C.ballhit; field({ treeDown: 1 }); batter(.2); const s = a > 0 ? 2.3 * (1 - Math.exp(-a * 5)) : 0, ti = a > 0 ? .24 * Math.exp(-a * 3.5) * Math.sin(Math.min(a * 9, PI)) : 0; put(old, s + .1, 0, -PI / 2 + .5 + .22 * (1 - Math.exp(-Math.max(0, a) * 5)), { tilt: ti, y: Math.abs(ti) * .7 }); put(crane, -7.0, -3.2, .22); const piv = at(crane, ...crane.userData.tip.toArray()), L = piv.y - 1.35, hit = Math.asin(clamp((-1.55 - piv.x) / L, -1, 1)), th = a < 0 ? lerp(hit, -1.15, Math.sin(clamp(-a / 1.05) * PI / 2)) : hit + .12 * Math.exp(-a * 3) * Math.sin(-a * 4); hang(V(piv.x + Math.sin(th) * L, piv.y - Math.cos(th) * L, lerp(piv.z, .1, .96)));
    dust(-.9, .9, 0, a, 12, 2, .7, .5, '#e8dfc8'); dust(.4 + s, .05, 0, a, 14, 2.6, .9, .7); if (a > 0) for (let i = 0; i < 16; i++) { const b = a * 1.6; part(-.8 + b * 3 * hash(i), 1.1 + 2.4 * hash(i + 2) * b - 3.5 * b * b, (hash(i + 5) - .5) * 4 * b, .09, ['#a8090b', '#2d3135', '#cfd6dc'][i % 3], 1); } setCam(vlerp(V(3.4, 4.4, 23.0), V(3.0, 4.0, 21.6), lt / d), V(-1.2, 4.3, 0)); shake(a > 0 ? .17 * Math.exp(-a * 6) : 0, t); return { f: V(-1, 0, 0), e: 16, env: 'past' };
  },
  fire(lt, d, t) {
    field({ treeDown: 1, van: [-8, 0, -7] }); batter(.5); put(old, 0, 0, -.62); const k = smooth(-.05, .35, t - C.fire); flames(-.6, .9, 0, t, 3.4, 2.4, Math.round(84 * k), 2.8, k); flames(1.6, .8, .6, t, 1.5, 1.5, Math.round(30 * k), 1.8, k); smokeCol(-.4, 2.8, 0, t * 2.2, 11, 24, 2.1, '#35302f', .6 * k); glow.position.set(1.2, 2.8, 3.4); glow.distance = 26; glow.intensity = (40 + 10 * Math.sin(t * 31)) * k; person(folk[1], -3.4, 3.8, face(-3.4, 3.8, 0, 0), 'idle', idle(t), { 'arm-right': [-2.0, 0, 0] }); const h = at(folk[1], -.34, 1.62, .38); obj(torch, h.x, h.y, h.z); flames(h.x, h.y + .5, h.z, t, .1, .1, 7, .5, .32); mood(folk[1], 'smug');
    setCam(vlerp(V(6.2, 3.4, 17.6), V(5.5, 3.0, 16.2), lt / d), V(-.2, 3.0, 0)); return { f: V(0, 0, 0), e: 12, env: 'dusk' };
  },
  ran(lt, d, t) {                                                          // one lamp first. Then the rest of it
    batter(1); const cut = .86; if (lt < cut) { field({ treeDown: 1, van: [-8, 0, -7] }); put(old, 0, 0, -.62); const on = lt < .42 ? 0 : lt < .5 ? 1 : lt < .58 ? .1 : 1; lamps(old, on * .9); sag(old, lt > .42 ? .01 * Math.sin(t * 50) : 0); const q = at(old, 2.75, 1.0, .62); glow.color.set('#ffe9b0'); glow.position.copy(q); glow.distance = 7; glow.intensity = 11 * on; const sm = 1 - smooth(.2, .8, lt); for (let i = 0; i < 22; i++) { const p = at(old, 2.6 + hash(i), .3 + 1.6 * hash(i + 3) + lt * .7, -1 + 2.4 * hash(i + 6)); part(p.x, p.y, p.z, .35 + .5 * hash(i + 2), '#4b4644', .42 * (.35 + .65 * sm)); } setCam(at(old, lerp(5.0, 4.7, lt), 1.15, 1.75), at(old, 2.1, .88, .30), 38); return { f: V(1, 0, 1), e: 5, env: 'day' }; }
    const g = lt - cut, s = 2.2 * g + 2.6 * g * g, x = -1.6 + s * .28, z = -7.0 + s; field({ treeDown: 1, van: [-5.4, 0, -9] }); put(old, x, z, -PI / 2 + .27, { d: s, pitch: .012 * Math.sin(t * 24), y: .03 * Math.abs(Math.sin(t * 9)) }); lamps(old, .8); exhaust(old, t, 9, 1.4, '#4b4644'); const r = at(old, -1.4, 1.1, 0); smokeCol(r.x, r.y, r.z, t * 3, 3.4, 10, .8, '#5a5452', .45); trail(x - .6, 0, z - 2, -.25, -.95, t, 12, .8, .5); put(crane, -10.5, -12, .15); const b = at(crane, ...crane.userData.tip.toArray()); hang(V(b.x, .96, b.z)); person(folk[1], 3.6, -2.6, face(3.6, -2.6, x, z), 'idle', idle(t), { 'arm-right': [0, 0, -.2] }); mood(folk[1], 'shock'); person(folk[3], 4.9, -3.4, face(4.9, -3.4, x, z), 'idle', idle(t + .5), {}); mood(folk[3], 'shock');
    setCam(vlerp(V(2.6, 3.4, 17.5), V(2.2, 2.9, 16.8), g / (d - cut)), V(-.9, 3.0, -4)); return { f: V(0, 0, -2), e: 17, env: 'day' };
  },
  roof(lt, d, t) {                                                         // start on the truck, then see where it is
    show('estate'); Y.tw.visible = true; const top = Y.TF * Y.TH; batter(.85); put(old, -.4, .6, -.6, { y: top + .01 }); const k = inOut(clamp((lt - .35) / (d - .55))), q = Math.exp(lerp(Math.log(13), Math.log(104), k)); setCam(V(lerp(5.5, 29, k), top + lerp(3.2, -12, k), q), V(lerp(-.2, 0, k), lerp(top + .9, top * .55, k), 0)); birds(8 - lt, top - 6, 12, t, 9); return { f: V(0, k < .25 ? top : 28, 0), e: k < .25 ? 10 : 48, env: 'high' };
  },
  blew(lt, d, t) {
    show('estate'); Y.tw.visible = true; batter(.85); const a = t - C.blew + .08, F = Math.max(0, a - .22), drop = 24 * F * F, top = Y.TF * Y.TH, wob = F > 0 ? Math.min(1, F * 3) : 0; Y.fl.forEach((f, i) => { const y = i * Y.TH - drop; f.visible = y > -2.7; f.position.set(wob * .22 * Math.sin(i * 1.7 + t * 24), y, wob * .15 * Math.cos(i * 2.3)); f.rotation.set(0, wob * .02 * Math.sin(i * 2), wob * .022 * Math.sin(i * 3.1)); }); const y = Math.max(3, top - drop); put(old, -.4, .6, -.6, { y: y + .02, pitch: wob * .05 * Math.sin(t * 13), tilt: wob * .06 * Math.sin(t * 9) });
    for (let i = 0; i < 26; i++) { const b = a - Math.floor(i / 7) * .07, an = i * 2.4, yy = 1.5 + Math.floor(i / 7) * 5.5; if (b > 0 && b < .4) part(Math.cos(an) * (6.5 + b * 9), yy, Math.sin(an) * (5 + b * 9), 4.6 * (1 - b / .4) + .4, i % 2 ? '#ffd35a' : '#ff8a2e', 1, 1, 1.2); } if (a > .05) for (let i = 0; i < 330; i++) { const an = hash(i) * 6.283, ag = a - .05 - hash(i + 50) * .9; if (ag < 0) continue; const R = 5 + (4 + 26 * hash(i + 9)) * (1 - Math.exp(-ag * 1.7)); part(Math.cos(an) * R, 1 + (3 + 17 * hash(i + 4)) * (1 - Math.exp(-ag * 1.5)) * (1.15 - R / 42), Math.sin(an) * R * .85, 2.6 + 7 * (1 - Math.exp(-ag * 2)), ['#cbbfaa', '#bdb09b', '#d8cdb8'][i % 3], .85 * Math.min(1, ag * 6)); }
    setCam(vlerp(V(27, 38, 98), V(25, 30, 90), lt / d), V(0, lerp(31, 24, smooth(.3, d, lt)), 0)); shake(a > 0 ? .5 * Math.exp(-a * 1.3) : 0, t); return { f: V(0, 26, 0), e: 46, env: 'high' };
  },
  wreckage(t, fade = 1) { show('estate'); X.heap.g.visible = true; for (let i = 0; i < 24; i++) { const a = hash(i) * 6.283, R = 7 + 6 * hash(i + 9); part(Math.cos(a) * R + t * .4, .7 + 2 * hash(i + 4), Math.sin(a) * R - 5, 2.4, '#d8cdb8', .16 * fade); } },
  tools(lt, d, t) {                                                        // one man, one spanner
    this.wreckage(t); batter(1); const ry = -PI / 2 + .55, tip = .05; put(old, 0, 0, ry, { y: 1.72, tilt: tip }); const turn = Math.sin(t * 11), q = at(old, 1.25, 0, 1.28); person(folk[0], q.x, q.z, ry + PI, 'idle', idle(t), { 'arm-right': [-1.25 + .22 * turn, 0, .1], 'arm-left': [-.9, 0, 0], head: [.22, .12 * turn, 0] }, heapY(1.9) + .05); mood(folk[0], 'think'); const w = at(folk[0], -.24, 1.02, .62); obj(spanner, w.x, w.y, w.z, ry + PI / 2, 1.5); spanner.rotation.z = .5 * turn; obj(toolbox, q.x + 1.2, heapY(2.7) + .05, q.z + .6, .4, 1.4);
    if (lt < 1.22) setCam(at(folk[0], lerp(-2.0, -1.8, lt), 1.45, 2.0), at(folk[0], .05, 1.02, .30), 42); else setCam(vlerp(V(6.4, 4.8, 17.6), V(5.9, 4.4, 16.8), (lt - 1.22) / (d - 1.22)), V(.1, 2.7, 0)); return { f: V(0, 1, 0), e: lt < 1.22 ? 6 : 13, env: 'past' };
  },
  again(lt, d, t) {
    this.wreckage(t, .8); batter(1); const on = t > C.running - .18 ? 1 : 0, g = Math.max(0, t - C.again + .05), s = 1.6 * g + 3.4 * g * g, ry = -PI / 2 + .25, z = s * .97, x = s * .25, A = heapY(z + 1.3), D = heapY(z - 1.3), dip = Math.atan2(A - D, 2.6); put(old, x, z, ry, { y: (A + D) / 2 + (g > 0 && z < 6 ? .05 * Math.abs(Math.sin(s * 5)) : 0), pitch: dip + on * .008 * Math.sin(t * 42), d: s }); lamps(old, on * .9); if (on) exhaust(old, t, 10, 1.5, '#4b4644'); const a = t - C.running + .18; if (a > 0 && a < .8) { const e = at(old, -2.6, .5, .45); for (let i = 0; i < 14; i++) part(e.x + (hash(i) - .5) * a * 2, e.y + a * 2 * hash(i + 2), e.z - a * 2 * hash(i + 3), .3 + a, '#3a3634', .7 * (1 - a / .8)); }
    const j = smooth(0, .15, t - C.running); person(folk[0], 3.3, 1.9, face(3.3, 1.9, x, z), 'idle', idle(t), { 'arm-right': [-.9 * (1 - j), 0, -.3 * j], 'arm-left': [0, 0, .3 * j], head: [-.05, 0, 0] }, heapY(3.8) + .05); mood(folk[0], 'think', 'shock', j); const f = clamp((t - C.running - .1) / .4), h = at(folk[0], -.3, 1.0, .5); obj(spanner, h.x, lerp(h.y, heapY(3.8) + .18, f * f), h.z, .4, 1.5); spanner.rotation.z = f * 4; obj(toolbox, 4.2, heapY(4.9) + .05, 2.6, .4, 1.4);
    setCam(vlerp(V(5.8, 4.6, 19.6), V(5.0, 3.6, 18.6), inOut(lt / d)), vlerp(V(.5, 2.9, 0), V(1.0, 2.3, 2), inOut(lt / d))); return { f: V(1, 0, 2), e: 14, env: 'past' };
  },
  zombies(lt, d, t) {                                                      // they really should have checked what it was
    show('canyon'); const a = t - C.feel + .2, sp = 5.2, zs = -9, z = a < 0 ? zs - sp * Math.min(0, a + .28) * (a < -.28 ? 1 : 0) : zs + 3.4 * Math.pow(Math.max(0, a - .1), 1.75) * 1.0; put(truck, -.3, z, PI / 2, { d: -z }); brake(truck, a > -.35 && a < .1 ? 1 : .35); lamps(truck, 1); drive(truck, {}); see(truck, .5); if (a > 0) { for (const m of revL) { m.visible = true; m.position.copy(at(truck, -2.82, .74, m.userData.z)); m.rotation.y = PI / 2; } glow.color.set('#f4f8ff'); glow.position.copy(at(truck, -3.6, 1.0, 0)); glow.distance = 16; glow.intensity = 30; } const f0 = at(truck, 2.6, 1.0, 0); beam.position.copy(f0); beam.target.position.set(0, 0, f0.z - 22); beam.target.updateMatrixWorld(); beam.angle = .55; beam.intensity = 260;
    Z.forEach((c, i) => { const x = -3.9 + (i % 5) * 1.95 + .5 * (hash(i) - .5), z0 = zs + 4.6 + Math.floor(i / 5) * 1.9 + hash(i + 3) * .8, late = .18 + .13 * Math.floor(i / 5) + .1 * hash(i + 8), b = a - late, turn = smooth(0, .22, b); const zz = a < -.25 ? z0 - 3.0 * (a + .25) : z0, run = Math.max(0, b - .1), zq = zz + 6.6 * run; person(c, x + .5 * Math.sin(i) * run, zq, PI * (1 - turn) + .12 * Math.sin(i), run > 0 ? 'sprint' : 'walk', run > 0 ? (run * 1.1 + hash(i)) % .6 : walk(2.6 * lt + i), run > 0 ? panic(t, i) : { 'arm-right': [-1.45 + .12 * Math.sin(t * 5 + i), 0, 0], 'arm-left': [-1.4 + .12 * Math.cos(t * 5 + i), 0, 0], head: [0, 0, .25 * Math.sin(t * 4 + i * 2)] }); mood(c, turn > .1 ? 'shock' : 'bored', turn > .1 ? 'scared' : 'bored', turn); });
    setCam(vlerp(V(2.3, 5.4, 11.4), V(1.6, 4.7, 11.0), inOut(lt / d)), V(-.2, 2.9, -12)); return { f: V(0, 0, -4), e: 17, env: 'night' };
  },
  collapse(lt, d, t) {                                                     // tea time
    show('canyon'); const v = 9, z = -24 + v * lt; put(truck, 0, z, -PI / 2, { d: z }); sag(truck, .012 * Math.sin(t * 13), .004 * Math.sin(t * 9)); lamps(truck, .8); const sip = smooth(.55, .95, lt) * (1 - smooth(1.9, 2.25, lt)); const m = drive(truck, { nod: -.12 * sip, arm: [-.75 * sip, 0, .25 * sip] }); mood(m, 'calm', 'smug', sip); const c = at(truck, .16 + .19, lerp(1.06, 1.30, sip), -.38); obj(mug, c.x, c.y, c.z, 0, 1.15); mug.rotation.x = -.45 * sip;
    for (const b of Y.bl) { const hz = b.p.position.z, a = lt - (hz + 24 - 8) / v * .9 - .05 - (b.q > 0 ? .16 : 0); if (hz > 8) continue; const k = clamp(a / 1.25); b.p.rotation.z = b.q * 1.32 * k * k; if (a > 0) { for (let i = 0; i < 6; i++) part(b.q * (9 - 5 * hash(i) * k), 1 + 3 * hash(i + 2), hz + (hash(i + 4) - .5) * 12, 2.2 + 3 * Math.min(1, a), '#dcc7a0', .6 * Math.min(1, a * 3)); if (k >= .8) for (let i = 0; i < 8; i++) part((hash(i) - .5) * 14, 2 + 6 * hash(i + 2), hz + (hash(i + 4) - .5) * 14, 5, '#e0cda8', .6 * Math.min(1, (k - .8) * 6)); } }
    trail(0, 0, z - 2.6, 0, -1, t, 18, 1.2, .6, '#d9c49c'); setCam(V(1.7, 2.5, z + lerp(11.4, 9.4, inOut(lt / d))), V(-.1, 3.1, z - 2)); shake(.03, t); return { f: V(0, 0, z - 4), e: 19, env: 'dusty' };
  },
  horizon(x, t, k) { show('road'); nuke.visible = k > 0; nuke.position.set(330, -4, -8); nuke.scale.setScalar(1.15); nuke.userData.set(k, t); put(truck, x, .9, 0, { d: x }); },
  nuke(lt, d, t) {
    const a = t - C.nuke, x = lerp(-5, 0, ease(lt / .55)); this.horizon(x, t, clamp(a / 3.2 + (a > 0 ? .12 : 0))); brake(truck, lt > .15 ? 1 : 0); sag(truck, 0, lt > .3 && lt < .9 ? -.02 * Math.sin((lt - .3) * 9) * Math.exp(-(lt - .3) * 4) : 0); const fl = a > 0 ? Math.exp(-a * 5.5) : 0;
    setCam(vlerp(V(-16.5, 4.4, 4.2), V(-15.2, 4.0, 3.9), lt / d), V(30, 10.5, 0)); return { f: V(0, 0, 0), e: 15, env: 'golden', to: 'blast', k: smooth(0, .25, a), flash: fl };
  },
  carried(lt, d, t) {                                                      // a mature decision
    const cut = .82; if (lt < cut) { this.horizon(0, t, .55); const m = drive(truck, { nod: .05, look: .0 }); mood(m, 'shock', 'worry', smooth(.25, .45, lt)); const p = at(truck, .16, 1.33, -.38); glow.color.set('#ffb060'); glow.position.copy(at(truck, 2.4, 2.2, -.2)); glow.distance = 9; glow.intensity = 14; setCam(at(truck, lerp(3.5, 3.25, lt / cut), 1.72, -.62), p.add(V(0, .05, 0)), 27); return { f: V(0, 0, 0), e: 5, env: 'blast' }; }
    const g = lt - cut, x = -12.5 * Math.pow(clamp(g / (d - cut)), 2.1); this.horizon(x, t, .62 + g * .06); for (const m of revL) { m.visible = true; m.position.copy(at(truck, -2.82, .74, m.userData.z)); m.rotation.y = 0; } setCam(V(-13.6, 3.4, 4.4), V(30, 9.5, -1.5)); return { f: V(-4, 0, 0), e: 16, env: 'blast' };
  },
  outlive(lt, d, t) {                                                      // a few thousand mornings
    show('city'); const k = inOut(lt / (d * .92)), day = k * 5; put(truck, 0, 1.0, -.72); lamps(truck, .5 + .5 * (Math.sin(day * 6.283) < 0 ? 1 : 0)); const w = RED[0][1]; w.x = lerp(.1, .6, k); w.y = lerp(0, .75, k); w.z = lerp(0, .8, k); w.w = lerp(.55, 1.15, k); sag(truck, .006 * Math.sin(t * 47)); exhaust(truck, t, 7, .9); Y.green.visible = true; Y.green.children.forEach((g, i) => { const q = backOut(clamp((k - g.userData.d) / .4)); g.visible = q > .01; g.scale.setScalar(Math.max(.01, g.userData.s * q)); g.rotation.z = .04 * Math.sin(t * 3 + i); });
    const n = .5 - .5 * Math.cos(day * 6.283); setCam(vlerp(V(5.6, 4.2, 17.5), V(7.6, 6.8, 24.5), inOut(lt / d)), vlerp(V(0, 3.0, 0), V(0, 5.2, -3), inOut(lt / d))); const s = day * 6.283; return { f: V(0, 0, 0), e: 19, env: 'golden', to: 'night', k: n * .85, sd: [20 * Math.sin(s), 15 + 6 * Math.cos(s), 12] };
  },
  roaches(lt, d, t) {                                                      // everybody in
    show('road'); const x = -6 + 5.2 * lt, b = .012 * Math.sin(t * 13); put(truck, x, .5, 0, { d: x }); sag(truck, b); const w = RED[0][1]; w.set(.6, .75, .8, 1.15); see(truck, .2); Y.green.visible = false; const sit = (r, p, ry, i) => { const q = at(truck, p[0], p[1] + b, p[2]); obj(r, q.x, q.y + .02 * Math.abs(Math.sin(t * 9 + i * 2)), q.z, ry, p[3] || 1); r.userData.head.rotation.y = .5 * Math.sin(t * 2.3 + i * 2); r.userData.head.rotation.z = .08 * Math.sin(t * 9 + i); };
    sit(roach[1], [-1.45, .9, .38, 1.15], -.5, 1); sit(roach[2], [-1.5, .9, -.36, 1.1], -.25, 2); sit(roach[3], [-2.2, .9, -.3, .8], -.9, 3); sit(roach[4], [.12, .78, -.38, .86], 0, 4); roach[4].userData.head.rotation.y = 0; roach[1].userData.arms[0].rotation.x = .0; for (const r of [roach[1], roach[3]]) { const a = r.userData.arms[3]; a.rotation.set(1.7 + .5 * Math.sin(t * 12), 0, 0); } cases.forEach((c, i) => { const p = [[-2.25, .9, .42], [-2.28, 1.27, .40], [-1.95, .9, .02], [-2.45, .9, .0]][i], q = at(truck, p[0], p[1] + b, p[2]); obj(c, q.x, q.y, q.z, [.2, -.15, 1.4, .5][i], 1.05); });
    if (lt < .9) setCam(at(truck, lerp(-.2, -.5, lt), 2.35, 4.6), at(truck, -1.65, 1.42, 0), 40); else { trail(x - 2, 0, .5, -1, 0, t, 16, .9, .5, '#ecd3a0'); setCam(V(x + 7.4, 3.1, 14.4), V(x - .3, 2.7, 0)); } return { f: V(x, 0, 0), e: lt < .9 ? 6 : 13, env: 'golden' };
  },
  driving(lt, d, t) {                                                      // so?
    show('air'); fleet(t); put(truck, .5, 8, -PI / 2 + .42); lamps(truck, .55); const q = at(truck, 1.75, 0, 1.36), a = t - C.you, k = smooth(-.15, .2, a); person(you, q.x, q.z, .12, 'idle', idle(t), { 'arm-left': [0, 0, 1.15 * (1 - .15 * k)], 'arm-right': [-1.15 * k, 0, -.25 * k], head: [0, -.12 + .1 * Math.sin(t * 2), .12 * k] }); mood(you, 'happy', 'ask', k); folk.slice(1, 4).forEach((c, i) => { const p = [[-4.0, -2.2], [4.0, -3.4], [-2.6, -16]][i]; person(c, p[0], p[1], face(p[0], p[1], 0, 10), 'idle', idle(t + i * .4), {}); mood(c, 'think'); });
    meteor(V(30, 74, -80), V(-16, 22, -96), (t - C.end + .25) / 1.1, 1.1, 1.5); setCam(vlerp(V(.3, 3.2, 20.6), V(.1, 4.3, 24.6), inOut(lt / d)), vlerp(V(.1, 2.2, 6), V(0, 3.4, 2), inOut(lt / d))); return { f: V(0, 0, 0), e: 24, env: 'dawn', to: 'doom', k: .6 * smooth(C.end, 50.75, t) };
  },
};

let T = null; const cA = new THREE.Color(), cB = new THREE.Color(), cc = (a, b, k) => cA.set(a).lerp(cB.set(b), k);
window.setup = t => { T = t; C = t.cues; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1]; reset(); const o = SC[sc.id](t - sc.start, sc.end - sc.start, t), e = ENV[o.env || 'day'], g = ENV[o.to] || e, k = o.to ? clamp(o.k) : 0, L = n => lerp(e[n], g[n], k), fl = o.flash || 0;
  [you, ...folk, ...Z, mate.userData.c].forEach((c, i) => { if (c.visible) drawFace(c, t, i); });
  scene.background.copy(cc(e.haze, g.haze, k)); scene.fog.color.copy(scene.background); scene.fog.near = L('near'); scene.fog.far = L('far');
  const top = new THREE.Color(e.top).lerp(new THREE.Color(g.top), k), hz = scene.background.clone(), w = new THREE.Color('#ffffff'), P = domeG.attributes.position, K = domeG.attributes.color; top.lerp(w, fl * .9); hz.lerp(w, fl * .9); for (let j = 0; j < P.count; j++) { const q = smooth(.02, .5, P.getY(j) / 1100); K.setXYZ(j, lerp(hz.r, top.r, q), lerp(hz.g, top.g, q), lerp(hz.b, top.b, q)); } K.needsUpdate = true; dome.position.copy(camera.position);
  hemi.color.copy(cc(e.sky, g.sky, k)); hemi.groundColor.copy(cc(e.gnd, g.gnd, k)); hemi.intensity = L('hi') * (1 + 1.2 * fl); sun.color.copy(cc(e.sun, g.sun, k)); sun.intensity = L('si') * (1 + 1.5 * fl); for (const m of TM) m.envMapIntensity = m.userData.k * L('r');
  const s = sun.shadow.camera; s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 60 + o.e * 4; s.updateProjectionMatrix(); const dir = o.sd ? V(...o.sd) : V(...e.d).lerp(V(...g.d), k);
  sun.target.position.copy(o.f); sun.position.copy(o.f).add(dir.normalize().multiplyScalar(30 + o.e * 1.6)); sun.target.updateMatrixWorld(); camera.updateMatrixWorld();
  renderer.render(scene, camera); return cv.toDataURL('image/jpeg', .93);
};
window.stats = () => ({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls, parts: pi });
window.ready = true;
