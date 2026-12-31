// "Could a Toyota Hilux survive the apocalypse?" Low-poly, mostly wide shots, no on-screen text anywhere.
// Deterministic: renderFrame(i) depends only on i. Metres, y up, cars face +x. C.<name> = film time a word is spoken.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, M, mesh, box, bake, makeHatch, makeVan } from './kit.js';
import { makeRadiator } from './cars.js';
import { buildChiron } from './chiron.js';
import { buildNewHilux, buildOldHilux } from './hilux.js';
import { loadChars, makeChar, pose } from './people.js';
import { addFace, setMood, drawFace, MOOD } from './expr.js';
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
  night: { haze: '#24304d', top: '#0c1428', sky: '#6f86bd', gnd: '#2a3048', hi: 1.5, sun: '#b4c8f4', si: 1.4, d: [-10, 22, 12], near: 40, far: 190 },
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
const P = {}; for (const k in PROP) P[k] = add(PROP[k]()); P.filter.scale.setScalar(1.25); P.rad = add(makeRadiator(.85, .6)); P.crate2 = add(PROP.crate()); P.barrel2 = add(PROP.barrel()); P.battery2 = add(PROP.battery()); P.seatbox = add(PROP.crate()); for (let i = 0; i < 9; i++) P['ty' + i] = add(PROP.tyre()); P.jerry2 = add(PROP.jerry()); P.jerry3 = add(PROP.jerry()); P.sofa2 = P.sofa; P.mini = add(buildOldHilux()); P.mini.scale.setScalar(.115);
P.fire = add(new THREE.Group()); for (let i = 0; i < 5; i++) { const l = cyl(P.fire, .06, .8, '#5b4030', 0, .1, 0, 'x', 6); l.rotation.y = i * 1.25; } for (let i = 0; i < 9; i++) mesh(P.fire, new THREE.IcosahedronGeometry(.13, 0), '#8f8579', Math.cos(i * .7) * .55, .06, Math.sin(i * .7) * .55); bake(P.fire);
P.cloth = add(new THREE.Group()); box(P.cloth, .22, .05, .16, '#f0dc7a'); P.bars = [0, 1, 2].map(() => add(new THREE.Mesh(new THREE.BoxGeometry(.075, .1, .02), new THREE.MeshStandardMaterial({ color: '#43d17a', emissive: '#43d17a', emissiveIntensity: .9 }))));
const eyes = Array.from({ length: 6 }, () => { const g = add(new THREE.Group()), m = new THREE.MeshBasicMaterial({ color: '#ffe27a', fog: false }); for (const q of [-1, 1]) mesh(g, new THREE.SphereGeometry(.055, 6, 5), m, q * .11, 0, 0).castShadow = false; mesh(g, new THREE.IcosahedronGeometry(.42, 0).scale(.8, .8, 1.5), '#1c2233', 0, -.1, -.6); return g; });
await loadChars(['male-f', 'worker', 'female-f', 'male-b', 'female-d']);
const you = add(makeChar('male-f', { height: 1.75 })), folk = ['worker', 'female-f', 'male-b', 'female-d'].map(n => add(makeChar(n, { height: 1.72 })));
for (const c of [you, ...folk]) addFace(c);
const mood = setMood;
const beardOf = c => { const b = new THREE.Group(); c.userData.bones.head.add(b); const m = '#4a3226'; mesh(b, new THREE.BoxGeometry(.25, .13, .07), m, 0, .015, .135); mesh(b, new THREE.BoxGeometry(.17, .12, .06), m, 0, -.085, .135); mesh(b, new THREE.BoxGeometry(.09, .022, .03), '#2a1a14', 0, .058, .168); for (const q of [-1, 1]) mesh(b, new THREE.BoxGeometry(.03, .17, .14), m, q * .135, .06, .07); return b; };
const beard = beardOf(you);
const mate = (() => { const c = makeChar('male-f', { height: 1.3 }); addFace(c); const u = c.userData, g = new THREE.Group(); u.bones.head.scale.setScalar(.66); c.rotation.y = Math.PI / 2; g.add(c); pose(c, 'drive', .3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z); g.userData = { c, beard: beardOf(c) }; return add(g); })();
// close-up set: ignition, key and hand; and the dash behind
const dash = add(new THREE.Group()), key = new THREE.Group(); { box(dash, 14, 12, .4, '#5a6168', 0, 0, -.5); box(dash, 14, .55, .8, '#737b83', 0, 1.25, -.35); box(dash, 14, .3, .5, '#4a5057', 0, -1.35, -.3); box(dash, 14, 6, .5, '#6b7279', 0, 4.6, -.45); box(dash, 1.62, .62, .12, '#1b1e21', -1.35, 1.0, .03); for (const q of [-1, 1]) { cyl(dash, .23, .05, '#d9d3c2', -1.35 + q * .52, 1.0, .1, 'z', 24); cyl(dash, .205, .05, '#2a2e33', -1.35 + q * .52, 1.0, .106, 'z', 24); for (let i = 0; i < 7; i++) { const g = Math.PI * (1.15 - i * 1.3 / 6); box(dash, .05, .014, .02, i > 5 ? '#ff6a4a' : '#f3ecd8', -1.35 + q * .52 + .165 * Math.cos(g), 1.0 + .165 * Math.sin(g), .135).rotation.z = g; } const n = box(dash, .16, .018, .02, '#ff6a4a', -1.35 + q * .52 - .05, 1.04, .14); n.rotation.z = 2.5; cyl(dash, .03, .03, '#f3ecd8', -1.35 + q * .52, 1.0, .14, 'z', 10); } cyl(dash, .34, .25, '#22262a', .35, -.25, -.22, 'z', 24); cyl(dash, .25, .3, '#aeb6bd', .35, -.25, -.2, 'z', 24); for (let i = 0; i < 3; i++) box(dash, .3, .12, .04, '#23272b', 1.25, .45 - i * .22, -.28); box(dash, 1.5, .62, .04, '#15181b', 1.35, -.55, -.28); bake(dash); dash.add(key);
  box(key, .05, .22, .3, '#cfd6dc', 0, 0, .1); mesh(key, new THREE.CylinderGeometry(.17, .17, .07, 6).rotateZ(Math.PI / 2), '#23272b', 0, -.0, .34); const h = new THREE.Group(); key.add(h); const SK = '#d08a5e'; box(h, .3, .3, .42, SK, .24, -.08, .52); box(h, .2, .3, .4, SK, -.17, -.04, .45); box(h, .5, .5, .5, SK, .16, -.32, .88); box(h, .62, .62, .95, '#3a9a68', .2, -.62, 1.4).rotation.x = .45; }
const dashLamps = [0, 1, 2].map(i => { const m = new THREE.Mesh(i === 1 ? new THREE.CircleGeometry(.15, 3).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(.09, .07, .02), new THREE.MeshStandardMaterial({ color: '#202428' })); m.position.set(-1.35 + (i - 1) * .2, i === 1 ? .99 : .8, .115); m.userData.c = ['#ff5a3a', '#ffb52e', '#43d17a'][i]; dash.add(m); if (i === 1) { box(m, .024, .085, .01, '#1b1e21', 0, .012, .006); box(m, .024, .022, .01, '#1b1e21', 0, -.052, .006); } return m; });
// steering wheel: rim, three spokes, hub, and your hands on it
const wheelG = new THREE.Group(); { const tilt = new THREE.Group(); tilt.position.set(-1.35, .5, .3); tilt.rotation.x = -.25; dash.add(tilt); tilt.add(wheelG); const K = '#1c1f22', G = '#8b9299', sp = new THREE.Group(); wheelG.add(sp); mesh(sp, new THREE.TorusGeometry(1.25, .1, 10, 40), K); for (const [a, w] of [[Math.PI + .12, .3], [-.12, .3], [-Math.PI / 2, .36]]) { const m = mesh(sp, new THREE.BoxGeometry(.95, w, .09), K, .72 * Math.cos(a), .72 * Math.sin(a) - .08, 0); m.rotation.z = a; const e = mesh(sp, new THREE.BoxGeometry(.5, w * .34, .03), G, .74 * Math.cos(a), .74 * Math.sin(a) - .08, .055); e.rotation.z = a; } mesh(sp, new THREE.CylinderGeometry(.38, .42, .16, 8).rotateX(Math.PI / 2), '#2a2e33', 0, -.1, .04); mesh(sp, new THREE.CylinderGeometry(.2, .22, .04, 8).rotateX(Math.PI / 2), '#3a4046', 0, -.1, .13); bake(sp);
  for (const q of [-1, 1]) { const h = new THREE.Group(), SK = '#d08a5e', a = q > 0 ? .3 : Math.PI - .3; h.position.set(1.25 * Math.cos(a), 1.25 * Math.sin(a), .08); wheelG.add(h); box(h, .36, .46, .36, SK, q * .03, 0, .02); box(h, .16, .15, .34, '#c07c52', -q * .17, .1, .06); box(h, .42, .44, .3, '#f0b48c', q * .12, -.36, .16).rotation.z = q * .3; box(h, .56, 1.5, .5, '#3a9a68', q * .34, -1.2, .34).rotation.set(-.2, 0, q * .26); bake(h); } }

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
  for (const k in ST) ST[k].g.visible = false; for (const o of actors) o.visible = false; for (const p of pool) p.visible = false; for (const r of ropes) r.visible = false; pi = ri = 0; scene.add(mate); beard.visible = false; beam.intensity = glow.intensity = 0; glow.distance = 16; glow.color.set('#ff8a3a'); key.visible = true; X.front.rotation.set(0, 0, 0); X.sign.rotation.set(0, 0, 0); boxy.scale.setScalar(1); for (const e of eyes) e.scale.setScalar(1);
  for (const c of [truck, aged, old, bust]) { sag(c, 0); c.userData.steer(0); c.userData.tailgate.rotation.z = 0; c.scale.setScalar(1); lamps(c, 0); for (const w of c.userData.wheels) { w.g.position.copy(homes.get(w)); w.g.scale.setScalar(1); } }
  for (const p of Object.values(P)) if (p.isObject3D) { p.scale.setScalar(1); p.rotation.set(0, 0, 0); } P.mini.scale.setScalar(.115); X.gauge.userData.set(0); X.glow.emissiveIntensity = 0; X.tower.visible = true; X.heap.g.visible = false; X.floors.forEach((f, i) => { f.visible = true; f.position.set(0, i * X.FH, 0); f.rotation.set(0, 0, 0); });
  you.scale.setScalar(1); for (const c of [you, ...folk, mate.userData.c]) mood(c, 'calm'); horse.userData.graze(0, 0); horse.userData.look(0); horse.userData.walk(0, 0); horse.userData.har.visible = false; for (const c of [boxy, hatch, van]) { c.rotation.set(0, 0, 0); c.userData.body.position.y = 0; c.userData.body.rotation.set(0, 0, 0); c.userData.wheels.forEach(w => w.scale.setScalar(1)); }
}
const lineup = () => { const r = -Math.PI / 2; put(sport, -4.05, .2, r + .12); put(boxy, -1.35, -.3, r); put(hatch, 1.15, .1, r - .03); put(truck, 3.75, .1, r - .08); };
const SEA = x => -.24 - .0751 * x, heapY = d => 1.72 * (1 - smooth(1.2, 6.6, Math.abs(d)));
const TX = -1.0;                                                         // where the truck stands under the gauge
// cars left on the road, and what goes in the bed (small = the tidy version)
const jam = () => { put(sport, -14, -.6, .1); put(van, -8.6, .3, -.08); put(boxy, -3.2, -.5, .12); put(hatch, 1.6, .3, -.12); put(truck, 7.2, -.1, -.06); };
function cargo(b, sw, small) { const L = small ? [['crate', -1.35, .83, .4, 0, 1.05], ['cans', -1.35, .83, -.3, 0, 1.05], ['barrel', -1.95, .83, .38, 0, 1.0], ['barrel2', -1.95, .83, -.2, 0, 1.0], ['ty0', -2.35, 1.0, 0, 0, .9]] : [['barrel', -1.3, .83, .42, 0, 1.15], ['barrel2', -1.3, .83, -.2, 0, 1.15], ['crate', -1.9, .83, .4, 0, 1.25], ['crate2', -1.9, .83, -.3, .2, 1.25], ['toolbox', -2.35, .83, .3, 1.5, 1.2], ['sofa', -1.75, 1.42, 0, 1.57, .92], ['ty0', -1.6, 2.02, .1, 0, 1], ['ty1', -1.65, 2.3, .05, 1, 1], ['ty2', -1.6, 2.58, .1, 2, 1], ['tv', -2.15, 1.98, 0, .3, .62], ['bucket', -2.15, 2.5, 0, 0, 1.2]];
  for (const [n, x, y, z, ry, s] of L) { const q = at(truck, x + sw * (y - .8), y + b * y * 1.4 - .03, z), p = P[n]; obj(p, q.x, q.y, q.z, truck.rotation.y + ry, s); p.rotation.z = -sw * .6; } }
function birds(x, y, z, t, k = 1) { if (k > 0) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + t * .5; part(x + Math.cos(a) * 4 + i * .5, y + Math.sin(a * 2) * 1.2 + i * .25, z + Math.sin(a) * 3, .32, '#3c3a3a', 1, .25 + .25 * Math.abs(Math.sin(t * 11 + i))); } }
let C = {};

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  begun(lt, d, t) {                                                        // the lights of the last station flicker and die
    show('city'); const a = t - C.begun, on = a < -.5 ? 1 : a < .1 ? (Math.sin(a * 47) > 0 ? 1 : .1) : 0; X.glow.emissiveIntensity = 1.6 * on; X.gauge.userData.set(.3); if (on) { glow.position.set(0, 3.6, -5); glow.intensity = 60 * on; glow.distance = 30; }
    smokeCol(-14, 14, -34, t + 20, 17, 14, 3.4, '#5a4650', .6); smokeCol(18, 20, -58, t + 9, 22, 13, 4.4, '#5a4650', .6); const wx = -13 + 6.2 * lt, h = .45 + .9 * Math.abs(Math.sin(lt * 3.4)); obj(P.weed, wx, h, 10.6, 0, 1.15); P.weed.rotation.set(0, .3, -lt * 6); birds(-6 + 5 * lt, 19, -22, t);
    setCam(vlerp(V(-15, 8.6, 27), V(-11.5, 6.6, 23.5), inOut(lt / d)), V(-1.2, 5.0, -4)); return { f: V(-3, 0, 2), e: 21, env: 'sunset' };
  },
  anycar(lt, d, t) {                                                       // gliding along the jam everybody left behind
    show('road'); jam(); const k = inOut(lt / d), x = lerp(-15, 5.5, k); person(you, x + 1.6, 3.5, Math.PI / 2, 'walk', walk((x + 15) * .55), { head: [0, -.35 + .25 * Math.sin(lt * 2.4), 0] }); mood(you, 'calm', 'happy', smooth(.2, .7, lt));
    setCam(V(x - 1, lerp(6.8, 4.6, k), lerp(16.5, 14.5, k)), V(x + 1.4, 1.5, 0)); return { f: V(x + 1, 0, 0), e: 15, env: 'day' };
  },
  which(lt, d, t) {
    show('road'); jam(); const q = Math.sin(lt * 4.2); person(you, 5.2, 3.7, .1, 'idle', idle(t), { head: [-.05, .75 * q, .08], 'arm-right': [-2.25, 0, -.35 + .06 * Math.sin(t * 14)] }); mood(you, 'think');
    setCam(vlerp(V(6.4, 2.7, 13.6), V(6.1, 2.4, 12.4), lt / d), V(5.4, 1.45, 0)); return { f: V(5, 0, 0), e: 13, env: 'day' };
  },
  hilux(lt, d, t) {                                                        // hero shot
    show('road'); put(truck, 0, .3, -.62); lamps(truck, smooth(.25, .4, lt)); const k = smooth(.2, .5, lt); person(you, -2.5, 2.6, .25, 'idle', idle(t), { 'arm-left': [-.2 * k, 0, 1.45 * k], head: [0, -.05, 0] }); mood(you, 'happy', 'joy', smooth(.2, .45, lt));
    const a = lerp(.42, .2, inOut(lt / d)); setCam(V(15.6 * Math.sin(a) - .9, 1.8, 15.6 * Math.cos(a)), V(-.95, 2.5, 0)); return { f: V(0, 0, 0), e: 11, env: 'golden' };
  },
  smart(lt, d, t) {                                                        // it winks
    show('road'); put(truck, 0, .3, -.62); const a = t - C.smart, w = a < .1 ? 0 : a < .3 ? 1 : a < .42 ? 0 : a < .62 ? 1 : .35; lamps(truck, w * 1.25); sag(truck, a > .1 && a < .7 ? -.018 * Math.sin((a - .1) * 21) * Math.exp(-a * 3) : 0); const q = at(truck, 2.5, .98, .62), c = at(truck, 5.1, 1.35, 1.9); glow.color.set('#fff0c8'); glow.position.copy(at(truck, 3.0, 1.15, .75)); glow.intensity = 9 * w; glow.distance = 6;
    setCam(c.lerp(at(truck, 4.9, 1.3, 1.75), lt / d), at(truck, 2.2, .98, .35), 40); return { f: V(1, 0, 1), e: 6, env: 'golden' };
  },
  wheel(lt, d, t) { const x = -8.4 + 2.9 * lt; this.climb(x, lt, t); mood(mate.userData.c, 'smug'); setCam(vlerp(V(x + 12.2, 4.3, 9.4), V(x + 11.2, 3.9, 9.0), lt / d), V(x + .7, 2.0, -.2)); return { f: V(x, 0, 0), e: 12 }; },
  rough(lt, d, t) { const x = 3.5 + 3.1 * lt; this.climb(x, lt, t); setCam(vlerp(V(x - 8.4, 5.6, 13.8), V(x - 6.6, 4.8, 13.2), lt / d), V(x + .8, 1.9, -.4)); return { f: V(x, 0, 0), e: 13 }; },
  climb(x, lt, t) {
    show('rough'); const h = (a, b) => X.H(x + a, b) + .04, f = (h(1.54, .8) + h(1.54, -.8)) / 2, r = (h(-1.54, .8) + h(-1.54, -.8)) / 2, l = (h(1.54, .8) + h(-1.54, .8)) / 2, q = (h(1.54, -.8) + h(-1.54, -.8)) / 2;
    const pit = Math.atan2(f - r, 3.08), til = Math.atan2(q - l, 1.6), y = (f + r) / 2; put(truck, x, 0, 0, { y, pitch: pit * 1.1, tilt: til * .7, d: x }); sag(truck, .015 * Math.sin(t * 11), .012 * Math.sin(t * 8)); truck.updateMatrixWorld(true);
    for (const w of truck.userData.wheels) { const m = homes.get(w), p = truck.localToWorld(m.clone()), want = X.H(p.x, p.z) + .42 - p.y; w.g.position.y = m.y + clamp(want, -.13, .13); } drive(truck, { look: .3 * Math.sin(lt * 2.5) }); trail(x - 1.7, y, 0, -1, 0, t, 18, .8, .55);
  },
  heavy(lt, d, t) {                                                        // a sensible amount of luggage
    show('road'); const x = -7.5 + 4.6 * lt, b = .02 * Math.sin(t * 13); put(truck, x, .6, 0, { d: x }); sag(truck, -.055 + b * .5, .014); drive(truck, {}); mood(mate.userData.c, 'worry'); cargo(b, .035 * Math.sin(t * 6)); trail(x - 2, 0, .6, -1, 0, t, 14, .7, .5);
    const cx = x + lerp(1.3, -.6, lt / d); setCam(V(cx + 5.2, 2.7, 13.6), V(cx, 2.5, 0)); return { f: V(x, 0, 0), e: 12, env: 'day' };
  },
  catch(lt, d, t) {
    dash.visible = true; key.visible = false; wheelG.rotation.z = .05 * Math.sin(lt * 2.6); const a = t - C.catch, on = a > -1.2 && (a > .1 || Math.sin((a + 1.2) * 13) > -.35); dashLamps.forEach((m, i) => { const o = i === 1 && on; m.material.color.set(o ? '#ff9a00' : '#202428'); m.material.emissive.set(o ? '#ff8a00' : '#000'); m.material.emissiveIntensity = .55; }); if (on) { glow.position.set(-1.35, 1.0, .8); glow.intensity = .7; glow.distance = 5; }
    setCam(vlerp(V(-1.0, .95, 6.3), V(-1.25, .95, 4.6), inOut(lt / d)), V(-1.35, .55, 0), 44); return { f: V(0, 0, 0), e: 4, env: 'hope', in: 1 };
  },
  service(lt, d, t) {                                                      // everything it needs, floating out of it
    show('city'); const k = backOut((t - C.legend + .1) / .5) * (t > C.legend - .1 ? 1 : 0), back = inOut((lt - d + .4) / .4), K = clamp(k, 0, 1.1) * (1 - back), ry = Math.PI + .72; put(truck, 0, 1.2, ry, { y: .34 * K });
    const pul = w => { const a = t - w; return a > 0 ? 1 + .42 * Math.exp(-a * 5) * Math.abs(Math.sin(a * 11)) : 1; }, fl = (p, when, x, y, z, s) => { const a = clamp((t - when + .12) / .32); if (a <= 0) return; const q = at(truck, 1.6, 1.0, 0), m = backOut(a) * (1 - back); p.visible = true; p.position.lerpVectors(q, V(x, y, z), m); p.position.y += .06 * Math.sin(t * 2.6 + x * 3); p.rotation.set(0, t * .9, 0); p.scale.setScalar(Math.max(.01, s * Math.min(1, m) * pul(when))); };
    fl(P.oil, C.oil, -2.9, 2.75, 3.0, 1.7); fl(P.filter, C.filters, -1.35, 3.25, 2.8, 1.6); fl(P.rad, C.coolant, .45, 3.35, 2.6, 1.1); P.rad.rotation.y = .3 * Math.sin(t * 1.4); fl(P.battery, C.coolant + .3, 1.9, 2.75, 2.8, 1.9); P.battery.rotation.y = .3 + .4 * Math.sin(t * 1.7);
    const ty = backOut((t - C.tyres + .15) / .4) * (t > C.tyres - .15 ? 1 : 0) * (1 - back); for (const w of truck.userData.wheels) { const h = homes.get(w); w.g.position.z = h.z + w.side * (.12 * K + .85 * ty); w.g.position.y = h.y - .3 * K + .3 * ty; w.g.scale.setScalar(lerp(1, pul(C.tyres), 1)); w.spin.rotation.z = -t * 2.4 * ty; }
    X.gauge.userData.set(.3); setCam(vlerp(V(-4.4, 3.7, 17.4), V(-2.8, 3.3, 16.6), inOut(lt / d)), V(-.4, 2.3, 0)); return { f: V(0, 0, 1), e: 11, env: 'hope' };
  },
  garage(lt, d, t) {                                                       // knock, knock
    show('garage'); put(truck, -3.7, 5.4, .3); const a = t - C.gone + .12, T1 = .8, k = clamp(a / T1), fall = k * k * k, hit = a - T1, kn = lt > .35 && a < -.1 ? Math.max(0, Math.sin((lt - .35) * 15)) : 0, up = 1 - smooth(-.1, .6, a - 1.1);
    X.front.rotation.x = -Math.PI / 2 * fall + (hit > 0 ? .05 * Math.exp(-hit * 5) * Math.abs(Math.sin(hit * 13)) : 0) - (a > -.3 && a < 0 ? .015 * Math.sin(a * 60) : 0); X.sign.rotation.z = .05 * Math.sin(t * 2.2);
    if (hit > 0) { dust(0, .1, -2.6, hit, 26, 7.5, 2.2, 1.7, '#d2c3a4'); dust(1, .1, -4.4, hit - .06, 18, 5, 1.8, 1.5, '#c9b998'); }
    person(you, 2.6, 1.35, Math.PI + .5 * smooth(1.2, 1.5, a) * 0 + smooth(1.75, 2.15, a) * (Math.PI - .15), 'idle', idle(t), { 'arm-right': [-1.5 * up - .35 * kn, 0, 0], head: [a > .2 && a < 1.7 ? .1 : .16 * smooth(2.4, 2.8, a), .25 * Math.sin(clamp(a - 1.0, 0, 1) * 6.28), 0] });
    mood(you, 'shock', 'sad', smooth(2.35, 2.7, a));
    birds(2 + 3 * hit, 11 + 3 * hit, -22, t, hit > 0 ? 1 : 0); setCam(vlerp(V(5.2, 3.0, 17.6), V(4.0, 4.0, 18.6), inOut(lt / d)), vlerp(V(.3, 2.5, 0), V(0, 2.2, -1), inOut(lt / d))); return { f: V(0, 0, 1), e: 15, env: 'day' };
  },
  problem(lt, d, t) {                                                      // the needle comes down
    show('city'); const a = t - C.fuel, k = clamp((lt - .3) / (C.fuel - (t - lt) - .22)), n = .62 * (1 - k * k); X.gauge.userData.set(Math.max(0, n) + (a > -.1 ? .025 * Math.exp(-(a + .1) * 6) * Math.abs(Math.sin((a + .1) * 26)) : 0)); put(truck, -2.6, 1.6, -.5); const tn = smooth(.28, .62, a); person(you, .9, 3.4, lerp(Math.PI - .1, .25, tn), 'idle', idle(t), { head: [lerp(-.42, .05, tn), 0, 0], 'arm-right': [0, 0, -.5 * tn], 'arm-left': [0, 0, .5 * tn] }); mood(you, 'shock', 'worry', smooth(.7, 1.0, a));
    smokeCol(-14, 14, -34, t + 20, 17, 12, 3.4, '#5a4650', .5); const sh = a > -.1 ? .1 * Math.exp(-(a + .1) * 7) : 0; setCam(vlerp(V(6.4, 2.2, 21.5), V(3.4, 2.6, 15.8), inOut(lt / (d * .9))).add(V(sh * Math.sin(t * 80), sh * Math.cos(t * 91), 0)), vlerp(V(0, 5.2, -5), V(0, 6.0, -6), inOut(lt / (d * .9)))); return { f: V(0, 0, 0), e: 17, env: 'sunset' };
  },
  diesel(lt, d, t) {                                                       // under the forecourt: clear, then not
    show('tank'); const k = smooth(C.bad - .75, C.bad + .3, t), c = new THREE.Color('#f0b02e').lerp(new THREE.Color('#5c4a26'), k); X.fuel.color.copy(c); X.fuel.emissive.copy(c); X.fuel.emissiveIntensity = lerp(.4, .12, k); X.setFuel(.55, t); put(truck, .2, -4.6, -.35);
    for (let i = 0; i < 70; i++) { const g = clamp(k * 1.5 - hash(i) * .6), a = (t * .12 + hash(i + 2)) % 1; if (g > 0) part(-4.1 + 8.2 * hash(i + 4) + .15 * Math.sin(t + i), -6.35 + 2.4 * a * hash(i + 6) + .15, .85, (.12 + .3 * hash(i + 8)) * g, ['#3a2f1c', '#4d5a2a', '#2c2416'][i % 3], .92, 1); }
    setCam(vlerp(V(1.6, 1.0, 25.5), V(.8, -.2, 23.0), inOut(lt / d)), vlerp(V(0, -.4, -1), V(0, -1.6, -1), inOut(lt / d))); return { f: V(0, 0, 0), e: 14, env: 'day' };
  },
  deliver(lt, d, t) {                                                      // the last delivery is running late
    show('road'); obj(P.tanker, -.4, 0, -2.0, -.16, 1); P.tanker.rotation.z = .012; obj(P.jerry, -.6, .3, 3.7, .3, 1.25); obj(P.crate, -1.8, 0, 3.6, .1, 1.25); person(you, -1.8, 3.7, .25, 'sit', .2, { head: [.05, .85 * Math.sin(lt * 2.2 - .4), 0], 'arm-left': [-.7, 0, 0] }, .36); mood(you, 'bored', 'sad', smooth(1.0, 1.5, lt)); const wx = -9 + 6.4 * lt; obj(P.weed, wx, .5 + .8 * Math.abs(Math.sin(lt * 3.8)), 2.1, 0, 1.2); P.weed.rotation.z = -lt * 7;
    setCam(vlerp(V(4.2, 3.7, 21.4), V(3.4, 3.2, 19.8), lt / d), V(.4, 3.0, 0)); return { f: V(0, 0, 0), e: 14, env: 'golden' };
  },
  flat(lt, d, t) {
    const x = this.puncture(t); const q = lt / d; setCam(vlerp(V(4.6, .95, 4.5), V(4.1, .85, 3.9), q), V(1.45, .55, .9), 42); return { f: V(1, 0, 1), e: 7, env: 'golden' };
  },
  puncture(t) {
    show('road'); const a = t - C.flat + .2, f = smooth(0, .3, a); put(truck, 0, 0, 0, { d: 1, tilt: .05 * f, pitch: -.02 * f }); const w = truck.userData.wheels.find(w => { const h = homes.get(w); return h.x > 0 && h.z > 0; }); w.g.scale.set(lerp(1, 1.12, f), lerp(1, .68, f), lerp(1, 1.1, f)); w.g.position.y = homes.get(w).y * lerp(1, .74, f); if (a > 0 && a < 1) for (let i = 0; i < 26; i++) { const q = a - i * .02; if (q > 0 && q < .6) part(1.55 + (hash(i) - .5) * q * 3, .2 + q * hash(i + 3), 1.1 + q * 2.0, .1 + q * .45, '#eee6d4', .8 * (1 - q / .6)); }
  },
  stranded(lt, d, t) {                                                     // lights out, and the neighbours notice
    this.puncture(t); const b = t - C.battery, on = b < .1 ? 1 : b < .62 ? (Math.sin(b * 52) > 0 ? .8 * (1 - b * 1.2) : .05) : 0; lamps(truck, on); if (on > .05) { const q = at(truck, 2.5, 1.1, 0), g = at(truck, 11, .4, 0); beam.position.copy(q); beam.target.position.copy(g); beam.target.updateMatrixWorld(); beam.angle = .6; beam.intensity = 380 * on; for (const q of [-.68, .68]) for (let i = 0; i < 9; i++) { const p = at(truck, 2.7 + i * .8, 1.05 - i * .05, q * (1 + i * .12)); part(p.x, p.y, p.z, .4 + i * .24, '#fff1cf', .14 * (1 - i / 9) * on, 1, 1); } }
    person(you, -.35, 0, 0, 'sit', .2, { head: [0, .9 * Math.sin(Math.max(0, t - C.stranded) * 3), 0] }, 1.86);
    mood(you, b < .5 ? 'calm' : 'worry', b < .5 ? 'worry' : 'scared', b < .5 ? b * 3 : smooth(0, .3, t - C.stranded));
    const spots = [[-5.4, -5.0], [-2.9, -6.6], [-.3, -5.4], [2.6, -6.8], [4.6, -5.0], [6.6, -6.2]]; eyes.forEach((e, i) => { const [x, z] = spots[i], o = t - C.stranded + .15 - i * .13; e.visible = o > 0; e.position.set(x, .95, z); e.rotation.y = face(x, z, 2, 14); e.scale.set(2.1, 2.1 * (Math.sin(t * 1.9 + i * 2) > .95 ? .1 : Math.min(1, o * 6)), 2.1); });
    for (let i = 0; i < 60; i++) part(-75 + 150 * hash(i), 30 + 55 * hash(i + 9), -120, .5 + .5 * hash(i + 4), '#dfe8ff', .9, 1, 1.5); const k = inOut(lt / d); setCam(vlerp(V(6.4, 3.6, 15.5), V(3.0, 5.6, 19.5), k), vlerp(V(1.3, 2.0, 0), V(0, 2.6, 0), k)); return { f: V(0, 0, 0), e: 16, env: 'night' };
  },
  best(lt, d, t) {                                                         // next morning: new tyre, same truck
    show('road'); const x = -22 + 6.2 * lt; put(truck, x, .8, 0, { d: x }); drive(truck, {}); lamps(truck, .7); mood(mate.userData.c, 'happy'); sag(truck, .012 * Math.sin(t * 12)); trail(x - 2, 0, .8, -1, 0, t, 22, 1.1, .6, '#ecd3a0'); cargo(.01 * Math.sin(t * 12), 0, 1); birds(24, 15, -26 + lt, t);
    setCam(vlerp(V(x + 13.5, 1.9, 7.2), V(x + 10.6, 1.7, 7.6), lt / d), V(x + 1.2, 2.2, 0)); return { f: V(x, 0, 0), e: 13, env: 'golden' };
  },
  yes(lt, d, t) {
    show('road'); const x = 8 + 5.4 * lt, a = t - C.yes, k = backOut(clamp(a / .28)); put(truck, x, .4, 0, { d: x }); drive(truck, {}); lamps(truck, 1); mood(mate.userData.c, 'joy'); mood(you, 'happy', 'joy', a / .2); const b = at(truck, -1.75, .86, 0), j = a > 0 ? .28 * Math.abs(Math.sin(a * 7)) : 0; person(you, b.x, b.z, .5, 'idle', idle(t), cheer(a > 0 ? 1.15 * k : 0), b.y + j); trail(x - 2, 0, .4, -1, 0, t, 20, 1, .6, '#ecd3a0');
    setCam(V(x + 5.0, 2.7, 14.6), V(x - .2, 2.6, 0)); return { f: V(x, 0, 0), e: 12, env: 'golden' };
  },
  toughest(lt, d, t) {                                                     // the toughest car, still being tough, exactly where it stopped
    show('road'); put(boxy, 2.6, -1.6, 0); boxy.scale.setScalar(1.32); obj(P.armour, 2.6, 0, -1.6, 0, 1.32); smokeCol(4.9, 1.7, -1.6, t * 2.6, 4.2, 14, 1.0, '#6b6763', .8); mood(folk[0], 'cry'); person(folk[0], 6.4, .3, -.35, 'idle', idle(t), { 'arm-right': [0, 0, -2.3], 'arm-left': [0, 0, 2.3], head: [.15, .2 * Math.sin(t * 6), 0] });
    const x = -10.5 + 6.9 * lt; put(truck, x, 1.9, 0, { d: x }); drive(truck, { look: -.5 * smooth(.9, 1.2, lt) }); mood(mate.userData.c, 'smug'); cargo(.012 * Math.sin(t * 12), 0, 1); trail(x - 2, 0, 1.9, -1, 0, t, 14, .8, .5);
    setCam(vlerp(V(5.8, 4.0, 21.4), V(5.4, 3.6, 20.4), lt / d), V(2.6, 2.8, 0)); return { f: V(1, 0, 0), e: 14, env: 'day' };
  },
  running(lt, d, t) {                                                      // what winning looks like
    show('city'); X.gauge.userData.set(.3); const on = smooth(C.run - .05, C.run + .08, t), sh = on * .02 * Math.exp(-(t - C.run) * 3) * Math.sin(t * 58); put(truck, -.4, 1.2, -.72); lamps(truck, on); sag(truck, sh, sh * .3); if (on) exhaust(truck, t, 6, .7); const T3 = [[3.5, 2.6], [4.2, 2.9], [3.85, 2.1]];
    T3.forEach(([x, z], i) => { for (let j = 0; j < 3 - i; j++) obj(P['ty' + (i * 3 + j)], x, j * .27, z, i + j); }); obj(P.jerry, -4.3, .3, 3.9, .2, 1.25); obj(P.jerry2, -3.7, .3, 4.1, -.2, 1.25); obj(P.jerry3, -4.0, .3, 4.6, 0, 1.25); obj(P.oil, 2.9, 0, 4.5, .3, 1.15); obj(P.filter, 3.6, 0, 4.6, 0, 1.3); obj(P.battery, 2.2, 0, 4.9, .2, 1.5); obj(P.panel, -4.2, 0, 1.6, .4, 1.2); obj(P.barrel, -3.2, 0, 3.5, 0, 1.25); obj(P.toolbox, .9, 0, 4.9, .1, 1.3);
    const s = Math.sin(t * 9), q = at(truck, 1.15, 0, 1.75); person(you, q.x, q.z, lerp(-.72 + Math.PI, .15, on), 'idle', idle(t), on ? cheer(.95 * on) : { 'arm-right': [-1.5 + .2 * s, .25 * Math.cos(t * 9), 0], head: [.08, .1 * s, 0] }); person(folk[0], 3.0, .2, .1, 'idle', idle(t + .3), on ? wave(on, t) : {}); person(folk[1], -3.1, -.3, .2, 'idle', idle(t + .6), on ? wave(on, t + 1) : {}); for (const c of [you, folk[0], folk[1]]) mood(c, 'happy', 'joy', on);
    setCam(vlerp(V(4.4, 4.6, 20.4), V(3.4, 3.9, 18.6), inOut(lt / d)), V(-.1, 2.5, .5)); return { f: V(0, 0, 1), e: 12, env: 'hope' };
  },
  choose(lt, d, t) {                                                       // over to you
    show('city'); lineup(); X.gauge.userData.set(.3); const a = t - C.ask, k = smooth(-.1, .3, a), n = 1.25 * Math.min(1, k); person(you, 0, 4.7, 0, 'idle', idle(t), { 'arm-right': [-.25 * k, 0, -n], 'arm-left': [-.25 * k, 0, n], head: [-.05, .12 * Math.sin(t * 2.4), .1 * k] }); mood(you, 'calm', 'ask', k); const b = a - 1.0, cs = [sport, boxy, hatch]; if (b > 0) lamps(truck, b < .2 || (b > .36 && b < .6) ? 1.2 : .3);
    setCam(vlerp(V(.9, 2.6, 14.6), V(1.6, 5.4, 24.5), inOut(lt / d)), vlerp(V(.2, 2.0, 0), V(0, 4.4, -3), inOut(lt / d))); return { f: V(0, 0, 0), e: 16, env: 'day' };
  },
};

let T = null;
window.setup = t => { T = t; C = t.cues; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); const o = SC[sc.id](t - sc.start, sc.end - sc.start, t), e = ENV[o.env || 'day']; [you, ...folk, mate.userData.c].forEach((c, i) => drawFace(c, t, i));
  scene.background.set(e.haze); scene.fog.color.set(e.haze); scene.fog.near = e.near; scene.fog.far = e.far; domeG.setAttribute('color', e.col); dome.position.copy(camera.position); dome.visible = !o.in;
  hemi.color.set(e.sky); hemi.groundColor.set(e.gnd); hemi.intensity = e.hi; sun.color.set(e.sun); sun.intensity = e.si;
  const s = sun.shadow.camera; s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 110; s.updateProjectionMatrix();
  sun.target.position.copy(o.f); sun.position.copy(o.f).add(V(...e.d).multiplyScalar(1.6)); sun.target.updateMatrixWorld();
  renderer.render(scene, camera); return cv.toDataURL('image/jpeg', .93);
};
window.ready = true;
