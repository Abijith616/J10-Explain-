// Sets and props for the 24-hour drive. Road runs along x, cars head +x, metres.
import * as THREE from 'three';
import { V, clamp, lerp, rng, M, mesh, box, bake, Stage, pine, tree, hill } from './kit.js';
import { inside } from './cut.js';
export const L = 240;                                                   // one repeating length of road
export function makeLand(scene) {
  const base = new Stage(scene), r = rng(7);
  base.box(2400, 0.1, 1600, '#93c86c', 0, -0.14, 0);
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; if (Math.abs(Math.sin(a)) < 0.16) continue; hill(base, Math.cos(a) * (430 + r() * 60), Math.sin(a) * (300 + r() * 60), 85 + r() * 40, 26 + r() * 40, 70, ['#86bd66', '#77ae62', '#9cc873', '#c3cf7c'][i % 4]); }
  base.flush();
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e6eef4', emissiveIntensity: 0.55, flatShading: true, fog: false }), cg = new THREE.Group(); base.g.add(cg);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, d = 330 + r() * 160, y = 110 + r() * 90; for (let k = 0; k < 4; k++) mesh(cg, new THREE.IcosahedronGeometry(14 + r() * 14, 1).scale(1.3, 0.6, 1.3), cm, Math.cos(a) * d + (k - 1.5) * 16 * Math.sin(a), y + r() * 6, Math.sin(a) * d - (k - 1.5) * 16 * Math.cos(a)); }
  bake(cg); cg.children.forEach(c => { c.castShadow = c.receiveShadow = false; });
  // one length of track, spanning x = 0 .. L
  const S = new Stage(scene); scene.remove(S.g);
  S.box(L, 0.1, 12, '#565b64', L / 2, -0.05, 0); S.box(L, 0.1, 2.2, '#c9c5ba', L / 2, -0.07, 7); S.box(L, 0.1, 2.2, '#c9c5ba', L / 2, -0.07, -7);
  for (const q of [-1, 1]) S.box(L, 0.012, 0.2, '#f1f0ea', L / 2, 0.004, q * 5.4);
  for (let i = 0; i < L / 15; i++) { S.box(6, 0.012, 0.18, '#f1f0ea', 7.5 + i * 15, 0.004, 0); }
  for (let i = 0; i < L / 5; i++) S.box(2.5, 0.09, 0.5, i % 2 ? '#d8453a' : '#f4f1ea', 2.5 + i * 5, 0.02, 6.1);
  for (let i = 0; i < L / 5; i++) S.box(2.5, 0.09, 0.5, i % 2 ? '#d8453a' : '#f4f1ea', 2.5 + i * 5, 0.02, -6.1);
  S.box(L, 0.34, 0.08, '#cfd5da', L / 2, 0.78, -8.4); for (let i = 0; i < L / 6; i++) S.box(0.14, 0.9, 0.14, '#8d959c', 3 + i * 6, 0.45, -8.5);
  for (let i = 0; i < L / 30; i++) { S.box(0.16, 1.1, 0.16, '#f4f1ea', 15 + i * 30, 0.55, 8.4); S.box(0.17, 0.25, 0.17, '#d8453a', 15 + i * 30, 0.9, 8.4); }
  const F = new Stage(scene); scene.remove(F.g); S.g.add(F.g);
  for (let i = 0; i < 46; i++) { const x = r() * L, z = -(15 + r() * 95); (r() > 0.45 ? pine : tree)(F, x, z, 1.3 + r() * 1.3, r); }
  for (let i = 0; i < 22; i++) { const x = r() * L, z = 36 + r() * 80; (r() > 0.45 ? pine : tree)(F, x, z, 1.3 + r() * 1.3, r); }
  for (let i = 0; i < 16; i++) S.box(6 + r() * 14, 0.03, 2 + r() * 3, r() > 0.5 ? '#86bd66' : '#a3d07a', r() * L, -0.08, (r() > 0.5 ? 1 : -1) * (12 + r() * 40));
  S.flush(); F.flush();
  const tread = new THREE.Group(); scene.add(tread); const parts = [];
  for (let i = 0; i < 6; i++) { const c = i ? parts[0].clone() : S.g; parts.push(c); tread.add(c); }
  // d = distance travelled; n = how many lengths to show (the road can end at x = 0)
  const set = (d, ends = false, woods = true) => { tread.visible = true; parts.forEach((c, i) => { c.children[0].visible = woods; c.visible = !ends || i < 3; c.position.x = (i - 3) * L - (((d % L) + L) % L); }); };
  return { base, tread, set };
}

// ------------------------------------------------------------ the giant 24-hour clock with a distance counter, straddling the track
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export function makeGate(scene) {
  const g = new THREE.Group(), s = new THREE.Group(); scene.add(g); g.add(s);
  const K = '#2b323b', O = '#f07a26', W = '#e9edf0';
  for (const q of [-1, 1]) { box(s, 3.0, 17, 2.6, W, 0, 8.5, q * 11); box(s, 4.2, 1.2, 3.6, K, 0, 0.6, q * 11); box(s, 3.1, 0.7, 2.7, O, 0, 5.2, q * 11); for (let i = 0; i < 4; i++) if (i < 2) box(s, 3.1, 0.12, 2.7, '#c3cad1', 0, 6.6 + i * 1.3, q * 11); }
  box(s, 3.4, 6.4, 24.6, K, 0, 12.6, 0); box(s, 3.9, 0.5, 25, O, 0, 9.5, 0); box(s, 3.9, 0.5, 25, O, 0, 15.8, 0); box(s, 2.6, 3, 9, K, 0, 17, 0);
  mesh(s, new THREE.CylinderGeometry(10.4, 10.4, 3, 48).rotateZ(Math.PI / 2), K, 0, 26, 0); mesh(s, new THREE.TorusGeometry(10.4, 0.55, 8, 48).rotateY(Math.PI / 2), O, 1.5, 26, 0); mesh(s, new THREE.TorusGeometry(10.4, 0.55, 8, 48).rotateY(Math.PI / 2), O, -1.5, 26, 0);
  bake(s);
  const dial = canvas(1024, 1024, c => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.fillStyle = '#242a31'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 96; i++) { c.save(); c.rotate(i / 96 * Math.PI * 2); const big = i % 4 === 0; c.fillRect(big ? -6 : -2, -492, big ? 12 : 4, big ? 52 : 22); c.restore(); }
    for (let h = 2; h <= 24; h += 2) { const a = h / 24 * Math.PI * 2, b = h % 6 === 0; c.font = `bold ${b ? 118 : 70}px sans-serif`; c.fillText(String(h), Math.sin(a) * 372, -Math.cos(a) * 372 + 6); }
  });
  const strip = canvas(200, 3000, c => { c.fillStyle = '#14181d'; c.fillRect(0, 0, 200, 3000); c.fillStyle = '#fff4dc'; c.font = 'bold 260px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 10; i++) c.fillText(String(i), 100, 162 + i * 300); });
  const km = canvas(300, 300, c => { c.fillStyle = '#2b323b'; c.fillRect(0, 0, 300, 300); c.fillStyle = '#ffb45e'; c.font = 'bold 150px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('km', 150, 170); });
  const flat = t => new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.32, roughness: 0.9 });
  const digits = Array.from({ length: 5 }, () => { const t = strip.clone(); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 0.1); t.needsUpdate = true; return t; }), dm = digits.map(flat), faces = [];
  for (const q of [1, -1]) {
    const f = new THREE.Group(); f.rotation.y = q * Math.PI / 2; g.add(f);
    mesh(f, new THREE.CircleGeometry(10, 64), flat(dial), 0, 26, 1.55).castShadow = false;
    const wedge = mesh(f, new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#f58220', transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 26, 1.6); wedge.castShadow = wedge.receiveShadow = false;
    const hand = new THREE.Group(); hand.position.set(0, 26, 1.75); f.add(hand); box(hand, 0.62, 9.4, 0.16, '#d8332a', 0, 3.5, 0); mesh(hand, new THREE.CylinderGeometry(0.95, 0.95, 0.3, 20).rotateX(Math.PI / 2), '#242a31');
    dm.forEach((m, i) => { box(f, 3.3, 4.6, 0.1, '#0c0f12', -7.6 + i * 3.6, 12.65, 1.72); mesh(f, new THREE.PlaneGeometry(3.0, 4.3), m, -7.6 + i * 3.6, 12.65, 1.8); });
    mesh(f, new THREE.PlaneGeometry(2.7, 2.7), flat(km), 10.4, 12.3, 1.8);
    faces.push({ hand, wedge });
  }
  const set = (hours, dist) => {
    const a = hours / 24 * Math.PI * 2;
    for (const f of faces) { f.hand.rotation.z = -a; f.wedge.geometry.dispose(); f.wedge.geometry = new THREE.CircleGeometry(9.8, Math.max(2, Math.ceil(a * 20)), Math.PI / 2 - a, Math.max(1e-4, a)); }
    let carry = dist - Math.floor(dist), low = 9;
    for (let p = 0; p < 5; p++) { const d = Math.floor(dist / 10 ** p) % 10; if (p && low !== 9) carry = 0; digits[4 - p].offset.y = 1 - (d + carry + 1) / 10; low = d; }
  };
  set(0, 0); return { g, set };
}

// ------------------------------------------------------------ Earth
const LAND = [
  [[-17, 21], [-17, 14], [-13, 8], [-8, 4.5], [2, 6], [9, 4], [9.5, -1], [13, -8], [12, -17], [15, -27], [18, -34], [25, -34], [32, -28], [36, -20], [40.5, -14], [39, -6], [43, 0], [51, 11], [43, 12], [37, 22], [32.5, 30], [20, 32], [10, 37], [-6, 35.5], [-10, 29]],
  [[44, -16], [50, -15.5], [47, -25], [44, -23]],
  [[-9, 43], [-9, 37], [-2, 37], [3, 43], [12, 44], [16, 38], [18, 41], [23, 37], [27, 41], [36, 36.5], [35, 31], [43, 13], [52, 16], [59, 22], [51, 25], [48, 30], [57, 27], [67, 25], [73, 19], [77, 8], [80, 14], [89, 22], [94, 17], [98, 9], [103, 1.5], [104, 9], [109, 12], [107, 20], [114, 22], [121, 29], [119, 36], [126, 34], [129, 41], [141, 52], [157, 52], [163, 60], [179, 65], [179, 69], [140, 73], [104, 77], [70, 72], [42, 67], [28, 71], [14, 67], [5, 60], [11, 57], [8, 54], [-1, 49], [-1, 44]],
  [[-5, 50], [1, 51], [-2, 57], [-6, 58]], [[131, 32], [141, 36], [144, 43], [140, 42], [136, 36]],
  [[95, 5.5], [98.5, 3.5], [104, -2], [106, -6], [102, -4.5], [98, 0]], [[105.5, -6], [114, -7.5], [114, -8.7], [106, -7.5]], [[109, 1], [114, 4.5], [118.5, 5], [117, -3], [110, -3]], [[119.5, 0], [125, 1.5], [121, -5], [119, -4]], [[131, -1], [141, -2.6], [150, -10], [138, -8]], [[121, 18], [125, 11], [125, 6], [120, 14]],
  [[114, -22], [122, -17], [130, -12], [136, -12], [140, -17], [142.5, -11], [153, -26], [149, -38], [140, -38], [131, -31.5], [116, -35]], [[80, 9.5], [82, 7], [80, 6]],
  [[-168, 66], [-125, 70], [-85, 69], [-60, 53], [-66, 45], [-81, 31], [-81, 25], [-97, 26], [-97, 19], [-87, 21], [-83, 9], [-105, 20], [-124, 40], [-130, 54], [-160, 57]],
  [[-80, 8], [-62, 10], [-50, 0], [-35, -7], [-40, -22], [-58, -38], [-68, -54], [-74, -48], [-71, -18], [-81, -5]], [[-55, 60], [-20, 70], [-20, 81], [-60, 81], [-68, 76]],
];
export const ll = (lon, lat, R = 10) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return V(Math.cos(b) * Math.cos(a) * R, Math.sin(b) * R, -Math.cos(b) * Math.sin(a) * R); };
export function makeGlobe(scene) {
  const g = new THREE.Group(); scene.add(g);
  const geo = new THREE.IcosahedronGeometry(10, 44), p = geo.attributes.position, col = [], c = new THREE.Color(), r = rng(3), v = V(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); v.normalize();
    const lat = Math.asin(v.y) * 180 / Math.PI, lon = Math.atan2(-v.z, v.x) * 180 / Math.PI, land = lat < -72 || LAND.some(P => inside(P, lon, lat));
    if (Math.abs(lat) > 72) c.set('#eef5f8'); else if (!land) c.set('#2f86c4').offsetHSL(0, 0, (r() - 0.5) * 0.03); else c.set(lat < 33 && lat > 15 && lon < 58 && lon > -18 ? '#e3c27c' : Math.abs(lat) < 14 ? '#4f9e4a' : lat > 55 ? '#8db58a' : '#7bb35a').offsetHSL(0, 0, (r() - 0.5) * 0.05);
    for (let k = 0; k < 3; k++) { col.push(c.r, c.g, c.b); if (land) { const q = V(p.getX(i + k), p.getY(i + k), p.getZ(i + k)).setLength(10.09); p.setXYZ(i + k, q.x, q.y, q.z); } }
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); mesh(g, geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  mesh(g, new THREE.SphereGeometry(10.7, 40, 24), new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: 0.14, side: THREE.BackSide, depthWrite: false })).castShadow = false;
  const ring = (a, b, R, rad, m) => { const n = 160, pts = Array.from({ length: 41 }, (_, i) => ll(lerp(a, b, i / 40), 0, R)); const o = mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, rad, 8), m); o.castShadow = o.receiveShadow = false; return o; };
  const eq = mesh(g, new THREE.TorusGeometry(10.13, 0.028, 5, 200).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })); eq.castShadow = false;
  const A = 9.5, B = A + 10560 / 40075 * 360, line = ring(A, B, 10.2, 0.13, new THREE.MeshBasicMaterial({ color: '#ff8a1f' })), glow = ring(A, B, 10.2, 0.3, new THREE.MeshBasicMaterial({ color: '#ffb35c', transparent: true, opacity: 0.35, depthWrite: false }));
  const st = [], q = rng(12); for (let i = 0; i < 900; i++) { const u = q() * 2 - 1, a = q() * 6.283, w = Math.sqrt(1 - u * u); st.push(w * Math.cos(a) * 400, u * 400, w * Math.sin(a) * 400); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, fog: false })));
  const set = k => { for (const o of [line, glow]) o.geometry.setDrawRange(0, Math.floor(clamp(k) * 160) * 8 * 6); return lerp(A, B, clamp(k)); };
  return { g, set, line, glow };
}

// ------------------------------------------------------------ props
export function makeCow() {
  const g = new THREE.Group(), W = '#f6f3ec', K = '#33302e', P = '#eab0a4';
  box(g, 1.7, 0.85, 0.75, W, 0, 1.1, 0); box(g, 0.6, 0.6, 0.77, K, 0.35, 1.2, 0); box(g, 0.45, 0.4, 0.78, K, -0.5, 1.0, 0); box(g, 0.4, 0.22, 0.4, P, 0.4, 0.62, 0);
  for (const x of [-0.65, 0.65]) for (const z of [-0.25, 0.25]) { box(g, 0.18, 0.75, 0.18, W, x, 0.4, z); box(g, 0.2, 0.12, 0.2, K, x, 0.06, z); }
  box(g, 0.06, 0.8, 0.06, W, 0.9, 0.98, 0); box(g, 0.1, 0.18, 0.1, K, 0.9, 0.52, 0); bake(g);
  const h = new THREE.Group(); h.userData.keep = true; h.position.set(-0.9, 1.45, 0); g.add(h);
  box(h, 0.55, 0.42, 0.42, W, -0.25, 0.1, 0); box(h, 0.22, 0.3, 0.44, P, -0.52, 0.0, 0); box(h, 0.3, 0.2, 0.44, K, -0.1, 0.24, 0);
  for (const q of [-1, 1]) { box(h, 0.1, 0.12, 0.26, K, 0.0, 0.2, q * 0.32); box(h, 0.07, 0.18, 0.07, '#e6d9b8', 0.0, 0.42, q * 0.15); box(h, 0.06, 0.09, 0.03, '#17181a', -0.36, 0.2, q * 0.225); box(h, 0.03, 0.05, 0.06, K, -0.635, 0.03, q * 0.1); }
  bake(h); g.userData.head = h; return g;
}
export function makeToilet() {                                          // door on the +x side
  const g = new THREE.Group(), B = '#2f7fc4', D = '#276ba6';
  box(g, 1.3, 0.12, 1.3, '#5b646c', 0, 0.06, 0); box(g, 0.07, 2.2, 1.24, B, -0.6, 1.2, 0); for (const q of [-1, 1]) { box(g, 1.24, 2.2, 0.07, B, 0, 1.2, q * 0.6); for (let i = 0; i < 3; i++) box(g, 0.3, 1.6, 0.03, D, -0.38 + i * 0.38, 1.15, q * 0.645); }
  box(g, 1.4, 0.1, 1.4, '#f1f4f6', 0, 2.35, 0); box(g, 1.0, 0.16, 1.0, '#f1f4f6', 0, 2.46, 0); mesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.6, 7), '#dfe4e8', -0.45, 2.7, 0.4); box(g, 0.06, 0.24, 1.2, '#f1f4f6', 0.6, 2.2, 0);
  bake(g); const d = new THREE.Group(); d.userData.keep = true; d.position.set(0.62, 0.12, 0.58); g.add(d); box(d, 0.06, 1.98, 1.14, '#4b9bdc', 0, 0.99, -0.57); box(d, 0.03, 1.5, 0.8, D, 0.035, 1.0, -0.57); box(d, 0.08, 0.1, 0.16, '#f1f4f6', 0.05, 1.0, -1.02); bake(d); g.userData.door = d; return g;
}
export function makeTanker() {                                         // clearly imaginary: glows and you can see through it
  const g = new THREE.Group(), a = new THREE.MeshStandardMaterial({ color: '#7fe0ff', emissive: '#39b8e8', emissiveIntensity: 0.35, transparent: true, opacity: 0.4, flatShading: true, depthWrite: false }), e = new THREE.MeshBasicMaterial({ color: '#c9f5ff', transparent: true, opacity: 0.75 });
  mesh(g, new THREE.CylinderGeometry(1.3, 1.3, 7.6, 14).rotateZ(Math.PI / 2), a, -1.2, 2.35, 0); for (const x of [-5, -3.1, -1.2, 0.7, 2.6]) mesh(g, new THREE.TorusGeometry(1.31, 0.045, 5, 24).rotateY(Math.PI / 2), e, x, 2.35, 0);
  box(g, 9.5, 0.25, 1.4, a, 0, 0.9, 0); box(g, 2.0, 2.5, 2.4, a, 4.2, 1.95, 0); for (const y of [0.72, 3.2]) for (const q of [-1, 1]) box(g, 2.0, 0.06, 0.06, e, 4.2, y, q * 1.2); for (const x of [3.2, 5.2]) for (const q of [-1, 1]) box(g, 0.06, 2.5, 0.06, e, x, 1.95, q * 1.2);
  const ws = []; for (const x of [4.1, -2.6, -3.9]) for (const q of [-1, 1]) { const w = new THREE.Group(); w.userData.keep = true; w.position.set(x, 0.55, q * 1.05); g.add(w); mesh(w, new THREE.CylinderGeometry(0.55, 0.55, 0.35, 14).rotateX(Math.PI / 2), a); mesh(w, new THREE.TorusGeometry(0.52, 0.04, 5, 18), e, 0, 0, q * 0.18); box(w, 0.9, 0.07, 0.05, e, 0, 0, q * 0.18); box(w, 0.07, 0.9, 0.05, e, 0, 0, q * 0.18); ws.push(w); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); g.userData.wheels = ws; g.userData.edge = e; return g;
}
export function makePitch(scene) {                                      // 105 x 68, long side beside the track, centred on x = 0
  const S = new Stage(scene), Z = -46, W = '#f4f7f2';
  for (let i = 0; i < 10; i++) S.box(10.5, 0.05, 68, i % 2 ? '#58ad4c' : '#66bb58', -47.25 + i * 10.5, -0.02, Z);
  const ln = (w, d, x, z) => S.box(w, 0.03, d, W, x, 0.03, z), T = 0.45;
  for (const q of [-1, 1]) { ln(T, 68, q * 52.5, Z); ln(105, T, 0, Z + q * 34); ln(T, 40, q * 36, Z); ln(16.5, T, q * 44.25, Z + 20); ln(16.5, T, q * 44.25, Z - 20); ln(T, 18, q * 47, Z); ln(5.5, T, q * 49.75, Z + 9); ln(5.5, T, q * 49.75, Z - 9);
    for (const z of [-3.66, 3.66]) S.box(0.22, 2.44, 0.22, '#ffffff', q * 52.5, 1.22, Z + z); S.box(0.22, 0.22, 7.5, '#ffffff', q * 52.5, 2.44, Z); S.box(0.05, 2.2, 7.3, '#dfe8ec', q * 54.2, 1.1, Z); }
  ln(T, 68, 0, Z); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; S.box(2.1, 0.03, T, W, Math.cos(a) * 9.15, 0.03, Z + Math.sin(a) * 9.15, -a + Math.PI / 2); }
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) S.box(12, 0.7 * (i + 1), 1, ['#d8453a', '#f4f1ea'][i % 2], -32 + 0 * q + (q > 0 ? 64 : 0), 0.35 * (i + 1), Z - 39 - i);
  for (const x of [-52.5, 52.5]) for (const z of [-12, -80]) { S.box(0.1, 1.6, 0.1, '#f2c230', x, 0.8, z); S.box(0.6, 0.4, 0.05, '#d8453a', x + 0.3, 1.4, z); }
  const r = rng(31); for (let i = 0; i < 120; i++) { const x = -150 + r() * 420, z = -170 + r() * 260; if (z > -92 && z < 16 && x < 66) continue; if (z > -14 && z < 14) continue; (r() > 0.45 ? pine : tree)(S, x, z, 1.4 + r() * 1.3, r); }
  S.flush(); return S;
}
export function makeSky(scene) {                                        // the imaginary track: a ribbon of light above the clouds
  const g = new THREE.Group(); scene.add(g); const r = rng(21), m = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false });
  box(g, 1600, 0.12, 11, new THREE.MeshStandardMaterial({ color: '#3a4d78', emissive: '#4a7fd0', emissiveIntensity: 0.35, flatShading: true }), 0, -0.07, 0);
  for (const q of [-1, 1]) { box(g, 1600, 0.12, 0.35, m('#9ff0ff', 1), 0, 0.03, q * 5.4); box(g, 1600, 0.02, 2.4, m('#7fe0ff', 0.25), 0, 0.0, q * 6.4); }
  const t = new THREE.Group(); g.add(t); for (let i = -12; i < 40; i++) box(t, 5, 0.02, 0.25, m('#dffaff', 0.95), i * 16, 0.02, 0);
  const cm = new THREE.MeshStandardMaterial({ color: '#ffe3d6', emissive: '#e79a9a', emissiveIntensity: 0.3, flatShading: true }), c = new THREE.Group(); g.add(c);
  for (let k = 0; k < 3; k++) { const o = new THREE.Group(); o.userData.keep = true; if (!k) { for (let i = 0; i < 120; i++) mesh(o, new THREE.IcosahedronGeometry(9 + r() * 12, 1).scale(1.5, 0.55, 1.3), cm, r() * 300, -15 - r() * 9, (r() - 0.5) * 420); for (let i = 0; i < 130; i++) mesh(o, new THREE.IcosahedronGeometry(15 + r() * 8, 1).scale(1.5, 0.45, 1.3), cm, r() * 300, -25 - r() * 6, (r() - 0.5) * 300); bake(o); c.add(o); } else { const q = c.children[0].clone(); c.add(q); } c.children[k].position.x = (k - 1) * 300; }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { g, set: d => { t.position.x = -(d % 16); c.position.x = -((d * 0.25) % 300); } };
}
