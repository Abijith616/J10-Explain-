// Overdrive Theory: "What if every car on Earth was a Land Rover Defender?"
// Stylised low-poly 3D scenes, rendered deterministically frame by frame.
// Layout is authored at 720x1280 and rendered at 1.5x = 1080x1920.
import * as THREE from 'three';

const W = 720, H = 1280, PR = 1.5;
const PAL = {
  char: '#23262b', off: '#efe9df', orange: '#d9622b', sky: '#8ec5f0',
  grass: '#7cc35a', road: '#3b3e46', pave: '#bdb9b0', skin: '#e2b48c',
};
const FONT = '"Montserrat","Liberation Sans",Arial,sans-serif';
const DEF_BODY = '#6e7652', DEF_ROOF = '#efe9df', DARK = '#1d1f22';

// Event timing shared with audio.py (keep in sync)
export const WAVE = { t0: 0.9, t1: 2.6 };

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

// ------------------------------------------------------------ renderer
const glCanvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const out = document.getElementById('out');
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 900);
const hemi = new THREE.HemisphereLight('#e6f2ff', '#6b7a55', 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const mats = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, flatShading: true, ...o }));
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

function textTexture(lines, w, h, bg, fg, size) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = fg; x.font = `800 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.1));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------ models
function wheel(p, r, w, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const tyre = mesh(spin, new THREE.CylinderGeometry(r, r, w, 20), M('#1b1c1f', { roughness: 0.95 }));
  tyre.rotation.z = Math.PI / 2;
  const rim = mesh(spin, new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.012, 14), M('#7c838c', { metalness: 0.3, roughness: 0.45 }));
  rim.rotation.z = Math.PI / 2;
  box(spin, w + 0.02, r * 0.16, r * 1.0, '#2f343b', 0, 0, 0);
  box(spin, w + 0.02, r * 1.0, r * 0.16, '#2f343b', 0, 0, 0);
  g.userData = { spin, r };
  return g;
}

// Current-generation Defender 110, stylised: boxy body, light roof, dark rear
// side panel, round lamps, side-hinged spare wheel. Front faces -z.
function makeDefender() {
  const g = new THREE.Group();
  const b = new THREE.Group(); g.add(b);
  const glass = '#33434f';
  box(b, 2.0, 0.84, 4.6, DEF_BODY, 0, 0.8, 0);                       // body
  box(b, 2.05, 0.24, 4.66, DARK, 0, 0.42, 0);                        // cladding / bumpers
  box(b, 1.96, 0.06, 1.3, DEF_BODY, 0, 1.24, -1.62);                 // bonnet
  box(b, 1.9, 0.62, 3.32, glass, 0, 1.52, 0.6, { roughness: 0.3 });  // glasshouse
  box(b, 1.98, 0.1, 3.42, DEF_ROOF, 0, 1.88, 0.6);                   // roof
  for (const s of [-1, 1]) {
    box(b, 0.1, 0.62, 0.12, DEF_BODY, s * 0.93, 1.52, -1.02);          // A pillar
    box(b, 0.08, 0.62, 0.12, DEF_BODY, s * 0.955, 1.52, 0.28);         // B pillar
    box(b, 0.07, 0.62, 1.0, DARK, s * 0.955, 1.52, 1.78);              // rear side panel
    box(b, 0.12, 0.2, 1.1, DARK, s * 1.03, 0.95, -1.5);                // arches
    box(b, 0.12, 0.2, 1.1, DARK, s * 1.03, 0.95, 1.5);
    box(b, 0.18, 0.15, 0.24, DARK, s * 1.08, 1.36, -0.95);             // mirror
    const lamp = mesh(b, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), M('#fff7d6', { emissive: '#fff2b0', emissiveIntensity: 0.6 }), s * 0.7, 0.98, -2.31);
    lamp.rotation.x = Math.PI / 2;
    box(b, 0.14, 0.42, 0.05, '#d8322a', s * 0.86, 1.0, 2.31, { emissive: '#b0201a', emissiveIntensity: 0.4 });
  }
  box(b, 1.0, 0.24, 0.05, DARK, 0, 0.98, -2.31);                     // grille
  box(b, 1.86, 0.06, 0.1, DEF_BODY, 0, 1.22, -1.0);                  // scuttle
  box(b, 1.5, 0.5, 0.05, glass, 0, 1.5, 2.28);                       // rear glass
  const spare = wheel(b, 0.38, 0.26, 0, 1.02, 2.47);                 // spare wheel
  spare.rotation.y = Math.PI / 2;
  mesh(b, new THREE.CylinderGeometry(0.3, 0.3, 0.06, 14), M(DARK), 0, 1.02, 2.61).rotation.x = Math.PI / 2;
  const wheels = [[-0.88, -1.5], [0.88, -1.5], [-0.88, 1.5], [0.88, 1.5]].map(([x, z]) => wheel(g, 0.4, 0.3, x, 0.4, z));
  g.userData = { body: b, wheels };
  g.rotation.order = 'YXZ';
  return g;
}

function makeHatch(color, roof = null) {
  const g = new THREE.Group();
  const b = new THREE.Group(); g.add(b);
  const glass = '#4f6f88';
  box(b, 1.74, 0.56, 3.7, color, 0, 0.55, 0);
  box(b, 1.5, 0.5, 1.9, glass, 0, 1.08, 0.5, { roughness: 0.3 });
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
  return g;
}

function makePerson(shirt, pants, hair) {
  const g = new THREE.Group();
  const limb = (x, y) => { const l = new THREE.Group(); l.position.set(x, y, 0); g.add(l); return l; };
  const legL = limb(-0.11, 0.8), legR = limb(0.11, 0.8);
  for (const l of [legL, legR]) { box(l, 0.17, 0.8, 0.19, pants, 0, -0.4, 0); box(l, 0.18, 0.1, 0.25, '#2a2a2a', 0, -0.75, 0.03); }
  box(g, 0.5, 0.62, 0.28, shirt, 0, 1.11, 0);
  const armL = limb(-0.33, 1.38), armR = limb(0.33, 1.38);
  for (const a of [armL, armR]) { box(a, 0.13, 0.6, 0.15, shirt, 0, -0.3, 0); box(a, 0.12, 0.12, 0.13, PAL.skin, 0, -0.64, 0); }
  box(g, 0.34, 0.36, 0.32, PAL.skin, 0, 1.62, 0);
  box(g, 0.36, 0.1, 0.34, hair, 0, 1.84, 0);
  for (const s of [-1, 1]) box(g, 0.05, 0.06, 0.02, '#1a1a1a', s * 0.08, 1.65, 0.165);
  g.userData = { legL, legR, armL, armR };
  return g;
}

function makeHouse(wall, R) {
  const g = new THREE.Group();
  box(g, 7, 5, 6, wall, 0, 2.5, 0);
  const s = new THREE.Shape(); s.moveTo(-3.4, 0); s.lineTo(3.4, 0); s.lineTo(0, 2.4); s.lineTo(-3.4, 0);
  const rg = new THREE.ExtrudeGeometry(s, { depth: 7.6, bevelEnabled: false });
  rg.rotateY(Math.PI / 2); rg.translate(-3.8, 5, 0);
  mesh(g, rg, M(R() > 0.5 ? '#b5533c' : '#a4483a'));
  for (const [x, y] of [[-2, 1.6], [2, 1.6], [-2, 3.6], [2, 3.6], [0, 3.6]]) {
    box(g, 1.2, 1.1, 0.1, '#a9d6f5', x, y, 3.02, { roughness: 0.3 });
    box(g, 1.36, 0.1, 0.16, '#f4f1ea', x, y - 0.6, 3.04);
  }
  box(g, 1, 2, 0.1, R() > 0.5 ? '#6b3b26' : '#2f5d7c', 0, 1, 3.02);
  box(g, 0.5, 1.2, 0.5, '#8a5a44', 2.2, 5.6, -1);
  return g;
}

function makeTree(p, x, z, R, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  box(g, 0.25, 1.6, 0.25, '#7a5236', 0, 0.8, 0);
  const s = 1 + R() * 0.5;
  const c = mesh(g, new THREE.IcosahedronGeometry(1.1 * s, 0), M(R() > 0.5 ? '#4f9a45' : '#5aa84a'), 0, 2.2 + s * 0.6, 0);
  c.rotation.y = R() * 3;
  p.add(g);
  return g;
}

// A morph slot: a small car that pops into a Defender (and back).
function makeSlot(color, roof) {
  const g = new THREE.Group();
  const h = makeHatch(color, roof), d = makeDefender();
  g.add(h, d);
  g.userData = { h, d, m: 0 };
  scene.add(g);
  return g;
}
function swapScale(from, to, m) {
  if (m <= 0) { from.visible = true; from.scale.set(1, 1, 1); to.visible = false; return; }
  if (m >= 1) { from.visible = false; to.visible = true; to.scale.set(1, 1, 1); return; }
  if (m < 0.4) {
    const k = m / 0.4;
    from.visible = true; to.visible = false;
    from.scale.set(1 + 0.18 * k, 1 - 0.8 * k, 1 + 0.12 * k);
  } else {
    const k = (m - 0.4) / 0.6;
    from.visible = false; to.visible = true;
    const s = lerp(0.35, 1, backOut(k));
    to.scale.set(s, lerp(0.15, 1, backOut(k)), s);
  }
}
// m: 0 = small car, 1 = Defender. reverse=true animates Defender -> small car.
function setMorph(slot, m, reverse = false) {
  const { h, d } = slot.userData;
  slot.userData.m = m;
  if (reverse) swapScale(d, h, m); else swapScale(h, d, m);
}

// ------------------------------------------------------------ poof / splash particles
const PUFFN = 180;
const puffs = [];
for (let i = 0; i < PUFFN; i++) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({ color: '#f5f5f5', transparent: true, opacity: 0.8, flatShading: true, depthWrite: false }));
  m.visible = false; scene.add(m); puffs.push(m);
}
let puffI = 0;
function poof(pos, age, { n = 8, color = '#f7f4ee', spread = 1.6, size = 1, rise = 0.6, life = 0.55 } = {}) {
  if (age < 0 || age > life) return;
  const k = age / life;
  for (let j = 0; j < n && puffI < PUFFN; j++) {
    const m = puffs[puffI++];
    const a = (j / n) * Math.PI * 2 + pos.x * 0.37;
    const r = spread * ease(k);
    m.visible = true;
    m.material.color.set(color);
    m.position.set(pos.x + Math.cos(a) * r, pos.y + 0.4 + rise * k + Math.sin(j * 2.3) * 0.2, pos.z + Math.sin(a) * r);
    m.scale.setScalar(size * lerp(0.8, 1.9, k));
    m.material.opacity = 0.85 * (1 - k);
  }
}
function splash(pos, age) {
  if (age < 0 || age > 0.7) return;
  const k = age / 0.7;
  for (let j = 0; j < 10 && puffI < PUFFN; j++) {
    const m = puffs[puffI++];
    const a = (j / 10) * Math.PI * 2;
    const v = 1.2 + (j % 3) * 0.5;
    m.visible = true;
    m.material.color.set(j % 2 ? '#5e4128' : '#7a5636');
    m.position.set(pos.x + Math.cos(a) * v * k * 1.2, pos.y + 0.2 + 3.2 * k - 4.5 * k * k, pos.z + Math.sin(a) * v * k);
    m.scale.setScalar(0.35 * (1 - 0.5 * k));
    m.material.opacity = 0.95 * (1 - k * k);
  }
}

// ------------------------------------------------------------ town: street, car park, houses
const R = rng(42);
const grass = mesh(scene, new THREE.PlaneGeometry(3000, 3000), M(PAL.grass), 0, -0.03, 0);
grass.rotation.x = -Math.PI / 2;

const STREET_Z = 13, LANE_S = 11, LANE_N = 15;   // lane S heads -x, lane N heads +x
const roadMat = new THREE.MeshStandardMaterial({ color: PAL.road, roughness: 0.92, flatShading: true });
{
  const road = mesh(scene, new THREE.PlaneGeometry(700, 8.4), roadMat, 0, 0, STREET_Z);
  road.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    box(scene, 700, 0.12, 2.4, PAL.pave, 0, 0.06, STREET_Z + s * 5.4);
    box(scene, 700, 0.14, 0.2, '#d9d5cc', 0, 0.07, STREET_Z + s * 4.25);
  }
  for (let x = -340; x < 340; x += 6) box(scene, 2.6, 0.012, 0.14, '#f2f2f2', x, 0.006, STREET_Z);
}
const walls = ['#e8dcc4', '#d9cdb4', '#f0e6d2', '#e3d3bb'];
for (let x = -330; x < 330; x += 10) {
  // north side, facing the street (-z)
  const hn = makeHouse(walls[Math.floor(R() * walls.length)], R);
  hn.position.set(x + (R() - 0.5), 0, STREET_Z + 11.6); hn.rotation.y = Math.PI; scene.add(hn);
  if (R() > 0.45) makeTree(scene, x - 5, STREET_Z + 7.6, R);
  // south side, except the car park and the petrol station
  if ((x > -18 && x < 18) || (x > 52 && x < 90)) continue;
  const hs = makeHouse(walls[Math.floor(R() * walls.length)], R);
  hs.position.set(x + (R() - 0.5), 0, STREET_Z - 11.6); scene.add(hs);
  if (R() > 0.45) makeTree(scene, x - 5, STREET_Z - 7.6, R);
}

// car park (south of the street). Bays are drawn for small cars.
const BAY_W = 2.3, BAY_D = 4.4, ROW_A = -4.6, ROW_B = 4.6;
const lineMat = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6, emissive: '#000000' });
{
  const lot = mesh(scene, new THREE.PlaneGeometry(24, 18), M('#4a4d55', { roughness: 0.95 }), 0, 0.004, 0);
  lot.rotation.x = -Math.PI / 2;
  for (const zc of [ROW_A, ROW_B]) {
    for (let i = 0; i <= 8; i++) mesh(scene, new THREE.BoxGeometry(0.1, 0.012, BAY_D), lineMat, -9.2 + i * BAY_W, 0.01, zc);
    mesh(scene, new THREE.BoxGeometry(8 * BAY_W + 0.1, 0.012, 0.1), lineMat, 0, 0.01, zc + Math.sign(zc) * BAY_D / 2);
  }
  for (let x = -11; x <= 11; x += 2.75) makeTree(scene, x, -9.6, R);
}
const bayX = i => -9.2 + BAY_W / 2 + i * BAY_W;

// ------------------------------------------------------------ cast
const HERO_BAY = 3, EMPTY_A = 7, EMPTY_B = 2;
const smallColors = ['#3f7fbf', '#c23b33', '#f2c14e', '#5a9e7a', '#7a6fb0', '#e07a3f', '#9aa4ad', '#efe9df', '#2f5d7c'];
// Car park slots: row A (nose -z) and row B (nose +z)
const lotSlots = [];
for (const [row, zc, rot] of [['A', ROW_A, 0], ['B', ROW_B, Math.PI]]) {
  for (let i = 0; i < 8; i++) {
    if ((row === 'A' && i === EMPTY_A) || (row === 'B' && i === EMPTY_B)) continue;
    const hero = row === 'A' && i === HERO_BAY;
    const s = hero ? makeSlot('#c8332b', '#f4f1ea') : makeSlot(smallColors[(i * 3 + (row === 'B' ? 4 : 0)) % smallColors.length]);
    s.userData.home = { x: bayX(i) + (hero ? 0 : (R() - 0.5) * 0.12), z: zc + (row === 'A' ? 0.15 : -0.15), rot };
    s.userData.hero = hero; s.userData.bay = [row, i];
    lotSlots.push(s);
  }
}
const hero = lotSlots.find(s => s.userData.hero);
// Street slots for the hook (the yellow one is "yours")
const streetSlots = [0, 1, 2, 3, 4].map(i => makeSlot(i === 2 ? '#f2c14e' : smallColors[(i * 2 + 1) % smallColors.length], i === 2 ? '#23262b' : null));
const yours = streetSlots[2];
// A pool of plain Defenders for the queue / traffic scenes
const fleet = Array.from({ length: 22 }, () => { const d = makeDefender(); scene.add(d); return d; });

// ------------------------------------------------------------ petrol station (south side, x ~ 70)
const PS = { x: 70, z: 4.5 };
const station = new THREE.Group(); scene.add(station);
const cashier = makePerson('#d9622b', '#333', '#3a2a1e');
const driver = makePerson('#3f8fd2', '#2d3a4f', '#4a3222');
{
  const fc = mesh(station, new THREE.PlaneGeometry(30, 14), M('#c9c4b8', { roughness: 0.9 }), PS.x, 0.008, PS.z);
  fc.rotation.x = -Math.PI / 2;
  box(station, 15, 0.5, 7, PAL.off, PS.x, 4.6, PS.z);                        // canopy
  box(station, 15.1, 0.22, 7.1, PAL.orange, PS.x, 4.3, PS.z);
  for (const dx of [-6, 6]) for (const dz of [-2.6, 2.6]) box(station, 0.3, 4.3, 0.3, '#d8d3c8', PS.x + dx, 2.15, PS.z + dz);
  for (const dx of [-4, 4]) {
    box(station, 2.4, 0.25, 1.0, '#d8d3c8', PS.x + dx, 0.12, PS.z);
    box(station, 0.8, 1.7, 0.55, PAL.off, PS.x + dx, 1.1, PS.z);
    box(station, 0.82, 0.3, 0.57, PAL.orange, PS.x + dx, 1.95, PS.z);
    box(station, 0.5, 0.3, 0.05, '#23262b', PS.x + dx, 1.35, PS.z + 0.29);
  }
  // shop / kiosk
  const kz = -3.4;
  box(station, 11, 3.6, 5, '#e8e1d0', PS.x, 1.8, kz);
  box(station, 11.2, 0.5, 5.2, PAL.orange, PS.x, 3.75, kz);
  box(station, 4.2, 1.6, 0.06, '#a9d6f5', PS.x - 2.6, 1.7, kz + 2.52, { roughness: 0.2 });
  box(station, 1.4, 2.3, 0.06, '#2b2e33', PS.x + 2.2, 1.15, kz + 2.52);
  const sign = mesh(station, new THREE.PlaneGeometry(5.5, 0.9), new THREE.MeshStandardMaterial({ map: textTexture(['FUEL & SNACKS'], 640, 104, '#d9622b', '#ffffff', 64) }), PS.x, 3.75, kz + 2.62);
  sign.castShadow = false;
  // price pylon (prices are a joke, not data)
  box(station, 0.3, 5, 0.3, '#d8d3c8', PS.x - 13, 2.5, 9.6);
  const board = mesh(station, new THREE.PlaneGeometry(2.4, 2.6), new THREE.MeshStandardMaterial({ map: textTexture(['FUEL', '££££', '£££££'], 256, 280, '#23262b', '#f2c14e', 64) }), PS.x - 13, 4.2, 9.77);
  board.castShadow = false;
  cashier.position.set(PS.x + 2.2, 0, kz + 2.95); station.add(cashier);
  driver.position.set(PS.x + 0.6, 0, PS.z + 1.3); driver.rotation.y = Math.PI; station.add(driver);
}

// ------------------------------------------------------------ countryside (far away, own terrain)
const C0 = V(0, 0, -700);
const country = new THREE.Group(); country.position.copy(C0); scene.add(country);
const hill = z => 5.2 * smooth(-16, -40, z);
const fieldH = (x, z) => hill(z) + (1 - Math.exp(-(x * x) / 30)) * (0.9 * Math.sin(x * 0.13 + z * 0.07) + 0.6 * Math.sin(z * 0.11 - x * 0.05) + 0.6);
const rutRoll = z => 0.05 * Math.sin(z * 1.7) + 0.03 * Math.sin(z * 3.3 + 1);
const rutBob = z => 0.05 * Math.abs(Math.sin(z * 1.3));
const PUDDLES = [-3.5, -11.5];
{
  const tg = new THREE.PlaneGeometry(160, 160, 80, 80); tg.rotateX(-Math.PI / 2);
  const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, fieldH(p.getX(i), p.getZ(i)));
  tg.computeVertexNormals();
  mesh(country, tg, M('#77b552'));
  const trk = new THREE.PlaneGeometry(3.6, 90, 6, 180); trk.rotateX(-Math.PI / 2); trk.translate(0, 0, -10);
  const q = trk.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), z = q.getZ(i);
    q.setY(i, hill(z) + 0.05 - (Math.abs(Math.abs(x) - 0.9) < 0.35 ? 0.04 : 0) + 0.02 * Math.sin(z * 2.1 + x * 3));
  }
  trk.computeVertexNormals();
  mesh(country, trk, M('#6b4a2e', { roughness: 1 }), 0, 0, 0);
  for (const pz of PUDDLES) {
    const pd = mesh(country, new THREE.CircleGeometry(1, 18), M('#5f7480', { roughness: 0.15, metalness: 0.2 }), 0.1, hill(pz) + 0.07, pz);
    pd.rotation.x = -Math.PI / 2; pd.scale.set(1.5, 1.0, 1); pd.receiveShadow = true; pd.castShadow = false;
  }
  for (let z = 14; z > -50; z -= 3) for (const s of [-1, 1]) {
    const x = s * 3.4;
    box(country, 0.14, 1.1, 0.14, '#8a6a48', x, fieldH(x, z) + 0.5, z);
    const rail = box(country, 0.06, 0.08, 3.0, '#a07d58', x, fieldH(x, z) + 0.85, z - 1.5);
    rail.rotation.x = Math.atan2(fieldH(x, z - 3) - fieldH(x, z), 3) * -1;
  }
  const CR = rng(5);
  for (let i = 0; i < 26; i++) {
    const s = CR() > 0.5 ? 1 : -1, x = s * (8 + CR() * 30), z = 12 - CR() * 70;
    makeTree(country, x, z, CR, fieldH(x, z) - 0.1);
  }
  for (let i = 0; i < 9; i++) {                                   // sheep
    const s = i % 2 ? 1 : -1, x = s * (5.5 + CR() * 9), z = 6 - CR() * 34;
    const sh = new THREE.Group(); sh.position.set(x, fieldH(x, z), z); sh.rotation.y = CR() * 6; country.add(sh);
    box(sh, 0.8, 0.6, 1.1, '#f3f1ea', 0, 0.65, 0);
    box(sh, 0.34, 0.34, 0.4, '#2a2a2a', 0, 0.85, -0.68);
    for (const [lx, lz] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) box(sh, 0.12, 0.4, 0.12, '#2a2a2a', lx, 0.2, lz);
  }
  for (const [x, z, r] of [[-60, -110, 34], [50, -120, 40], [0, -150, 46]]) {
    const hm = mesh(country, new THREE.IcosahedronGeometry(r, 1), M('#6aa84a'), x, -r * 0.55 + 6, z);
    hm.scale.y = 0.6;
  }
}
const farmCar = makeDefender(); country.add(farmCar);

// ------------------------------------------------------------ traffic jam props (street, x ~ -120)
const ramp = new THREE.Group(); scene.add(ramp);
const RAMP = { x: -118, len: 1.8, h: 0.5 };
{
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(RAMP.len, 0); s.lineTo(RAMP.len, RAMP.h); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false });
  g.translate(0, 0, -1.1);
  // ramp rises toward -x (the direction lane S travels)
  const m = mesh(ramp, g, M(PAL.orange)); m.rotation.y = Math.PI; m.position.set(RAMP.x, 0, LANE_S);
  for (let i = 0; i < 3; i++) {
    const st = box(ramp, 0.25, 0.02, 2.22, PAL.off, RAMP.x - 0.35 - i * 0.55, 0.08 + i * 0.15, LANE_S);
    st.rotation.z = -Math.atan2(RAMP.h, RAMP.len);
  }
}
const rampH = x => { const d = RAMP.x - x; return d > 0 && d < RAMP.len ? RAMP.h * d / RAMP.len : 0; };

// ------------------------------------------------------------ globe (far above)
const G0 = V(0, 1500, 0), GR = 6;
const globe = new THREE.Group(); globe.position.copy(G0); scene.add(globe);
const stars = (() => {
  const SR = rng(77), n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = SR() * 2 - 1, a = SR() * Math.PI * 2, r = 300;
    pos.set([Math.sqrt(1 - u * u) * Math.cos(a) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(a) * r], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false }));
  globe.add(p);
  return p;
})();
const landAt = v => Math.sin(v.x * 2.1 + 0.3) + Math.sin(v.y * 2.7 - 1.1) + Math.sin(v.z * 1.9 + v.x * 1.3) > 0.35;
const landPts = [];
{
  const g = new THREE.IcosahedronGeometry(GR, 5);
  const p = g.attributes.position, col = [];
  const cLand = new THREE.Color('#6fbf57'), cSea = new THREE.Color('#2f78c4'), cIce = new THREE.Color('#f2f4f6');
  for (let i = 0; i < p.count; i += 3) {
    const c = V(0, 0, 0);
    for (let j = 0; j < 3; j++) c.add(V(p.getX(i + j), p.getY(i + j), p.getZ(i + j)));
    c.divideScalar(3).normalize();
    const land = landAt(c);
    const cc = Math.abs(c.y) > 0.88 ? cIce : land ? cLand : cSea;
    for (let j = 0; j < 3; j++) col.push(cc.r, cc.g, cc.b);
    if (land && Math.abs(c.y) < 0.85) landPts.push(c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const earth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  globe.add(earth);
  // tiny Defenders everywhere on land
  const n = Math.min(900, landPts.length);
  const bodyG = new THREE.BoxGeometry(0.075, 0.07, 0.16); bodyG.translate(0, 0.04, 0);
  const roofG = new THREE.BoxGeometry(0.07, 0.025, 0.11); roofG.translate(0, 0.085, 0.01);
  const ib = new THREE.InstancedMesh(bodyG, M(DEF_BODY), n), ir = new THREE.InstancedMesh(roofG, M(DEF_ROOF), n);
  const d = new THREE.Object3D(), GRr = rng(3);
  for (let i = 0; i < n; i++) {
    const c = landPts[Math.floor(i * landPts.length / n)];
    d.position.copy(c).multiplyScalar(GR * 0.995);
    d.quaternion.setFromUnitVectors(V(0, 1, 0), c);
    d.rotateY(GRr() * Math.PI * 2);
    d.updateMatrix();
    ib.setMatrixAt(i, d.matrix); ir.setMatrixAt(i, d.matrix);
  }
  globe.add(ib, ir);
}

// ------------------------------------------------------------ per-frame helpers
function placeCar(car, x, z, rotY = 0, dist = null, y = 0) {
  car.position.set(x, y, z); car.rotation.set(0, rotY, 0);
  const dd = dist === null ? -z : dist;
  for (const w of car.userData.wheels || []) w.userData.spin.rotation.x = dd / w.userData.r;
}
function placeSlot(s, x, z, rotY, dist = null) {
  s.position.set(x, 0, z); s.rotation.set(0, rotY, 0);
  const dd = dist === null ? 0 : dist;
  for (const c of [s.userData.h, s.userData.d]) for (const w of c.userData.wheels) w.userData.spin.rotation.x = dd / w.userData.r;
}
function setCam(pos, look, fov = 50) {
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look);
}
function proj(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, z: p.z }; }
function wave(p, t, amt) {
  p.userData.armR.rotation.z = amt * (2.5 + 0.35 * Math.sin(t * 13));
}

function resetWorld() {
  scene.background = new THREE.Color(PAL.sky);
  scene.fog = new THREE.Fog(PAL.sky, 70, 260);
  hemi.intensity = 1.5; sun.intensity = 2.4;
  lineMat.color.set('#f4f4f0'); lineMat.emissive.set('#000000');
  for (const s of [...lotSlots, ...streetSlots]) { s.visible = false; setMorph(s, 0); }
  fleet.forEach(d => { d.visible = false; d.userData.body.position.set(0, 0, 0); d.userData.body.rotation.set(0, 0, 0); });
  puffs.forEach(p => { p.visible = false; }); puffI = 0;
  for (const p of [cashier, driver]) { p.userData.armR.rotation.z = 0; p.userData.armL.rotation.z = 0; }
  stars.visible = false;
}
function showLot(m = 1) {
  for (const s of lotSlots) { s.visible = true; const h = s.userData.home; placeSlot(s, h.x, h.z, h.rot); setMorph(s, m); }
}

// ------------------------------------------------------------ 2D overlay
function outlined(txt, x, y, size, { fill = '#fff', stroke = '#16181c', lw = 9, align = 'center', weight = 800 } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.strokeText(txt, x, y);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function wrap(txt, size, maxW) {
  ctx.font = `800 ${size}px ${FONT}`;
  const words = txt.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pill(txt, x, y, size, bg, fg = '#fff') {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(txt).width + size * 1.1, h = size * 1.7;
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.fillStyle = bg; rrect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 1);
}
function popPill(txt, x, y, size, bg, age, fg) {
  if (age < 0) return;
  ctx.save(); ctx.translate(x, y); const s = lerp(0.4, 1, backOut(age / 0.18)); ctx.scale(s, s);
  ctx.globalAlpha = clamp(age / 0.06); pill(txt, 0, 0, size, bg, fg); ctx.restore();
}
function header(txt, age, size = 60, y = 190) {
  const s = lerp(0.6, 1, backOut(age / 0.28));
  const lines = wrap(txt, size, 620);
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s); ctx.globalAlpha = clamp(age / 0.12);
  lines.forEach((l, i) => outlined(l, 0, (i - (lines.length - 1) / 2) * size * 1.12, size));
  ctx.restore();
  return y + lines.length * size * 0.56;
}
function wordmark() {
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = PAL.orange; ctx.fillRect(34, 56, 10, 26);
  ctx.font = `800 20px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6;
  ctx.fillText('OVERDRIVE THEORY', 52, 70);
  ctx.shadowColor = 'transparent'; ctx.globalAlpha = 1;
}
function arrowDown(x, y, alpha, color = '#ffffff') {
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.strokeStyle = '#16181c'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 26, y - 22); ctx.lineTo(x + 26, y - 22); ctx.lineTo(x, y + 10); ctx.closePath();
  ctx.stroke(); ctx.fill(); ctx.globalAlpha = 1;
}
function tick(x, y, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#3fbf6a'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.24; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.45, y + r * 0.02); ctx.lineTo(x - r * 0.1, y + r * 0.36); ctx.lineTo(x + r * 0.5, y - r * 0.34); ctx.stroke();
  ctx.globalAlpha = 1;
}
function fuelGauge(level, t, alpha) {
  const cx = 560, cy = 400, r = 105;
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(22,24,28,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, r + 18, Math.PI, 0); ctx.lineTo(cx + r + 18, cy + 40); ctx.lineTo(cx - r - 18, cy + 40); ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 16; ctx.lineCap = 'butt';
  ctx.strokeStyle = '#e2412f'; ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI, Math.PI * 1.22); ctx.stroke();
  ctx.strokeStyle = '#efe9df'; ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 1.25, Math.PI * 2); ctx.stroke();
  ctx.font = `800 28px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lowBlink = level < 0.2 && Math.floor(t * 5) % 2 === 0;
  ctx.fillStyle = lowBlink ? '#ff5a45' : '#ffffff'; ctx.fillText('E', cx - r + 4, cy + 22);
  ctx.fillStyle = '#ffffff'; ctx.fillText('F', cx + r - 4, cy + 22);
  const a = Math.PI + Math.PI * level;
  ctx.strokeStyle = '#d9622b'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22)); ctx.stroke();
  ctx.fillStyle = '#efe9df'; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}
function dashedLine(a, b, color, alpha, lw = 6) {
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash([18, 12]);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
}

// ------------------------------------------------------------ scenes
// Each scene poses the world for local progress u (0..1) and local time lt,
// and returns { focus, draw }. W(re) gives a word's time in scene-local seconds.
const HERO_CAM = { pos: () => V(bayX(HERO_BAY) + 3.3, 1.45, ROW_A + 4.9), look: () => V(bayX(HERO_BAY) - 0.2, 0.75, ROW_A - 0.2) };

const SCENES = {
  hook(u, lt, d, Wd) {
    const tYours = Wd(/^yours$/i, 3.6);
    showLot(0);
    // hero: first frame is already mid-morph
    setMorph(hero, clamp(0.55 + lt / 0.3));
    poof(V(hero.position.x, 0, hero.position.z), lt + 0.12);
    // wave of morphs through the lot and street, by distance from the hero
    const others = lotSlots.filter(s => !s.userData.hero);
    const order = [...others, ...streetSlots.filter(s => s !== yours)]
      .map(s => ({ s, dist: 0 })); // filled below after positions are set
    // street cars drive along their lanes
    streetSlots.forEach((s, i) => {
      s.visible = true;
      const south = i % 2 === 0;
      const x0 = south ? 16 - i * 7 : -18 + i * 6;
      const x = south ? x0 - 4.5 * lt : x0 + 4.5 * lt;
      placeSlot(s, s === yours ? lerp(13, -4, lt / Math.max(tYours + 0.6, 1)) : x, south || s === yours ? LANE_S : LANE_N,
        south || s === yours ? Math.PI / 2 : -Math.PI / 2, 4.5 * lt);
    });
    order.forEach(o => { o.dist = o.s.position.distanceTo(hero.position); });
    order.sort((a, b) => a.dist - b.dist);
    order.forEach((o, k) => {
      const tm = WAVE.t0 + (WAVE.t1 - WAVE.t0) * k / (order.length - 1);
      setMorph(o.s, clamp((lt - tm) / 0.3));
      poof(V(o.s.position.x, 0, o.s.position.z), lt - tm - 0.1);
    });
    setMorph(yours, clamp((lt - tYours) / 0.3));
    poof(V(yours.position.x, 0, yours.position.z), lt - tYours - 0.1);
    // camera: close-up on the hero, then crane up to the whole street
    const k = inOut((lt - 0.9) / 1.5);
    const aerialPos = V(-1 + 0.6 * lt, 24, -17 + 0.3 * lt), aerialLook = V(0, 0, 5.5);
    setCam(vlerp(HERO_CAM.pos(), aerialPos, k), vlerp(HERO_CAM.look(), aerialLook, k), lerp(46, 52, k));
    return {
      focus: V(0, 0, 3),
      draw: () => {
        if (lt > tYours) {
          const p = proj(V(yours.position.x, 2.6, yours.position.z));
          popPill('YES, EVEN YOURS', p.x, p.y - 30, 26, PAL.orange, lt - tYours);
          if (lt - tYours > 0.05) arrowDown(p.x, p.y + 8, clamp((lt - tYours) / 0.15));
        }
      },
    };
  },

  parking(u, lt, d, Wd) {
    const tDidnt = Wd(/^didn/i, d * 0.7);
    showLot(1);
    // one more Defender noses into the last, too-small bay
    const car = fleet[0]; car.visible = true;
    const stopT = Math.max(1.2, tDidnt - 0.15);
    const z = lerp(ROW_A + 6.8, ROW_A + 0.2, ease(lt / stopT));
    placeCar(car, bayX(EMPTY_A) - 0.08, z, 0);
    const stopped = lt > stopT;
    car.userData.body.rotation.x = stopped ? -0.03 * Math.exp(-(lt - stopT) * 7) * Math.cos((lt - stopT) * 25) : 0;
    if (lt > tDidnt) {
      const blink = Math.floor((lt - tDidnt) * 6) % 2 === 0;
      lineMat.color.set(blink ? '#ff3b30' : '#ff8a7a'); lineMat.emissive.set('#5a0a05');
    }
    const cx = bayX(5.4);
    setCam(V(cx + 1.4 + 0.5 * u, 13.5 - 0.8 * u, ROW_A + 7.2), V(cx, 0, ROW_A - 0.6), 50);
    return {
      focus: V(cx, 0, ROW_A),
      draw: () => {
        if (lt > tDidnt) popPill('BAYS: STILL HATCHBACK-SIZED', W / 2, 330, 26, '#e2412f', lt - tDidnt);
        if (lt > stopT - 0.4 && lt < tDidnt + 1.5) {
          const p = proj(V(car.position.x, 2.3, car.position.z + 2.6));
          popPill('BEEEEEP', p.x, p.y, 24, '#16181c', lt - (stopT - 0.4), '#ffdd57');
        }
      },
    };
  },

  fuel(u, lt, d, Wd) {
    const tStation = Wd(/^petrol$/i, d * 0.45), tKnows = Wd(/^knows$/i, d * 0.7);
    // queue of Defenders down the street toward the pumps
    const creep = 0.35 * lt;
    const front = fleet[0]; front.visible = true;
    placeCar(front, PS.x + 4, PS.z + 2.0, Math.PI / 2, 0);
    for (let i = 1; i < 18; i++) {
      const c = fleet[i]; c.visible = true;
      const x = PS.x + 12 + (i - 1) * 5.9 - creep * (i % 3 === 0 ? 1 : 0.8);
      placeCar(c, x, LANE_S, Math.PI / 2, -x);
    }
    const waveA = smooth(tKnows, tKnows + 0.25, lt);
    wave(cashier, lt, waveA);
    wave(driver, lt + 0.4, smooth(tKnows + 0.35, tKnows + 0.6, lt));
    // camera A: down the queue. camera B: the kiosk, cashier and driver
    const kB = inOut((lt - tStation + 0.15) / 0.55);
    const posA = V(PS.x + 1 + 0.6 * lt, 7.5, PS.z + 13), lookA = V(PS.x + 40, 0.5, LANE_S - 1);
    const posB = V(PS.x - 0.5, 2.6, PS.z + 5.7), lookB = V(PS.x + 1.4, 1.3, PS.z - 1.8);
    setCam(vlerp(posA, posB, kB), vlerp(lookA, lookB, kB), 50);
    return {
      focus: vlerp(V(PS.x + 14, 0, PS.z + 4), V(PS.x + 3, 0, PS.z), kB),
      draw: () => {
        const ga = 1 - smooth(tStation - 0.2, tStation + 0.1, lt);
        if (ga > 0.01) fuelGauge(lerp(0.95, 0.06, ease((lt - 0.2) / Math.max(0.6, tStation - 0.4))), lt, ga * smooth(0.05, 0.25, lt));
      },
    };
  },

  country(u, lt, d, Wd) {
    scene.fog = new THREE.Fog(PAL.sky, 80, 300);
    const z = lerp(9, -26, lt / (d + 0.6));
    const hf = hill(z - 1.5) + rutBob(z - 1.5), hr = hill(z + 1.5) + rutBob(z + 1.5);
    placeCar(farmCar, 0, z, 0);
    farmCar.position.y = (hf + hr) / 2;
    farmCar.rotation.x = Math.atan2(hf - hr, 3);
    farmCar.rotation.z = rutRoll(z);
    const world = V(C0.x, C0.y + farmCar.position.y, C0.z + z);
    for (const pz of PUDDLES) {
      // front wheels reach the puddle when z - 1.5 == pz
      const dz = (z - 1.5) - pz;
      if (dz < 0.6 && dz > -3) {
        const age = (0.6 - dz) / 4;
        for (const s of [-1, 1]) splash(V(C0.x + s * 0.95, C0.y + hill(pz), C0.z + pz), age);
      }
    }
    const camY = Math.max(fieldH(3.6, z - 4.8) + 1.0, hill(z) + 1.3);
    setCam(V(C0.x + 3.6, C0.y + camY + 0.25 * Math.sin(lt * 0.8), C0.z + z - 4.8), V(C0.x - 0.2, world.y + 0.9, C0.z + z + 0.4), 52);
    return {
      focus: V(C0.x, world.y, C0.z + z),
      draw: () => {
        // orange swipe for the "But wait!" twist
        if (lt < 0.38) {
          const k = lt / 0.38, x = lerp(-W * 1.2, W * 1.6, k);
          ctx.fillStyle = PAL.orange; ctx.beginPath();
          ctx.moveTo(x - 260, 0); ctx.lineTo(x + 140, 0); ctx.lineTo(x - 100, H); ctx.lineTo(x - 500, H); ctx.closePath(); ctx.fill();
        }
        tick(W / 2, 290, 34, smooth(0.35, 0.5, lt));
      },
    };
  },

  traffic(u, lt, d, Wd) {
    const tTaller = Wd(/^taller$/i, d * 0.75);
    // bumper-to-bumper both ways
    const heroIdx = 3, gap = 5.55;
    const X0 = RAMP.x + 2.0, XEND = RAMP.x - 3.6, XF = XEND - 5.4;
    const xs = i => i < heroIdx ? XF - (heroIdx - 1 - i) * gap : X0 + (i - heroIdx) * gap;   // lane S heads -x
    for (let i = 0; i < 9; i++) {
      const c = fleet[i]; c.visible = true;
      let x = xs(i) - 0.15 * Math.sin(lt * 1.3 + i);
      let y = 0, pitch = 0;
      if (i === heroIdx) {
        // creeps onto the tiny ramp, tips off it, lands, still in the queue
        const p = inOut(clamp((lt - 0.3) / 1.6));
        x = lerp(X0, XEND, p);
        const fx = x - 1.5, rx = x + 1.5;
        const hf = rampH(fx), hr = rampH(rx);
        y = (hf + hr) / 2;
        pitch = Math.atan2(hf - hr, 3);
        const land = lt - 1.9;
        if (land > 0) y += 0.06 * Math.exp(-land * 6) * Math.abs(Math.sin(land * 18));
      }
      placeCar(c, x, LANE_S, Math.PI / 2, -x, y);
      c.rotation.x = pitch;   // rotation order YXZ: local pitch
    }
    for (let i = 0; i < 9; i++) {
      const c = fleet[9 + i]; c.visible = true;
      const x = RAMP.x - 20 + i * gap + 0.12 * Math.sin(lt * 1.1 + i);
      placeCar(c, x, LANE_N, -Math.PI / 2, x);
    }
    const hx = RAMP.x - 2;
    const k = inOut((lt - tTaller + 0.6) / 0.7);
    const posA = V(hx + 8, 7, LANE_S - 9), lookA = V(hx - 3, 0.6, LANE_S + 1);
    const posB = V(hx - 1, 1.05, LANE_S - 10.5), lookB = V(hx - 1, 1.3, LANE_S);
    setCam(vlerp(posA, posB, k), vlerp(lookA, lookB, k), lerp(52, 46, k));
    return {
      focus: V(hx, 0, STREET_Z),
      draw: () => {
        if (lt > tTaller - 0.1) {
          const a = smooth(tTaller - 0.1, tTaller + 0.15, lt);
          const xl = hx - 12, xr = hx + 9;
          dashedLine(proj(V(xl, 1.45, LANE_S - 1.2)), proj(V(xr, 1.45, LANE_S - 1.2)), '#ffffff', a * 0.9, 5);
          dashedLine(proj(V(xl, 1.95, LANE_S - 1.2)), proj(V(xr, 1.95, LANE_S - 1.2)), PAL.orange, a, 7);
          const l1 = proj(V(xl + 2.2, 1.45, LANE_S - 1.2)), l2 = proj(V(xl + 2.2, 1.95, LANE_S - 1.2));
          ctx.globalAlpha = a;
          outlined('SMALL CAR', l1.x + 10, l1.y + 26, 22, { lw: 6, align: 'left' });
          outlined('DEFENDER', l2.x + 10, l2.y - 26, 24, { lw: 6, align: 'left', fill: '#ffd9c2' });
          ctx.globalAlpha = 1;
          popPill('TALLER. NOT FASTER.', W / 2, 1010, 30, PAL.orange, lt - tTaller - 0.25);
        }
      },
    };
  },

  verdict(u, lt, d, Wd) {
    const tFarm = Wd(/^farm$/i, d * 0.35), tCity = Wd(/^city$/i, d * 0.75);
    scene.background = new THREE.Color('#0e1626'); scene.fog = null;
    hemi.intensity = 0.7; sun.intensity = 3.0;
    stars.visible = true;
    globe.rotation.y = 0.6 + 0.12 * lt;
    globe.rotation.x = 0.25;
    const dist = lerp(8.2, 21, inOut(lt / (d + 0.2)));
    const dir = V(0.35, 0.25, 1).normalize();
    setCam(G0.clone().add(dir.multiplyScalar(dist)), G0.clone().add(V(0, lerp(-1.6, 0, inOut(lt / d)), 0)), 46);
    return {
      focus: G0.clone(),
      sunPos: G0.clone().add(V(-20, 14, 18)),
      draw: () => {
        if (lt > tFarm) popPill('FARM: BRILLIANT', W / 2, 960, 30, '#3fbf6a', lt - tFarm);
        if (lt > tCity) popPill('CITY: RUBBISH', W / 2, 1040, 30, '#e2412f', lt - tCity);
      },
    };
  },

  next(u, lt, d, Wd) {
    showLot(1);
    // back to the opening shot: the hero Defender turns back into a small car and fits
    const mT = 0.45;
    setMorph(hero, clamp((lt - mT) / 0.3), true);
    poof(V(hero.position.x, 0, hero.position.z), lt - mT - 0.1);
    setCam(HERO_CAM.pos(), HERO_CAM.look(), 46);
    return {
      focus: V(hero.position.x, 0, hero.position.z),
      draw: () => {
        if (lt > mT + 0.45) popPill('FITS.', W / 2, 1000, 30, '#3fbf6a', lt - mT - 0.45);
        arrowDown(W / 2, 300 + 8 * Math.sin(lt * 7), smooth(0.3, 0.5, lt), PAL.orange);
      },
    };
  },
};

// ------------------------------------------------------------ timeline
let T = null, words = [], scenes = [];
window.setup = (timings) => {
  T = timings;
  words = T.segments.flatMap(s => s.words);
  scenes = T.scenes.map(sc => {
    const seg = T.segments.find(s => s.id === sc.id);
    const h2 = seg.h2word ? seg.words.find(w => w.w.toLowerCase() === seg.h2word.toLowerCase()) : null;
    return { ...sc, seg, header: seg.header, header2: seg.header2, h2t: h2 ? h2.t0 - 0.05 : 1e9 };
  });
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  console.log('GL renderer:', dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return scenes.length;
};

window.renderFrame = (i) => {
  const t = i / T.fps;
  let k = scenes.findIndex(s => t < s.end);
  if (k < 0) k = scenes.length - 1;
  const sc = scenes[k];
  const lt = t - sc.start, d = sc.end - sc.start, u = clamp(lt / d);
  const Wd = (re, fallback) => { const w = sc.seg.words.find(w => re.test(w.w)); return w ? w.t0 - sc.start : fallback; };
  resetWorld();
  const res = SCENES[sc.id](u, lt, d, Wd);
  const f = res.focus;
  sun.target.position.copy(f);
  if (res.sunPos) sun.position.copy(res.sunPos); else sun.position.set(f.x - 12, f.y + 20, f.z + 9);
  renderer.render(scene, camera);

  ctx.setTransform(PR, 0, 0, PR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  ctx.save(); res.draw(); ctx.restore();

  // headers
  if (sc.id === 'hook' && t < sc.h2t) {
    const yEnd = header(sc.header, lt, 54, 170);
    ctx.globalAlpha = smooth(0.25, 0.45, lt);
    pill('FICTIONAL SCENARIO', W / 2, yEnd + 40, 22, PAL.orange);
    ctx.globalAlpha = 1;
  } else if (sc.header2 && t >= sc.h2t) {
    header(sc.header2, t - sc.h2t, 62);
  } else {
    header(sc.header, lt, sc.id === 'next' ? 66 : 58);
  }

  // word-by-word captions
  let wi = -1;
  for (let j = 0; j < words.length; j++) if (words[j].t0 <= t) wi = j;
  if (wi >= 0) {
    const w = words[wi], next = words[wi + 1];
    const until = Math.min(w.t1 + 0.3, next ? next.t0 : 1e9);
    if (t < until) {
      const s = lerp(0.82, 1, ease((t - w.t0) / 0.09));
      ctx.save(); ctx.translate(W / 2, 830); ctx.scale(s, s);
      outlined(w.w, 0, 0, 62, { lw: 10 });
      ctx.restore();
    }
  }
  wordmark();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return out.toDataURL('image/jpeg', 0.95);
};

(async () => {
  try { await document.fonts.load(`800 60px Montserrat`); } catch (e) { /* fallback font */ }
  console.log('Montserrat loaded:', document.fonts.check(`800 60px Montserrat`));
  window.ready = true;
})();
