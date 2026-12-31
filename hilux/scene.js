// "Could a Toyota Hilux survive the apocalypse?" Low-poly, mostly wide shots, no on-screen text anywhere.
// Deterministic: renderFrame(i) depends only on i. Metres, y up, cars face +x. C.<name> = film time a word is spoken.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, M, mesh, box, bake, makeHatch, makeVan } from './kit.js';
import { makeRadiator } from './cars.js';
import { buildChiron } from './chiron.js';
import { buildNewHilux, buildOldHilux } from './hilux.js';
import { loadChars, makeChar, pose } from './people.js';
import { buildSets, makeHorse, makeBoxy, PROP, cyl } from './world.js';

const W = 720, H = 1280, PR = +(new URLSearchParams(location.search).get('pr') || 1.5);
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(); scene.background = new THREE.Color(); scene.fog = new THREE.Fog('#fff', 50, 260);
const camera = new THREE.PerspectiveCamera(47, W / H, .15, 1200), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025;
const beam = new THREE.SpotLight('#fff1cf', 0, 40, .5, .6, 1.2), glow = new THREE.PointLight('#ff8a3a', 0, 16, 1.4); scene.add(beam, beam.target, glow);
// sky, haze and light for each mood
const ENV = {
  day: { haze: '#e6dcc6', top: '#86adbd', sky: '#f4efe2', gnd: '#a3967c', hi: 1.6, sun: '#fff0d2', si: 2.6, d: [14, 24, 16], near: 42, far: 210 },
  past: { haze: '#d3dde0', top: '#7fa3b8', sky: '#eef4f6', gnd: '#9aa09a', hi: 1.6, sun: '#fff6e6', si: 2.4, d: [15, 25, 14], near: 60, far: 260 },
  sunset: { haze: '#f2a868', top: '#6c6797', sky: '#f6d3c4', gnd: '#a08694', hi: 1.95, sun: '#ffb266', si: 2.7, d: [-17, 10, 8], near: 40, far: 230 },
  night: { haze: '#24304d', top: '#0c1428', sky: '#6f86bd', gnd: '#2a3048', hi: 1.05, sun: '#a9bff0', si: 1.0, d: [-10, 22, 12], near: 40, far: 190 },
  hope: { haze: '#f6e6c6', top: '#67b2d8', sky: '#fff8ea', gnd: '#a2a47a', hi: 1.65, sun: '#ffeec8', si: 2.7, d: [16, 21, 15], near: 55, far: 260 },
  golden: { haze: '#fbdca4', top: '#7fb4cf', sky: '#fff0d6', gnd: '#a59a70', hi: 1.45, sun: '#ffdc9e', si: 2.9, d: [13, 15, 14], near: 60, far: 280 },
};
const domeG = new THREE.SphereGeometry(900, 24, 16); for (const e of Object.values(ENV)) { const c = [], p = domeG.attributes.position, a = new THREE.Color(e.top), b = new THREE.Color(e.haze); for (let i = 0; i < p.count; i++) { const q = b.clone().lerp(a, smooth(.02, .5, p.getY(i) / 900)); c.push(q.r, q.g, q.b); } e.col = new THREE.Float32BufferAttribute(c, 3); }
const dome = new THREE.Mesh(domeG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); dome.renderOrder = -1; scene.add(dome);
const { ST, X } = buildSets(scene);

// ============================================================ actors
const add = o => { scene.add(o); return o; };
const truck = add(buildNewHilux()), aged = add(buildNewHilux({ red: '#93403a', worn: { dust: [26, .24, .45, 1.0], bare: [7, .13, .6, 1.2], rust: [9, .12, .5, .8] } }));
const old = add(buildOldHilux()), bust = add(buildOldHilux({ red: '#7f2f22', dent: .13, worn: { soot: [15, .42, .6, 1.5], rust: [12, .2, .55, 1.1], bare: [9, .13, .6, 1.2] } }));
const sport = add(buildChiron({ paint: '#3d8f95' })), boxy = add(makeBoxy()), hatch = add(makeHatch('#7d95a8')), van = add(makeVan('#c9bfa6'));
const horse = add(makeHorse());
const P = {}; for (const k in PROP) P[k] = add(PROP[k]()); P.filter.scale.setScalar(1.25); P.rad = add(makeRadiator(.85, .6)); P.crate2 = add(PROP.crate()); P.barrel2 = add(PROP.barrel()); P.battery2 = add(PROP.battery()); P.seatbox = add(PROP.crate()); P.mini = add(buildOldHilux()); P.mini.scale.setScalar(.115);
P.fire = add(new THREE.Group()); for (let i = 0; i < 5; i++) { const l = cyl(P.fire, .06, .8, '#5b4030', 0, .1, 0, 'x', 6); l.rotation.y = i * 1.25; } for (let i = 0; i < 9; i++) mesh(P.fire, new THREE.IcosahedronGeometry(.13, 0), '#8f8579', Math.cos(i * .7) * .55, .06, Math.sin(i * .7) * .55); bake(P.fire);
P.cloth = add(new THREE.Group()); box(P.cloth, .22, .05, .16, '#f0dc7a'); P.bars = [0, 1, 2].map(() => add(new THREE.Mesh(new THREE.BoxGeometry(.075, .1, .02), new THREE.MeshStandardMaterial({ color: '#43d17a', emissive: '#43d17a', emissiveIntensity: .9 }))));
const eyes = Array.from({ length: 6 }, () => { const g = add(new THREE.Group()), m = new THREE.MeshBasicMaterial({ color: '#ffe27a', fog: false }); for (const q of [-1, 1]) mesh(g, new THREE.SphereGeometry(.055, 6, 5), m, q * .11, 0, 0).castShadow = false; mesh(g, new THREE.IcosahedronGeometry(.42, 0).scale(.8, .8, 1.5), '#1c2233', 0, -.1, -.6); return g; });
await loadChars(['male-f', 'worker', 'female-f', 'male-b', 'female-d']);
const you = add(makeChar('male-f', { height: 1.75 })), folk = ['worker', 'female-f', 'male-b', 'female-d'].map(n => add(makeChar(n, { height: 1.72 })));
const beardOf = c => { const b = new THREE.Group(); c.userData.bones.head.add(b); const m = '#4a3226'; mesh(b, new THREE.BoxGeometry(.25, .13, .07), m, 0, .015, .135); mesh(b, new THREE.BoxGeometry(.17, .12, .06), m, 0, -.085, .135); mesh(b, new THREE.BoxGeometry(.09, .022, .03), '#2a1a14', 0, .058, .168); for (const q of [-1, 1]) mesh(b, new THREE.BoxGeometry(.03, .17, .14), m, q * .135, .06, .07); return b; };
const beard = beardOf(you);
const mate = (() => { const c = makeChar('male-f', { height: 1.3 }), u = c.userData, g = new THREE.Group(); u.bones.head.scale.setScalar(.66); c.rotation.y = Math.PI / 2; g.add(c); pose(c, 'drive', .3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z); g.userData = { c, beard: beardOf(c) }; return add(g); })();
// close-up set: ignition, key and hand; and the dash behind
const dash = add(new THREE.Group()), key = new THREE.Group(); { box(dash, 14, 12, .4, '#5a6168', 0, 0, -.5); box(dash, 14, .55, .8, '#737b83', 0, 1.25, -.35); box(dash, 14, .3, .5, '#4a5057', 0, -1.35, -.3); box(dash, 14, 6, .5, '#6b7279', 0, 4.6, -.45); mesh(dash, new THREE.TorusGeometry(1.25, .1, 8, 30), '#1c1f22', -1.35, .55, .25).rotation.x = -.25; box(dash, .9, .3, .1, '#23272b', -1.35, .5, .2); cyl(dash, .34, .25, '#22262a', .35, -.25, -.22, 'z', 24); cyl(dash, .25, .3, '#aeb6bd', .35, -.25, -.2, 'z', 24); for (let i = 0; i < 3; i++) box(dash, .3, .12, .04, '#23272b', 1.25, .45 - i * .22, -.28); box(dash, 1.5, .62, .04, '#15181b', 1.35, -.55, -.28); bake(dash); dash.add(key);
  box(key, .05, .22, .3, '#cfd6dc', 0, 0, .1); mesh(key, new THREE.CylinderGeometry(.17, .17, .07, 6).rotateZ(Math.PI / 2), '#23272b', 0, -.0, .34); const h = new THREE.Group(); key.add(h); const SK = '#d08a5e'; box(h, .3, .3, .42, SK, .24, -.08, .52); box(h, .2, .3, .4, SK, -.17, -.04, .45); box(h, .5, .5, .5, SK, .16, -.32, .88); box(h, .62, .62, .95, '#3a9a68', .2, -.62, 1.4).rotation.x = .45; }
const dashLamps = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(.2, .12, .03), new THREE.MeshStandardMaterial({ color: '#202428' })); m.position.set(-1.62 + i * .27, .5, .27); m.userData.c = ['#ff5a3a', '#ffb52e', '#43d17a'][i]; dash.add(m); return m; });

// ropes, particles
const ropes = Array.from({ length: 10 }, () => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5), M('#4a2e1c'))); m.castShadow = true; return m; }); let ri = 0;
function rope(a, b, r = .018, c = '#4a2e1c') { const m = ropes[ri++]; if (!m) return; m.visible = true; m.material = M(c); m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(r, a.distanceTo(b), r); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); }
const pool = Array.from({ length: 520 }, () => add(new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })))); let pi = 0;
function part(x, y, z, s, c, o = 1, sy = 1, em = .35) { if (pi >= pool.length || s <= 0 || o <= .01) return; const m = pool[pi++]; m.visible = true; m.castShadow = o > .9; m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.material.color.set(c); m.material.opacity = Math.min(1, o); m.material.emissive.set(o < 1 || em > .35 ? c : '#000'); m.material.emissiveIntensity = em; m.rotation.set(x * 2, y * 2, z); }
function dust(x, y, z, age, n = 10, R = 2, s = .8, life = .7, c = '#d9c8a4') { if (age < 0 || age > life) return; const k = age / life; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + x; part(x + Math.cos(a) * R * ease(k), y + .12 + k * .6 * s, z + Math.sin(a) * R * ease(k), s * lerp(.5, 1.3, k), c, .8 * (1 - k)); } }
const trail = (x, y, z, dx, dz, t, n = 14, s = .8, o = .55, c = '#cdb78e') => { for (let i = 0; i < n; i++) { const a = (t * .9 + i / n) % 1, q = i % 2 ? .75 : -.75; part(x + dx * a * 3.4 - dz * q, y + .15 + a * .8, z + dz * a * 3.4 + dx * q, s * (.3 + a), c, o * (1 - a) * Math.min(1, a * 7)); } };
function smokeCol(x, y, z, t, h = 8, n = 14, s = 1.4, c = '#4b4644', o = .5) { for (let i = 0; i < n; i++) { const a = (t * .22 + i / n) % 1; part(x + a * a * h * .35 + Math.sin(i * 4 + a * 5) * .3, y + a * h, z + Math.cos(i * 3) * .3, s * (.35 + a * 1.5), c, o * (1 - a) * Math.min(1, a * 9)); } }
function flames(x, y, z, t, w, d, n, h, k = 1) { for (let i = 0; i < n; i++) { const a = (t * (1.5 + .7 * hash(i)) + hash(i + 7)) % 1, px = x + (hash(i * 3) - .5) * w, pz = z + (hash(i * 5 + 1) - .5) * d; part(px + .12 * Math.sin(t * 9 + i), y + a * h * (.6 + .6 * hash(i + 2)), pz, k * (.65 * (1 - a) + .08), a < .3 ? '#ffe07a' : a < .6 ? '#fb8a1c' : '#d9480f', .97, 1.6, .42); } }

// ============================================================ helpers
const setCam = (p, l, f = 47) => { camera.position.copy(p); camera.fov = f; camera.updateProjectionMatrix(); camera.lookAt(l); };
const show = k => { ST[k].g.visible = true; };
// y / pitch / roll act about the ground under the middle of the car
function put(c, x = 0, z = 0, ry = 0, { y = 0, pitch = 0, tilt = 0, d = 0 } = {}) { c.visible = true; c.position.set(x, y, z); c.rotation.set(tilt, ry, pitch, 'YXZ'); if (c.userData.roll) c.userData.roll(d); return c; }
function drive(c, { look = 0, nod = 0, b = 0 } = {}) { mate.visible = true; c.add(mate); mate.position.copy(c === old || c === bust ? V(-.10, 1.2, -.33) : V(.10, 1.245, -.38)); mate.position.y += c.userData.body.position.y; mate.userData.beard.visible = !!b; pose(mate.userData.c, 'drive', .3, { head: [nod, look, 0] }); }
function person(c, x, z, ry, clip = 'idle', t = 0, tw, y = 0) { c.visible = true; c.position.set(x, y, z); c.rotation.set(0, ry, 0); pose(c, clip, t, tw); }
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), cheer = k => ({ 'arm-right': [0, 0, -2.1 * k], 'arm-left': [0, 0, 2.1 * k] }), wave = (k, t) => ({ 'arm-right': [0, 0, -2.2 * k + .35 * k * Math.sin(t * 13)] });
const idle = t => t % 1.33, walk = (d) => (d / 1.35 * .667) % .667;
const sag = (c, dy, rz = 0) => { c.userData.body.position.y = dy; c.userData.body.rotation.z = rz; };
const lamps = (c, k) => { c.userData.lamps.emissiveIntensity = lerp(.25, 2.4, k); c.userData.tail.emissiveIntensity = lerp(.2, 1.4, k); };
const at = (c, x, y, z) => { c.updateMatrixWorld(true); return c.localToWorld(V(x, y, z)); };
const obj = (p, x, y, z, ry = 0, s = 1) => { p.visible = true; p.position.set(x, y, z); p.rotation.set(0, ry, 0); p.scale.setScalar(s); return p; };
function exhaust(c, t, n = 6, k = 1, col = '#8f8a84') { const q = at(c, -2.6, .42, .45), b = at(c, -3.6, .7, .45).sub(q); for (let i = 0; i < n; i++) { const a = (t * 1.5 + i / n) % 1; part(q.x + b.x * a, q.y + .5 * a, q.z + b.z * a, .16 + .42 * a, col, .5 * k * (1 - a)); } }
const actors = [truck, aged, old, bust, sport, boxy, hatch, van, horse, mate, dash, you, ...folk, ...eyes, ...P.bars, ...Object.values(P).filter(p => p.isObject3D)];
const homes = new Map(); for (const c of [truck, aged, old, bust]) { c.userData.wheels.forEach(w => { const g = w.spin.parent.parent; w.g = g === c ? w.spin.parent : g; homes.set(w, w.g.position.clone()); }); }
function reset() {
  for (const k in ST) ST[k].g.visible = false; for (const o of actors) o.visible = false; for (const p of pool) p.visible = false; for (const r of ropes) r.visible = false; pi = ri = 0; scene.add(mate); beard.visible = false; beam.intensity = glow.intensity = 0;
  for (const c of [truck, aged, old, bust]) { sag(c, 0); c.userData.steer(0); c.userData.tailgate.rotation.z = 0; c.scale.setScalar(1); lamps(c, 0); for (const w of c.userData.wheels) { w.g.position.copy(homes.get(w)); w.g.scale.setScalar(1); } }
  for (const p of Object.values(P)) if (p.isObject3D) { p.scale.setScalar(1); p.rotation.set(0, 0, 0); } P.mini.scale.setScalar(.115); X.gauge.userData.set(0); X.glow.emissiveIntensity = 0; X.tower.visible = true; X.heap.g.visible = false; X.floors.forEach((f, i) => { f.visible = true; f.position.set(0, i * X.FH, 0); f.rotation.set(0, 0, 0); });
  you.scale.setScalar(1); horse.userData.graze(0, 0); horse.userData.look(0); horse.userData.walk(0, 0); horse.userData.har.visible = false; for (const c of [boxy, hatch, van]) { c.rotation.set(0, 0, 0); c.userData.body.position.y = 0; c.userData.body.rotation.set(0, 0, 0); c.userData.wheels.forEach(w => w.scale.setScalar(1)); }
}
const lineup = () => { const r = -Math.PI / 2; put(sport, -4.05, .2, r + .12); put(boxy, -1.35, -.3, r); put(hatch, 1.15, .1, r - .03); put(truck, 3.75, .1, r - .08); };
const SEA = x => -.24 - .0751 * x, heapY = d => 1.72 * (1 - smooth(1.2, 6.6, Math.abs(d)));
const TX = -1.0;                                                         // where the truck stands under the gauge
let C = {};

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  end(lt, d, t) {
    show('city'); lineup(); const w = -7.0 + 1.6 * lt; person(you, w, 4.4, Math.PI / 2, 'walk', walk(1.5 * lt), { head: [-.1, .5, 0] });
    smokeCol(-13, 14, -34, t + 20, 16, 14, 3.2); smokeCol(17, 22, -60, t + 9, 20, 12, 4.2);
    setCam(vlerp(V(2.8, 6.2, 27), V(1.6, 4.6, 22.5), inOut(lt / d)), vlerp(V(0, 6.0, -4), V(0, 4.3, -3), inOut(lt / d)));
    return { f: V(0, 0, 0), e: 17 };
  },
  tv(lt, d, t) {                                                           // the evening you learned everything you know about cars
    show('city'); const z0 = .8; obj(P.sofa, 0, 0, z0, Math.PI, 1.05); obj(P.tv, 0, .45, z0 - 3.1, 0, 1.35); obj(P.crate, -.05, 0, z0 - 3.1, 0, 1.4); obj(P.panel, 2.7, 0, z0 - 3.4, -.3); rope(V(2.2, .25, z0 - 3.4), V(.5, .5, z0 - 3.4), .02, '#23272c');
    const hop = Math.abs(Math.sin(lt * 9)) * .05; P.mini.visible = true; P.mini.position.set(-.08 - .12 + .1 * lt, .45 + .62 * 0 + .30 * 1.35 - .1 + hop, z0 - 3.1 + .46); P.mini.rotation.set(0, -.35, .06 * Math.sin(lt * 14)); P.mini.scale.setScalar(.15); for (let i = 0; i < 6; i++) { const a = (t * 2 + i / 6) % 1; part(-.45 - .3 * a, .84 + .25 * a, z0 - 2.62, .05 + .1 * a, i % 2 ? '#ff9a2e' : '#8f8a84', .8 * (1 - a)); }
    person(you, .42, z0 + .12, Math.PI, 'sit', .2, { head: [-.05, -.12 + .05 * Math.sin(t * 5), 0], ...cheer(.75 * smooth(.5, .7, lt)) }, .42);
    setCam(vlerp(V(-3.4, 3.1, 9.6), V(-2.9, 2.8, 8.4), lt / d), V(.15, 1.35, -1.8)); return { f: V(0, 0, 0), e: 11 };
  },
  choose(lt, d, t) {
    show('city'); lineup(); const k = clamp(lt / (d - .75)), x = lerp(-4.4, 2.05, k), z = lerp(4.0, 2.55, smooth(.75, 1, k)), arr = smooth(d - .75, d - .5, lt), pat = arr ? Math.abs(Math.sin((lt - d + .55) * 11)) : 0;
    person(you, x, z, lerp(Math.PI / 2, Math.PI * .72, arr), k < 1 ? 'walk' : 'idle', k < 1 ? walk(6.5 * k) : idle(t), k < 1 ? { head: [0, k < .35 ? .35 : -.05, 0] } : { 'arm-left': [-1.0 - .25 * pat, 0, .25] }); lamps(truck, arr * .5);
    const q = inOut(lt / d); setCam(vlerp(V(-1.6, 3.4, 16.8), V(2.2, 2.7, 14.6), q), vlerp(V(-.9, 2.3, 0), V(1.9, 1.8, 0), q)); return { f: V(0, 0, 0), e: 13 };
  },
  drown(lt, d, t) {
    show('sea'); const lvl = lerp(-1.25, 1.42, inOut((lt + .1) / (d * .95))); X.setSea(lvl, t); const fl = smooth(.7, 1.5, lvl) * .12; put(old, -.6, 0, 0, { y: SEA(-.6) + .15 + fl, pitch: -.075 + .03 * Math.sin(t * 3) * fl * 8, tilt: .05 * Math.sin(t * 2.6) * fl * 8 }); lamps(old, .6);
    for (let i = 0; i < 46; i++) { const a = (t * 1.4 + hash(i)) % 1, s = i % 2 ? 1 : -1; part(-.6 + (hash(i + 3) - .5) * 5.2, lvl + .1 + 1.5 * a * (1 - a) * 2.2 * hash(i + 9), s * (.95 + a * .8), .1 + .22 * hash(i + 5), '#eef7f8', .85 * (1 - a)); } for (let i = 0; i < 12; i++) { const a = (t * .9 + i / 12) % 1; part(1 + hash(i) * 1.2, lvl + a * .3, (hash(i + 2) - .5) * 1.4, .1 + .2 * a, '#ffffff', .7 * (1 - a)); }
    setCam(vlerp(V(10.6, 4.9, 12.2), V(9.6, 4.3, 11.2), lt / d), V(-.8, 1.35, 0)); return { f: V(0, 0, 0), e: 12, env: 'past' };
  },
  burn(lt, d, t) {
    show('estate'); put(old, 0, 11, -.55); flames(-.6, 1.0, 11, t, 3.6, 1.7, 74, 2.5); flames(1.4, 1.05, 11.7, t, 1.4, 1.4, 26, 1.7); smokeCol(-.6, 2.8, 11, t * 2.2, 10, 22, 2.0, '#35302f', .62); glow.position.set(.5, 2.6, 13.4); glow.intensity = 13 + 4 * Math.sin(t * 31);
    setCam(vlerp(V(7.4, 4.0, 26.6), V(6.8, 3.6, 25.2), lt / d), V(-.4, 3.0, 9)); return { f: V(0, 0, 10), e: 12, env: 'past' };
  },
  tower(lt, d, t) {
    show('estate'); const T0 = .55, a = Math.max(0, lt - T0), drop = 4.6 * a * a, top = X.NF * X.FH, y = Math.max(1.6, top - drop), wob = a > 0 ? .05 * Math.min(1, a * 2) : 0;
    X.floors.forEach((f, i) => { const yy = i * X.FH - drop; f.visible = yy > -1.6; f.position.set(wob * Math.sin(i * 2 + t * 30), yy, 0); f.rotation.set(wob * .5 * Math.sin(i), 0, wob * .8 * Math.sin(i * 3)); });
    if (y <= 1.6) X.heap.g.visible = true; put(old, .5, 1.3, -.45, { y, pitch: -wob * 1.5, tilt: wob }); old.scale.setScalar(1.25);
    const b = lt - T0 + .12; if (b > 0) { for (let i = 0; i < 26; i++) { const an = i / 26 * 6.283, q = clamp(b / .3); if (b < .34) part(Math.cos(an) * (3.5 + 4 * q), 1.4 + (i % 4) * 1.1, Math.sin(an) * (3 + 4 * q), 2.4 * (1 - q) + .3, i % 2 ? '#ffd35a' : '#ff8a2e', 1, 1, 1.2); }
      for (let i = 0; i < 230; i++) { const an = hash(i) * 6.283, born = hash(i + 50) * 1.1, ag = b - born; if (ag < 0) continue; const R = 3 + (2 + 8 * hash(i + 9)) * (1 - Math.exp(-ag * 1.6)); part(Math.cos(an) * R, .6 + (1 + 7 * hash(i + 4)) * (1 - Math.exp(-ag * 1.3)), Math.sin(an) * R * .9, 1.2 + 3.2 * (1 - Math.exp(-ag * 2)), ['#cbbfaa', '#bdb09b', '#d8cdb8'][i % 3], .8 * Math.min(1, ag * 5)); } }
    const sh = a > 0 ? .12 * Math.exp(-a * 1.2) : 0; setCam(V(14 + sh * Math.sin(t * 70), 21 + sh * Math.cos(t * 83), 45), V(0, 14.6 - 4 * smooth(0, 1.6, a), 0)); return { f: V(0, 8, 4), e: 30, env: 'past' };
  },
  alive(lt, d, t) {                                                        // the dust clears. Engine first, then lamps, then the truck
    show('estate'); X.tower.visible = false; X.heap.g.visible = true; const g = Math.max(0, lt - .62), s = 1.3 * g + .62 * g * g, z = -.2 + s, A = heapY(z + 1.3), B = heapY(z - 1.3), dip = Math.atan2(A - B, 2.6), ry = -1.32;
    const x = .2 + .22 * s; put(bust, x, z, ry, { y: (A + B) / 2 + (g > 0 && z < 6 ? .05 * Math.abs(Math.sin(s * 5)) : 0), pitch: dip + (g > 0 ? .015 * Math.sin(t * 24) : 0), tilt: z < 6 ? .05 * Math.sin(s * 2.4) : .02, d: s }); lamps(bust, smooth(.15, .3, lt)); bust.userData.tailgate.rotation.z = .5 + .12 * Math.sin(t * 17) * Math.min(1, g); drive(bust, { look: .5 * smooth(1.6, 1.8, lt) }); exhaust(bust, t, 9, 1.4, '#4b4644');
    const cl = smooth(0, 1.5, lt); for (let i = 0; i < 200; i++) { const an = hash(i) * 6.283, R = 3 + 9 * hash(i + 9) + cl * 5; part(Math.cos(an) * R, .6 + 7 * hash(i + 4) * (1 + .3 * cl), Math.sin(an) * R * .8 - 1 - 3 * cl, 3 + 1.6 * cl, ['#cbbfaa', '#bdb09b', '#d8cdb8'][i % 3], .8 * (1 - cl) ** 1.3); } trail(x, .2, z - 1.5, -.2, -.9, t, 12, .8, .5 * Math.min(1, g * 2), '#cbbfaa');
    setCam(vlerp(V(5.4, 3.9, 21.5), V(5.0, 3.0, 19.8), lt / d), vlerp(V(0, 2.5, 0), V(.8, 1.7, 3), inOut(lt / d))); return { f: V(0, 0, 3), e: 14, env: 'past' };
  },
  rough(lt, d, t) {
    show('rough'); const x = -5.2 + 3.6 * lt, h = (a, b) => X.H(x + a, b) + .04, f = (h(1.54, .8) + h(1.54, -.8)) / 2, r = (h(-1.54, .8) + h(-1.54, -.8)) / 2, l = (h(1.54, .8) + h(-1.54, .8)) / 2, q = (h(1.54, -.8) + h(-1.54, -.8)) / 2;
    const pit = Math.atan2(f - r, 3.08), til = Math.atan2(q - l, 1.6); put(truck, x, 0, 0, { y: (f + r) / 2, pitch: pit * 1.1, tilt: til * .9, d: x }); sag(truck, .015 * Math.sin(t * 11), .012 * Math.sin(t * 8)); drive(truck, { look: .3 * Math.sin(lt * 2.5) }); trail(x - 1.7, (f + r) / 2, 0, -1, 0, t, 18, .9, .6);
    setCam(V(x + 9.2 - lt * .6, 4.7, 11.6), V(x - .2, 1.45, 0)); return { f: V(x, 0, 0), e: 11 };
  },
  rough2(lt, d, t) { const o = this.rough(lt + 2.2, d + 2.2, t), x = o.f.x; setCam(vlerp(V(x + 13.5, 4.0, 6.2), V(x + 12.2, 3.4, 5.6), lt / d), V(x + .4, 1.7, -.2)); return o; },
  // carries a tonne, then food, water and tools
  load(lt, d, t) {
    show('city'); const ry = 2.05; put(truck, 0, .5, ry); truck.userData.tailgate.rotation.z = 1.5; const T0 = C.tonne - .12, land = t - T0, fall = clamp((t - T0 + .42) / .42), out = clamp((t - C.bring + .28) / .3);
    const dip = land > 0 ? -.065 * (1 - Math.exp(-land * 9)) * (1 - .45 * out) - .06 * Math.exp(-land * 5) * Math.sin(land * 21) : 0; sag(truck, dip, -dip * .35);
    const b = (x, y, z) => at(truck, x, y + dip, z), g = b(-1.85, .83, 0); if (t > T0 - .42 && out < 1) { P.weight.visible = true; P.weight.position.set(g.x + 5 * out, g.y + 6.5 * (1 - fall) ** 1 * (1 - fall * .0) * (fall < 1 ? 1 : 0) + 7 * out, g.z); P.weight.rotation.set(0, ry, -.5 * out); } if (land > 0) dust(g.x, .1, g.z + .4, land, 14, 2.6, .7, .6);
    const yx = 3.3, yz = 3.0; let toss = 0; const fly = (p, when, x, y, z, r = 0, s = 1) => { const k = clamp((t - when + .42) / .42); if (k <= 0) return; const q = b(x, y, z), a = V(yx - .3, 1.3, yz - .4), e = t - when; if (k < 1) toss = Math.max(toss, Math.sin(k * Math.PI)); p.visible = true; p.scale.setScalar(s * (k < 1 ? 1 : 1 + .16 * Math.exp(-e * 9) * Math.sin(e * 24))); p.position.lerpVectors(a, q, k); p.position.y += 1.7 * Math.sin(k * Math.PI); p.rotation.set(0, ry + r + (1 - k) * 4, 0); };
    fly(P.crate, C.food, -1.42, .83, .42, .1, 1.05); fly(P.cans, C.food + .16, -1.42, .83, -.22, 0, 1.05); fly(P.barrel, C.water, -2.02, .83, .42, 0, 1.05); fly(P.barrel2, C.water + .14, -2.05, .83, -.12, 0, 1.05); fly(P.toolbox, C.tools, -2.42, .83, .35, 1.5, 1.05); fly(P.spanner, C.tools + .15, -2.45, .86, -.42, .4, 1.5);
    person(you, yx, yz, face(yx, yz, g.x, g.z), 'idle', idle(t), { 'arm-right': [-1.9 * toss, 0, 0], 'arm-left': [-1.9 * toss, 0, 0], head: [land > 0 && land < .6 ? .15 : 0, 0, 0] });
    setCam(vlerp(V(7.0, 5.0, 13.4), V(6.1, 4.5, 12.0), inOut(lt / d)), V(.7, 1.45, 1.0)); return { f: V(0, 0, 1), e: 11 };
  },
  service(lt, d, t) {
    show('road'); const k = backOut((t - C.legend + .1) / .5) * (t > C.legend - .1 ? 1 : 0), back = inOut((lt - d + .4) / .4), K = clamp(k, 0, 1.1) * (1 - back), z0 = -.4; put(truck, 0, z0, -.62, { y: .32 * K });
    const pul = when => { const a = t - when; return a > 0 ? 1 + .42 * Math.exp(-a * 5) * Math.abs(Math.sin(a * 11)) : 1; };
    const fl = (p, when, x, y, z, s, ry) => { const a = clamp((t - when + .12) / .32); if (a <= 0) return; const q = at(truck, 1.6, 1.0, 0), e = at(truck, x, y, z), m = backOut(a) * (1 - back); p.visible = true; p.position.lerpVectors(q, e, m); p.position.y += .05 * Math.sin(t * 2.6 + x * 3); p.rotation.set(0, ry + t * .9, 0); p.scale.setScalar(Math.max(.01, s * Math.min(1, m) * pul(when))); };
    fl(P.oil, C.oil, 2.1, 2.05, 1.15, 1.5, 0); fl(P.filter, C.filters, 1.55, 2.75, -.35, 1.25, 1); fl(P.rad, C.coolant, 3.75, .75, 0, 1.25, 2.2); P.rad.rotation.y = -.62 + .25 * Math.sin(t * 1.4);
    const drip = t - C.coolant; if (drip > 0 && back < .2) for (let i = 0; i < 6; i++) { const a = (drip * 1.4 + i / 6) % 1, q = P.rad.position; part(q.x, q.y - .5 - a * .5, q.z + (i - 2.5) * .08, .07, '#4fc3a8', 1 - a); }
    const ty = backOut((t - C.tyres + .15) / .4) * (t > C.tyres - .15 ? 1 : 0) * (1 - back); for (const w of truck.userData.wheels) { const h = homes.get(w); w.g.position.z = h.z + w.side * (.12 * K + .85 * ty); w.g.position.y = h.y - .30 * K + .3 * ty; w.g.scale.setScalar(lerp(1, pul(C.tyres), 1)); w.spin.rotation.z = -t * 2.4 * ty; }
    setCam(vlerp(V(11.2, 5.4, 11.0), V(10.2, 4.8, 10.0), inOut(lt / d)), V(.7, 1.5, .5)); return { f: V(0, 0, 0), e: 11 };
  },
  // three ordinary cars, three ordinary failures; then yours
  anycar(lt, d, t) {
    show('road'); const z = 1.7, X0 = -13, gap = 7.0; put(hatch, X0, z, 0); put(boxy, X0 + gap, z, 0); put(van, X0 + 2 * gap, z, 0);
    const a = t - C.puncture, f = smooth(0, .22, a); hatch.userData.wheels[1].scale.set(lerp(1, 1.12, f), lerp(1, .62, f), 1); hatch.rotation.x = .055 * f; hatch.rotation.z = -.02 * f; hatch.position.y = -.03 * f; if (a > 0 && a < .7) for (let i = 0; i < 16; i++) { const q = a - i * .02; if (q > 0) part(X0 + 1.2 + (hash(i) - .5) * q * 3, .2 + q * hash(i + 3), z + 1 + q * 2.2, .14 + q * .4, '#eee6d4', .8 * (1 - q / .7)); }
    const b = t - C.battery1, lit = b < 0 ? 1 : b < .5 ? (Math.sin(b * 55) > 0 ? .7 * (1 - b * 2) : 0) : 0; for (const q of [-.6, .6]) part(X0 + gap + 2.05, .92, z + q, .16 + .16 * lit, lit > .05 ? '#fff0b0' : '#8a8570', .99, 1, lit * 2.2);
    if (b > .12) { obj(P.battery, X0 + gap + 2.9, .0, z + .5, .4, 1.3); if (b < .7) for (let i = 0; i < 7; i++) part(X0 + gap + 2.9 + (hash(i) - .5) * b * 2, .45 + b * 1.6 * hash(i + 2), z + .5 + (hash(i + 5) - .5) * b * 2, .06, '#ffd35a', 1 - b / .7, 1, 1.2); }
    const c = t - C.part; if (c > 0) { const vx = X0 + 2 * gap; smokeCol(vx + 2.3, 1.1, z, t * 3, 2.6, 13, .8, '#f1f3f4', .85 * Math.min(1, c * 4)); van.rotation.z = -.02 * Math.min(1, c * 5) + .012 * Math.exp(-c * 4) * Math.sin(c * 40); const q = clamp(c / .5); if (q < 1) part(vx + 2.5 + 1.4 * q, 1 + 2.2 * q * (1 - q) * 2, z + 1.8 * q, .2, '#5b626a', 1); else { part(vx + 3.9, .1, z + 1.8, .2, '#5b626a', 1); } }
    const e = t - C.stop, xs = X0 + 3 * gap + .4, k = clamp((lt - (d - 1.35)) / .95), x = xs - 7.4 * (1 - k) ** 2; if (k > 0 || true) { const fl = smooth(.55, .8, k); put(truck, lerp(xs - 7.4, xs, 1 - (1 - k) ** 2), -1.75, 0, { d: x, tilt: .045 * fl, pitch: -.012 * fl }); truck.userData.wheels[0].g.scale.set(lerp(1, 1.1, fl), lerp(1, .7, fl), 1); truck.userData.wheels[0].g.position.y = homes.get(truck.userData.wheels[0]).y * lerp(1, .8, fl); drive(truck, { look: -.55 * fl, nod: .1 * fl }); }
    const m = inOut(clamp((t - C.puncture) / (C.stop - C.puncture + .25))), cx = lerp(X0 + 1.2, xs - .9, m); setCam(V(cx + 6.8, lerp(2.8, 3.1, m), lerp(11.4, 15.6, m)), V(cx - .2, 1.75, lerp(1.2, .1, m))); return { f: V(cx, 0, 0), e: 13 };
  },
  care(lt, d, t) {
    show('road'); put(truck, 0, 1.0, -.7); lamps(truck, .3 * smooth(d - .35, d - .1, lt)); const q = at(truck, 1.15, 0, 1.75), s = Math.sin(t * 9), h = at(truck, 1.1, 1.18 + .06 * s, .98 + .0); person(you, q.x, q.z, -.7 + Math.PI, 'idle', idle(t), { 'arm-right': [-1.55 + .18 * s, .25 * Math.cos(t * 9), 0], head: [.08, .1 * s, 0] }); obj(P.cloth, h.x, h.y, h.z, -.7); P.cloth.position.x += .1 * Math.cos(t * 9); const bk = at(truck, 2.2, 0, 2.3); obj(P.bucket, bk.x, 0, bk.z, 0, 1.4);
    for (let i = 0; i < 30; i++) { const a = (t * .7 + hash(i)) % 1, p = at(truck, .3 + 1.9 * hash(i + 3), 1.0 + a * 1.3, 1.0 + .4 * hash(i + 6)); part(p.x, p.y, p.z, .06 + .12 * hash(i + 8), '#eaf6fb', .75 * (1 - a)); } for (let i = 0; i < 5; i++) { const a = (t * 1.1 + i / 5) % 1, p = at(truck, 1.9 - i * .7, 1.38 + .02 * i, .3); part(p.x, p.y, p.z, .22 * Math.sin(a * Math.PI), '#ffffff', .99, 1, 1.4); }
    obj(P.toolbox, bk.x + .9, 0, bk.z + .2, .5, 1.2); obj(P.panel, -4.2, 0, 3.0, .35, 1.0);
    setCam(vlerp(V(8.6, 3.9, 13.4), V(8.0, 3.5, 12.4), lt / d), V(.35, 1.35, .9)); return { f: V(0, 0, 0), e: 11, env: 'hope' };
  },
  night(lt, d, t) {                                                        // you sleep in the back. Something comes to look. The truck looks back
    show('road'); const ry = 2.12; put(truck, .2, 0, ry); truck.userData.tailgate.rotation.z = 1.5; const T1 = C.after2 - .15, on = smooth(T1, T1 + .1, t); lamps(truck, on); obj(P.fire, 3.9, 0, 4.6, 0, .85); flames(3.9, .12, 4.6, t, .45, .45, 12, .6, .42); glow.position.set(3.7, 1.3, 4.7); glow.intensity = 11 + 2 * Math.sin(t * 23);
    const p = at(truck, -2.95, .98, 0), Q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry - Math.PI / 2); you.visible = true; pose(you, 'idle', 0, { 'arm-right': [0, 0, .25], 'arm-left': [0, 0, -.25] }); you.position.copy(p); you.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2 + .3)); const bl = at(truck, -2.42, 1.0, 0); P.blanket.position.copy(bl); P.blanket.rotation.set(0, ry, 0); P.blanket.scale.set(.95, .62 + .06 * Math.sin(t * 3), 1.45);
    for (let i = 0; i < 3; i++) { const a = (t * .6 + i / 3) % 1, h = at(truck, -1.35, 1.75, 0); part(h.x + .5 * a, h.y + 1.0 * a, h.z, .08 + .14 * a, '#dfe8ff', .7 * (1 - a)); }
    const spots = [[8.5, -1.6], [9.4, .4], [8.8, 2.2], [11, -.8], [11.6, 1.5], [10.4, 3.4]]; eyes.forEach((e, i) => { const r = Math.max(0, t - T1 - .08 - i * .03), [f, q] = spots[i], c = at(truck, f + 1.6 * Math.max(0, .8 - lt) + r * r * 26, 0, q * (1 + r * 1.2)); e.visible = r < 1.0; e.position.set(c.x, .62 + .04 * Math.sin(t * 6 + i) + .25 * Math.abs(Math.sin(r * 14)), c.z); e.rotation.y = r > .02 ? face(0, 0, Math.cos(ry), -Math.sin(ry)) : face(c.x, c.z, .2, 0); });
    if (on) { const q = at(truck, 2.5, 1.2, 0), g = at(truck, 11, .5, .4); beam.position.copy(q); beam.target.position.copy(g); beam.target.updateMatrixWorld(); beam.angle = .62; beam.intensity = 420 * on; for (const s of [-.68, .68]) for (let i = 0; i < 9; i++) { const p = at(truck, 2.7 + i * .85, 1.08 - i * .05, s * (1 + i * .12)); part(p.x, p.y, p.z, .4 + i * .25, '#fff1cf', .13 * (1 - i / 9) * on, 1, 1); } }
    for (let i = 0; i < 60; i++) part(-75 + 150 * hash(i), 30 + 55 * hash(i + 9), -120, .5 + .5 * hash(i + 4), '#dfe8ff', .9, 1, 1.5);
    setCam(vlerp(V(6.4, 5.4, 13.0), V(5.9, 5.0, 12.2), lt / d), V(-.35, 1.9, -.6)); return { f: V(0, 0, 0), e: 12, env: 'night' };
  },
  fuel(lt, d, t) {
    show('city'); const T1 = d - .55, k = clamp(lt / T1), x = lerp(-9.5, TX, 1 - (1 - k) ** 1.9), stop = lt - T1, cough = Math.max(0, Math.sin(lt * 16)) * .02 * (1 - k); put(truck, x, .6, -.16, { d: x }); sag(truck, cough, stop > 0 ? .02 * Math.exp(-stop * 6) * Math.cos(stop * 18) : -.006); drive(truck, { nod: .25 * smooth(T1, T1 + .3, lt) }); if (k < .8) exhaust(truck, t, 6, 1 - k); X.gauge.userData.set(.13 * (1 - smooth(0, T1 * .85, lt)));
    trail(x - 2, 0, .6, -1, 0, t, 12, .7, .45 * (1 - k)); smokeCol(-13, 14, -34, t + 20, 16, 12, 3.2);
    setCam(vlerp(V(5.4, 4.6, 21.8), V(4.6, 4.0, 20.6), lt / d), V(.1, 5.0, -3)); return { f: V(0, 0, 0), e: 14 };
  },
  drop(lt, d, t) {
    show('city'); put(truck, TX, .6, -.16); const a = lt - .28, sh = lt < .28 || lt > .75 ? .05 * Math.sin(t * 40) : 0; P.jerry.visible = true; P.jerry.position.set(.62, 1.2 + sh * .5, 3.95); P.jerry.rotation.set(0, 0, 2.62 + sh); P.jerry.scale.setScalar(1.25); if (a > 0) { const q = clamp(a / .34); if (q < 1) part(P.jerry.position.x - .06, .82 - .76 * q * q, 3.95, .11, '#e0a52e', 1, 1.5); else for (let i = 0; i < 7; i++) { const u = a - .34; if (u < .3) part(.56 + Math.cos(i) * u * 1.2, .07 + u * .9 - 3 * u * u, 3.95 + Math.sin(i) * u * 1.2, .05, '#d9a441', 1); } }
    person(you, 1.42, 3.3, -.45, 'holding-both', .1, { head: [-.05 + .4 * smooth(.3, .6, lt), -.45, 0] });
    setCam(vlerp(V(2.7, 1.9, 9.8), V(2.5, 1.7, 9.0), lt / d), V(1.0, 1.35, 3.2), 42); return { f: V(1, 0, 2), e: 8 };
  },
  quit(lt, d, t) {
    show('city'); put(truck, .5, 5.2, Math.PI / 2 - .62); truck.userData.tailgate.rotation.z = 1.5; const s = at(truck, -2.95, .84, .05), ll = smooth(C.world - .1, C.world + .5, t); person(you, s.x, s.z, -.62, 'sit', .2, { head: [-.05 - .1 * ll, .9 * ll, 0] }, s.y - .02);
    for (const [x, y, z, h, q] of [[-15, 16, -34, 18, 3.4], [14, 20, -50, 24, 4.4], [2, 26, -70, 26, 5]]) smokeCol(x, y, z, t + x, h, 13, q, '#5a4650', .6);
    const f = clamp((t - C.world) / 1.1); if (f > 0) { for (let i = 0; i < 16; i++) { const a = f * 1.3 - hash(i) * .3; if (a > 0) part(-8.6 + (hash(i + 2) - .5) * 3 + a, 19 - 13 * a * a + (hash(i + 7) - .5) * 3, -26, .5 + 1.1 * hash(i + 5), '#8b7a72', .95 * (1 - clamp(a - .85) * 5)); } }
    setCam(vlerp(V(3.4, 3.0, 20.6), V(4.6, 4.8, 27.5), inOut(lt / d)), vlerp(V(.1, 2.5, 4), V(0, 7.2, 0), inOut(lt / d))); return { f: V(0, 0, 4), e: 18, env: 'sunset' };
  },
  horse(lt, d, t) {
    show('road'); put(truck, -2.5, -.9, -.6); const up = smooth(C.horse - .05, C.horse + .3, t); horse.visible = true; horse.position.set(4.1, 0, -1.6); horse.rotation.y = Math.PI + .75; horse.userData.graze(1 - up, t); horse.userData.look(.35 * up); horse.userData.tail(.35 * Math.sin(t * 5)); const lk = smooth(.35, .5, lt) - smooth(d - .75, d - .6, lt);
    person(you, .7, 2.6, face(.7, 2.6, 4.1, -1.6) - 0, 'idle', idle(t), { head: [0, -1.0 * (1 - lk) * smooth(.9, 1.0, lt), 0], ...(lt > d - .55 ? { 'arm-right': [0, 0, -.7], 'arm-left': [0, 0, .7] } : {}) });
    setCam(vlerp(V(5.2, 2.7, 19.4), V(4.9, 2.4, 17.8), inOut(lt / d)), V(.65, 2.3, -.6)); return { f: V(0, 0, 0), e: 13 };
  },
  team(x, t, t0 = 0, look = 0) {
    show('road'); const hx = x + 5.5, u = horse.userData; put(truck, x, 0, 0, { d: x }); sag(truck, .008 * Math.sin(t * 7)); horse.visible = true; horse.position.set(hx, 0, 0); horse.rotation.y = 0; u.walk(x / 1.55); u.har.visible = true; u.tail(.25 * Math.sin(t * 4)); u.look(look); horse.updateMatrixWorld(true);
    for (const s of [1, -1]) { const h = horse.localToWorld(u.hook(s)); rope(h, V(hx - 1.15, .92, s * .42), .02); rope(V(hx - 1.15, .92, s * .42), V(x + 2.42, .62, s * .5), .02); } box; const bar = V(hx - 1.55, .8, 0); rope(V(bar.x, .82, -.5), V(bar.x, .82, .5), .035, '#7a5a3e');
    const sx = x - 1.42; obj(P.seatbox, sx, .83, 0, 0, 1.15); obj(P.barrel, x - 2.2, .83, .42); obj(P.toolbox, x - 2.25, .83, -.3, 1.5); person(you, sx - .02, 0, Math.PI / 2, 'sit', .2, { 'arm-right': [-1.1, 0, .15], 'arm-left': [-1.1, 0, -.15], head: [0, 0, 0] }, 1.17);
    for (const s of [1, -1]) { const h = u.bit(s), top = V(x + .1, 1.86, s * .3); rope(V(sx + .42, 1.78, s * .22), top, .012, '#2b1a10'); rope(top, h, .012, '#2b1a10'); }
  },
  tow(lt, d, t) {
    const x = -9 + 1.45 * lt; this.team(x, t); setCam(vlerp(V(x + 15.6, 3.6, 19.0), V(x + 14.4, 3.2, 17.6), lt / d), V(x + 2.4, 3.0, -.4)); return { f: V(x + 2, 0, 0), e: 14, env: 'golden' };
  },
  discuss(lt, d, t) {                                                      // it looks round at you. You look at the scenery
    const x = 3 + 1.45 * lt, k = smooth(.35, .6, lt) - smooth(d - .55, d - .3, lt); this.team(x, t, 0, 1.05 * k); pose(you, 'sit', .2, { 'arm-right': [-1.1, 0, .15], 'arm-left': [-1.1, 0, -.15], head: [-.12, 1.15 * smooth(.6, .8, lt), 0] });
    setCam(vlerp(V(x + 17.6, 3.7, 6.4), V(x + 16.8, 3.5, 6.0), lt / d), V(x + 2.6, 1.9, -.15)); return { f: V(x + 2, 0, 0), e: 12, env: 'golden' };
  },
  station(t, on, k) { show('city'); X.glow.emissiveIntensity = 1.5 * on; X.gauge.userData.set(k); },
  years(lt, d, t) {
    const a = t - C.diesel, on = a < -.25 ? 0 : a < .1 ? (Math.sin(a * 60) > 0 ? 1 : .15) : 1; this.station(t, on, .82 * backOut(clamp((a - .1) / .9)) * (a > .1 ? 1 : 0)); put(aged, TX - .1, 2.2, -.75); horse.visible = true; horse.position.set(3.9, 0, 5.4); horse.rotation.y = Math.PI * .93; horse.userData.graze(1, t); horse.userData.tail(.3 * Math.sin(t * 4)); beard.visible = true;
    const q = at(aged, -.3, 0, 1.9); person(you, q.x, q.z, lerp(0, Math.PI - .3, smooth(C.survivors - .3, C.survivors, t)), 'idle', idle(t), wave(smooth(C.diesel + .2, C.diesel + .5, t), t));
    [[-4.4, -4.6], [-2.6, -5.2], [2.9, -4.9], [4.6, -4.2]].forEach(([x, z], i) => { const w = smooth(C.survivors + i * .12, C.survivors + .25 + i * .12, t); person(folk[i], x, z, face(x, z, 0, 4), 'idle', idle(t + i * .3), wave(w, t + i)); });
    setCam(vlerp(V(5.6, 5.4, 25.0), V(3.9, 4.3, 21.0), inOut(lt / d)), vlerp(V(.2, 5.4, -3), V(.1, 4.4, -2), inOut(lt / d))); return { f: V(0, 0, 0), e: 15, env: 'hope' };
  },
  charge(lt, d, t) {
    this.station(t, 1, .82); put(aged, 0, 2.2, -.75); const f = at(aged, 3.15, 0, .55), p = V(3.9, 0, 4.3); obj(P.battery, f.x, 0, f.z, -.75 + Math.PI / 2, 1.9); obj(P.panel, p.x, 0, p.z, Math.PI + .5, 1.0); rope(V(p.x - .6, .3, p.z), V(f.x + .15, .58, f.z + .1), .025, '#23272c'); const e = at(aged, 2.2, 1.0, .5); rope(V(f.x, .6, f.z), e, .025, '#d2321f'); rope(V(f.x - .15, .6, f.z - .1), at(aged, 2.2, 1.0, .2), .025, '#23272c');
    P.bars.forEach((b, i) => { const n = clamp((lt - .15 - i * d * .24) / .12); if (n <= 0) return; b.visible = true; b.scale.setScalar(1.6 * backOut(n)); const c = at(P.battery, -.1 + i * .1, .12, .115); b.position.copy(c); b.rotation.copy(P.battery.rotation); });
    const y = at(aged, 1.9, 0, 2.0); beard.visible = true; person(you, y.x, y.z, face(y.x, y.z, f.x, f.z), 'idle', idle(t), { head: [.3, 0, 0], 'arm-right': [-.7, 0, 0] }); [[-4.4, -4.6], [-2.6, -5.2], [2.9, -4.9], [4.6, -4.2]].forEach(([x, z], i) => person(folk[i], x, z, face(x, z, 0, 4), 'idle', idle(t + i * .3))); horse.visible = true; horse.position.set(-3.9, 0, -.4); horse.rotation.y = .5; horse.userData.graze(1, t);
    setCam(vlerp(V(5.6, 3.9, 17.4), V(5.2, 3.5, 16.0), inOut(lt / d)), V(1.3, 1.7, 2.2)); return { f: V(0, 0, 2), e: 11, env: 'hope' };
  },
  key(lt, d, t) {
    dash.visible = true; const a = t - C.key, k = inOut(a / .22); key.position.set(.35, -.25, -.02); key.rotation.z = -.95 * k; dashLamps.forEach((m, i) => { const on = a > .12 + i * .05; m.material.color.set(on ? m.userData.c : '#202428'); m.material.emissive.set(on ? m.userData.c : '#000'); m.material.emissiveIntensity = 1.1; });
    setCam(vlerp(V(.35, .75, 5.7), V(.2, .5, 5.0), lt / d), V(-.45, .0, 0), 44); return { f: V(0, 0, 0), e: 4, env: 'hope', in: 1 };
  },
  start(lt, d, t) {
    const T0 = C.starts - .1, a = t - T0, on = a > 0 ? 1 : 0, sh = on * (.035 * Math.exp(-a * 3) + .005) * Math.sin(t * 58); this.station(t, 1, .82); put(aged, 0, 1.2, -.85); sag(aged, sh, sh * .3); lamps(aged, smooth(.05, .2, a)); drive(aged, { b: 1, nod: on ? -.12 : .1, look: 0 });
    if (on) { exhaust(aged, t, 9, 1.2, '#6d6864'); if (a < .9) { const q = at(aged, -2.7, .4, .45); for (let i = 0; i < 16; i++) part(q.x - a * 2.4 * hash(i), q.y + a * 1.5 * hash(i + 3), q.z - a * 1.6 * hash(i + 6), .3 + a, '#5a5552', .7 * (1 - a / .9)); } }
    const c = smooth(.35, .6, a); [[-3.7, -2.6], [-2.2, -3.8], [3.0, -3.0], [4.3, -1.6]].forEach(([x, z], i) => person(folk[i], x, z, face(x, z, 1, 4), 'idle', idle(t + i * .3), { ...cheer(c * (.9 + .1 * Math.sin(t * 12 + i))) }, c * .16 * Math.abs(Math.sin(t * 8 + i)))); horse.visible = true; horse.position.set(-2.7, 0, 4.9); horse.rotation.y = .3; horse.userData.graze(1 - smooth(.15, .4, a), t); horse.userData.look(-.35 * smooth(.2, .5, a)); horse.userData.tail(.3 * Math.sin(t * 4));
    setCam(vlerp(V(5.4, 4.3, 20.0), V(4.8, 3.7, 18.2), inOut(lt / d)), V(-.45, 3.6, -1)); return { f: V(0, 0, 0), e: 14, env: 'hope' };
  },
  toyota(lt, d, t) {
    show('road'); const x = 2.5 + 3.2 * lt + 1.5 * lt * lt; put(aged, x, 1.1, 0, { d: x }); lamps(aged, .5); drive(aged, { b: 1 }); exhaust(aged, t, 6, .7); trail(x - 2, 0, 1.1, -1, 0, t, 16, .8, .5, '#dcc79a');
    const g = smooth(1.7, 2.3, lt); horse.visible = true; horse.position.set(2.5, 0, -2.3); horse.rotation.y = .12; horse.userData.graze(g, t); horse.userData.look(-.2 * (1 - g)); horse.userData.tail(.3 * Math.sin(t * 4)); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + t * .15; part(72 + Math.cos(a) * 9, 23 + Math.sin(a * 2) * 2 + i * .5, -8 + Math.sin(a) * 9, .45, '#4a4a4a', 1, .25); }
    setCam(vlerp(V(-11.6, 3.5, 3.6), V(-12.6, 4.3, 3.9), inOut(lt / d)), vlerp(V(6, 1.7, -1.3), V(8, 2.4, -1.6), inOut(lt / d))); return { f: V(4, 0, 0), e: 15, env: 'golden' };
  },
};

let T = null;
window.setup = t => { T = t; C = t.cues; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); const o = SC[sc.id](t - sc.start, sc.end - sc.start, t), e = ENV[o.env || 'day'];
  scene.background.set(e.haze); scene.fog.color.set(e.haze); scene.fog.near = e.near; scene.fog.far = e.far; domeG.setAttribute('color', e.col); dome.position.copy(camera.position); dome.visible = !o.in;
  hemi.color.set(e.sky); hemi.groundColor.set(e.gnd); hemi.intensity = e.hi; sun.color.set(e.sun); sun.intensity = e.si;
  const s = sun.shadow.camera; s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 110; s.updateProjectionMatrix();
  sun.target.position.copy(o.f); sun.position.copy(o.f).add(V(...e.d).multiplyScalar(1.6)); sun.target.updateMatrixWorld();
  renderer.render(scene, camera); return cv.toDataURL('image/jpeg', .93);
};
window.ready = true;
