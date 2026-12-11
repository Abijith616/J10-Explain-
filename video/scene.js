// Overdrive Theory — "What if F1 cars were legal on the road?"
// Stylised low-poly 3D scenes, rendered deterministically frame by frame.
import * as THREE from 'three';

const W = 720, H = 1280;
const PAL = {
  char: '#23262b', off: '#efe9df', orange: '#d9622b', sky: '#8ec5f0',
  grass: '#7cc35a', road: '#3b3e46', pave: '#bdb9b0', skin: '#e2b48c',
};
const FONT = '"Montserrat","Liberation Sans",Arial,sans-serif';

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
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const backOut = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// ------------------------------------------------------------ renderer
const glCanvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const out = document.getElementById('out');
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 600);
const hemi = new THREE.HemisphereLight('#e6f2ff', '#6b7a55', 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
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

// Tapered block between two rectangles a (at a.z) and b (at b.z).
function loft(p, a, b, color) {
  const r = s => {
    const x = s.x || 0;
    return [[x - s.w / 2, s.y0, s.z], [x + s.w / 2, s.y0, s.z], [x + s.w / 2, s.y1, s.z], [x - s.w / 2, s.y1, s.z]];
  };
  const A = r(a), B = r(b);
  const quads = [[A[0], A[1], A[2], A[3]], [B[1], B[0], B[3], B[2]], [A[1], B[1], B[2], A[2]],
    [B[0], A[0], A[3], B[3]], [A[3], A[2], B[2], B[3]], [B[0], B[1], A[1], A[0]]];
  const pos = [];
  for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...q[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return mesh(p, g, M(color, { side: THREE.DoubleSide }));
}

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
function wheel(p, r, w, x, y, z, stripe = true) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const tyre = mesh(spin, new THREE.CylinderGeometry(r, r, w, 24), M('#1b1c1f', { roughness: 0.95 }));
  tyre.rotation.z = Math.PI / 2;
  const rim = mesh(spin, new THREE.CylinderGeometry(r * 0.6, r * 0.6, w + 0.012, 16), M('#6c727b', { metalness: 0.3, roughness: 0.45 }));
  rim.rotation.z = Math.PI / 2;
  box(spin, w + 0.02, r * 0.18, r * 1.05, '#2f343b', 0, 0, 0);
  box(spin, w + 0.02, r * 1.05, r * 0.18, '#2f343b', 0, 0, 0);
  if (stripe) for (const s of [-1, 1]) {
    const t = mesh(spin, new THREE.TorusGeometry(r * 0.8, 0.014, 6, 32), M('#f2c14e'));
    t.rotation.y = Math.PI / 2; t.position.x = s * (w / 2 + 0.003);
  }
  g.userData = { spin, r };
  return g;
}

function makeF1() {
  const g = new THREE.Group();
  const b = new THREE.Group(); g.add(b);
  const O = PAL.orange, C = PAL.char;
  box(b, 1.45, 0.04, 4.3, C, 0, 0.055, 0.15);                                      // floor
  loft(b, { z: -1.0, w: 0.62, y0: 0.1, y1: 0.5 }, { z: 0.7, w: 0.8, y0: 0.08, y1: 0.56 }, O);     // tub
  loft(b, { z: -2.58, w: 0.18, y0: 0.13, y1: 0.25 }, { z: -1.0, w: 0.62, y0: 0.1, y1: 0.5 }, O);  // nose
  box(b, 0.19, 0.12, 0.1, PAL.off, 0, 0.19, -2.6);                                  // nose tip
  // front wing
  box(b, 1.95, 0.035, 0.42, C, 0, 0.09, -2.55);
  const flap = box(b, 1.8, 0.03, 0.22, O, 0, 0.17, -2.42); flap.rotation.x = 0.35;
  for (const s of [-1, 1]) box(b, 0.03, 0.22, 0.55, O, s * 0.975, 0.15, -2.5);
  // sidepods
  for (const s of [-1, 1]) {
    loft(b, { z: -0.55, w: 0.48, y0: 0.08, y1: 0.48, x: s * 0.62 }, { z: 1.35, w: 0.32, y0: 0.08, y1: 0.24, x: s * 0.5 }, O);
    box(b, 0.42, 0.28, 0.03, '#15171a', s * 0.62, 0.3, -0.565);
    box(b, 0.04, 0.05, 1.6, PAL.off, s * 0.865, 0.36, 0.3);                          // pinstripe
  }
  // engine cover + airbox
  loft(b, { z: 0.15, w: 0.5, y0: 0.4, y1: 0.98 }, { z: 2.0, w: 0.18, y0: 0.25, y1: 0.42 }, O);
  box(b, 0.24, 0.17, 0.03, '#15171a', 0, 0.86, 0.14);
  box(b, 0.035, 0.3, 1.3, PAL.off, 0, 0.88, 0.85).rotation.x = 0.2;                  // fin stripe
  // cockpit + driver
  box(b, 0.46, 0.1, 0.62, '#111214', 0, 0.52, -0.2);
  mesh(b, new THREE.SphereGeometry(0.15, 16, 12), M('#f2c14e'), 0, 0.68, -0.02);
  box(b, 0.24, 0.06, 0.08, '#111214', 0, 0.7, -0.14);
  // halo
  const halo = mesh(b, new THREE.TorusGeometry(0.28, 0.028, 8, 24, Math.PI), M(C));
  halo.rotation.x = -Math.PI / 2; halo.position.set(0, 0.84, 0.05);
  const pillar = box(b, 0.05, 0.36, 0.05, C, 0, 0.68, -0.3); pillar.rotation.x = -0.55;
  for (const s of [-1, 1]) box(b, 0.04, 0.3, 0.04, C, s * 0.28, 0.7, 0.07);
  // mirrors
  for (const s of [-1, 1]) { box(b, 0.16, 0.07, 0.04, C, s * 0.46, 0.64, -0.45); box(b, 0.12, 0.02, 0.02, C, s * 0.36, 0.6, -0.45); }
  // rear wing
  box(b, 1.0, 0.04, 0.34, C, 0, 0.93, 2.2);
  const rflap = box(b, 1.0, 0.03, 0.2, O, 0, 1.03, 2.12); rflap.rotation.x = -0.4;
  for (const s of [-1, 1]) box(b, 0.03, 0.44, 0.62, O, s * 0.515, 0.86, 2.15);
  box(b, 0.06, 0.5, 0.08, C, 0, 0.62, 2.05);
  const diff = box(b, 1.0, 0.12, 0.32, C, 0, 0.13, 2.25); diff.rotation.x = 0.3;
  box(b, 0.1, 0.06, 0.02, '#ff3b30', 0, 0.32, 2.42, { emissive: '#ff2a1a', emissiveIntensity: 0.8 });
  // suspension arms
  for (const [z, s] of [[-1.75, -1], [-1.75, 1], [1.85, -1], [1.85, 1]]) {
    const a = box(b, 0.5, 0.025, 0.05, C, s * 0.55, 0.38, z); a.rotation.z = s * 0.08;
    const a2 = box(b, 0.5, 0.025, 0.05, C, s * 0.55, 0.3, z + 0.08); a2.rotation.z = -s * 0.05;
  }
  const wheels = [
    wheel(g, 0.36, 0.36, -0.82, 0.36, -1.75), wheel(g, 0.36, 0.36, 0.82, 0.36, -1.75),
    wheel(g, 0.37, 0.42, -0.8, 0.37, 1.85), wheel(g, 0.37, 0.42, 0.8, 0.37, 1.85),
  ];
  // stretchy drive-through arm (hidden unless needed)
  const arm = new THREE.Group(); arm.position.set(0.16, 0.62, -0.02); b.add(arm);
  const armGeo = new THREE.BoxGeometry(0.09, 1, 0.09); armGeo.translate(0, 0.5, 0);
  const sleeve = mesh(arm, armGeo, M('#2b6cb0'));
  const glove = box(arm, 0.13, 0.13, 0.13, '#202226', 0, 1, 0);
  arm.visible = false;
  g.userData = { body: b, wheels, arm, sleeve, glove };
  return g;
}

function makeHatch(color) {
  const g = new THREE.Group();
  const b = new THREE.Group(); g.add(b);
  const glass = '#4f6f88';
  box(b, 1.74, 0.58, 3.9, color, 0, 0.56, 0);
  loft(b, { z: -0.75, w: 1.62, y0: 0.85, y1: 0.87 }, { z: 0.05, w: 1.5, y0: 0.85, y1: 1.42 }, glass);
  box(b, 1.5, 0.57, 1.55, glass, 0, 1.135, 0.82);
  box(b, 1.54, 0.07, 1.62, color, 0, 1.45, 0.8);
  box(b, 1.53, 0.57, 0.12, color, 0, 1.135, 0.32);
  box(b, 1.53, 0.57, 0.1, color, 0, 1.135, 1.56);
  for (const s of [-1, 1]) {
    box(b, 0.32, 0.12, 0.04, '#fff6cf', s * 0.6, 0.72, -1.96, { emissive: '#fff2b0', emissiveIntensity: 0.4 });
    box(b, 0.26, 0.12, 0.04, '#d8322a', s * 0.64, 0.74, 1.96, { emissive: '#b0201a', emissiveIntensity: 0.4 });
  }
  box(b, 1.78, 0.18, 0.12, '#2a2d33', 0, 0.36, -1.98);
  box(b, 1.78, 0.18, 0.12, '#2a2d33', 0, 0.36, 1.98);
  box(b, 0.5, 0.11, 0.02, '#f4f1e6', 0, 0.52, 2.05);
  const wheels = [[-0.8, -1.25], [0.8, -1.25], [-0.8, 1.25], [0.8, 1.25]].map(([x, z]) => wheel(b, 0.31, 0.22, x, 0.31, z, false));
  g.userData = { body: b, wheels };
  return g;
}

function makePerson(shirt, pants, hair) {
  const g = new THREE.Group();
  const limb = (x, y) => { const l = new THREE.Group(); l.position.set(x, y, 0); g.add(l); return l; };
  const legL = limb(-0.11, 0.8), legR = limb(0.11, 0.8);
  for (const l of [legL, legR]) { box(l, 0.17, 0.8, 0.19, pants, 0, -0.4, 0); box(l, 0.18, 0.1, 0.25, '#2a2a2a', 0, -0.75, -0.03); }
  box(g, 0.5, 0.62, 0.28, shirt, 0, 1.11, 0);
  const armL = limb(-0.33, 1.38), armR = limb(0.33, 1.38);
  for (const a of [armL, armR]) { box(a, 0.13, 0.6, 0.15, shirt, 0, -0.3, 0); box(a, 0.12, 0.12, 0.13, PAL.skin, 0, -0.64, 0); }
  box(g, 0.34, 0.36, 0.32, PAL.skin, 0, 1.62, 0);
  box(g, 0.36, 0.1, 0.34, hair, 0, 1.84, 0);
  for (const s of [-1, 1]) box(g, 0.05, 0.06, 0.02, '#1a1a1a', s * 0.08, 1.65, -0.165);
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
  box(g, 0.5, 1.2, 0.5, '#8a5a44', 2.2, 5.6, -1);                                    // chimney
  return g;
}

function makeTree(x, z, R) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  box(g, 0.25, 1.6, 0.25, '#7a5236', 0, 0.8, 0);
  const s = 1 + R() * 0.5;
  const c = mesh(g, new THREE.IcosahedronGeometry(1.1 * s, 0), M(R() > 0.5 ? '#4f9a45' : '#5aa84a'), 0, 2.2 + s * 0.6, 0);
  c.rotation.y = R() * 3;
  scene.add(g);
}

// ------------------------------------------------------------ world
const R = rng(42);
const grass = mesh(scene, new THREE.PlaneGeometry(900, 900), M(PAL.grass), 0, -0.02, -100);
grass.rotation.x = -Math.PI / 2;
const roadMat = new THREE.MeshStandardMaterial({ color: PAL.road, roughness: 0.92, flatShading: true });
const road = mesh(scene, new THREE.PlaneGeometry(8.4, 440), roadMat, 0, 0, -100);
road.rotation.x = -Math.PI / 2;
for (const s of [-1, 1]) {
  box(scene, 2.4, 0.12, 440, PAL.pave, s * 5.4, 0.06, -100);
  box(scene, 0.2, 0.14, 440, '#d9d5cc', s * 4.25, 0.07, -100);
  box(scene, 0.12, 0.012, 440, '#e9e9e9', s * 3.9, 0.006, -100);
}
for (let z = 60; z > -320; z -= 6) box(scene, 0.14, 0.012, 2.6, '#f2f2f2', 0, 0.006, z);
const walls = ['#e8dcc4', '#d9cdb4', '#f0e6d2', '#e3d3bb'];
for (let z = 60; z > -300; z -= 10) {
  for (const s of [-1, 1]) {
    const h = makeHouse(walls[Math.floor(R() * walls.length)], R);
    h.position.set(s * 11.6, 0, z + (R() - 0.5) * 1.2);
    h.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(h);
    if (R() > 0.45) makeTree(s * 7.6, z - 5, R);
  }
}

// speed bump
const BUMP_Z = -20, BUMP_H = 0.18, BUMP_R = 0.5;
{
  const c = document.createElement('canvas'); c.width = 16; c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#1f2024' : '#f2c14e'; x.fillRect(0, i * 32, 16, 32); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.CylinderGeometry(BUMP_R, BUMP_R, 8.4, 28, 1, false, 0, Math.PI);
  geo.rotateZ(Math.PI / 2);
  const bump = mesh(scene, geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), 0, 0, BUMP_Z);
  bump.scale.y = BUMP_H / BUMP_R;
}
const bumpHeight = z => { const d = (z - BUMP_Z) / BUMP_R; return Math.abs(d) < 1 ? BUMP_H * Math.sqrt(1 - d * d) : 0; };

// drive-through restaurant (only shown in its scene)
const DT_Z = -140, LANE = -2, DT_WX = LANE + 1.15;
const drive = new THREE.Group(); scene.add(drive);
{
  const red = '#c94f3d', zc = DT_Z, wx = DT_WX, oz = 0.6, y0 = 1.05, y1 = 1.6;
  box(drive, 0.15, y0, 6, red, wx + 0.075, y0 / 2, zc);
  box(drive, 0.15, 3.2 - y1, 6, red, wx + 0.075, (3.2 + y1) / 2, zc);
  box(drive, 0.15, y1 - y0, 3 - oz, red, wx + 0.075, (y0 + y1) / 2, zc - (3 + oz) / 2);
  box(drive, 0.15, y1 - y0, 3 - oz, red, wx + 0.075, (y0 + y1) / 2, zc + (3 + oz) / 2);
  box(drive, 0.32, 0.06, 1.4, PAL.off, wx, y0 - 0.03, zc);                          // ledge
  box(drive, 4, 3.2, 0.15, red, wx + 2, 1.6, zc - 3);
  box(drive, 4, 3.2, 0.15, red, wx + 2, 1.6, zc + 3);
  box(drive, 0.15, 3.2, 6, red, wx + 4, 1.6, zc);
  box(drive, 0.1, 0.1, 6, '#e8e1d0', wx + 2, 0.02, zc);
  const roof = box(drive, 4.6, 0.25, 6.6, PAL.off, wx + 2, 3.3, zc); roof.castShadow = false;
  const aw = box(drive, 0.9, 0.08, 2.2, PAL.orange, wx - 0.4, 2.0, zc); aw.rotation.z = -0.25; aw.castShadow = false;
  const sign = mesh(drive, new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshStandardMaterial({ map: textTexture(['DRIVE THRU'], 512, 128, '#f2c14e', '#23262b', 70) }), wx - 0.01, 2.7, zc - 0.4);
  sign.rotation.y = -Math.PI / 2;
  const server = makePerson('#d9622b', '#333', '#3a2a1e');
  server.position.set(wx + 0.75, -0.15, zc); server.rotation.y = Math.PI / 2; drive.add(server);
  const lamp = new THREE.PointLight('#fff1cc', 4, 4); lamp.position.set(wx + 1.0, 2.2, zc); drive.add(lamp);
}

// cast
const f1 = makeF1(); scene.add(f1);
const hatchColors = ['#efe9df', '#3f7fbf', '#c23b33', '#f2c14e', '#5a9e7a', '#7a6fb0', '#e07a3f', '#9aa4ad'];
const hatches = hatchColors.map(c => { const h = makeHatch(c); scene.add(h); return h; });
const mate = makePerson('#3f8fd2', '#2d3a4f', '#4a3222'); scene.add(mate);

// rain
const RN = 1600;
const rainPos = new Float32Array(RN * 6);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#dfe7f0', transparent: true, opacity: 0.6 }));
rain.frustumCulled = false; scene.add(rain);
const RR = rng(9); const rx = [], rz = [], ry = [];
for (let i = 0; i < RN; i++) { rx.push(RR()); rz.push(RR()); ry.push(RR()); }
function updateRain(t, c) {
  for (let i = 0; i < RN; i++) {
    const x = c.x + rx[i] * 20 - 10, z = c.z + rz[i] * 22 - 14;
    const y = (((ry[i] * 9 - t * 13) % 9) + 9) % 9;
    rainPos.set([x, y, z, x + 0.02, y + 0.55, z + 0.02], i * 6);
  }
  rainGeo.attributes.position.needsUpdate = true;
}

// heat puffs
const puffs = [];
for (let i = 0; i < 18; i++) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: '#f5f5f5', transparent: true, opacity: 0.6, flatShading: true, depthWrite: false }));
  scene.add(m); puffs.push(m);
}
function updatePuffs(t, car, strength) {
  puffs.forEach((m, i) => {
    const ph = (t * 0.8 + i / puffs.length) % 1;
    const side = i % 2 ? 1 : -1;
    m.visible = strength > 0.01;
    m.position.set(car.x + side * (0.55 + Math.sin(i * 3.1) * 0.12) + Math.sin(ph * 6 + i) * 0.1, 0.5 + ph * 2.4, car.z + 0.9 + ph * 0.7);
    m.scale.setScalar(0.5 + ph * 1.8);
    m.material.opacity = strength * (1 - ph) * 0.75;
  });
}

// ------------------------------------------------------------ helpers per frame
function placeCar(car, x, z, rotY = 0) {
  car.position.set(x, 0, z); car.rotation.y = rotY;
  for (const w of car.userData.wheels) w.userData.spin.rotation.x = (rotY === 0 ? 1 : -1) * z / w.userData.r;
}
function bounceHatch(h, z) {
  const fh = bumpHeight(z - 1.25), rh = bumpHeight(z + 1.25);
  h.userData.body.position.y = (fh + rh) / 2;
  h.userData.body.rotation.x = Math.atan((fh - rh) / 2.5);
}
function walk(p, t, amt) {
  const s = Math.sin(t * 9) * 0.55 * amt;
  p.userData.legL.rotation.x = s; p.userData.legR.rotation.x = -s;
  p.userData.armL.rotation.x = -s; p.userData.armR.rotation.x = s;
}
function setCam(pos, look, fov = 50) {
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function proj(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, z: p.z }; }

function resetWorld() {
  scene.background = new THREE.Color(PAL.sky);
  scene.fog = new THREE.Fog(PAL.sky, 70, 230);
  hemi.intensity = 1.5; sun.intensity = 2.4;
  roadMat.color.set(PAL.road); roadMat.roughness = 0.92;
  hatches.forEach(h => { h.visible = false; h.rotation.set(0, 0, 0); h.userData.body.position.y = 0; h.userData.body.rotation.x = 0; });
  rain.visible = false; drive.visible = false; mate.visible = false;
  f1.userData.arm.visible = false;
  updatePuffs(0, V(0, 0, 0), 0);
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
function header(txt, age, size = 60, y = 190) {
  const s = lerp(0.6, 1, backOut(age / 0.28));
  const lines = wrap(txt, size, 600);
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
function arrow(a, b, alpha, color = '#ffffff') {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(b.x + Math.cos(ang) * 10, b.y + Math.sin(ang) * 10);
  ctx.lineTo(b.x + Math.cos(ang + 2.5) * 24, b.y + Math.sin(ang + 2.5) * 24);
  ctx.lineTo(b.x + Math.cos(ang - 2.5) * 24, b.y + Math.sin(ang - 2.5) * 24); ctx.fill();
  ctx.globalAlpha = 1;
}
function thermometer(level, t) {
  const x = 628, top = 330, h = 330, w = 34;
  const col = level < 0.5 ? '#4cc27a' : level < 0.8 ? '#f2c14e' : '#e2412f';
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffffff'; rrect(x - w / 2 - 8, top - 8, w + 16, h + 16, (w + 16) / 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, top + h + 30, 40, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#e8e4dc'; rrect(x - w / 2, top, w, h, w / 2); ctx.fill();
  const fh = h * level;
  ctx.fillStyle = col; rrect(x - w / 2, top + h - fh, w, fh + 20, w / 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, top + h + 30, 30, 0, Math.PI * 2); ctx.fill();
  for (let i = 1; i < 5; i++) { ctx.fillStyle = '#9a958c'; ctx.fillRect(x + w / 2 + 2, top + (h * i) / 5, 10, 4); }
  if (level > 0.82 && Math.floor(t * 4) % 2 === 0) outlined('HOT!', x - 6, top - 46, 40, { fill: '#ffdd57' });
}
function gauge(label, y, win, needle, verdict, vcol) {
  const x0 = 210, w = 380, h = 26;
  outlined(label, x0 - 18, y, 28, { align: 'right', lw: 7 });
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; rrect(x0, y - h / 2, w, h, h / 2); ctx.fill();
  const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  g.addColorStop(0, '#5aa7e8'); g.addColorStop(1, '#e8644a');
  ctx.globalAlpha = 0.35; ctx.fillStyle = g; rrect(x0, y - h / 2, w, h, h / 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#3fbf6a'; rrect(x0 + w * win[0], y - h / 2, w * (win[1] - win[0]), h, 6); ctx.fill();
  const nx = x0 + w * needle;
  ctx.fillStyle = '#16181c'; ctx.fillRect(nx - 3, y - h / 2 - 10, 6, h + 20);
  ctx.beginPath(); ctx.moveTo(nx - 12, y - h / 2 - 22); ctx.lineTo(nx + 12, y - h / 2 - 22); ctx.lineTo(nx, y - h / 2 - 8); ctx.fill();
  outlined(verdict, x0 + w / 2, y + 44, 30, { fill: vcol, lw: 7 });
}
function bubble(txt, p) {
  const w = 108, h = 82, x = p.x - w / 2, y = p.y - h;
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#fff'; rrect(x, y, w, h, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(p.x - 14, y + h - 1); ctx.lineTo(p.x + 14, y + h - 1); ctx.lineTo(p.x - 4, y + h + 22); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#16181c'; ctx.font = `900 52px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, p.x, y + h / 2 + 2);
}

// ------------------------------------------------------------ scenes
// Each scene poses the world for local progress u (0..1) / local time lt,
// and returns a function that draws the scene-specific 2D overlay.
const SCENES = {
  hook(u, lt) {
    const z = lerp(-5, -12.6, ease(u * 0.95));
    placeCar(f1, LANE, z);
    setCam(V(-1.0 + 0.2 * u, 0.55 + 0.05 * u, -24.6 + 0.5 * u), V(LANE, 0.45, z - 2), 46);
    return { focus: V(LANE, 0, z - 4), draw: () => {} };
  },
  clearance(u, lt, d) {
    const stop = 0.55;
    const z = lerp(-12.6, -16.6, ease(u / stop));
    placeCar(f1, LANE, z);
    const frozen = u > stop;
    const k = frozen ? Math.exp(-(lt - stop * d) * 6) : 0;
    const shake = frozen ? Math.sin(lt * 70) * 0.025 * clamp(k, 0, 1) : 0;
    const push = smooth(stop, 1, u);
    setCam(V(LANE + lerp(6.2, 4.4, push), lerp(0.6, 0.45, push) + shake, lerp(-21.6, -20.6, push)), V(LANE, 0.2, -18.3), 50);
    return {
      focus: V(LANE, 0, -18),
      draw: () => {
        if (!frozen) return;
        const a = smooth(stop, stop + 0.08, u);
        const p1 = proj(V(LANE + 1.0, BUMP_H, BUMP_Z)), p2 = proj(V(LANE + 1.0, BUMP_H, -15.0));
        ctx.globalAlpha = a; ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const lab = proj(V(LANE + 1.0, 0.75, -18.6));
        ctx.save(); ctx.globalAlpha = a; ctx.translate(lab.x, lab.y); ctx.scale(lerp(0.6, 1, backOut((u - stop) / 0.1)), lerp(0.6, 1, backOut((u - stop) / 0.1)));
        pill('BUMP TALLER THAN FLOOR', 0, 0, 26, '#e2412f'); ctx.restore();
      },
    };
  },
  traffic(u, lt) {
    const z = -70 - 0.5 * lt;
    placeCar(f1, LANE, z);
    [-6.15, -12.15, 5.6, 11.6].forEach((dz, i) => { const h = hatches[i]; h.visible = true; placeCar(h, LANE, z + dz); });
    [-4, -14, -24].forEach((dz, i) => { const h = hatches[4 + i]; h.visible = true; placeCar(h, -LANE, z + dz + 0.4 * lt, Math.PI); });
    const heat = smooth(0.4, 0.7, u);
    updatePuffs(lt, f1.position, heat);
    setCam(V(LANE + 3.9, 3.5 - 0.4 * u, z + 7.4 - 0.8 * u), V(LANE, 0.5, z - 1.2), 50);
    return {
      focus: V(LANE, 0, z),
      draw: () => {
        const fade = 1 - smooth(0.05, 0.42, u);
        for (const dx of [-0.55, 0, 0.55]) {
          const off = (lt * 1.8 + dx) % 1;
          const a = proj(V(LANE + dx, 1.25, z - 3 + off)), b = proj(V(LANE + dx, 1.25, z + 1.2 + off));
          arrow(a, b, fade * 0.95, '#bfe6ff');
        }
        thermometer(lerp(0.28, 0.98, smooth(0.08, 0.85, u)), lt);
      },
    };
  },
  rain(u, lt) {
    scene.background = new THREE.Color('#77838f');
    scene.fog = new THREE.Fog('#77838f', 25, 120);
    hemi.intensity = 0.9; sun.intensity = 0.6;
    roadMat.color.set('#2c2f35'); roadMat.roughness = 0.35;
    const z = -100 - 2.2 * lt;
    placeCar(f1, LANE, z);
    rain.visible = true; updateRain(lt, V(LANE, 0, z));
    setCam(V(LANE - 2.55, 0.55, z - 3.5), V(LANE - 0.25, 0.32, z - 1.3), 50);
    return {
      focus: V(LANE, 0, z),
      draw: () => {
        const a = smooth(0.08, 0.2, u);
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(18,20,24,0.55)'; rrect(36, 300, 648, 270, 26); ctx.fill();
        gauge('RACE', 360, [0.62, 0.88], lerp(0.5, 0.12, ease((u - 0.1) / 0.4)), 'TOO COLD', '#8fd0ff');
        gauge('ROAD', 485, [0.12, 0.62], lerp(0.5, 0.36, ease((u - 0.25) / 0.4)), 'HAPPY', '#7ee2a0');
        ctx.globalAlpha = 1;
      },
    };
  },
  mate(u, lt) {
    const cz = -40;
    placeCar(f1, LANE, cz);
    mate.visible = true;
    const wk = clamp(u / 0.38);
    mate.position.set(-4.3, 0.12, lerp(-36.4, -40.1, wk));
    mate.rotation.y = lerp(0, -Math.PI / 2, smooth(0.36, 0.48, u));
    walk(mate, lt, wk < 1 ? 1 : 0);
    const shrug = smooth(0.45, 0.55, u);
    mate.userData.armL.rotation.z = -0.8 * shrug; mate.userData.armR.rotation.z = 0.8 * shrug;
    setCam(V(LANE - 2.4, 2.7, cz - 7.2), V(LANE - 1.5, 0.8, cz), 56);
    return {
      focus: V(LANE, 0, cz),
      draw: () => {
        const sp = proj(V(LANE, 1.05, cz - 0.1));
        ctx.save(); ctx.translate(sp.x, sp.y - 40); const s = lerp(0.5, 1, backOut((u - 0.12) / 0.15)); ctx.scale(s, s);
        ctx.globalAlpha = smooth(0.12, 0.18, u); pill('SEATS: 1', 0, 0, 30, PAL.orange); ctx.restore(); ctx.globalAlpha = 1;
        if (u > 0.42) {
          const hp = proj(V(mate.position.x, 2.15, mate.position.z));
          ctx.save(); ctx.translate(hp.x, hp.y); const b = lerp(0.3, 1, backOut((u - 0.42) / 0.12)); ctx.scale(b, b);
          bubble('?!', { x: 0, y: 0 }); ctx.restore();
        }
      },
    };
  },
  drive(u, lt) {
    drive.visible = true;
    const z = lerp(DT_Z + 6, DT_Z, ease(u / 0.3));
    placeCar(f1, LANE, z);
    const arm = f1.userData.arm, grow = ease((u - 0.32) / 0.45);
    arm.visible = grow > 0.001;
    const dx = DT_WX - LANE - 0.16 - 0.02, dy = 1.27 - 0.62;
    const len = Math.hypot(dx, dy) * grow + 0.05;
    arm.rotation.z = -Math.atan2(dx, dy);
    f1.userData.sleeve.scale.y = len;
    f1.userData.glove.position.y = len;
    setCam(V(LANE - 3.6, 2.2 - 0.2 * u, z + 6.4 - 0.6 * u), V(LANE + 0.6, 1.0, z - 0.3), 50);
    return {
      focus: V(LANE, 0, DT_Z),
      draw: () => {
        if (u > 0.55) {
          const p = proj(V(DT_WX - 0.1, 1.95, DT_Z));
          ctx.save(); ctx.translate(p.x - 40, p.y); const s = lerp(0.4, 1, backOut((u - 0.55) / 0.12)); ctx.scale(s, s);
          pill('STRETCH!', 0, 0, 28, '#2b6cb0'); ctx.restore();
        }
      },
    };
  },
  outro(u, lt) {
    placeCar(f1, LANE, -16.6);
    const h = hatches[0]; h.visible = true;
    const hz = lerp(-9, -31, u);
    placeCar(h, -LANE, hz); bounceHatch(h, hz);
    setCam(V(-4.6, 1.05, -24.2), V(-0.6, 0.4, -17.2), 50);
    return { focus: V(0, 0, -19), draw: () => {} };
  },
};

// ------------------------------------------------------------ timeline
let T = null, words = [], scenes = [];
window.setup = (timings) => {
  T = timings;
  words = T.segments.flatMap(s => s.words);
  scenes = T.scenes.map(sc => {
    const seg = T.segments.find(s => s.id === sc.id);
    const sw = seg.words.find(w => /^would$/i.test(w.w));
    return { ...sc, header: seg.header, header2: seg.header2, h2t: sw ? sw.t0 - 0.05 : (sc.start + sc.end) / 2 };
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
  resetWorld();
  const res = SCENES[sc.id](u, lt, d, t);
  const f = res.focus;
  sun.target.position.copy(f);
  sun.position.set(f.x - 9, 16, f.z + 7);
  renderer.render(scene, camera);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  ctx.save(); res.draw(); ctx.restore();

  // headers
  if (sc.id === 'hook') {
    const yEnd = header(sc.header, lt, 56, 170);
    ctx.globalAlpha = smooth(0.25, 0.45, lt);
    pill('FICTIONAL SCENARIO', W / 2, yEnd + 40, 22, PAL.orange);
    ctx.globalAlpha = 1;
  } else if (sc.header2 && t >= sc.h2t) {
    header(sc.header2, t - sc.h2t, 64);
  } else {
    header(sc.header, lt, 60);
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
  return out.toDataURL('image/png');
};

(async () => {
  try { await document.fonts.load(`800 60px Montserrat`); } catch (e) { /* fallback font */ }
  console.log('Montserrat loaded:', document.fonts.check(`800 60px Montserrat`));
  window.ready = true;
})();
