// Overdrive: "What if F1 cars were legal to drive on the road?"
// Low-poly 3D scenes, rendered deterministically frame by frame.
// No on-screen text, captions or logos. Authored at 720x1280, rendered x1.5 = 1080x1920.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeF1, F1_MAT, COCKPIT } from './f1-model.js';
import { loadChars, makeChar, pose, seatDriver } from './people.js';

const W = 720, H = 1280, PR = 1.5;
const PAL = {
  sky: '#bfe4f4', grass: '#86c45e', road: '#3a3d45', pave: '#cdc7ba', kerb: '#e4dfd4', skin: '#e2b48c',
  rainSky: '#8f9aa6',
};

// ------------------------------------------------------------ utils
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const inOut = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const backOut = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const vlerp = (a, b, t) => a.clone().lerp(b, t);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------ renderer
const glCanvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 900);
const hemi = new THREE.HemisphereLight('#eef6ff', '#7d8a5c', 1.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d6', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// glossy paint on the F1 car only
{
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  for (const [k, m] of Object.entries(F1_MAT)) {
    m.envMap = env;
    if (k === 'paint') m.envMapIntensity = 0.55;
    else if (m.envMapIntensity === 1) m.envMapIntensity = 0.5;
  }
}

const mats = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, flatShading: true, ...o }));
  return mats.get(k);
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (p, w, h, d, c, x, y, z, o) => mesh(p, new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? M(c, o) : c, x, y, z);

// Static scenery is merged per colour into a handful of meshes (fast to render).
const statics = {};
function sgeo(color, geo, x = 0, y = 0, z = 0, ry = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  (statics[color] ||= []).push(g);
}
const sbox = (w, h, d, c, x, y, z, ry = 0) => sgeo(c, new THREE.BoxGeometry(w, h, d), x, y, z, ry);
// box placed in a local frame (origin ox,oz rotated by ry)
function lbox(ox, oz, ry, w, h, d, c, x, y, z) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  sgeo(c, new THREE.BoxGeometry(w, h, d).rotateY(ry), ox + x * cs + z * sn, y, oz - x * sn + z * cs);
}
function flushStatics() {
  for (const [c, list] of Object.entries(statics)) {
    const m = new THREE.Mesh(mergeGeometries(list), M(c));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
}

// ------------------------------------------------------------ world
const R = rng(2026);
const ground = mesh(scene, new THREE.PlaneGeometry(3000, 3000), M(PAL.grass), 0, -0.03, 0);
ground.rotation.x = -Math.PI / 2;

// main street along x (lane S z=-2 heads +x, lane N z=+2 heads -x)
const STREET_X0 = -175, STREET_X1 = 385;
{
  const L = STREET_X1 - STREET_X0, cx = (STREET_X0 + STREET_X1) / 2;
  const road = mesh(scene, new THREE.PlaneGeometry(L, 8.5), M(PAL.road, { roughness: 0.92 }), cx, 0, 0);
  road.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    for (const [a, b] of (s < 0 ? [[STREET_X0, 124.4], [131.6, STREET_X1]] : [[STREET_X0, STREET_X1]])) {
      sbox(b - a, 0.12, 2.4, PAL.pave, (a + b) / 2, 0.06, s * 5.45);
      sbox(b - a, 0.14, 0.2, PAL.kerb, (a + b) / 2, 0.07, s * 4.25);
    }
  }
  for (let x = STREET_X0 + 2; x < STREET_X1; x += 6) if (Math.abs(x - 128) > 5) sbox(2.6, 0.012, 0.14, '#f2f2f2', x, 0.006, 0);
}
// side road (pothole scene) going -z from the junction at x = 128
const SIDE_X = 128;
{
  const road = mesh(scene, new THREE.PlaneGeometry(7, 100), M(PAL.road, { roughness: 0.92 }), SIDE_X, 0.001, -54);
  road.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    sbox(2.2, 0.12, 100, PAL.pave, SIDE_X + s * 4.65, 0.06, -54.2);
    sbox(0.2, 0.14, 100, PAL.kerb, SIDE_X + s * 3.55, 0.07, -54.2);
  }
  for (let z = -10; z > -100; z -= 6) sbox(0.14, 0.012, 2.6, '#f2f2f2', SIDE_X, 0.007, z);
}
// fixed speed bumps on the main road beyond the junction (the road you avoid)
function bumpStripes(x, z0, z1, h = 0.1, w = 0.9) {
  const n = 8, step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) sbox(w, h, step, i % 2 ? '#24252a' : '#f2c230', x, h / 2, z0 + step * (i + 0.5));
}
for (const x of [137, 143, 149]) bumpStripes(x, -4.2, 4.2);

// houses: pastel terrace, slate roofs (a new town, not the Defender street)
const WALLS = ['#9fd8c4', '#f6b89a', '#f3dc8c', '#c9b8e6', '#a9cdee', '#f2ede2', '#f4a6a0'];
const DOORS = ['#2f5d7c', '#c2423a', '#2f7d5b', '#3a3a46', '#e0a028'];
const ROOFS = ['#56606f', '#4a5363', '#62584f'];
function house(ox, oz, ry) {
  const wall = WALLS[Math.floor(R() * WALLS.length)];
  const h = 5 + Math.floor(R() * 2) * 0.6;
  lbox(ox, oz, ry, 7, h, 6, wall, 0, h / 2, 0);
  const s = new THREE.Shape(); s.moveTo(-3.3, 0); s.lineTo(3.3, 0); s.lineTo(0, 2.2); s.lineTo(-3.3, 0);
  const rg = new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false });
  rg.rotateY(Math.PI / 2); rg.translate(-3.7, h, 0);
  sgeo(ROOFS[Math.floor(R() * ROOFS.length)], rg.rotateY(ry), ox, 0, oz);
  for (const [x, y] of [[-2, 1.6], [2, 1.6], [-2, h - 1.4], [2, h - 1.4]]) {
    lbox(ox, oz, ry, 1.3, 1.15, 0.1, '#d4ecf7', x, y, 3.02);
    lbox(ox, oz, ry, 1.46, 0.12, 0.18, '#fbfaf6', x, y - 0.62, 3.05);
  }
  lbox(ox, oz, ry, 1.05, 2.05, 0.12, DOORS[Math.floor(R() * DOORS.length)], 0, 1.02, 3.02);
  lbox(ox, oz, ry, 0.5, 1.1, 0.5, '#7c6f66', 2.3, h + 1.1, -1.2);
  if (R() > 0.35 && ry !== 0) lbox(ox, oz, ry, 2.2, 0.75, 0.6, '#4f9a45', -2.3, 0.37, 5.2);
}
function tree(x, z, s = 1, y = 0) {
  sbox(0.26, 1.6 * s, 0.26, '#7a5236', x, y + 0.8 * s, z);
  const g = new THREE.IcosahedronGeometry(1.05 * s * (0.9 + R() * 0.4), 0);
  g.rotateY(R() * 3);
  sgeo(R() > 0.5 ? '#4f9a45' : '#62ad4b', g, x, y + 2.1 * s + 0.5, z);
}
// skip lots on the south side: drive-through, shop, side road; city block replaces houses at x >= 250
const skipS = x => (x > -152 && x < -128) || (x > -124 && x < -96) || (x > 115 && x < 141);
for (let x = -170; x < 240; x += 9.5) {
  house(x + (R() - 0.5) * 0.4, 13.6, Math.PI);
  if (R() > 0.55) tree(x - 4.75, 8.2);
  if (!skipS(x)) {
    house(x + (R() - 0.5) * 0.4, -13.6, 0);
    if (R() > 0.55) tree(x - 4.75, -10.2, 0.9);
  }
}
// houses along the side road
for (let z = -20; z > -100; z -= 9.5) {
  house(SIDE_X - 12.6, z, Math.PI / 2);
  house(SIDE_X + 12.6, z, -Math.PI / 2);
}

// city blocks (traffic scene)
const cityTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#9cc3da';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.fillRect(28 + i * 128, 30 + j * 128, 72, 76);
  x.fillStyle = '#e9e4da';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.fillRect(22 + i * 128, 104 + j * 128, 84, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 5); t.anisotropy = 4;
  return t;
})();
const CITY = ['#e8a87c', '#9ad0c2', '#c5b5e0', '#f2d48a', '#a7c7e7'];
for (let x = 252; x < 385; x += 12.5) {
  for (const s of [-1, 1]) {
    const hgt = 14 + Math.floor(R() * 4) * 3;
    const m = new THREE.Mesh(new THREE.BoxGeometry(11.5, hgt, 10),
      new THREE.MeshStandardMaterial({ color: CITY[Math.floor(R() * CITY.length)], map: cityTex, roughness: 0.85, flatShading: true }));
    m.position.set(x, hgt / 2, s * 16.6); m.castShadow = m.receiveShadow = true; scene.add(m);
    sbox(11.6, 0.6, 10.1, '#6b6f78', x, hgt + 0.3, s * 16.6);
  }
}

// corner shop (south side, x = -110): striped awning, crates of produce, no signage
const SHOP_X = -110;
{
  sbox(16, 4.6, 7, '#f6efe2', SHOP_X, 2.3, -12.5);
  sbox(16.2, 0.5, 7.2, '#3aa39a', SHOP_X, 4.85, -12.5);
  for (let i = 0; i < 8; i++) sbox(2, 0.12, 1.8, i % 2 ? '#ffffff' : '#3aa39a', SHOP_X - 7 + i * 2, 3.55, -8.3);
  sbox(6.2, 2.2, 0.1, '#d4ecf7', SHOP_X - 3.6, 1.7, -8.98);
  sbox(4.2, 2.2, 0.1, '#d4ecf7', SHOP_X + 4.8, 1.7, -8.98);
  sbox(1.4, 2.5, 0.1, '#2f3a45', SHOP_X + 1.4, 1.25, -8.98);
  for (let i = 0; i < 4; i++) {
    const cx = SHOP_X - 5.8 + i * 1.1;
    sbox(1, 0.6, 0.8, '#b98a55', cx, 0.42, -8.4);
    sbox(0.86, 0.18, 0.66, ['#e2412f', '#f2b134', '#5aa84a', '#ff8c2a'][i], cx, 0.78, -8.4);
  }
  tree(SHOP_X + 9.5, -8.6);
}
// drive-through booth (south side, x = -140): the window sits high, made for normal cars
const DT_X = -140, DT_FACE = -4.4;
{
  sbox(4.2, 3.4, 3, '#f2ede2', DT_X, 1.7, DT_FACE - 1.5);
  sbox(4.4, 0.45, 3.2, '#e2412f', DT_X, 3.6, DT_FACE - 1.5);
  sbox(1.6, 1.1, 0.06, '#2a2d33', DT_X, 1.83, DT_FACE + 0.02);          // window opening
  sbox(1.8, 0.1, 0.36, '#e2412f', DT_X, 1.32, DT_FACE + 0.14);          // counter
  sbox(4.2, 1.3, 0.34, '#f2ede2', DT_X, 0.65, DT_FACE + 0.17);          // wall under the window
  sbox(0.12, 1.1, 0.12, '#e2412f', DT_X - 0.86, 1.83, DT_FACE + 0.06);
  sbox(0.12, 1.1, 0.12, '#e2412f', DT_X + 0.86, 1.83, DT_FACE + 0.06);
  sbox(1.8, 0.12, 0.12, '#e2412f', DT_X, 2.42, DT_FACE + 0.06);
  sgeo('#9aa0a8', new THREE.BoxGeometry(14, 0.01, 4.2), DT_X - 2, 0.005, -2.2);   // lane paint
  tree(DT_X - 6, -8.6); tree(DT_X + 6, -8.6);
}

// park (cost scene) at z ~ 60: open grass with trees behind
for (let i = 0; i < 16; i++) tree(-14 + i * 1.9 + (R() - 0.5), 72 + R() * 10, 1.1 + R() * 0.4);
for (let i = 0; i < 6; i++) tree(-9 - R() * 4, 54 + i * 3, 1);
for (let i = 0; i < 6; i++) tree(9 + R() * 4, 54 + i * 3, 1);

// rain area: country road along x at z = RZ, hedges and fields
const RZ = -400;
const wetRoad = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.3, metalness: 0.15, flatShading: true });
{
  const road = mesh(scene, new THREE.PlaneGeometry(260, 8), wetRoad, 0, 0.002, RZ);
  road.rotation.x = -Math.PI / 2;
  for (let x = -128; x < 128; x += 6) sbox(2.6, 0.012, 0.14, '#e8e8e8', x, 0.008, RZ);
  for (const s of [-1, 1]) {
    sbox(260, 1.1, 1.2, '#3f7a3c', 0, 0.55, RZ + s * 6.2);
    for (let x = -120; x < 120; x += 7 + R() * 6) tree(x, RZ + s * (9 + R() * 8), 1.1 + R() * 0.3);
  }
}
flushStatics();

// ------------------------------------------------------------ dynamic props
// the home speed bump (x = 0) can grow into a wall
const homeBump = new THREE.Group(); scene.add(homeBump);
for (let i = 0; i < 8; i++) box(homeBump, 0.9, 0.1, 8.5 / 8, i % 2 ? '#24252a' : '#f2c230', 0, 0.05, -4.25 + 8.5 / 16 * (2 * i + 1));
const bumpH = x => 0.1 * Math.max(0, 1 - Math.pow(x / 0.6, 2));

// potholes (placed per frame)
const potholes = [0, 1].map(() => {
  const m = mesh(scene, new THREE.CylinderGeometry(0.62, 0.55, 0.02, 7), M('#1d1f23', { roughness: 1 }));
  m.receiveShadow = true; m.castShadow = false; return m;
});

// ------------------------------------------------------------ people
// Kenney Mini Characters (CC0). Scenes pose them through simple "dummy" joints
// (armL/armR/legL/legR/head rotations, same conventions as before); applyPose maps those onto the bones.
await loadChars(['male-d', 'male-b', 'female-b', 'female-e']);
let TT = 0;                                   // global time, keeps idle breathing moving
const dummy = () => new THREE.Object3D();
function makePerson(name, { height = 1.75, shades = false } = {}) {
  const g = makeChar(name, { height, shades });
  Object.assign(g.userData, { legL: dummy(), legR: dummy(), armL: dummy(), armR: dummy(), head: dummy(), clip: 'idle', clipT: 0 });
  scene.add(g);
  return g;
}
function resetPose(p) {
  const u = p.userData;
  for (const k of ['legL', 'legR', 'armL', 'armR', 'head']) u[k].rotation.set(0, 0, 0);
  p.rotation.set(0, 0, 0);
  u.clip = 'idle'; u.clipT = TT;
}
function walk(p, phase) {
  const u = p.userData;
  u.clip = 'walk'; u.clipT = (phase / (2 * Math.PI)) * u.clips.walk.duration;
}
const ARM_Z = 0.75;
const rot = o => o.rotation;
// standing: the old armL sat on the person's right (-x) -> bone arm-right
function applyPose(p) {
  const u = p.userData;
  const L = rot(u.armL), R = rot(u.armR), H = rot(u.head);
  pose(p, u.clip, u.clipT % u.clips[u.clip].duration, {
    'arm-right': [L.x, L.y, L.z * ARM_Z], 'arm-left': [R.x, R.y, R.z * ARM_Z],
    'leg-right': [rot(u.legL).x, 0, 0], 'leg-left': [rot(u.legR).x, 0, 0],
    head: [H.x, H.y, H.z],
  });
}
// seated: the driver is turned PI inside the car, so x/z flip; arms only show while they move
function applySeated(p) {
  const u = p.userData;
  const L = rot(u.armL), R = rot(u.armR), H = rot(u.head);
  const on = r => Math.abs(r.x) + Math.abs(r.z) > 0.05;
  u.bones['arm-left'].scale.setScalar(on(L) ? 1 : 0.001);
  u.bones['arm-right'].scale.setScalar(on(R) ? 1 : 0.001);
  pose(p, 'drive', 0.3, {
    'arm-left': [-L.x, L.y, -L.z * ARM_Z], 'arm-right': [-R.x, R.y, -R.z * ARM_Z],
    head: [-H.x, H.y, -H.z],
  });
}
// yaw that makes a +z-facing object face from `from` towards `to`
const faceYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

const owner = makePerson('male-d', { shades: true });
const mate = makePerson('male-b');
const worker = makePerson('female-e');
const cyclist = makePerson('female-b', { height: 1.4 });
const people = [owner, mate, worker, cyclist];

// shopping bags (owner carries them in the shop scene)
const bags = [0, 1, 2].map(i => {
  const g = new THREE.Group();
  box(g, 0.3, 0.36, 0.2, '#c9a46a', 0, 0.18, 0);
  box(g, 0.26, 0.1, 0.16, ['#5aa84a', '#f2b134', '#e2412f'][i], 0, 0.4, 0);
  scene.add(g); return g;
});

// ------------------------------------------------------------ cars
const car = makeF1({ helmet: false });
const seated = makePerson('male-d', { height: 1.25, shades: true }); seatDriver(car, seated, { cockpitZ: COCKPIT.z });
scene.add(car);
car.rotation.order = 'YXZ';
const wingProp = makeF1({ helmet: false });                       // cost scene: only the nose + front wing is drawn
for (const w of wingProp.userData.wheelGroups) w.visible = false;
scene.add(wingProp);

function wheel(p, r, w, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const tyre = mesh(spin, new THREE.CylinderGeometry(r, r, w, 14), M('#1b1c1f', { roughness: 0.95 })); tyre.rotation.z = Math.PI / 2;
  const rim = mesh(spin, new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.012, 10), M('#9aa1aa', { metalness: 0.3, roughness: 0.45 })); rim.rotation.z = Math.PI / 2;
  box(spin, w + 0.02, r * 0.16, r * 1.0, '#454b53', 0, 0, 0);
  return { spin, r };
}
function makeHatch(color, roof = null) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const b = new THREE.Group(); g.add(b);
  box(b, 1.74, 0.56, 3.7, color, 0, 0.55, 0);
  box(b, 1.5, 0.5, 1.9, '#4f6f88', 0, 1.08, 0.5, { roughness: 0.3 });
  box(b, 1.56, 0.07, 1.96, roof || color, 0, 1.36, 0.5);
  box(b, 1.53, 0.5, 0.1, color, 0, 1.08, -0.1);
  for (const s of [-1, 1]) {
    box(b, 0.3, 0.12, 0.04, '#fff6cf', s * 0.6, 0.7, -1.86, { emissive: '#fff2b0', emissiveIntensity: 0.4 });
    box(b, 0.24, 0.12, 0.04, '#d8322a', s * 0.62, 0.72, 1.86, { emissive: '#b0201a', emissiveIntensity: 0.4 });
  }
  box(b, 1.78, 0.18, 0.1, '#2a2d33', 0, 0.34, -1.87);
  box(b, 1.78, 0.18, 0.1, '#2a2d33', 0, 0.34, 1.87);
  const wheels = [[-0.8, -1.15], [0.8, -1.15], [-0.8, 1.15], [0.8, 1.15]].map(([x, z]) => wheel(g, 0.3, 0.22, x, 0.3, z));
  g.userData = { body: b, wheels };
  scene.add(g);
  return g;
}
function makeVan(color) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const b = new THREE.Group(); g.add(b);
  box(b, 1.95, 1.9, 4.8, color, 0, 1.35, 0.2);
  box(b, 1.7, 0.55, 0.08, '#4f6f88', 0, 1.75, -2.21, { roughness: 0.3 });
  box(b, 1.98, 0.2, 0.1, '#2a2d33', 0, 0.42, -2.2);
  const wheels = [[-0.85, -1.5], [0.85, -1.5], [-0.85, 1.7], [0.85, 1.7]].map(([x, z]) => wheel(g, 0.34, 0.24, x, 0.34, z));
  g.userData = { body: b, wheels };
  scene.add(g);
  return g;
}
const HCOL = ['#3f7fbf', '#f2c14e', '#5a9e7a', '#7a6fb0', '#e07a3f', '#9aa4ad', '#efe9df', '#2f5d7c', '#c23b33'];
const jamS = [], jamN = [];
for (let i = 0; i < 8; i++) jamS.push(i === 5 ? makeVan('#f2f2f2') : makeHatch(HCOL[(i * 4) % HCOL.length]));
for (let i = 0; i < 9; i++) jamN.push(i === 3 ? makeVan('#e9c46a') : makeHatch(HCOL[(i * 2 + 3) % HCOL.length]));
const famCar = makeHatch('#3f7fbf', '#f4f1ea');                    // cost scene
// neighbour's hatchback: roof rack with the weekly shop, dog at the window
const nbCar = makeHatch('#f2c14e', '#23262b');
const dog = new THREE.Group();
{
  const b = nbCar.userData.body;
  for (const x of [-0.55, 0.55]) box(b, 0.06, 0.06, 1.8, '#2a2d33', x, 1.44, 0.5);
  for (const z of [-0.2, 0.5, 1.2]) box(b, 1.2, 0.05, 0.06, '#2a2d33', 0, 1.46, z);
  const cols = ['#c9a46a', '#d8b47a', '#c9a46a', '#b98a55'];
  [[-0.32, -0.1], [0.3, 0.05], [-0.25, 0.75], [0.28, 0.95]].forEach(([x, z], i) => {
    box(b, 0.42, 0.38, 0.32, cols[i], x, 1.68, z);
    box(b, 0.36, 0.1, 0.26, ['#5aa84a', '#e2412f', '#f2b134', '#5aa84a'][i], x, 1.9, z);
  });
  box(dog, 0.3, 0.28, 0.3, '#a8723c', 0, 0, 0);
  box(dog, 0.17, 0.13, 0.2, '#c28a52', 0, -0.05, -0.2);
  box(dog, 0.07, 0.06, 0.05, '#1a1a1a', 0, -0.01, -0.31);
  box(dog, 0.08, 0.03, 0.12, '#e86a7a', 0.0, -0.13, -0.24);
  for (const s of [-1, 1]) {
    box(dog, 0.08, 0.2, 0.06, '#6b4423', s * 0.15, 0.08, 0.08);
    box(dog, 0.05, 0.05, 0.02, '#1a1a1a', s * 0.07, 0.06, -0.155);
  }
  dog.position.set(0.95, 1.06, 0.95);
  dog.rotation.y = -Math.PI / 2 + 0.25;
  b.add(dog);
}
// bike for the cyclist
const bike = new THREE.Group(); scene.add(bike);
const bikeWheels = [];
{
  for (const z of [-0.55, 0.55]) {
    const w = new THREE.Group(); w.position.set(0, 0.34, z); bike.add(w);
    const t = mesh(w, new THREE.TorusGeometry(0.31, 0.035, 6, 14), M('#1b1c1f')); t.rotation.y = Math.PI / 2;
    box(w, 0.02, 0.6, 0.02, '#b9bec4', 0, 0, 0); box(w, 0.02, 0.02, 0.6, '#b9bec4', 0, 0, 0);
    bikeWheels.push(w);
  }
  const bar = (a, b, c = '#e2412f') => {
    const A = V(...a), B = V(...b), L = A.distanceTo(B);
    const m = mesh(bike, new THREE.BoxGeometry(0.05, 0.05, L), M(c));
    m.position.copy(A.clone().add(B).multiplyScalar(0.5)); m.lookAt(B);
  };
  bar([0, 0.34, 0.55], [0, 0.8, 0.12]); bar([0, 0.8, 0.12], [0, 0.82, -0.42]); bar([0, 0.34, -0.55], [0, 0.92, -0.45]);
  bar([0, 0.34, 0.55], [0, 0.4, -0.05]); bar([0, 0.4, -0.05], [0, 0.82, -0.42]);
  box(bike, 0.5, 0.04, 0.04, '#2a2d33', 0, 0.95, -0.47);
  box(bike, 0.12, 0.05, 0.24, '#2a2d33', 0, 0.86, 0.14);
}
// gold gift bow for the hook
const bow = new THREE.Group(); scene.add(bow);
{
  const gold = M('#f2c14e', { metalness: 0.35, roughness: 0.35 });
  for (const s of [-1, 1]) { const l = mesh(bow, new THREE.TorusGeometry(0.17, 0.05, 5, 10), gold, s * 0.17, 0.12, 0); l.rotation.y = Math.PI / 2 + s * 0.35; l.scale.set(1, 0.75, 1); }
  mesh(bow, new THREE.IcosahedronGeometry(0.08, 0), gold, 0, 0.07, 0);
  for (const s of [-1, 1]) { const t = box(bow, 0.06, 0.02, 0.3, '#f2c14e', s * 0.07, 0.02, 0.12); t.rotation.y = s * 0.4; }
}
// coins (cost scene)
const COINS = 80;
const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.062, 12),
  new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.45, roughness: 0.35, flatShading: true }), COINS);
coinMesh.castShadow = coinMesh.receiveShadow = true; coinMesh.frustumCulled = false; scene.add(coinMesh);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);

// sidepod glow + airflow streaks (children of the car)
const glow = new THREE.Group(); car.add(glow);
const glowMat = new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0 });
for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.03), glowMat); m.position.set(s * 0.45, 0.56, -0.8); glow.add(m); }
const STREAKS = 44;
const streakMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }), STREAKS);
streakMesh.frustumCulled = false; car.add(streakMesh);
const streakPaths = Array.from({ length: STREAKS }, (_, i) => {
  const r = rng(500 + i);
  const kind = i % 4;
  if (kind === 0) { const s = r() > 0.5 ? 1 : -1; return { x: s * (0.35 + r() * 0.25), y: 0.5 + r() * 0.12, end: -0.8, toX: s * 0.45, toY: 0.56 }; } // into the sidepods
  if (kind === 1) return { x: (r() - 0.5) * 0.5, y: 1.02 + r() * 0.3, end: 3.5 };       // over the top
  if (kind === 2) { const s = r() > 0.5 ? 1 : -1; return { x: s * (1.1 + r() * 0.4), y: 0.25 + r() * 0.5, end: 3.5 }; }   // past the sides
  return { x: (r() - 0.5) * 1.6, y: 0.3 + r() * 0.2, end: 3.5 };                             // over the nose and wing
});

// ------------------------------------------------------------ particles
const PN = 160;
const pool = [];
for (let i = 0; i < PN; i++) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({ color: '#f5f5f5', transparent: true, opacity: 0.8, flatShading: true, depthWrite: false }));
  m.visible = false; scene.add(m); pool.push(m);
}
let pi = 0;
function part(pos, scale, color, opacity, emissive = null) {
  if (pi >= PN) return;
  const m = pool[pi++];
  m.visible = true; m.position.copy(pos); m.scale.setScalar(scale);
  m.material.color.set(color); m.material.opacity = opacity;
  m.material.emissive.set(emissive || '#000000');
}
function puff(pos, age, { n = 8, color = '#f4f2ee', spread = 1.4, size = 1, rise = 0.6, life = 0.6 } = {}) {
  if (age < 0 || age > life) return;
  const k = age / life;
  for (let j = 0; j < n; j++) {
    const a = (j / n) * Math.PI * 2 + pos.x * 0.37;
    const r = spread * ease(k);
    part(V(pos.x + Math.cos(a) * r, pos.y + rise * k + Math.sin(j * 2.3) * 0.15, pos.z + Math.sin(a) * r), size * lerp(0.7, 1.8, k), color, 0.85 * (1 - k));
  }
}
// bits flying out in a direction (sparks or debris)
function burst(pos, age, dir, { n = 10, colors = ['#ffb43a'], size = 0.06, speed = 3, life = 0.5, glowing = true, seed = 1 } = {}) {
  if (age < 0 || age > life) return;
  const k = age / life;
  for (let j = 0; j < n; j++) {
    const h1 = hash(seed * 31 + j), h2 = hash(seed * 17 + j * 3), h3 = hash(seed * 7 + j * 5);
    const v = V(dir.x + (h1 - 0.5) * 1.4, dir.y + h2 * 1.2, dir.z + (h3 - 0.5) * 1.4).multiplyScalar(speed * (0.6 + h2 * 0.6));
    const p = pos.clone().addScaledVector(v, age); p.y += -4.9 * age * age;
    if (p.y < 0.02) p.y = 0.02;
    const c = colors[j % colors.length];
    part(p, size * (glowing ? (1 - k * 0.6) : 1), c, glowing ? 1 - k : 1, glowing ? c : null);
  }
}
// steady steam from the car (spawned at a fixed rate, deterministic)
function steam(lt, from, rate, strength, color = '#f2f2f2') {
  const life = 1.2, dt = 1 / rate;
  const k0 = Math.floor((lt - life) / dt), k1 = Math.floor(lt / dt);
  for (let k = Math.max(0, k0); k <= k1; k++) {
    const age = lt - k * dt; if (age < 0 || age > life) continue;
    const src = from[k % from.length];
    const q = age / life;
    const p = car.localToWorld(src.clone()).add(V((hash(k) - 0.5) * 0.4, 1.4 * q, (hash(k + 9) - 0.5) * 0.4));
    part(p, strength * lerp(0.4, 1.3, q), color, 0.7 * (1 - q) * Math.min(1, strength));
  }
}

// rain
const DROPS = 900;
const rainMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.45, 0.018),
  new THREE.MeshBasicMaterial({ color: '#d9e2ec', transparent: true, opacity: 0.55 }), DROPS);
rainMesh.frustumCulled = false; scene.add(rainMesh);
function rainAt(center, t) {
  for (let i = 0; i < DROPS; i++) {
    const x = (hash(i) - 0.5) * 22, z = (hash(i + 1000) - 0.5) * 22, ph = hash(i + 2000);
    const y = 9 - ((t * 11 + ph * 9) % 9);
    _m.compose(V(center.x + x, y, center.z + z), _q.set(0.06, 0, 0.03, 1).normalize(), _s);
    rainMesh.setMatrixAt(i, _m);
  }
  rainMesh.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------ helpers
function setCam(pos, look, fov = 50) {
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look);
}
// yaw for heading +x is -PI/2; forward vector = (-sin yaw, 0, -cos yaw)
function placeCar(c, x, z, yaw, dist = 0, y = 0, pitch = 0, roll = 0) {
  c.visible = true;
  c.position.set(x, y, z); c.rotation.set(pitch, yaw, roll, 'YXZ');
  for (const w of c.userData.wheels) w.spin.rotation.x = -dist / w.r;
}
const local = (c, x, y, z) => c.localToWorld(V(x, y, z));
function topY(obj, lx, lz) {
  obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(V(lx, 5, lz), V(0, -1, 0)).intersectObject(obj, true)[0];
  return hit ? hit.point.y : 0.8;
}
const BOW_Y = topY(car, 0, 0.9);
// seated driver head turns towards a world point
function driverLook(pt, k = 1) {
  car.updateMatrixWorld(true);
  const v = car.worldToLocal(pt.clone()).sub(V(0, 0.84, COCKPIT.z));
  seated.userData.head.rotation.y = clamp(Math.atan2(-v.x, -v.z), -1.4, 1.4) * k;
}
let clipOn = false;
const clipPlane = new THREE.Plane(V(0, 0, -1), 0);
function setClip(on, zc = 0) {
  clipPlane.constant = zc;
  if (on === clipOn) return;
  clipOn = on;
  for (const m of Object.values(F1_MAT)) { m.clippingPlanes = on ? [clipPlane] : []; m.clipShadows = on; m.needsUpdate = true; }
}

function resetWorld() {
  for (const o of [car, wingProp, famCar, nbCar, bike, bow, coinMesh, rainMesh, streakMesh, ...jamS, ...jamN, ...people, ...bags, ...potholes]) o.visible = false;
  for (const p of people) resetPose(p);
  car.rotation.order = 'YXZ';
  seated.visible = true;
  for (const k of ['armL', 'armR']) seated.userData[k].rotation.set(0, 0, 0);
  seated.userData.head.rotation.set(0, 0, 0);
  for (const w of car.userData.front) w.rotation.y = 0;
  homeBump.scale.set(1, 1, 1);
  glowMat.opacity = 0;
  F1_MAT.rubber.emissive.set('#000000'); F1_MAT.rubber.emissiveIntensity = 1;
  setClip(false);
  scene.background = new THREE.Color(PAL.sky);
  scene.fog = new THREE.Fog(PAL.sky, 70, 260);
  hemi.intensity = 1.35; sun.intensity = 2.6; sun.color.set('#fff0d6');
  for (let i = 0; i < PN; i++) pool[i].visible = false;
  pi = 0;
}

// jam: cars nose to tail in lane S around the F1 car (x = 300), lane N also stopped
const JAM_X = 300;
function showJam(t, creep = 0.0) {
  const sx = [JAM_X - 15.4, JAM_X - 10.8, JAM_X - 6.2, JAM_X + 5.7, JAM_X + 10.3, JAM_X + 15.6, JAM_X + 20.2, JAM_X + 24.8];
  jamS.forEach((c, i) => placeCar(c, sx[i] + creep * Math.sin(t * 0.8 + i) * 0.1, -2, -Math.PI / 2));
  jamN.forEach((c, i) => placeCar(c, JAM_X - 18 + i * 4.8, 2, Math.PI / 2));
}

// ------------------------------------------------------------ scenes
let E = {};
const SCENES = {
  hook(lt, d, ev) {
    placeCar(car, -14, -2, -Math.PI / 2);
    seated.visible = false;
    bow.visible = true;
    car.updateMatrixWorld(true);
    bow.position.copy(local(car, 0, BOW_Y - 0.03, 0.9));
    bow.rotation.y = -Math.PI / 2;
    owner.visible = true;
    owner.position.set(-13.4, 0, -4.0);
    const cam0 = V(-8.0, 1.5, -7.7);
    const u = owner.userData;
    const tP = ev('problem'), tS = ev('six');
    const wide = lt < tP - 0.05;
    const camW = vlerp(V(-6.2, 3.1, 8.2), V(-7.4, 2.7, 6.6), ease(lt / Math.max(0.5, tP)));
    owner.rotation.y = faceYaw(owner.position, wide ? camW : cam0) - (wide ? 0 : 0.25);
    // proud: arms up with a bounce, then they drop, then a facepalm
    const up = lt < tP ? 1 : 1 - smooth(tP, tP + 0.3, lt);
    const bounce = Math.abs(Math.sin(lt * 7)) * 0.12 * up;
    u.armL.rotation.z = -2.6 * up - bounce; u.armR.rotation.z = 2.6 * up + bounce;
    owner.position.y = 0.05 * Math.abs(Math.sin(lt * 7)) * up;
    if (lt > tP) u.head.rotation.x = 0.25 * smooth(tP, tP + 0.3, lt);
    if (lt > tS) {
      const f = smooth(tS, tS + 0.25, lt);
      u.armR.rotation.x = -2.5 * f; u.armR.rotation.z = 0.35 * f;
      u.head.rotation.x = lerp(0.25, 0.45, f);
    }
    const look0 = V(-14.4, 0.75, -2.4);
    if (wide) { setCam(camW, V(-13.7, 0.75, -2.7), 50); return { focus: V(-14, 0, -3) }; }
    let pos = vlerp(cam0, V(-9.4, 1.35, -7.4), ease(lt / Math.max(0.5, tS))), look = look0, fov = 50;
    if (lt > tS) {
      const k = inOut((lt - tS) / 0.3);
      pos = vlerp(pos, V(-11.2, 1.75, -6.9), k);
      look = vlerp(look0, V(-13.4, 1.55, -4.0), k);
      fov = lerp(50, 40, k);
    }
    setCam(pos, look, fov);
    return { focus: V(-14, 0, -3) };
  },

  bump(lt, d, ev) {
    const stop = ev('bumpStop'), wall = ev('wall');
    const p = ease(lt / stop), x = lerp(-13, -3.47, p);
    const jolt = lt > stop ? 0.02 * Math.exp(-(lt - stop) * 8) * Math.sin((lt - stop) * 30) : 0;
    placeCar(car, x, -2, -Math.PI / 2, x, 0, jolt);
    homeBump.visible = true;
    const g = lt > wall ? backOut((lt - wall) / 0.4) : 0;
    homeBump.scale.y = lerp(1, 5.5, g);
    puff(V(0.6, 0, -2.4), lt - wall - 0.3, { n: 10, color: '#d8d2c6', spread: 1.2, size: 0.7, life: 0.7 });
    driverLook(V(0, 0.4, -2));
    if (lt > wall + 0.3) seated.userData.head.rotation.x = -0.25 * smooth(wall + 0.3, wall + 0.6, lt);
    const k = inOut((lt - wall) / 0.5);
    setCam(vlerp(V(2.6, 0.28, -4.0), V(3.6, 1.15, -5.0), k), vlerp(V(-1.6, 0.3, -1.7), V(-1.2, 0.55, -1.8), k), 48);
    return { focus: V(-2, 0, -2) };
  },

  pothole(lt, d, ev) {
    const tB = ev('but'), p1 = ev('pot1'), p2 = ev('pot2'), tK = ev('kerb');
    const v = 9, R4 = 4, arc = Math.PI * R4 / 2;
    const L1 = Math.max(4, v * 0.85 * tB - arc);
    const x0 = SIDE_X - R4 - L1;
    // speed: constant, then a hard stop at the kerb
    const sAt = t => (t < tK ? v * t : v * tK + v * 0.12 * (1 - Math.exp(-(t - tK) / 0.12)));
    const pathAt = s => {
      if (s < L1) return { x: x0 + s, z: -2, yaw: -Math.PI / 2 };
      if (s < L1 + arc) { const ph = (s - L1) / R4; return { x: SIDE_X - R4 + R4 * Math.sin(ph), z: -2 - R4 + R4 * Math.cos(ph), yaw: ph - Math.PI / 2 }; }
      return { x: SIDE_X, z: -2 - R4 - (s - L1 - arc), yaw: 0 };
    };
    const s = sAt(lt), P = pathAt(s);
    // steer into the kerb just before the crack
    const steer = smooth(tK - 0.9, tK, lt);
    P.x -= 2.6 * steer; P.yaw += 0.22 * Math.sin(Math.PI * steer);
    // dips over the potholes
    const dip = t => { const a = lt - t; return a > 0 && a < 0.35 ? -0.05 * Math.sin(Math.PI * a / 0.35) : 0; };
    const kj = lt > tK ? 0.03 * Math.exp(-(lt - tK) * 7) * Math.sin((lt - tK) * 40) : 0;
    placeCar(car, P.x, P.z, P.yaw, s, dip(p1) + dip(p2), kj, 0);
    for (const w of car.userData.front) w.rotation.y = 0.3 * Math.sin(Math.PI * steer);
    car.updateMatrixWorld(true);
    // pothole decals sit where the car is at each scrape
    [p1, p2].forEach((t, i) => {
      const Q = pathAt(sAt(t)); potholes[i].visible = true; potholes[i].position.set(Q.x + (i ? 0.3 : -0.25), 0.003, Q.z - 0.4);
    });
    for (const [t, seed] of [[p1, 3], [p2, 5]]) {
      for (const sx of [-0.5, 0.5]) burst(local(car, sx, 0.05, 0.4), lt - t, V(0, 0.2, 1).applyQuaternion(car.quaternion), { n: 9, size: 0.05, speed: 4, life: 0.45, seed: seed + sx });
    }
    // the kerb strike: debris from the left endplate
    const tip = local(car, -0.95, 0.2, -2.75);
    burst(tip, lt - tK, V(-0.6, 0.8, -0.3), { n: 12, colors: ['#c00d06', '#17181b', '#c00d06'], size: 0.09, speed: 2.4, life: 0.9, glowing: false, seed: 11 });
    burst(tip, lt - tK, V(-0.4, 0.6, -0.5), { n: 8, size: 0.05, speed: 3.5, life: 0.4, seed: 13 });
    puff(V(tip.x, 0, tip.z), lt - tK, { n: 6, color: '#d8d2c6', spread: 0.8, size: 0.45, life: 0.6 });
    if (lt > tK) driverLook(tip, smooth(tK, tK + 0.3, lt));
    let pos, look, fov = 50;
    if (lt < tB) {
      pos = V(119, 22, 7.5); look = V(131, 0, -4.5); fov = 52;
    } else if (lt < tK - 0.55) {
      pos = V(P.x + 3.0, 0.32, P.z - 1.4); look = V(P.x, 0.12, P.z - 0.4); fov = 50;
    } else {
      const C = pathAt(sAt(tK)); C.x -= 2.6;
      pos = V(C.x - 2.9, 0.55, C.z - 4.6); look = V(C.x - 0.8, 0.2, C.z - 2.4); fov = 46;
    }
    setCam(pos, look, fov);
    return { focus: V(P.x, 0, P.z) };
  },

  cost(lt, d, ev) {
    seated.visible = false;
    placeCar(famCar, 1.95, 59.6, -0.25);
    placeCar(wingProp, -1.9, 61.0, 0.2);
    setClip(true, 61.0 - 2.32);
    owner.visible = true; owner.position.set(0.0, 0, 60.6);
    const a0 = ev('coinA0'), a1 = ev('coinA1'), b0 = ev('coinB0'), b1 = ev('coinB1');
    const nA = Math.floor(18 * clamp((lt - a0) / (a1 - a0))), nB = Math.floor(46 * clamp((lt - b0) / (b1 - b0)));
    coinMesh.visible = true;
    let i = 0;
    const stack = (x, n, t0, t1, N) => {
      for (let k = 0; k < n && i < COINS; k++, i++) {
        const tk = t0 + (t1 - t0) * (k + 1) / N;
        const fall = Math.max(0, 0.6 * (1 - (lt - tk) / 0.08));
        _m.compose(V(x + (hash(k + x) - 0.5) * 0.04, 0.031 + k * 0.064 + fall, 57.8), _q.identity(), _s);
        coinMesh.setMatrixAt(i, _m);
      }
    };
    stack(0.6, nA, a0, a1, 18); stack(-0.6, nB, b0, b1, 46);
    coinMesh.count = i; coinMesh.instanceMatrix.needsUpdate = true;
    const u = owner.userData;
    const lookAt = lt < b1 - 0.4 ? V(0.6, 0.6 + nA * 0.064, 57.8) : V(-0.6, 0.6 + nB * 0.064, 57.8);
    owner.rotation.y = 0;
    u.head.rotation.y = clamp(faceYaw(owner.position, lookAt), -1, 1) * 0.6;
    u.head.rotation.x = -0.35 * smooth(b0, b1, lt);
    if (lt > b1) { const f = smooth(b1, b1 + 0.25, lt); u.armR.rotation.x = -2.5 * f; u.armR.rotation.z = 0.35 * f; u.armL.rotation.x = -2.5 * f; u.armL.rotation.z = -0.35 * f; }
    const k = ease(lt / (d + 0.3));
    setCam(V(0, lerp(1.6, 2.0, k), lerp(49.2, 50.0, k)), V(0, lerp(1.15, 1.6, k), 58.6), 55);
    return { focus: V(0, 0, 58.5) };
  },

  traffic(lt, d, ev) {
    const tA = ev('air'), tJ = ev('jam'), tO = ev('overheat');
    const sp = seated.userData;
    if (lt >= tA && lt < tJ) {
      // flashback: open road, air pours over and into the car
      const x = 158 + 24 * (lt - tA);
      placeCar(car, x, -2, -Math.PI / 2, x);
      streakMesh.visible = true;
      for (let i = 0; i < STREAKS; i++) {
        const P = streakPaths[i];
        const ph = (lt * 2.2 + hash(i)) % 1;
        const z = lerp(-5.5, P.end, ph);
        let px = P.x, py = P.y;
        if (P.toX !== undefined) { const q = smooth(-3.5, P.end, z); px = lerp(P.x, P.toX, q); py = lerp(P.y, P.toY, q); }
        const len = 0.9;
        _m.compose(V(px, py, z), _q.identity(), V(2.2, 2.2, P.toX !== undefined && z > P.end - 0.2 ? 0.01 : len));
        streakMesh.setMatrixAt(i, _m);
      }
      streakMesh.instanceMatrix.needsUpdate = true;
      const kf = ease((lt - tA) / Math.max(0.4, tJ - tA));
      setCam(V(x + lerp(7.6, 6.6, kf), lerp(2.6, 2.1, kf), lerp(-10.6, -9.6, kf)), V(x + 0.3, 0.5, -2), 54);
      return { focus: V(x, 0, -2) };
    }
    showJam(lt, 1);
    placeCar(car, JAM_X, -2, -Math.PI / 2);
    car.updateMatrixWorld(true);
    if (lt < tA) {
      setCam(V(JAM_X - 17, 8.5, -3.2), V(JAM_X + 6, 0, -1), 50);
      driverLook(V(JAM_X + 20, 1, -2));
      return { focus: V(JAM_X + 3, 0, 0) };
    }
    // jam close-up: no air, it cooks
    const heat = smooth(tJ, tO, lt);
    glowMat.opacity = 0.35 + 0.6 * heat;
    const src = [V(0.5, 0.78, -0.3), V(-0.5, 0.78, -0.3), V(0, 1.05, 0.9), V(0.45, 0.6, -0.7), V(-0.45, 0.6, -0.7)];
    steam(lt - tJ, src, lerp(6, 18, heat), lerp(0.35, 0.9, heat));
    puff(local(car, 0, 1.0, 0.2), lt - tO - 0.1, { n: 12, color: '#e9e9e9', spread: 1.6, size: 0.9, rise: 1.4, life: 0.9 });
    sp.armR.rotation.x = -2.3; sp.armR.rotation.z = 0.35 + 0.35 * Math.sin(lt * 20);
    sp.head.rotation.x = 0.15;
    const k = ease((lt - tJ) / (d - tJ));
    setCam(vlerp(V(JAM_X + 3.4, 1.7, -6.9), V(JAM_X + 2.6, 1.5, -5.9), k), V(JAM_X + 0.1, 0.78, -2.0), 46);
    return { focus: V(JAM_X, 0, -2) };
  },

  cyclist(lt, d, ev) {
    showJam(lt + 5, 1);
    placeCar(car, JAM_X, -2, -Math.PI / 2);
    car.updateMatrixWorld(true);
    glowMat.opacity = 0.7;
    steam(lt + 3, [V(0.5, 0.78, -0.3), V(-0.5, 0.78, -0.3), V(0, 1.05, 0.9)], 7, 0.55);
    const tb = ev('bell');
    const cx = lerp(JAM_X - 6.5, JAM_X + 7, lt / d);
    bike.visible = true; bike.position.set(cx, 0, -3.7); bike.rotation.set(0, -Math.PI / 2, 0);
    for (const w of bikeWheels) w.rotation.x = -cx / 0.34;
    cyclist.visible = true;
    if (cyclist.parent !== bike) bike.add(cyclist);
    cyclist.position.set(0, 0.36, 0.12);
    cyclist.rotation.set(0, Math.PI, 0);
    const u = cyclist.userData, ph = lt * 9;
    u.clip = 'drive'; u.clipT = 0.3;
    u.legL.rotation.x = 0.35 * Math.sin(ph); u.legR.rotation.x = -0.35 * Math.sin(ph);
    // looks back at the driver and waves after passing
    if (lt > tb + 0.45) {
      const f = smooth(tb + 0.45, tb + 0.7, lt);
      u.head.rotation.y = -1.1 * f;
      u.armL.rotation.z = -2.3 * f + 0.25 * Math.sin(lt * 14) * f;
    }
    driverLook(V(cx, 1.2, -3.7));
    setCam(V(JAM_X - 7.6, 1.7, -5.6), V(JAM_X + 1.2, 0.7, -2.6), 50);
    return { focus: V(JAM_X, 0, -2.5) };
  },

  rain(lt, d, ev) {
    scene.background = new THREE.Color(PAL.rainSky);
    scene.fog = new THREE.Fog(PAL.rainSky, 14, 80);
    hemi.intensity = 1.0; sun.intensity = 0.9; sun.color.set('#dfe6ee');
    const tH = ev('hot'), tC = ev('cold'), tP = ev('puck');
    const v = 13, X0 = -34;
    let x, z = RZ - 2, yaw = -Math.PI / 2, dist;
    if (lt < tP) { x = X0 + v * lt; dist = x; }
    else {
      const T = d - tP + 0.4, q = (lt - tP) / T;
      x = X0 + v * tP + (v * T / 3) * ease(q);
      z = RZ - 2 + 1.6 * ease(q);
      yaw = -Math.PI / 2 + 4.2 * ease(q);
      dist = X0 + v * tP;
    }
    placeCar(car, x, z, yaw, dist);
    car.updateMatrixWorld(true);
    // tyres: warm glow on "hot", then cold blue
    const hot = smooth(tH + 0.2, tH + 0.7, lt) * (1 - smooth(tC, tC + 0.35, lt));
    const cold = smooth(tC, tC + 0.35, lt);
    if (hot > 0.01) { F1_MAT.rubber.emissive.set('#ff5a14'); F1_MAT.rubber.emissiveIntensity = 0.9 * hot; }
    else if (cold > 0.01) { F1_MAT.rubber.emissive.set('#6fb2ff'); F1_MAT.rubber.emissiveIntensity = 0.45 * cold; }
    sun.intensity = 0.9;
    if (lt > tP) {
      const age = lt - tP;
      for (let k = 0; k < 6; k++) {
        const a = age - k * 0.12;
        if (a > 0) for (const wz of [-1.8, 1.7]) puff(local(car, 0.8 * (k % 2 ? 1 : -1), 0.05, wz), a, { n: 3, color: '#c9d2dc', spread: 0.6, size: 0.35, rise: 0.3, life: 0.5 });
      }
      seated.userData.armL.rotation.z = -2.6; seated.userData.armR.rotation.z = 2.6;
    }
    let pos, look, fov = 50;
    if (lt < tH) { pos = V(x - 7, 2.2, RZ - 5.0); look = V(x + 1.5, 0.5, RZ - 2); }
    else if (lt < tP) {
      const k = smooth(tC, tP, lt);
      pos = V(x - lerp(0.9, 0.4, k), lerp(0.55, 1.1, k), lerp(RZ - 4.9, RZ - 5.3, k)); look = V(x - lerp(1.7, 0.6, k), 0.4, RZ - 2.8); fov = 46;
    } else {
      const xp = X0 + v * tP;
      pos = V(xp + 3, 7.0, RZ - 4.8); look = V(xp + 5.5, 0.3, RZ - 1.2); fov = 50;
    }
    setCam(pos, look, fov);
    rainMesh.visible = true; rainAt(camera.position.clone().add(V(0, 0, 0)).lerp(V(x, 0, z), 0.5), lt);
    return { focus: V(x, 0, z), sunPos: V(x - 10, 25, RZ + 12) };
  },

  mate(lt, d, ev) {
    const tS = ev('seat'), tW = ev('walk'), MX = -60;
    let x;
    if (lt < tW) x = lerp(MX - 18, MX, ease(lt / Math.max(0.6, tS - 0.15)));
    else x = MX + 5 * Math.pow(lt - tW, 2) + 0.5 * (lt - tW);
    placeCar(car, x, -2.9, -Math.PI / 2, x);
    car.updateMatrixWorld(true);
    mate.visible = true;
    const u = mate.userData;
    const cockpit = local(car, 0, 0.8, COCKPIT.z);
    if (lt < tS) {
      mate.position.set(MX + 0.4, 0.12, -5.25);
      mate.rotation.y = faceYaw(mate.position, V(MX - 8, 0, -2.9)) * 0.6;
      u.armR.rotation.z = 2.5 + 0.35 * Math.sin(lt * 14);
      driverLook(V(MX + 0.4, 1.5, -5.25));
      setCam(V(MX + 6.3, 1.65, -7.7), V(MX - 0.4, 0.85, -3.6), 50);
    } else if (lt < tW) {
      mate.position.set(MX + 0.45, 0.12, -4.75);
      mate.rotation.y = Math.PI;                        // faces the car
      mate.rotation.y = faceYaw(mate.position, cockpit);
      mate.rotation.x = 0;
      u.head.rotation.x = 0.45;
      const f = smooth(tS + 0.25, tS + 0.5, lt);
      u.armL.rotation.z = -0.9 * f; u.armR.rotation.z = 0.9 * f; u.armL.rotation.x = -0.5 * f; u.armR.rotation.x = -0.5 * f;
      seated.userData.head.rotation.y = -0.9; seated.userData.head.rotation.x = -0.2;
      const kf = ease((lt - tS) / Math.max(0.4, tW - tS));
      setCam(V(MX + lerp(6.6, 6.0, kf), lerp(5.2, 4.8, kf), lerp(-13.4, -12.6, kf)), V(MX + 0.25, 0.55, -3.5), 50);
    } else {
      const wt = lt - tW;
      mate.position.set(MX + 0.45 + 0.9 * wt, 0.12, -5.3);
      mate.rotation.y = Math.PI / 2;
      walk(mate, wt * 7, 0.45);
      u.head.rotation.x = 0.4;
      setCam(V(MX + 4.5 + 0.5 * wt, 2.2, 6.3), V(MX + 2 + 0.7 * wt, 0.8, -4.3), 50);
    }
    return { focus: V(MX + 1, 0, -3.5) };
  },

  shop(lt, d, ev) {
    const tD = ev('drive');
    if (lt < tD) {
      placeCar(car, SHOP_X, -2.9, -Math.PI / 2);
      seated.visible = false;
      owner.visible = true;
      owner.position.set(SHOP_X - 4.1, 0.0, -2.9);
      owner.rotation.y = 0.75;
      const u = owner.userData;
      const shrug = smooth(tD * 0.55, tD * 0.55 + 0.25, lt);
      u.armL.rotation.x = -0.75 * (1 - shrug); u.armR.rotation.x = -0.75 * (1 - shrug);
      u.armL.rotation.z = -0.7 * shrug; u.armR.rotation.z = 0.7 * shrug;
      u.head.rotation.z = 0.25 * Math.sin(lt * 5) * (1 - shrug);
      u.head.rotation.x = 0.3;
      owner.updateMatrixWorld(true);
      const drop = lt - (tD * 0.55 + 0.1);
      bags.forEach((b, i) => {
        b.visible = true;
        const held = owner.localToWorld(V([-0.26, 0.26, 0][i], 0.5, 0.34 + (i === 2 ? 0.05 : 0)));
        const ground = V(held.x + [0.05, -0.1, 0.25][i], 0, held.z + [-0.25, 0.25, 0.05][i]);
        if (drop <= 0) { b.position.copy(held); b.rotation.set(0, 0, 0); }
        else { const q = clamp(drop / 0.3); b.position.copy(vlerp(held, ground, q)); b.position.y = Math.max(0, held.y * (1 - q * q)); b.rotation.z = (i - 1) * 0.6 * q; }
      });
      setCam(vlerp(V(SHOP_X - 7.6, 2.7, 6.6), V(SHOP_X - 7.0, 2.5, 5.9), ease(lt / Math.max(0.5, tD))), V(SHOP_X - 0.6, 0.65, -2.9), 54);
      return { focus: V(SHOP_X - 2, 0, -3) };
    }
    // drive-through: the window is way up there
    const xs = DT_X - 0.47;
    const x = lerp(xs - 9, xs, ease((lt - tD) / 0.5));
    placeCar(car, x, -3.3, -Math.PI / 2, x);
    worker.visible = true;
    worker.position.set(DT_X, 0.5, DT_FACE - 0.3);
    worker.rotation.y = 0;
    const wu = worker.userData;
    wu.clip = 'holding-right'; wu.clipT = 0.3;
    wu.armL.rotation.x = -0.9; wu.head.rotation.x = 0.25;
    applyPose(worker);
    worker.updateMatrixWorld(true);
    const bag = bags[0]; bag.visible = true;
    bag.position.copy(wu.bones['arm-right'].localToWorld(V(-0.02, -0.12, 0.08))).add(V(0, -0.18, 0)); bag.rotation.set(0, 0, 0);
    const reach = smooth(tD + 0.75, tD + 1.05, lt);
    seated.userData.armL.rotation.z = -2.75 * reach + 0.08 * Math.sin(lt * 12) * reach;
    seated.userData.head.rotation.x = -0.45 * reach;
    seated.userData.head.rotation.y = -0.3 * reach;
    setCam(V(DT_X + 3.2, 0.65, 3.6), V(DT_X - 0.3, 1.2, -3.9), 50);
    return { focus: V(DT_X, 0, -3.5) };
  },

  neighbour(lt, d, ev) {
    placeCar(car, -3.47, -2, -Math.PI / 2);
    homeBump.visible = true;
    const tf = ev('nbFront'), tr = ev('nbRear');
    const v = 2.3 / (tr - tf);
    const hx = 1.15 + (tf - lt) * v;
    const hf = bumpH(hx - 1.15), hr = bumpH(hx + 1.15);
    placeCar(nbCar, hx, 2.0, Math.PI / 2, -hx, (hf + hr) / 2, Math.atan2(hf - hr, 2.3));
    dog.position.y = 1.06 + 0.03 * Math.abs(Math.sin(lt * 9));
    dog.rotation.z = 0.15 * Math.sin(lt * 6);
    driverLook(V(hx, 1, 2));
    car.updateMatrixWorld(true);
    setCam(V(7.6, 1.9, -4.9), V(-1.4, 0.7, 0.4), 50);
    return { focus: V(0, 0, 0) };
  },

  outro(lt, d, ev) {
    placeCar(car, -14, -2, -Math.PI / 2);
    seated.visible = false;
    homeBump.visible = true;
    owner.visible = true;
    owner.position.set(-14.6, 0, -4.05);
    const a = lerp(-0.75, -0.3, ease(lt / (d + 0.4)));
    const C = V(-14, 0.65, -2.4), Rr = 6.4;
    const pos = V(C.x + Math.sin(a) * Rr, 1.75, C.z - Math.cos(a) * Rr);
    owner.rotation.y = faceYaw(owner.position, pos);
    const u = owner.userData, f = smooth(0.3, 0.6, lt);
    u.armL.rotation.z = -0.8 * f; u.armR.rotation.z = 0.8 * f; u.armL.rotation.x = -0.6 * f; u.armR.rotation.x = -0.6 * f;
    u.head.rotation.z = 0.2 * f;
    if (lt > ev('outroWide')) {
      const q = lt - ev('outroWide');
      const camW = vlerp(V(-7.4, 2.7, 6.6), V(-6.0, 3.3, 8.6), ease(q / Math.max(0.6, d - ev('outroWide'))));
      owner.rotation.y = faceYaw(owner.position, camW);
      setCam(camW, V(-13.7, 0.75, -2.7), 50);
      return { focus: V(-14, 0, -3) };
    }
    setCam(pos, C, 48);
    return { focus: V(-14, 0, -3) };
  },
};

// ------------------------------------------------------------ timeline
let T = null, scenes = [];
window.setup = (timings) => {
  T = timings; E = T.events;
  scenes = T.scenes.map(sc => ({ ...sc }));
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  console.log('GL renderer:', dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return scenes.length;
};

window.renderFrame = (i) => {
  const t = i / T.fps;
  TT = t;
  let k = scenes.findIndex(s => t < s.end);
  if (k < 0) k = scenes.length - 1;
  const sc = scenes[k];
  const lt = t - sc.start, d = sc.end - sc.start;
  const ev = name => E[name] - sc.start;
  resetWorld();
  const res = SCENES[sc.id](lt, d, ev);
  for (const p of people) if (p.visible) applyPose(p);
  if (seated.visible) applySeated(seated);
  const f = res.focus;
  sun.target.position.copy(f);
  if (res.sunPos) sun.position.copy(res.sunPos); else sun.position.set(f.x - 12, f.y + 20, f.z - 9);
  renderer.render(scene, camera);
  return glCanvas.toDataURL('image/jpeg', 0.93);
};

window.ready = true;
