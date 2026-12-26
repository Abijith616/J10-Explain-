// "What if you put a Bugatti engine in a Fiat 500?" Low-poly, mostly wide shots, no on-screen text anywhere.
// Deterministic: renderFrame(i) depends only on i. World: the car stands at the origin facing +x, metres, y up.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, rng, M, mesh, box, bake, Stage, pine, tree, hill, makeLight } from './kit.js';
import { GLASS, FIAT, MONSTER, COL, mixSpec, buildCar, makeRadiator, makeGearbox, makeBrake, makeSuspension, makeWheel } from './cars.js';
import { makeW16, W16_SIZE, makeCrane } from './w16.js';
import { buildChiron } from './chiron.js';
import { loadChars, makeChar, pose } from './people.js';

const W = 720, H = 1280, PR = +(new URLSearchParams(location.search).get('pr') || 1.5);
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.04;
const scene = new THREE.Scene(), HAZE = '#dcedf4';
scene.background = new THREE.Color(HAZE); scene.fog = new THREE.Fog(HAZE, 70, 330);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.2, 1200);
const hemi = new THREE.HemisphereLight('#eef6ff', '#a8ad8c', 1.75), sun = new THREE.DirectionalLight('#fff0d6', 2.5); scene.add(hemi);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; scene.add(sun, sun.target);
const dome = (() => {
  const g = new THREE.SphereGeometry(900, 24, 16), p = g.attributes.position, c = [], a = new THREE.Color('#7cc3ea'), b = new THREE.Color(HAZE);
  for (let i = 0; i < p.count; i++) { const q = b.clone().lerp(a, smooth(0, 0.55, p.getY(i) / 900)); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); m.renderOrder = -1; scene.add(m); return m;
})();

// ============================================================ sets
const ST = {};
function gable(S, x, z, w, h, d, wall, roof, ry = 0) {                 // simple house, ridge along local z
  const L = (a, b, c, col, p, q, r, rz) => S.lbox(x, z, ry, a, b, c, col, p, q, r, rz), t = Math.atan2(h * 0.42, w / 2), l = Math.hypot(w / 2, h * 0.42);
  L(w, h, d, wall, 0, h / 2, 0);
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h * 0.42); S.geo(wall, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, h, -d / 2).rotateY(ry), x, 0, z);
  for (const q of [-1, 1]) L(l + 0.45, 0.18, d + 0.7, roof, q * (w / 4 + 0.1), h + h * 0.21 + 0.03, 0, -q * t);
}
const cypress = (S, x, z, s, r) => { S.box(0.2 * s, 0.8 * s, 0.2 * s, '#7a5236', x, 0.4 * s, z); S.geo(r() > 0.5 ? '#2f6f4a' : '#377d52', new THREE.ConeGeometry(0.75 * s, 5.2 * s, 7), x, 3.2 * s, z, r() * 3); };
{ // ---- your drive: garage, house, lawn for the pile, neighbours, hills
  const S = ST.drive = new Stage(scene), r = rng(5);
  S.box(900, 0.1, 900, '#93c86c', 0, -0.12, 0);
  S.box(25, 0.12, 12.2, '#d2cfc6', 5.2, -0.06, 1.9); for (let i = 0; i < 6; i++) S.box(0.05, 0.004, 12.2, '#b9b6ac', -5 + i * 4.1, 0.003, 1.9); S.box(25, 0.004, 0.05, '#b9b6ac', 5.2, 0.003, 1.9);
  S.box(400, 0.1, 9, '#585d66', 0, -0.055, 0); S.s['#585d66'].pop(); S.box(9, 0.1, 400, '#585d66', 22.5, -0.05, 0); for (let i = -30; i < 30; i++) S.box(0.16, 0.012, 3, '#f1f0ea', 22.5, 0.006, i * 6.5);
  for (const q of [-1, 1]) S.box(1.6, 0.12, 400, '#c9c5ba', 22.5 + q * 5.3, -0.03, 0);
  // garage: open front, tools inside
  const gx = -10.2, WALL = '#f3ead8', ROOF = '#c4634a';
  S.box(6, 3.3, 0.25, WALL, gx, 1.65, -3.2); S.box(6, 3.3, 0.25, WALL, gx, 1.65, 3.4); S.box(0.25, 3.3, 6.8, '#d8ccb4', gx - 2.9, 1.65, 0.1); S.box(0.3, 0.75, 6.8, WALL, gx + 2.9, 2.95, 0.1);
  for (const z of [-2.85, 3.05]) S.box(0.3, 3, 0.55, WALL, gx + 2.9, 1.5, z);
  S.box(0.12, 0.35, 5.2, '#e9eef0', gx + 2.95, 2.42, 0.1); S.box(5.8, 0.02, 6.4, '#a9a69c', gx, 0.012, 0.1);
  { const w = 7.6, h = 1.7, s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); for (const x of [gx + 2.9, gx - 3.0]) S.geo(WALL, new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }).rotateY(Math.PI / 2), x - 0.1, 3.3, 0.1);
    for (const q of [-1, 1]) { const g = new THREE.BoxGeometry(6.9, 0.18, 4.4); g.rotateX(q * 0.42); S.geo(ROOF, g, gx, 4.15, 0.1 + q * 1.98); } }
  S.box(0.7, 0.95, 4.6, '#8a5f3e', gx - 2.3, 0.48, 0.1); S.box(0.1, 1.2, 4.2, '#5f7f92', gx - 2.7, 2.0, 0.1); for (let i = 0; i < 7; i++) S.box(0.08, 0.5 + r() * 0.4, 0.12, ['#d8453a', '#dfe5e9', '#f2b632'][i % 3], gx - 2.6, 2.0, -1.7 + i * 0.6);
  S.box(0.8, 1.0, 0.9, '#d8453a', gx + 0.4, 0.5, -2.4);
  // house beside it
  gable(S, -13.5, 9.8, 9, 5.6, 9, '#f7dfb6', ROOF); for (const z of [7.4, 12.2]) for (const y of [1.6, 4.1]) { S.box(0.1, 1.2, 1.1, '#8fbcd0', -8.98, y, z); for (const q of [-1, 1]) S.box(0.12, 1.25, 0.4, '#4f8a72', -8.95, y, z + q * 0.78); } S.box(0.1, 2.1, 1.1, '#4f8a72', -8.96, 1.05, 9.8); S.box(1.2, 0.1, 1.9, ROOF, -8.6, 2.5, 9.8);
  // hedges, fence, flower tubs, bins
  for (let i = 0; i < 13; i++) S.geo('#5da04e', new THREE.IcosahedronGeometry(0.85, 0), -13 + i * 1.35, 0.45, -10.2 + (i % 2) * 0.2, i);
  for (let i = 0; i < 26; i++) { S.box(0.1, 1, 0.32, '#f7f4ec', -13 + i * 0.6, 0.5, -11.3); } S.box(16, 0.1, 0.08, '#e9e5da', -5.4, 0.7, -11.25);
  for (const [x, z] of [[-6.3, 5.0], [-6.3, -4.6]]) { S.geo('#c4634a', new THREE.CylinderGeometry(0.42, 0.3, 0.6, 9), x, 0.3, z); S.geo('#5da04e', new THREE.IcosahedronGeometry(0.5, 0), x, 0.8, z); for (let i = 0; i < 6; i++) S.box(0.13, 0.13, 0.13, ['#f07a9a', '#f6c945'][i % 2], x + Math.cos(i) * 0.4, 1.0 + r() * 0.2, z + Math.sin(i) * 0.4); }
  // neighbours up and down the street and behind
  const WC = ['#f6e7c8', '#f3cdb0', '#eef0ea', '#f2d79a', '#dfe7d8'];
  for (let i = 0; i < 9; i++) { const z = -78 + i * 19 + r() * 3; if (Math.abs(z - 5) > 14) gable(S, -13 - r() * 3, z, 9, 4.8 + r() * 1.6, 9, WC[i % 5], ['#b9573f', '#c4634a', '#a94f3c'][i % 3]); gable(S, 36 + r() * 3, z + 7, 9, 5 + r() * 1.5, 9, WC[(i + 2) % 5], ['#b9573f', '#c4634a'][i % 2]); }
  for (let i = 0; i < 12; i++) gable(S, -34 - r() * 26, -80 + i * 15 + r() * 4, 9, 5 + r() * 2, 9, WC[i % 5], '#b9573f', r() * 1.5);
  for (let i = 0; i < 70; i++) { const x = -18 - r() * 60, z = -95 + r() * 190; (r() > 0.45 ? cypress : tree)(S, x, z, 1 + r() * 0.7, r); }
  for (const [x, z] of [[-17, -7], [-18.5, -10], [-16.5, -13], [-16, 17], [-7, -13.5], [2, -14], [-1, 17], [8, 16]]) (z < -9 ? cypress : tree)(S, x, z, 1.15 + r() * 0.3, r);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; hill(S, Math.cos(a) * (150 + r() * 40), Math.sin(a) * (150 + r() * 40), 52 + r() * 22, 16 + r() * 22, 46, ['#86bd66', '#77ae62', '#9cc873', '#c3cf7c'][i % 4]); }
  S.flush();
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e6eef4', emissiveIntensity: 0.6, flatShading: true, fog: false }), g = new THREE.Group(); S.g.add(g);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = 210 + r() * 90, y = 62 + r() * 45; for (let k = 0; k < 4; k++) mesh(g, new THREE.IcosahedronGeometry(8 + r() * 8, 1).scale(1.3, 0.6, 1.3), m, Math.cos(a) * d + (k - 1.5) * 9 * Math.sin(a), y + r() * 4, Math.sin(a) * d - (k - 1.5) * 9 * Math.cos(a)); }
  bake(g); g.children.forEach(c => { c.castShadow = c.receiveShadow = false; });
}
const noShadow = g => g.traverse(o => { if (o.isMesh) o.castShadow = false; });
{ // ---- closed test hall
  const S = ST.hall = new Stage(scene);
  S.box(60, 0.1, 26, '#8d949b', 0, -0.05, 0); for (const z of [-2.6, 2.6]) S.box(60, 0.006, 0.16, '#f2c230', 0, 0.004, z); for (let i = -7; i < 8; i++) S.box(0.05, 0.004, 26, '#7c838a', i * 4, 0.003, 0);
  S.box(60, 9, 0.4, '#cfd8dd', 0, 4.5, -9); S.box(60, 1.3, 0.5, '#e07a34', 0, 0.65, -8.9); S.box(0.4, 9, 26, '#c2ccd2', -17, 4.5, 0); S.box(0.5, 1.3, 26, '#e07a34', -16.9, 0.65, 0);
  S.box(60, 9, 0.4, '#cfd8dd', 0, 4.5, 13); S.box(0.4, 9, 26, '#c2ccd2', 26, 4.5, 0);
  for (let i = -6; i < 7; i++) { S.box(0.45, 9, 0.35, '#9aa7af', i * 4.4, 4.5, -8.7); S.box(60, 0.001, 0.001, '#9aa7af', 0, -1, 0); }
  for (let i = -3; i < 4; i++) S.box(0.45, 9, 0.45, '#9aa7af', -16.7, 4.5, i * 3.4);
  for (let i = -3; i < 5; i++) S.box(0.35, 0.5, 26, '#7f8b93', i * 5.2, 8.6, 0);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 5 - k; i++) S.geo(i % 2 ? '#2b2e33' : '#e9e9e4', new THREE.CylinderGeometry(0.42, 0.42, 0.5, 10), -13.5, 0.25 + k * 0.5, -5 + i * 0.95 + k * 0.45);
  S.box(1.2, 1.0, 2.6, '#d8453a', -12.5, 0.5, -7.4); S.box(3.2, 2.4, 0.12, '#8fbcd0', -4.5, 5.4, -8.75); S.box(3.2, 2.4, 0.12, '#8fbcd0', 3.5, 5.4, -8.75);
  S.flush(); noShadow(S.g);
  const L = M('#ffffff', { emissive: '#fff6df', emissiveIntensity: 1 }); for (let i = -2; i < 4; i++) for (const z of [-5, 1]) box(S.g, 2.6, 0.12, 0.4, L, i * 5.2 - 2, 8.1, z).castShadow = false;
}
let fan;
{ // ---- wind tunnel, side wall open to the camera
  const S = ST.tunnel = new Stage(scene);
  S.box(40, 0.1, 30, '#5f7280', 0, -0.05, 0); S.box(9.6, 0.24, 4.6, '#c9d2d8', 0, -0.02, 0); S.box(9.4, 0.02, 0.12, '#f2c230', 0, 0.11, 2.1); S.box(9.4, 0.02, 0.12, '#f2c230', 0, 0.11, -2.1);
  S.box(40, 9, 0.3, '#33506a', 0, 4.5, -4.2); for (let i = -7; i < 8; i++) S.box(0.1, 9, 0.1, '#4a6d89', i * 1.5, 4.5, -4.0); for (let i = 1; i < 7; i++) S.box(40, 0.1, 0.1, '#4a6d89', 0, i * 1.4, -4.0);
  S.box(40, 0.4, 8, '#2a4358', 0, 8.6, -0.5);
  S.flush(); noShadow(S.g);
  const g = new THREE.Group(); g.position.set(6.1, 2.6, 0); S.g.add(g); mesh(g, new THREE.TorusGeometry(2.5, 0.3, 6, 20).rotateY(Math.PI / 2), '#e6eaec'); box(g, 0.5, 2.4, 3.6, '#e6eaec', 0.1, -2.6, 0);
  fan = new THREE.Group(); g.add(fan); for (let i = 0; i < 6; i++) { const b = new THREE.Group(); b.rotation.x = i * Math.PI / 3; fan.add(b); const q = box(b, 0.12, 2.0, 0.7, '#f2b632', 0, 1.25, 0); q.rotation.y = 0.5; } mesh(fan, new THREE.IcosahedronGeometry(0.5, 1), '#d8453a');
}

{ // ---- the road into town: two lanes each heading +x, stop line and lights
  const S = ST.road = new Stage(scene), r = rng(11);
  S.box(900, 0.1, 900, '#93c86c', 0, -0.14, 0); S.box(420, 0.1, 7.6, '#585d66', 0, -0.05, 0); for (const q of [-1, 1]) { S.box(420, 0.22, 2.4, '#d2cfc6', 0, -0.03, q * 5.0); S.box(420, 0.012, 0.13, '#f1f0ea', 0, 0.004, q * 3.5); }
  for (let i = -36; i < 36; i++) { const x = i * 5.5; if (x < 0 || x > 9) S.box(2.6, 0.012, 0.15, '#f1f0ea', x, 0.004, 0); }
  S.box(0.45, 0.014, 7.0, '#f1f0ea', 3.4, 0.004, 0); for (let i = 0; i < 6; i++) S.box(2.0, 0.014, 0.62, '#f1f0ea', 5.4, 0.004, -2.9 + i * 1.16);
  const WC = ['#f6e7c8', '#f3cdb0', '#eef0ea', '#f2d79a', '#dfe7d8'];
  for (let i = 0; i < 26; i++) for (const q of [-1, 1]) { const x = -170 + i * 12.5 + r() * 2; if (q > 0 && x > -14) continue; const h = 5 + r() * 3; gable(S, x, q * (12.6 + r() * 1.5), 9, h, 9.5, WC[(i + (q > 0 ? 2 : 0)) % 5], ['#b9573f', '#c4634a', '#a94f3c'][i % 3], Math.PI / 2 * (i % 2)); for (const dx of [-2.4, 0, 2.4]) for (const y of [1.6, 3.9]) S.box(1.0, 1.15, 0.12, '#8fbcd0', x + dx, y, q * 7.75); }
  for (let i = 0; i < 40; i++) { const x = -172 + i * 8.6; for (const q of [-1, 1]) { if (q > 0 && x > -78) continue; if (i % 2) cypress(S, x, q * 6.9, 0.8 + r() * 0.3, r); else tree(S, x, q * 7.0, 0.8 + r() * 0.3, r); } }
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; hill(S, Math.cos(a) * (190 + r() * 40), Math.sin(a) * (150 + r() * 40), 52 + r() * 22, 18 + r() * 24, 46, ['#86bd66', '#77ae62', '#9cc873', '#c3cf7c'][i % 4]); }
  S.flush();
}
const lights = [0, 1].map(a => { const g = makeLight(); g.position.set(a ? 3.75 : 3.7, 0, -4.4); if (a) g.rotation.y = Math.PI; else g.scale.z = -1; ST.road.g.add(g); return g; });   // back to back: one for the drivers, one for us
const lamp = n => lights.forEach(g => g.userData.set(n));

// ============================================================ actors
const add = o => { scene.add(o); return o; };
const fiat = add(buildCar()), monster = add(buildCar(MONSTER, { engine: (() => { const e = makeW16(); e.scale.setScalar(W16_SIZE); return e; })() })), chiron = add(buildChiron());
const heap = add(buildCar());                                          // the original parts, on their way to and on the pile
const eng = add(makeW16()); eng.scale.setScalar(W16_SIZE);
const crane = add(makeCrane(3.7, 4.6));
const rads = Array.from({ length: 10 }, () => add(makeRadiator()));
const bigBox = add(makeGearbox(1)), bigBrakes = [0, 1, 2, 3].map(() => add(makeBrake(1))), bigSusp = [0, 1].map(() => add(makeSuspension(1, 0.62)));
const bigFloor = add((() => { const g = new THREE.Group(); box(g, 2.4, 0.09, 1.34, '#8f989f'); for (const q of [-1, 1]) { box(g, 2.5, 0.14, 0.1, COL.orange, 0, 0.05, q * 0.62); const b = box(g, 1.75, 0.1, 0.09, COL.orange, 0, 0.07, 0); b.rotation.y = q * 0.7; } return bake(g); })());
const fatWheels = [0, 1, 2, 3].map(() => add(makeWheel(0.33, MONSTER.ww, 1)));
await loadChars(['male-a', 'female-c']);
const you = add(makeChar('male-a', { height: 1.75 })), her = add(makeChar('female-c', { height: 1.72 }));
const driver = (() => { const c = makeChar('male-a', { height: 1.25 }), u = c.userData; u.bones.head.scale.setScalar(0.62); for (const k of ['arm-left', 'arm-right']) u.bones[k].scale.setScalar(0.001); c.rotation.y = Math.PI / 2; fiat.add(c); pose(c, 'drive', 0.3); fiat.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-0.12 - p.x, 0.93 - p.y, -0.35 - p.z); return c; })();
// you at the wheel of the finished car, sized to sit inside under the low roof
const boss = (() => {
  const c = makeChar('male-a', { height: 1.05 }), u = c.userData; u.bones.head.scale.setScalar(0.64); for (const k of ['arm-left', 'arm-right', 'leg-left', 'leg-right']) u.bones[k].scale.setScalar(0.001);
  const g = new THREE.Group(); c.rotation.y = Math.PI / 2; g.add(c); pose(c, 'drive', 0.3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z);
  // the unhappy face, in the head's own units (it looks along +z; glasses sit at y 0.085)
  const f = new THREE.Group(), dark = '#2a1410'; u.bones.head.add(f); g.userData = { c, f };
  mesh(f, new THREE.BoxGeometry(0.108, 0.046, 0.012), '#a04a1b', 0, 0.068, 0.161);
  mesh(f, new THREE.TorusGeometry(0.031, 0.0075, 5, 10, Math.PI), dark, 0, 0.052, 0.169);
  for (const q of [-1, 1]) { const e = box(f, 0.085, 0.02, 0.014, dark, q * 0.066, 0.16, 0.168); e.rotation.z = -q * 0.38; }
  g.position.set(0.1, 0.76, -0.33); monster.add(g); const clear = GLASS.clone(); clear.opacity = 0.12; monster.traverse(o => { if (o.material === GLASS) o.material = clear; }); return g;
})();
// phone (screen faces -z of its group) and the delivery truck (faces +x, rear axle at the origin)
const phone = add(new THREE.Group()), toy = makeW16(); let buy;
{ box(phone, 0.36, 0.68, 0.045, '#23272c', 0, 0, 0); box(phone, 0.32, 0.6, 0.01, M('#dff1f8', { emissive: '#cfeaf5', emissiveIntensity: 0.55 }), 0, 0, -0.024); box(phone, 0.32, 0.09, 0.012, '#2f6fd6', 0, 0.255, -0.025); buy = mesh(phone, new THREE.CylinderGeometry(0.062, 0.062, 0.03, 16), M('#35c46a', { emissive: '#35c46a', emissiveIntensity: 0.4 }), 0, -0.2, -0.035); buy.rotation.x = Math.PI / 2; toy.scale.setScalar(0.125); phone.add(toy); }
const truck = add(new THREE.Group()), tw = [];
{ const RD = '#d8453a', W2 = '#f3f1ea'; box(truck, 7.4, 0.22, 1.0, '#33383d', 2.0, 0.72, 0); box(truck, 5.1, 0.12, 2.3, '#8b9197', 0.9, 0.9, 0);
  box(truck, 5.1, 2.3, 0.08, W2, 0.9, 2.1, 1.14); box(truck, 5.1, 2.3, 0.08, W2, 0.9, 2.1, -1.14); box(truck, 5.1, 0.08, 2.36, W2, 0.9, 3.26, 0); box(truck, 0.08, 2.3, 2.3, W2, 3.42, 2.1, 0); for (const q of [-1, 1]) box(truck, 5.12, 0.3, 0.1, RD, 0.9, 1.35, q * 1.15);
  const c = new THREE.Shape(); c.moveTo(0, 0); c.lineTo(1.75, 0); c.lineTo(1.75, 1.0); c.lineTo(1.35, 1.95); c.lineTo(0, 1.95); mesh(truck, new THREE.ExtrudeGeometry(c, { depth: 2.16, bevelEnabled: false }).translate(0, 0, -1.08), RD, 3.65, 0.6, 0); for (const q of [-1, 1]) box(truck, 0.75, 0.62, 0.04, '#26333d', 4.4, 2.0, q * 1.085); const ws = box(truck, 0.04, 0.85, 1.85, '#26333d', 5.23, 2.05, 0); ws.rotation.z = 0.4; box(truck, 0.12, 0.3, 2.2, '#33383d', 5.42, 0.62, 0);
  for (const q of [-1, 1]) { box(truck, 0.06, 0.2, 0.32, '#fff3cf', 5.43, 0.95, q * 0.78); box(truck, 0.06, 0.2, 0.3, '#ff3426', -1.68, 0.72, q * 0.9); }
  bake(truck); for (const x of [0, 4.3]) for (const q of [-1, 1]) { const w = makeWheel(0.47, 0.32, 1); w.position.set(x, 0.47, q * 0.98); if (q < 0) w.rotation.y = Math.PI; truck.add(w); tw.push(w); } }
const ramp = add(new THREE.Group()); box(ramp, 2.5, 0.07, 1.7, '#8b9197', 0, 0, 0); for (const q of [-1, 1]) box(ramp, 2.5, 0.1, 0.08, '#f2b632', 0, 0.04, q * 0.82); bake(ramp);
// reversing round from the street (k = 0) to the drop-off point (k = 1)
function backIn(k) { const R = 6, X1 = 8.6, arc = R * Math.PI / 2, str = 22.5 - R - X1, d = k * (arc + str), a = Math.min(1, d / arc) * Math.PI / 2; truck.visible = true; truck.rotation.set(0, a - Math.PI / 2, 0); truck.position.set(22.5 - R + R * Math.cos(a) - Math.max(0, d - arc), 0, CZ + R - R * Math.sin(a)); for (const w of tw) w.userData.spin && (w.userData.spin.rotation.z = d / 0.47); }
const mug = add(new THREE.Group()); mesh(mug, new THREE.CylinderGeometry(0.085, 0.075, 0.19, 10), '#f4f1ea', 0, 0.095, 0); mesh(mug, new THREE.CylinderGeometry(0.07, 0.07, 0.01, 10), '#7a4a2a', 0, 0.187, 0); mesh(mug, new THREE.TorusGeometry(0.055, 0.016, 5, 10), '#f4f1ea', 0, 0.1, 0.1).rotation.y = Math.PI / 2; bake(mug);
// delivery crate: base, four hinged sides, lid
const crate = add(new THREE.Group()), sides = [], CW = 1.5, CH = 1.15; let lid;
{ const WD = '#c99a5e', WK = '#a97a44', panel = (w, h) => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) box(g, 0.05, h / 5 - 0.015, w, WD, 0, (i + 0.5) * h / 5, 0); for (const q of [-1, 1]) box(g, 0.08, h, 0.11, WK, 0.02, h / 2, q * (w / 2 - 0.06)); const d = box(g, 0.06, Math.hypot(w, h) * 0.86, 0.1, WK, 0.02, h / 2, 0); d.rotation.x = Math.atan2(w, h); return bake(g); };
  box(crate, CW + 0.1, 0.1, CW + 0.1, WK, 0, 0.11, 0); for (const z of [-0.6, 0, 0.6]) box(crate, CW, 0.08, 0.14, WD, 0, 0.04, z);
  for (let i = 0; i < 4; i++) { const p = new THREE.Group(), q = panel(CW, CH); q.position.x = CW / 2; p.rotation.y = i * Math.PI / 2; const h = new THREE.Group(); h.position.set(CW / 2, 0.15, 0); q.position.x = 0; h.add(q); p.add(h); crate.add(p); sides.push(h); }
  lid = new THREE.Group(); for (let i = 0; i < 5; i++) box(lid, CW / 5 - 0.015, 0.05, CW, WD, (i - 2) * CW / 5, 0, 0); for (const q of [-1, 1]) box(lid, CW, 0.06, 0.12, WK, 0, 0.05, q * 0.6); bake(lid); crate.add(lid); }
let dyn = null;                                                         // the car while it is changing shape
function shape(o) { if (dyn) { scene.remove(dyn); dyn.traverse(m => m.geometry?.dispose()); } dyn = add(buildCar(mixSpec(o))); return dyn; }

// particles
const pool = Array.from({ length: 420 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })); scene.add(m); return m; });
let pi = 0;
function part(x, y, z, s, c, o = 1, sy = 1) { if (pi >= pool.length || s <= 0 || o <= 0.01) return; const m = pool[pi++]; m.visible = true; m.castShadow = o > 0.9; m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.material.color.set(c); m.material.opacity = o; m.material.emissive.set(o < 1 ? c : '#000000'); m.material.emissiveIntensity = 0.35; m.rotation.set(x * 2, y * 2, z); }
function dust(x, y, z, age, n = 10, R = 2, s = 0.8, life = 0.7, c = '#efe7d3') { if (age < 0 || age > life) return; const k = age / life; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + x; part(x + Math.cos(a) * R * ease(k), y + 0.12 + k * 0.6 * s, z + Math.sin(a) * R * ease(k), s * lerp(0.5, 1.3, k), c, 0.8 * (1 - k)); } }
const NS = 150, air = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), NS)); air.frustumCulled = false;

// ============================================================ the pile. Every removed part flies here once and stays (t is film time)
const PILE = V(-3.0, 0, -5.0), FLY = 0.75;
// name: [film time it leaves the car, x, z on the pile, rx, ry, rz, height above ground]
const HEAP = {
  engine: [13.42, 1.55, 1.0, 0.25, 0.6, 0.15, 0], bench: [17.55, 0.55, 1.05, 0, -0.55, 0.2, 0], radiator: [19.9, 2.15, 0.1, 0, 0.7, -0.45, 0], gearbox: [21.35, 1.15, 1.75, 0, 1.0, 0.85, 0],
  brakeFR: [22.3, 2.1, 1.55, 1.5, 0, 0.1, 0], brakeFL: [22.36, 0.45, 1.95, 1.45, 0, 0, 0], brakeRR: [22.42, -0.5, 1.8, 1.5, 0, 0.1, 0], brakeRL: [22.48, 1.75, 2.0, 1.5, 0, 0, 0],
  suspensionF: [23.45, 0.1, 0.55, 0.1, 0.95, 0.1, 0.62], suspensionR: [23.6, -0.75, 1.0, 0.25, -0.35, 0, 0.3],
  floor: [25.15, 0.0, -0.35, 0.12, 0.3, 0.2, 0.05], dash: [25.4, -1.35, 1.25, 0.4, 0.8, 0.3, 0], seatL: [25.6, -1.75, 0.45, 0, 2.4, 1.2, 0], seatR: [25.8, 0.75, 0.15, 0.3, 0.6, 0.5, 0.75],
  wheelFR: [32.82, 2.35, 0.85, 1.35, 0, 0, 0], wheelFL: [32.9, 2.3, 0.8, 1.5, 0, 0.1, 0.2], wheelRR: [32.98, -2.0, 1.15, 0.9, 0.3, 0, 0], wheelRL: [33.06, -1.05, 1.9, 1.4, 0.2, 0.1, 0],
  shell: [33.92, -0.45, -1.35, 1.2, 0.2, 0, 0.05], doorR: [33.95, 1.15, 0.0, -0.75, 0.3, 0.15, 0.4], doorL: [34.0, -1.5, 0.2, 0.9, -0.4, 0.2, 0.35], bonnet: [34.05, 0.2, 0.15, 0.3, 0.5, 0.3, 1.0], roof: [34.1, -0.75, -0.2, 0.35, -0.3, -0.2, 1.15],
  windscreen: [34.12, 0.95, -0.9, 0.2, 0.4, -0.5, 0.9], hatch: [34.15, -1.75, -0.6, 0.2, 0.7, 0.5, 0.3], bumperF: [34.18, 1.45, 0.55, 0.3, -0.7, 0.35, 0.55], bumperR: [34.2, -0.9, 1.25, 0.4, 0.4, 0.2, 0.55],
};
heap.updateMatrixWorld(true);
for (const [n, h] of Object.entries(HEAP)) { const p = heap.userData.parts[n]; p.rotation.set(h[3], h[4], h[5]); p.position.set(0, 0, 0); p.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p, true); h.rest = V(PILE.x + h[1], h[6] - b.min.y, PILE.z + h[2]); h.q = p.quaternion.clone(); h.home = p.userData.home.clone(); }
const spinQ = new THREE.Quaternion(), ID = new THREE.Quaternion(), AX = V(0.5, 0.3, 0.8).normalize();
function pile(t, lift = 0) {
  heap.visible = true; heap.position.set(0, 0, 0); heap.rotation.set(0, 0, 0);
  for (const [n, p] of Object.entries(heap.userData.parts)) {
    const h = HEAP[n]; if (!h || t < h[0]) { p.visible = false; continue; }
    const k = clamp((t - h[0]) / FLY); p.visible = true; p.scale.setScalar(1);
    p.position.lerpVectors(h.home.clone().add(V(0, lift, 0)), h.rest, k); p.position.y += Math.sin(Math.PI * k) * 2.1;
    p.quaternion.copy(ID).slerp(h.q, k).premultiply(spinQ.setFromAxisAngle(AX, k * 6.2832));
    const a = t - h[0] - FLY; if (a > 0) { p.position.y += 0.12 * Math.exp(-a * 9) * Math.abs(Math.sin(a * 20)); dust(h.rest.x, 0.1, h.rest.z, a, 5, 0.9, 0.4, 0.45); }
  }
}
const left = (n, t) => t >= HEAP[n][0];

// ============================================================ helpers
const setCam = (p, l, f = 50) => { camera.position.copy(p); camera.fov = f; camera.updateProjectionMatrix(); camera.lookAt(l); };
const show = k => { ST[k].g.visible = true; };
function rest(c) { for (const p of Object.values(c.userData.parts)) { p.visible = true; p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); p.scale.setScalar(1); } c.rotation.set(0, 0, 0); c.position.set(0, 0, 0); }
// stand a car somewhere; pitch turns it about the rear axle (nose up = +), sag drops the body on its springs
function place(c, x = 0, z = 0, h = 0, { y = 0, pitch = 0, rx = -1.23 } = {}) { c.visible = true; c.rotation.set(0, h, pitch, 'YXZ'); const o = V(rx - rx * Math.cos(pitch), 0.3 - (rx * -Math.sin(pitch) * -1 + 0.3 * Math.cos(pitch)) - rx * 0, 0); const px = rx - (rx * Math.cos(pitch) - 0.3 * Math.sin(pitch)), py = 0.3 - (rx * Math.sin(pitch) + 0.3 * Math.cos(pitch)); o.set(px, py, 0).applyAxisAngle(V(0, 1, 0), h); c.position.set(x + o.x, y + o.y, z + o.z); }
const body = (c, dy, rz = 0) => { for (const [n, p] of Object.entries(c.userData.parts)) if (!/^(wheel|brake|suspension)/.test(n)) p.position.y = p.userData.home.y + dy; };
const roll = (c, a, only = /./) => { for (const [n, p] of Object.entries(c.userData.parts)) if (/^wheel/.test(n) && only.test(n)) p.children[0].userData.spin.rotation.z = -a; };
function hinge(p, hx, hy, a) { const d = p.userData.home.clone().sub(V(hx, hy, 0)), c = Math.cos(a), s = Math.sin(a); p.position.set(hx + d.x * c - d.y * s, hy + d.x * s + d.y * c, p.userData.home.z); p.rotation.z = a; }
const bonnetUp = k => hinge(fiat.userData.parts.bonnet, 0.72, 1.02, 1.15 * k), hatchUp = k => hinge(fiat.userData.parts.hatch, -1.32, 1.35, -1.15 * k);
function engine(x, y, z = 0, ry = 0, rz = 0) { eng.visible = true; eng.position.set(x, y, z); eng.rotation.set(0, ry, rz); eng.userData.explode(0); }
function hang(x, y, sway = 0) { crane.visible = true; crane.position.set(x, 0, 0); crane.userData.set(y + 1.3 * W16_SIZE + 0.13); engine(x, y, sway * 0.3, 0, sway); }
const inCar = (dy = 0) => engine(-0.98, 0.24 + dy);
function person(c, x, z, ry, clip, t, tw) { c.visible = true; c.position.set(x, 0, z); c.rotation.set(0, ry, 0); pose(c, clip, t, tw); }
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);             // characters look along +z
const cheer = k => ({ 'arm-right': [0, 0, -2.1 * k], 'arm-left': [0, 0, 2.1 * k] });
const puff = (x, y, z, t, rate, n, v, s, c, o = 0.6) => { for (let i = 0; i < n; i++) { const a = (t * rate + i / n) % 1; part(x - v * a, y + 0.5 * a, z + 0.12 * Math.sin(i * 5), s * (0.4 + a), c, o * (1 - a)); } };
function reset() {
  for (const k in ST) ST[k].g.visible = false;
  for (const o of [fiat, monster, chiron, heap, eng, crane, bigBox, bigFloor, you, her, driver, phone, truck, ramp, mug, crate, air, ...rads, ...bigBrakes, ...bigSusp, ...fatWheels]) { o.visible = false; }
  if (dyn) dyn.visible = false; rest(fiat); for (const p of pool) p.visible = false; pi = 0;
  boss.visible = false; boss.userData.f.visible = false; lamp(0); eng.userData.spin(0); for (const p of [...rads, bigBox, bigFloor, ...bigBrakes, ...bigSusp, ...fatWheels]) { p.scale.setScalar(1); p.rotation.set(0, 0, 0); } you.scale.setScalar(1);
}
const A = [V(11.6, 4.7, 6.2), V(-1.2, 1.35, -1.0)];                    // the usual view of the drive: car, garage and the lawn behind it
const CX = 4.35, CZ = 0.2;                                              // where the crate lands

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  tiny(lt, d, t) {
    show('drive'); const k = ease(clamp(lt / 1.7)), x = lerp(-7.2, 0, k), st = lt - 1.7, jolt = st > 0 ? 0.045 * Math.exp(-st * 4) * Math.sin(st * 24) : 0;
    place(fiat, x, 0, 0, { pitch: jolt }); body(fiat, 0.011 * Math.sin(t * 62)); roll(fiat, x / 0.302); driver.visible = true; pose(driver, 'drive', 0.3, { head: [0, 0.35 * (smooth(2.1, 2.3, lt) - smooth(2.9, 3.1, lt)), 0] });
    puff(x - 1.8, 0.28, 0.4, t, 1.5, 6, 1.1, 0.26, '#dfe3e6', 0.8); const a = lt - 2.35; if (a > 0 && a < 0.8) for (let i = 0; i < 9; i++) part(x - 1.9 - a * (0.7 + hash(i)), 0.3 + a * (0.5 + hash(i + 4)), 0.4 + (hash(i + 8) - 0.5) * a * 1.4, 0.2 + 0.45 * a, '#5d6166', 0.8 * (1 - a / 0.8));
    setCam(vlerp(V(10.6, 3.6, 5.6), V(9.4, 2.9, 4.8), lt / d), V(-0.6, 1.25, 0.1), 47);
    return { f: V(-1, 0, 0), e: 9 };
  },
  want(lt, d, t) {                                                        // from behind you: the lit screen is towards us, the Fiat beyond it
    show('drive'); place(fiat); const k = lt > 0.7 ? backOut((lt - 0.7) / 0.35) : 0, ry = -Math.PI / 2, e = clamp((lt - 1.0) / 0.3), up = lt > 1.35 && lt < 2.05 ? 0.08 * Math.abs(Math.sin((lt - 1.35) / 0.35 * Math.PI)) : 0;
    person(you, 3.1, 1.75, ry, k > 0 ? 'holding-right' : 'idle', k > 0 ? 0.1 : t % 1.33, { head: [k > 0 ? 0.05 : 0.22, -0.45 * Math.min(1, k), 0] }); you.position.y = up;
    if (k > 0) { phone.visible = true; phone.scale.setScalar(Math.max(0.01, k) * 1.15); phone.position.set(2.45, lerp(0.5, 1.12, k) + up, 0.95); phone.rotation.set(0.1, ry - 0.12, 0, 'YXZ'); toy.visible = e > 0; toy.position.set(0, 0, -0.1); toy.rotation.set(0, t * 1.9, 0); toy.scale.setScalar(0.12 * Math.max(0.01, backOut(e))); }
    setCam(vlerp(V(8.9, 2.5, 1.0), V(7.8, 2.2, 0.9), lt / d), V(0.8, 1.1, 0.75), 46);
    return { f: V(1, 0, 0), e: 8 };
  },
  order(lt, d, t) {                                                       // over your shoulder: the engine turns on the screen, you press the button
    show('drive'); place(fiat); const tap = lt > 1.95 ? Math.exp(-(lt - 1.95) * 9) : 0, ry = -Math.PI / 2, a = lt - 1.95;
    person(you, 3.3, 1.15, ry, 'holding-both', 0.1, { head: [0.2, 0, 0], 'arm-right': [-0.25 * tap, 0, 0] });
    phone.visible = true; phone.position.set(2.55, 1.12, 0.55); phone.scale.setScalar(1.35); phone.rotation.set(0.12, ry + 0.38, 0, 'YXZ'); buy.scale.y = 1 - 0.7 * tap; buy.scale.x = buy.scale.z = 1 + 0.5 * tap;
    toy.visible = true; toy.position.set(0, 0.0 + 0.012 * Math.sin(t * 4), -0.13); toy.rotation.set(0, t * 1.9, 0); toy.scale.setScalar(0.125 * (1 + 0.35 * tap) * backOut(lt / 0.35));
    if (a > 0 && a < 0.6) for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283; part(2.72, 1.12 + Math.sin(q) * a * 1.2, 0.55 + Math.cos(q) * a * 1.2, 0.05, ['#35c46a', '#f6c945', '#ffffff'][i % 3], 1); }
    setCam(vlerp(V(5.5, 1.95, -0.75), V(5.05, 1.8, -0.55), lt / d), V(1.9, 1.05, 0.5), 44);
    return { f: V(1, 0, 0), e: 7 };
  },
  truck(lt, d, t) {
    show('drive'); place(fiat); const go = inOut((lt - 2.55) / 1.1), k = ease(clamp((lt + 0.35) / 1.65)) - 0.75 * go; backIn(k); const st = lt - 1.3; if (st > 0) truck.rotation.z = 0.02 * Math.exp(-st * 5) * Math.sin(st * 20);
    const out = inOut((lt - 1.25) / 0.25), sl = clamp((lt - 1.5) / 0.7), s = sl * sl * (3 - 2 * sl); crate.visible = true; sides.forEach(q => { q.rotation.z = 0; }); lid.visible = true; lid.position.set(0, 0.15 + CH + 0.04, 0); lid.rotation.set(0, 0, 0);
    if (lt < 1.5) { crate.position.set(1.2, 0.96, 0).applyEuler(truck.rotation).add(truck.position); crate.rotation.set(0, truck.rotation.y, 0); }
    else { const x = lerp(9.8, CX, s), y = 0.96 * clamp((x - 5.0) / 2.0); crate.position.set(x, y, CZ); crate.rotation.set(0, 0, x > 5.0 && x < 7.0 ? 0.35 : 0); }
    if (lt > 1.25 && go < 0.02) { ramp.visible = true; ramp.scale.x = Math.max(0.05, out); ramp.position.set(6.9 - 1.15 * out, 0.46, CZ); ramp.rotation.z = 0.37; }
    dust(CX, 0, CZ, lt - 2.15, 12, 1.8, 0.6, 0.6); engine(0, -9);
    person(you, 2.8, 3.7, face(2.8, 3.7, 9, 0), 'idle', t % 1.33, cheer(0.9 * (smooth(0.5, 0.7, lt) - smooth(1.3, 1.5, lt)) + 0.8 * smooth(2.3, 2.45, lt)));
    setCam(vlerp(V(-5.2, 4.9, 7.0), V(-4.6, 4.5, 6.6), lt / d), V(7.0, 0.9, -0.2), 54);
    return { f: V(8, 0, 0), e: 15 };
  },
  unbox(lt, d, t) {
    show('drive'); place(fiat); crate.visible = true; crate.position.set(CX, 0, CZ); crate.rotation.set(0, 0, 0); const o = 0.3, sh = lt < o ? 0.025 * Math.sin(t * 70) : 0; crate.rotation.z = sh;
    sides.forEach((s, i) => { s.rotation.z = -1.5 * clamp((lt - o - i * 0.03) / 0.3) ** 2; }); const L = Math.max(0, lt - o + 0.05); lid.visible = lt < 0.95; lid.position.set(-2.2 * L, 0.15 + CH + 0.04 + 4.5 * L - 4 * L * L, -1.5 * L); lid.rotation.set(0, 0, 3 * L); engine(CX, 0.16, CZ); dust(CX, 0, CZ, lt - o - 0.3, 14, 2.2, 0.6, 0.6);
    person(you, 1.7, 2.5, face(1.7, 2.5, CX, CZ), 'idle', t % 1.33, cheer(0.9 * (smooth(0.5, 0.65, lt) - smooth(1.0, 1.15, lt))));
    setCam(vlerp(V(12.8, 4.5, 5.0), V(11.6, 3.9, 4.4), inOut(lt / d)), V(1.6, 1.2, 0.2), 47);
    return { f: V(2, 0, 0), e: 10 };
  },
  w16(lt, d, t) {
    show('drive'); place(fiat); const k = inOut((lt - 0.05) / 0.45) - inOut((lt - 2.45) / 0.45), back = inOut((lt - 2.45) / 0.8);
    crate.visible = true; crate.position.set(CX, 0, CZ); lid.visible = false; sides.forEach(s => { s.rotation.z = -1.5; });
    engine(CX, 0.16 + 0.55 * k, CZ, 0.25 * k); eng.userData.explode(k); eng.userData.spin(t * (lt > 1.6 ? 9 : 2) * k);
    // pistons fire in order on "sixteen cylinders", then the turbos swell on "four turbos"
    eng.userData.parts.pistons.children.forEach((p, i) => { p.scale.setScalar(1 + 0.45 * Math.max(0, Math.sin(clamp((lt - 0.45 - i * 0.045) / 0.3) * Math.PI))); });
    ['turboL0', 'turboR0', 'turboL1', 'turboR1'].forEach((n, i) => { const p = eng.userData.parts[n], q = Math.max(0, Math.sin(clamp((lt - 1.62 - i * 0.1) / 0.45) * Math.PI)); p.position.z += Math.sign(p.userData.ex.z) * 0.35 * q; p.position.y += 0.2 * q; });
    // you look for a space: engine, car, engine, shrug
    const look = lt < 3.0 ? 0 : lt < 3.55 ? smooth(3.0, 3.15, lt) : lt < 3.95 ? 1 - smooth(3.55, 3.7, lt) : 0, sh = smooth(4.0, 4.2, lt);
    person(you, 1.7, 2.5, lerp(face(1.7, 2.5, CX, CZ), face(1.7, 2.5, 0, 0), look), 'idle', t % 1.33, { 'arm-right': [0, 0, -0.95 * sh], 'arm-left': [0, 0, 0.95 * sh], head: [0.2 * (1 - sh), 0, 0.22 * sh] });
    setCam(vlerp(vlerp(V(9.9, 3.1, 3.4), V(9.6, 3.0, 3.0), lt / 2.4), V(12.8, 4.5, 5.0), back), vlerp(V(CX - 0.1, 1.15, CZ), V(1.5, 1.2, 0.25), back), 47);
    return { f: V(3, 0, 0), e: 9 };
  },
  front(lt0, d, t) {
    const lt = lt0 - 0.6, inn = inOut((lt0 + 0.1) / 0.6); show('drive'); const land = 0.62, a = lt - land, y = lt < land ? lerp(2.35, 0.86, ease(clamp(lt / land)) * 0.35 + 0.65 * clamp(lt / land) ** 2) : 0.86 + 0.16 * Math.exp(-a * 6) * Math.abs(Math.sin(a * 14)), dip = a > 0 ? -0.05 * (1 - Math.exp(-a * 10)) - 0.03 * Math.exp(-a * 6) * Math.sin(a * 22) : 0;
    place(fiat, 0, 0, 0, { pitch: dip }); bonnetUp(inn); if (left('engine', t)) fiat.userData.parts.engine.visible = false; pile(t);
    hang(lerp(8.5, 1.28, inn), y - (a > 0 ? 0.07 : 0), 0.03 * Math.sin(t * 5)); eng.rotation.z += 0.12 * Math.sin(lt0 * 9) * (1 - inn); eng.rotation.x = a > 0 ? 0.07 * Math.exp(-a * 3) * Math.sin(a * 18) : 0;
    if (a > 0 && a < 0.3) for (let i = 0; i < 8; i++) part(1.3 + (hash(i) - 0.5) * 1.2, 0.95 + a * 2 * hash(i + 3), (i % 2 ? 1 : -1) * (0.5 + a * 2), 0.07, '#ffd35a', 1 - a / 0.3 + 0.01);
    person(you, 0.35, 2.3, face(0.35, 2.3, 1.4, 0), a > 0.2 ? 'emote-no' : 'idle', a > 0.2 ? (a - 0.2) % 0.67 : t % 1.33);
    setCam(vlerp(V(11.4, 4.0, 5.6), V(11.0, 3.8, 5.2), lt0 / d), V(-0.1, 1.4, -0.2), 47);
    return { f: V(0, 0, -1), e: 10 };
  },
  boot(lt, d, t) {
    show('drive'); const land = 0.55, a = lt - land, p = a > 0 ? 0.24 * backOut(a / 0.35) : 0, y = lerp(2.4, 1.0, (lt / land) ** 1.6);
    place(fiat, 0, 0, 0, { pitch: p }); hatchUp(1); fiat.userData.parts.engine.visible = false; pile(t);
    if (a < 0) hang(-1.62, y); else { fiat.updateMatrixWorld(true); const q = V(-1.62, 1.0, 0).applyMatrix4(fiat.matrixWorld); hang(q.x, q.y); eng.rotation.z = p; }
    dust(-1.3, 0, 0, a, 10, 1.6, 0.5, 0.5);
    person(you, 2.9, 0.9, face(2.9, 0.9, 0.5, 0.2), a > 0.45 ? 'emote-no' : 'idle', a > 0.45 ? (a - 0.45) % 0.67 : t % 1.33, { head: [a > 0 ? -0.2 : 0, 0, 0] });
    setCam(vlerp(V(4.6, 3.1, 12.2), V(4.9, 2.9, 11.8), lt / d), V(0.3, 1.45, -0.4), 50);
    return { f: V(-1, 0, -1), e: 10 };
  },
  seats(lt, d, t) {
    show('drive'); const P = fiat.userData.parts, up = inOut(lt / 0.35) - inOut((lt - 1.6) / 0.3), y = lerp(2.5, 0.24, inOut((lt - 1.0) / 0.55)); place(fiat, 0, 0, 0, { pitch: 0 });
    body(fiat, lt > 1.5 ? -0.03 - 0.03 * Math.exp(-(lt - 1.5) * 7) * Math.cos((lt - 1.5) * 25) : 0);
    P.roof.position.y = P.roof.userData.home.y + 1.35 * up; P.roof.position.x -= -0.9 * up; P.roof.rotation.z = 0.25 * up; hatchUp(up); P.engine.visible = false; P.bench.visible = !left('bench', t); pile(t);
    if (lt < 1.6) hang(-0.98, y); else { inCar(); crane.visible = true; crane.position.x = -0.98; crane.userData.set(lerp(1.15, 2.6, inOut((lt - 1.6) / 0.4))); }
    person(you, 2.9, 0.7, face(2.9, 0.7, -1, -2), 'idle', t % 1.33, { 'arm-right': [0, 0, -1.3 * (smooth(0.7, 0.9, lt) - smooth(1.4, 1.6, lt))] });
    setCam(vlerp(V(8.6, 4.7, 9.4), V(8.2, 4.4, 9.0), lt / d), V(-0.7, 1.35, -0.9), 47);
    return { f: V(-1, 0, -2), e: 10 };
  },
  radiators(lt, d, t) {
    show('drive'); place(fiat); body(fiat, -0.03); fiat.userData.parts.engine.visible = fiat.userData.parts.bench.visible = false; inCar(); pile(t); if (left('radiator', t)) fiat.userData.parts.radiator.visible = false;
    rads.forEach((r, i) => { const a = lt - 0.2 - i * 0.115, k = clamp(a / 0.24); if (a <= 0) return; r.visible = true; r.position.set(3.2 + 0.1 * Math.abs(i - 4.5), 0.9 * (1 - k) ** 2, (i - 4.5) * 0.7 + 0.1); r.rotation.y = -(i - 4.5) * 0.045; r.scale.setScalar(backOut(k)); dust(r.position.x, 0, r.position.z, a - 0.2, 4, 0.5, 0.25, 0.35); });
    person(you, 1.3, 2.3, face(1.3, 2.3, 3.5, lerp(-3, 3, clamp((lt - 0.2) / 1.2))), 'idle', t % 1.33, lt > 1.45 ? { 'arm-right': [0, 0, -1.9 * smooth(1.45, 1.6, lt)], head: [0, 0.2, 0.2] } : {});
    setCam(vlerp(V(17.4, 5.6, 1.6), V(17.0, 5.4, 1.4), lt / d), V(0, 1.1, 0.02), 49);
    return { f: V(1, 0, -1), e: 11 };
  },
  parts(lt, d, t) {
    show('drive'); const lift = 1.45 * (inOut(lt / 0.5)), P = fiat.userData.parts, bob = 0.03 * Math.sin(t * 3); place(fiat, 0, 0, 0, { y: lift + bob });
    P.engine.visible = P.bench.visible = P.radiator.visible = false; inCar(lift + bob);
    for (const n of ['gearbox', 'brakeFR', 'brakeFL', 'brakeRR', 'brakeRL', 'suspensionF', 'suspensionR']) if (left(n, t)) P[n].visible = false;
    const out = inOut((t - 21.95) / 0.3) - inOut((t - 24.35) / 0.35), hold = clamp((t - HEAP.gearbox[0]) / FLY); pile(t, lift);
    for (const n of ['FR', 'FL', 'RR', 'RL']) P['wheel' + n].position.z += Math.sign(P['wheel' + n].userData.home.z) * 0.75 * out;
    // bigger parts swing in from the front as the old ones leave
    const fly = (o, at, to, from) => { const k = clamp((t - at) / 0.45); if (k <= 0) return; o.visible = true; o.position.lerpVectors(from, to.clone().add(V(0, lift + bob, 0)), backOut(k)); };
    fly(bigBox, 21.45, V(1.0, 0.42, 0), V(5.5, 1.2, 3.5)); bigBox.rotation.y = 0; bigBox.scale.setScalar(0.85);
    [['FR', 1], ['FL', -1], ['RR', 1], ['RL', -1]].forEach(([n, q], i) => fly(bigBrakes[i], 22.38 + i * 0.07, V(n[0] === 'F' ? 1.07 : -1.23, 0.3, q * 0.75), V(n[0] === 'F' ? 2.5 : -3, 0.6, q * 4.5)));
    bigSusp.forEach((o, i) => fly(o, 23.45 + i * 0.18, V(i ? -1.23 : 1.07, 0.3, 0), V(i ? -1.5 : 1.8, -1.6, 0.6)));
    person(you, 3.3, 0.5, face(3.3, 0.5, 0, 0), 'idle', t % 1.33, { head: [-0.25, 0.3 * Math.sin(t * 1.6), 0] });
    setCam(vlerp(V(7.4, 2.5, 10.2), V(8.4, 2.8, 9.2), inOut(lt / d)), V(0.6, 1.6, -0.3), 51);
    return { f: V(0, 0, -1), e: 10 };
  },
  everything(lt, d, t) {
    show('drive'); const P = fiat.userData.parts, lift = 1.45 * (1 - inOut((lt - 1.5) / 0.4)), sh = lt < 1.6 ? 0.02 * Math.sin(t * 50) : 0; place(fiat, 0, 0, 0, { y: lift, pitch: 0 }); inCar(lift);
    P.engine.visible = P.bench.visible = P.radiator.visible = P.gearbox.visible = false; for (const n in P) if (/^(brake|susp)/.test(n)) P[n].visible = false;
    for (const n of ['floor', 'dash']) if (left(n, t)) P[n].visible = false;
    for (const n of ['seatL', 'seatR']) { const a = t - HEAP[n][0]; if (a > 0 && a < 0.6) P[n].visible = false; else if (a > 0) P[n].position.y += 1.2 * (1 - inOut((a - 0.6) / 0.3)); }
    // doors and lids flap while the insides go out and the new insides go in
    const o = smooth(0.1, 0.3, lt) - smooth(1.35, 1.55, lt); P.doorR.position.z += 0.75 * o; P.doorL.position.z -= 0.75 * o; P.roof.position.y += 1.0 * o; bonnetUp(o); hatchUp(o); body; fiat.position.y += sh;
    pile(t, lift); bigBox.visible = true; bigBox.scale.setScalar(0.85); bigBox.position.set(1.0, 0.42 + lift, 0);
    [['F', 1], ['F', -1], ['R', 1], ['R', -1]].forEach(([n, q], i) => { bigBrakes[i].visible = true; bigBrakes[i].position.set(n === 'F' ? 1.07 : -1.23, 0.3 + lift, q * 0.66); }); bigSusp.forEach((s, i) => { s.visible = true; s.position.set(i ? -1.23 : 1.07, 0.3 + lift, 0); });
    { const k = clamp((t - 25.45) / 0.5); if (k > 0) { bigFloor.visible = true; bigFloor.position.lerpVectors(V(1, -0.5, 6), V(-0.05, 0.2 + lift, 0), backOut(k)); bigFloor.scale.z = 0.98; } }
    dust(0, 0, 0, lt - 1.88, 16, 2.6, 0.8, 0.6);
    person(you, 0.0, 2.45, face(0.0, 2.45, -0.4, -2), 'idle', t % 1.33, { head: [-0.1, 0.5 * Math.sin(lt * 3.2), 0], ...(lt > 1.5 ? { 'arm-right': [0, 0, -0.9], 'arm-left': [0, 0, 0.9] } : {}) });
    setCam(vlerp(V(11.8, 4.9, 6.6), V(12.4, 5.2, 6.9), lt / d), V(-0.7, 1.4, -0.8), 47);
    return { f: V(-1, 0, -2), e: 11 };
  },
  hall(t, x = 0) { show('hall'); const P = fiat.userData.parts, r = Math.sin(t * 58) * 0.007; place(fiat, x); for (const n of ['engine', 'bench', 'radiator', 'gearbox']) P[n].visible = false; body(fiat, -0.03 + r); inCar(r); eng.position.x += x; eng.userData.spin(t * 20); driver.visible = true; pose(driver, 'drive', 0.3, { head: [0.03 * Math.sin(t * 40), 0, 0] }); mug.visible = true; mug.position.set(x - 0.15, 1.478 + r, 0.1); for (let i = 0; i < 3; i++) { const a = (t * 0.7 + i / 3) % 1; part(x - 0.15 + 0.03 * Math.sin(a * 9 + i), 1.72 + a * 0.45, 0.1, 0.06 + 0.07 * a, '#ffffff', 0.5 * (1 - a)); } },
  launch(lt, d, t) {
    this.hall(t); const k = smooth(0.85, 1.05, lt); roll(fiat, k * 30 * Math.max(0, lt - 0.85), /wheelR/); if (k) puff(-1.4, 0.15, 0.7, t, 3, 6, 1.2, 0.5, '#eef0f1', 0.6 * k), puff(-1.4, 0.15, -0.7, t + 0.1, 3, 6, 1.2, 0.5, '#eef0f1', 0.6 * k);
    puff(-1.85, 0.3, 0.35, t, 2, 5, 1.0, 0.25, '#c9ced2', 0.7);
    setCam(vlerp(V(9.4, 3.0, 6.6), V(8.7, 2.7, 6.1), lt / d), V(-0.3, 1.1, -0.1), 44);
    return { f: V(0, 0, 0), e: 8, in: 1 };
  },
  tyre(lt, d, t) {
    const x = 0.05 * lt; this.hall(t, x); roll(fiat, 34 * t, /wheelR/);
    for (let i = 0; i < 46; i++) { const a = (t * 1.9 + i / 46) % 1, s = i % 5; part(x - 1.35 - a * (1.6 + 0.3 * s), 0.08 + a * (0.25 + 0.22 * s), 0.72 + (hash(i) - 0.5) * (0.3 + a), 0.12 + 0.62 * a, '#f3f4f4', 0.75 * (1 - a) * Math.min(1, a * 8)); }
    setCam(vlerp(V(-0.1, 0.62, 4.2), V(-0.35, 0.58, 3.9), lt / d), V(-1.55, 0.6, 0.5), 42);
    return { f: V(-1, 0, 0), e: 5, in: 1 };
  },
  smoke(lt, d, t) {
    const x = 0.07 + 0.09 * lt; this.hall(t, x); roll(fiat, 34 * t, /wheelR/);
    for (let i = 0; i < 230; i++) { const a = (t * 0.62 + i / 230) % 1, q = i % 2 ? 1 : -1, w = hash(i * 3), g = clamp((lt + 1.4) * 0.62 - a + 0.25); if (g <= 0) continue; part(x - 1.4 - a * (1 + 7.5 * w), 0.15 + a * (0.4 + 3.4 * hash(i)), q * 0.7 + (hash(i + 9) - 0.5) * 7 * a, 0.25 + 1.55 * a, '#f1f3f4', 0.62 * (1 - a) * Math.min(1, a * 9)); }
    setCam(vlerp(V(7.6, 2.4, 6.6), V(10.8, 3.9, 7.4), inOut(lt / d)), vlerp(V(-0.6, 1.0, 0), V(-0.9, 1.35, -0.3), inOut(lt / d)), 47);
    return { f: V(-1, 0, 0), e: 9, in: 1 };
  },
  wider(lt, d, t) {
    show('drive'); pile(t); const fat = clamp((t - 33.12) / 0.3), w = backOut((t - 33.98) / 0.5) * (t > 33.98 ? 1 : 0);
    const c = shape({ t: fat > 0 ? 1 : 0, w }), P = c.userData.parts; c.visible = true; for (const n of ['engine', 'bench', 'radiator', 'gearbox']) P[n].visible = false;
    engine(-0.98, 0.24);
    const hop = t < 33.12 ? 0.35 * smooth(32.6, 32.8, t) : 0.35 * (1 - ease((t - 33.35) / 0.12)); c.position.y = hop; eng.position.y += hop;
    for (const n of ['FR', 'FL', 'RR', 'RL']) { const p = P['wheel' + n], q = Math.sign(p.position.z); if (left('wheel' + n, t) && fat <= 0) p.visible = false; if (fat > 0 && fat < 1) p.position.z += q * 2.6 * (1 - ease(fat)); }
    dust(0, 0, 0, t - 33.46, 14, 2.2, 0.6, 0.5); dust(0, 0.3, 0, t - 34.0, 16, 2.6, 0.7, 0.6, '#ffffff');
    person(you, -0.1, 2.5, face(-0.1, 2.5, 0.6, 0), 'idle', t % 1.33, { ...cheer(0.8 * smooth(34.1, 34.3, t)) });
    setCam(vlerp(V(10.6, 2.7, 3.3), V(11.0, 2.9, 3.6), lt / d), V(-0.4, 1.15, -0.05), 48);
    return { f: V(0, 0, -1), e: 10 };
  },
  tunnel(lt, d, t) {
    show('tunnel'); const l = inOut((t - 35.4) / 0.45), h = inOut((t - 35.98) / 0.42), m = (l + h) / 2, c = shape({ t: 1, w: 1, l, h }), P = c.userData.parts; c.visible = true; for (const n of ['engine', 'bench', 'radiator', 'gearbox']) P[n].visible = false;
    const wob = (1 - m) * 0.035; c.position.y = 0.1 + Math.abs(wob * Math.sin(t * 17)) * 0.6; c.rotation.x = wob * Math.sin(t * 23); fan.rotation.x = t * 22;
    // smoke lines follow the roof; behind the short, tall shape they break up
    air.visible = true; const X = 5.6, xf = lerp(1.76, 2.24, l), xr = lerp(-1.74, -2.22, l), top = lerp(1.55, 1.24, h), ob = new THREE.Object3D();
    for (let i = 0; i < NS; i++) {
      const row = i % 10, a = (t * 1.05 + Math.floor(i / 10) / 15 + hash(row) * 0.3) % 1, z = row < 5 ? 0 : 0.5, y0 = 0.45 + (row % 5) * 0.52;
      const Y = x => { const hump = x > xf ? Math.exp(-(((x - xf) * 0.62) ** 2)) * 0.72 : x < xr ? lerp(0.5, 1, Math.exp(x - xr)) : 1 - 0.28 * smooth(0.6, 1.8, x), f = Math.max(0, 1 - (row % 5) * 0.17); const over = Math.max(y0, y0 * 0.25 + (top + 0.0 + (row % 5) * 0.27) * hump); const e = x < xr + 0.3 ? smooth(0, 2.2, xr + 0.3 - x) * (1 - m) : 0; return lerp(y0, over, Math.min(1, f + 0.35)) + e * 0.75 * Math.sin(x * 4.5 + t * 26 + row * 2.1); };
      const x = X - a * 11.4, y = Y(x), y2 = Y(x - 0.25); ob.position.set(x, y + 0.1, z + (x < xr ? (1 - m) * 0.5 * Math.sin(x * 5 + t * 19 + row) : 0)); ob.rotation.set(0, 0, Math.atan2(y - y2, 0.25)); ob.scale.set(0.62, 1, 1); ob.updateMatrix(); air.setMatrixAt(i, ob.matrix);
    }
    air.instanceMatrix.needsUpdate = true;
    setCam(vlerp(V(0.4, 2.1, 12.8), V(-0.3, 2.0, 13.2), lt / d), V(-0.55, 1.5, 0), 46);
    return { f: V(0, 0, 0), e: 8, in: 1 };
  },
  stepback(lt, d, t) {
    show('drive'); place(monster); pile(t); const q = inOut((lt - 0.35) / 1.2), x = lerp(1.7, 4.2, q), z = lerp(2.1, 3.0, q), mv = lt > 0.35 && lt < 1.55;
    person(you, x, z, face(x, z, 0, 0), mv ? 'walk' : 'idle', mv ? 0.667 - ((lt - 0.35) * 1.1 % 0.667) : t % 1.33);
    setCam(vlerp(V(11.6, 3.4, 3.4), V(14.0, 4.3, 3.8), inOut(lt / d)), V(0, 1.05, 0.55), 47);
    return { f: V(1, 0, -1), e: 11 };
  },
  // on the road. Your car keeps to the lane nearest the camera (z = 1.75)
  ours(x, t, sad = 0, tw = {}) { place(monster, x, 1.75); roll(monster, x / 0.36); body(monster, 0.006 * Math.sin(t * 50)); monster.userData.parts.dash.position.y -= 0.1; boss.visible = true; boss.userData.f.visible = sad > 0; pose(boss.userData.c, 'drive', 0.3, { head: [0.1 * sad + (tw.x || 0), tw.y || 0, 0] }); boss.position.y = 0.765 - 0.015 * sad; for (const k of ['arm-left', 'arm-right', 'leg-left', 'leg-right']) boss.userData.c.userData.bones[k].scale.setScalar(0.001); },
  cruise(lt, d, t) {
    show('road'); lamp(2); const x = -62 + 11 * lt; this.ours(x, t, 0, { x: -0.12, y: 0.22 * Math.sin(lt * 2.4) });
    person(her, -47.5, -4.7, face(-47.5, -4.7, x, 1.75), 'idle', t % 1.33, cheer(0.9 * smooth(0.5, 0.7, lt)));
    for (let i = 0; i < 70; i++) { const a = lt - 0.95 - hash(i) * 0.15; if (a < 0) continue; const an = hash(i + 5) * 6.283, v = 0.8 + 2.2 * hash(i + 11), y = 1.2 + (4.4 + 2.4 * hash(i * 3)) * a * Math.exp(-a * 0.9) - 0.9 * a * a; if (y > 0.03) part(-47.5 + Math.cos(an) * v * a + 4 * a, y, -4.2 + 1.5 * a + Math.sin(an) * v * a, 0.13, ['#f07a26', '#f6c945', '#e8506a', '#5bb7e6', '#7ccf6b'][i % 5], 1, 0.25); }
    setCam(V(x + 9.4, 2.7, 6.6 - 0.9 * lt / d), V(x - 0.7, 1.35, 0.7), 47);
    return { f: V(x, 0, 0), e: 11 };
  },
  signal(lt, d, t) {
    show('road'); lamp(0); const stop = (t0, T0, from) => { const k = clamp((lt - t0) / T0); return lerp(from, 0.6, 1 - (1 - k) ** 2); }; const x = stop(-0.5, 1.5, -13), nose = lt > 1 ? -0.02 * Math.exp(-(lt - 1) * 5) * Math.cos((lt - 1) * 16) : 0;
    const cx = stop(1.25, 1.35, -26), look = smooth(2.45, 2.7, lt); this.ours(x, t, 0, { y: 0.85 * look, x: -0.1 * (1 - look) }); monster.rotation.z += nose;
    chiron.visible = true; chiron.position.set(cx + 0.15, 0, -1.75); chiron.userData.wheels?.forEach(w => { if (w.userData.spin) w.userData.spin.rotation.z = -cx / 0.36; });
    setCam(vlerp(V(15.8, 4.2, 4.0), V(15.2, 3.6, 1.9), inOut(lt / d)), V(0.2, 1.7, 0.0), 47);
    return { f: V(0, 0, 0), e: 12 };
  },
  badly(lt, d, t) {
    show('road'); const green = 2.05, push = inOut(lt / 0.5) - inOut((lt - 1.55) / 0.45), a = lt - green - 0.12; lamp(a > -0.12 ? 2 : 0); const sad = smooth(0.12, 0.42, lt), turn = 0.85 * (1 - smooth(0.05, 0.4, lt)); this.ours(0.6, t, Math.max(0.01, sad), { y: turn + (a > 0.25 ? 0.12 * Math.sin((a - 0.25) * 9) * Math.exp(-a) : 0) }); if (sad < 0.1) boss.userData.f.visible = false;
    chiron.visible = true; const cx = 0.75 + (a > 0 ? 26 * a * a : 0); chiron.position.set(cx, 0, -1.75); if (a > 0) { chiron.position.y = 0; for (let i = 0; i < 26; i++) { const u = a - i * 0.015; if (u > 0 && u < 0.8) part(0.75 + 26 * (i * 0.015) ** 2 - 1.4, 0.2 + u * 0.7, -1.75 + (i % 2 ? 0.75 : -0.75) + (hash(i) - 0.5) * u, 0.2 + 0.7 * u, '#eef1f2', 0.65 * (1 - u / 0.8)); } }
    if (a > 0.35) puff(-1.2, 1.0, 1.75, t, 1.1, 10, 0.6, 0.5, '#7b8085', 0.7 * smooth(0.35, 0.6, a));
    setCam(vlerp(V(15.2, 3.6, 1.9), V(5.7, 2.5, 1.0), push), vlerp(V(0.2, 1.7, 0.0), V(0.6, 1.02, 1.3), push), 47);
    return { f: V(0, 0, 0), e: 11 };
  },
  pile(lt, d, t) {
    show('drive'); pile(t); person(her, -0.5, -1.7, face(-0.5, -1.7, -3, -5), 'idle', t % 1.33, { head: [0, 0.2 * Math.sin(lt * 3), 0] });
    setCam(vlerp(V(7.0, 3.2, -10.2), V(5.6, 2.8, -11.0), lt / d), V(-2.4, 0.95, -4.5), 48);
    return { f: V(-1, 0, -4), e: 11, flip: 1 };
  },
  ending(lt, d, t) {
    show('drive'); 
    // the pile puts itself back together
    const order = ['floor', 'suspensionR', 'suspensionF', 'brakeRL', 'brakeRR', 'brakeFL', 'brakeFR', 'wheelRL', 'wheelRR', 'wheelFL', 'wheelFR', 'engine', 'gearbox', 'radiator', 'bench', 'seatL', 'seatR', 'dash', 'shell', 'windscreen', 'doorL', 'doorR', 'bumperR', 'bumperF', 'bonnet', 'hatch', 'roof', 'lights', 'mirrors'], P = heap.userData.parts, st = 2.5, a = lt - st;
    heap.visible = true; heap.rotation.set(0, 0, 0); const go = Math.max(0, lt - 4.05), x = 0.5 * 3.4 * go * go, shake = a > 0 ? 0.03 * Math.exp(-a * 2.2) * Math.sin(a * 48) + 0.007 * Math.sin(t * 62) : 0, hop = lt > 3.68 && lt < 3.98 ? 0.1 * Math.abs(Math.sin((lt - 3.68) / 0.3 * Math.PI * 2)) : 0;
    heap.position.set(PILE.x + x, 0, PILE.z); heap.rotation.z = go > 0 ? 0.02 * Math.exp(-go) : 0;
    order.forEach((n, i) => { const p = P[n], h = HEAP[n], k = clamp((lt - 0.12 - i * 0.05) / 0.34), e = backOut(k); p.visible = true; p.scale.setScalar(1); if (!h) { p.visible = k > 0; p.scale.setScalar(Math.max(0.01, e)); p.position.copy(p.userData.home); p.quaternion.copy(ID); }
      else { p.position.lerpVectors(h.rest.clone().sub(PILE), h.home, e); p.position.y += 0.7 * Math.sin(Math.PI * k); p.quaternion.copy(h.q).slerp(ID, clamp(e)); }
      if (k >= 1 && !/^(wheel|brake|susp)/.test(n)) p.position.y += shake + hop; if (/^wheel/.test(n)) p.children[0].userData.spin.rotation.z = -x / 0.302; });
    if (a > 0) for (let i = 0; i < 9; i++) { const u = (t * 1.7 + i / 9) % 1; part(PILE.x + x - 1.85 - 1.1 * u, 0.28 + 0.7 * u, PILE.z + 0.4, 0.1 + 0.34 * u, '#eef1f2', 0.75 * (1 - u) * Math.min(1, a * 3)); }
    const cx = PILE.x + x; person(her, -0.5, -1.7, face(-0.5, -1.7, cx, -5), a > 0.1 && a < 1.2 ? 'idle' : 'idle', t % 1.33, { head: [0, 0, 0], ...(lt > 4.3 ? { 'arm-right': [0, 0, -0.9 * smooth(4.3, 4.5, lt)], 'arm-left': [0, 0, 0.9 * smooth(4.3, 4.5, lt)] } : {}) });
    const k = inOut((lt - 2.6) / 2.6); setCam(vlerp(vlerp(V(5.6, 2.8, -11.0), V(5.8, 2.7, -11.0), clamp(lt / 2.6)), V(9.4, 3.6, -11.2), k), vlerp(V(-2.4, 0.95, -4.5), V(-0.9, 1.0, -4.1), k), 48);
    return { f: V(0, 0, -3), e: 13, flip: 1 };
  },
  overtake(lt, d, t) {                                                   // same red light, much later: guess who
    show('road'); lamp(2); const x = -14 + 6.3 * lt, look = clamp((x + 5) / 9); this.ours(0.6, t, 1, { y: lerp(0.95, -0.5, look), x: -0.1 }); roll(monster, 0);
    place(fiat, x, -1.75); body(fiat, 0.012 * Math.sin(t * 60) + (lt > 1.15 && lt < 1.55 ? 0.07 * Math.abs(Math.sin((lt - 1.15) / 0.4 * Math.PI * 2)) : 0)); roll(fiat, x / 0.302); puff(x - 1.8, 0.28, -1.35, t, 1.7, 7, 1.4, 0.3, '#eef1f2', 0.8); puff(-1.2, 1.0, 1.75, t, 0.8, 12, 0.7, 0.55, '#7b8085', 0.7);
    setCam(vlerp(V(15.4, 3.7, 2.2), V(14.6, 3.3, 1.9), lt / d), V(0.2, 1.65, 0.0), 47);
    return { f: V(0, 0, 0), e: 12 };
  },
};

let T = null;
window.setup = t => { T = t; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); const o = SC[sc.id](t - sc.start, sc.end - sc.start, t - (sc.shift || 0));
  dome.position.copy(camera.position); dome.visible = !o.in; hemi.intensity = o.in ? 2.1 : 1.75; sun.intensity = o.in ? 1.7 : 2.5;
  const s = sun.shadow.camera; s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 90; s.updateProjectionMatrix();
  const D = o.in ? V(6, 26, 9) : o.flip ? V(16, 26, -18) : V(18, 27, 13);
  sun.target.position.copy(o.f); sun.position.copy(o.f).add(D); sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
  return cv.toDataURL('image/jpeg', 0.93);
};
window.ready = true;
