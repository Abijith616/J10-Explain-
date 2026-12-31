// Sets and props for the short 24-hour film. Every road runs along x and cars head +x, in metres.
import * as THREE from 'three';
import { V, clamp, lerp, rng, hash, M, mesh, box, bake, Stage, pine, tree, hill, peak } from './kit.js';
import { inside } from './cut.js';
export const L = 240;                                                   // one repeating length of road
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ------------------------------------------------------------ countries: coast, green, desert, snow, city
const LOOK = {
  coast: { g: '#b9cf7e', v: '#d8cf9c', hills: ['#94bf6c', '#a9c776', '#86b36a'] }, green: { g: '#93c86c', v: '#c9c5ba', hills: ['#86bd66', '#77ae62', '#9cc873'] },
  desert: { g: '#e6c084', v: '#d6a968', hills: ['#d79a5f', '#c98352', '#e0ab70'] }, snow: { g: '#eef4f8', v: '#dbe5ec', hills: ['#dfe9f0', '#cfdde7'] }, city: { g: '#aeb6b4', v: '#cfd2d2', hills: ['#a9b7c2', '#b7c3cc'] },
};
export function makeCountry(scene, kind) {
  const K = LOOK[kind], base = new Stage(scene), r = rng(kind.length * 7 + kind.charCodeAt(0)), g = new THREE.Group(); scene.add(g); g.add(base.g);
  if (kind === 'coast') base.box(2400, 0.1, 826, K.g, 0, -0.14, 387); else base.box(2400, 0.1, 1600, K.g, 0, -0.14, 0);
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, s = Math.sin(a), x = Math.cos(a) * (430 + r() * 60), z = s * (300 + r() * 60); if (Math.abs(s) < 0.16 || (kind === 'coast' && z < 0)) continue;
    if (kind === 'snow') peak(base, x, z, 70 + r() * 40, 90 + r() * 80, r() * 3); else if (kind === 'desert' && i % 3) base.geo(K.hills[i % 3], new THREE.CylinderGeometry(34 + r() * 26, 48 + r() * 26, 44 + r() * 40, 7), x, 18, z, r() * 3);
    else if (kind === 'city' && i % 2) { for (let k = 0; k < 5; k++) { const h = 50 + r() * 120; base.box(26, h, 26, ['#8fa6b8', '#a3b6c4', '#7d95a8'][k % 3], x + (k - 2) * 32, h / 2, z * 0.8 + r() * 30); } } else hill(base, x, z, 85 + r() * 40, 26 + r() * 40, 70, K.hills[i % K.hills.length]); }
  if (kind === 'coast') { base.box(2400, 0.1, 900, '#3f9fcb', 0, -0.10, -476); base.box(2400, 0.1, 9, '#f0dfb0', 0, -0.09, -24); base.box(2400, 0.1, 1.6, '#e9f6fa', 0, -0.08, -29); for (let i = 0; i < 70; i++) base.box(8 + r() * 26, 0.05, 0.7, '#8fcce4', -500 + r() * 1000, -0.04, -40 - r() * 260); for (let i = 0; i < 5; i++) hill(base, -420 + i * 210, -470, 60 + r() * 50, 18 + r() * 24, 30, '#7fb0a0'); }
  base.flush();
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e6eef4', emissiveIntensity: 0.55, flatShading: true, fog: false }), cg = new THREE.Group(); base.g.add(cg);
  if (kind !== 'desert') for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, d = 330 + r() * 160, y = 110 + r() * 90; for (let k = 0; k < 4; k++) mesh(cg, new THREE.IcosahedronGeometry(14 + r() * 14, 1).scale(1.3, 0.6, 1.3), cm, Math.cos(a) * d + (k - 1.5) * 16 * Math.sin(a), y + r() * 6, Math.sin(a) * d - (k - 1.5) * 16 * Math.cos(a)); }
  bake(cg); cg.children.forEach(c => { c.castShadow = c.receiveShadow = false; });
  const S = new Stage(scene); scene.remove(S.g);
  S.box(L, 0.1, 11, kind === 'desert' ? '#6d6660' : '#565b64', L / 2, -0.05, 0); for (const q of [-1, 1]) { S.box(L, 0.1, 2, K.v, L / 2, -0.07, q * 6.4); S.box(L, 0.012, 0.18, '#f1f0ea', L / 2, 0.004, q * 5); }
  for (let i = 0; i < L / 15; i++) S.box(6, 0.012, 0.18, kind === 'desert' ? '#f3c94e' : '#f1f0ea', 7.5 + i * 15, 0.004, 0);
  const put = (n, a, b, f) => { for (const q of [-1, 1]) { if (kind === 'coast' && q < 0) continue; for (let i = 0; i < n; i++) f(r() * L, q * (a + r() * (b - a)), i, q); } };
  if (kind === 'coast') { S.box(L, 0.5, 0.3, '#e9e4d6', L / 2, 0.2, -8.2); for (let i = 0; i < 24; i++) S.box(0.5, 0.8, 0.5, '#e9e4d6', 5 + i * 10, 0.4, -8.2); put(40, 32, 110, (x, z) => (r() > 0.6 ? pine : tree)(S, x, z, 1.2 + r() * 1.2, r)); }
  if (kind === 'green') put(26, 15, 110, (x, z) => (r() > 0.45 ? pine : tree)(S, x, z, 1.3 + r() * 1.3, r));
  if (kind === 'desert') { put(12, 11, 80, (x, z) => { const s = 0.8 + r() * 0.8, c = '#5f9a5b'; S.box(0.5 * s, 3.4 * s, 0.5 * s, c, x, 1.7 * s, z); S.box(1.2 * s, 0.4 * s, 0.4 * s, c, x + 0.7 * s, 1.5 * s, z); S.box(0.4 * s, 1.2 * s, 0.4 * s, c, x + 1.2 * s, 2.1 * s, z); S.box(1 * s, 0.4 * s, 0.4 * s, c, x - 0.6 * s, 2 * s, z); S.box(0.4 * s, 1 * s, 0.4 * s, c, x - 1 * s, 2.4 * s, z); }); put(18, 9, 90, (x, z) => S.geo('#c08a5a', new THREE.IcosahedronGeometry(0.5 + r() * 1.4, 0).scale(1.3, 0.8, 1), x, 0.2, z, r() * 3)); }
  if (kind === 'snow') { put(30, 13, 90, (x, z) => { const s = 1.3 + r() * 1.2; pine(S, x, z, s, r); S.geo('#f7fbfd', new THREE.ConeGeometry(0.62 * s, 1.25 * s, 6), x, 4.0 * s, z); S.geo('#f7fbfd', new THREE.ConeGeometry(0.98 * s, 1.0 * s, 6), x, 3.15 * s, z); }); for (const q of [-1, 1]) S.box(L, 0.5, 1.6, '#f9fcfe', L / 2, 0.15, q * 7.8); put(8, 26, 60, (x, z) => peak(S, x, z, 12 + r() * 9, 16 + r() * 12, r() * 3)); }
  if (kind === 'city') { for (const q of [-1, 1]) for (let i = 0; i < 12; i++) { const w = 13 + r() * 5, h = 14 + r() * 34, x = 10 + i * 20, z = q * (20 + r() * 5), c = ['#e8c39a', '#d98f73', '#c9d3da', '#9fb7c6', '#efe3c8'][Math.floor(r() * 5)]; S.box(w, h, 13, c, x, h / 2, z); S.box(w + 0.6, 0.7, 13.6, '#5b646d', x, h, z); for (let y = 3.2; y < h - 2; y += 3.4) for (let k = 0; k < 4; k++) S.box(w / 6, 1.7, 0.2, '#46606f', x - w / 2 + w * (k + 0.5) / 4, y, z - q * 6.55); } for (let i = 0; i < 8; i++) for (const q of [-1, 1]) { S.box(0.18, 6, 0.18, '#4b535b', 15 + i * 30, 3, q * 8); S.box(0.3, 0.16, 1.6, '#4b535b', 15 + i * 30, 6, q * 7.4); } }
  S.flush();
  const parts = []; for (let i = 0; i < 6; i++) { const c = i ? parts[0].clone() : S.g; parts.push(c); g.add(c); }
  // d = distance travelled; side -1 / 1 shows only the strips behind / ahead of x = 0
  return { g, base: base.g, set: (d, side = 0) => { g.visible = true; parts.forEach((c, i) => { c.visible = !side || (side < 0 ? i < 3 : i >= 3); c.position.x = (i - 3) * L - (((d % L) + L) % L); }); } };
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


// ------------------------------------------------------------ the fuel gauge, as you see it from the driver's seat. Faces +z
export function makeGauge() {
  const g = new THREE.Group(), K = '#1a1d21';
  box(g, 9, 9, 0.5, '#24282d', 0, 0, -0.75); box(g, 9, 0.12, 0.3, '#f07a26', 0, 2.05, -0.5); box(g, 9, 0.12, 0.3, '#f07a26', 0, -2.35, -0.5);
  mesh(g, new THREE.CylinderGeometry(1.75, 1.9, 0.5, 40).rotateX(Math.PI / 2), '#8b949c', 0, 0, -0.35); mesh(g, new THREE.CylinderGeometry(1.6, 1.6, 0.5, 40).rotateX(Math.PI / 2), K, 0, 0, -0.32);
  const face = canvas(1024, 1024, c => { c.fillStyle = '#f5f1e6'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512);
    const A = u => (-210 + u * 240) * Math.PI / 180; c.lineCap = 'butt'; c.lineWidth = 58; c.strokeStyle = '#d8332a'; c.beginPath(); c.arc(0, 0, 420, A(0), A(0.17)); c.stroke();
    for (let i = 0; i <= 16; i++) { c.save(); c.rotate(A(i / 16)); const b = i % 4 === 0; c.fillStyle = '#22272d'; c.fillRect(b ? 350 : 395, b ? -9 : -4, b ? 110 : 64, b ? 18 : 8); c.restore(); }
    c.fillStyle = '#22272d'; c.save(); c.translate(-10, 250); c.fillRect(-60, -80, 96, 150); c.fillRect(-76, 62, 128, 20); c.fillStyle = '#f5f1e6'; c.fillRect(-42, -60, 60, 44); c.strokeStyle = '#22272d'; c.lineWidth = 13; c.beginPath(); c.moveTo(36, 0); c.lineTo(64, 0); c.lineTo(64, 40); c.quadraticCurveTo(80, 62, 92, 36); c.lineTo(92, -36); c.lineTo(62, -68); c.stroke(); c.restore(); });
  const f = mesh(g, new THREE.CircleGeometry(1.52, 48), new THREE.MeshStandardMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.25, roughness: 0.9 }), 0, 0, -0.06); f.castShadow = false;
  const n = new THREE.Group(); n.position.set(0, 0, 0.06); g.add(n); box(n, 1.35, 0.085, 0.05, '#e2401f', 0.5, 0, 0); mesh(n, new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20).rotateX(Math.PI / 2), K);
  const lamp = new THREE.MeshStandardMaterial({ color: '#5a3a18', emissive: '#ff9a1f', emissiveIntensity: 0 }); mesh(g, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16).rotateX(Math.PI / 2), lamp, 2.02, -1.45, -0.42);
  // your hand: one finger out
  const h = new THREE.Group(), sk = '#c8713f'; g.add(h); box(h, 0.26, 1.15, 0.28, sk, 0, -0.55, 0); for (let i = 1; i < 4; i++) box(h, 0.26, 0.5, 0.42, sk, i * 0.28, -1.2, 0.08); box(h, 1.15, 0.95, 0.44, sk, 0.42, -1.7, 0); const th = box(h, 0.26, 0.8, 0.3, sk, -0.2, -1.55, 0.18); th.rotation.z = 0.5; box(h, 1.3, 0.5, 0.62, '#1f9a5c', 0.42, -2.35, 0); box(h, 1.1, 3, 0.56, '#1f9a5c', 0.42, -4, 0);
  return { g, hand: h, set: (u, l) => { n.rotation.z = (210 - u * 240) * Math.PI / 180; lamp.emissiveIntensity = l * 2.2; lamp.color.set(l > 0.1 ? '#ffb347' : '#5a3a18'); } };
}

// ------------------------------------------------------------ roadside speed camera; lens looks along -x, photo comes out of the +z side
export function makeSpeedCam() {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
  box(s, 0.3, 3, 0.3, '#6c757d', 0, 1.5, 0); box(s, 0.9, 0.2, 0.9, '#4a525a', 0, 0.1, 0); box(s, 1.3, 1.15, 0.95, '#f4c22b', 0, 3.4, 0); box(s, 1.4, 0.14, 1.05, '#2b323b', 0, 4.03, 0); box(s, 1.0, 0.1, 0.04, '#15181b', 0, 2.95, 0.48);
  mesh(s, new THREE.CylinderGeometry(0.3, 0.34, 0.3, 16).rotateZ(Math.PI / 2), '#2b323b', -0.72, 3.55, 0.12); mesh(s, new THREE.CylinderGeometry(0.2, 0.2, 0.32, 16).rotateZ(Math.PI / 2), '#7fb7d8', -0.74, 3.55, 0.12); box(s, 0.1, 0.3, 0.7, '#fffbe8', -0.68, 3.1, 0); box(s, 0.5, 0.4, 0.06, '#e8edf0', 0, 3.6, 0.48); bake(s);
  const fl = mesh(g, new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, fog: false }), -0.9, 3.2, 0.1); fl.castShadow = fl.receiveShadow = false;
  const p = new THREE.Group(); g.add(p); p.position.z = 0.56;
  const pic = canvas(640, 520, c => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 640, 520); c.save(); c.beginPath(); c.rect(34, 34, 572, 400); c.clip(); c.fillStyle = '#a9dbf0'; c.fillRect(0, 0, 640, 520); c.fillStyle = '#7fb45f'; c.beginPath(); c.ellipse(150, 215, 220, 70, 0, 0, 7); c.fill(); c.fillStyle = '#93c06e'; c.beginPath(); c.ellipse(500, 220, 240, 55, 0, 0, 7); c.fill(); c.fillStyle = '#93c86c'; c.fillRect(0, 215, 640, 320); c.fillStyle = '#565b64'; c.beginPath(); c.moveTo(302, 215); c.lineTo(338, 215); c.lineTo(590, 440); c.lineTo(50, 440); c.fill(); c.fillStyle = '#f6f4ec'; for (const [y, h, w] of [[228, 14, 4], [258, 26, 8], [306, 44, 14], [376, 60, 22]]) c.fillRect(320 - w / 2, y, w, h); c.fillStyle = 'rgba(240,232,210,.75)'; for (const [x, y, q] of [[380, 330, 26], [420, 318, 34], [462, 334, 24], [350, 345, 16]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } c.restore(); });
  mesh(p, new THREE.BoxGeometry(2.3, 1.87, 0.04), '#fbfaf5'); const q = mesh(p, new THREE.PlaneGeometry(2.3, 1.87), new THREE.MeshStandardMaterial({ map: pic, emissive: '#ffffff', emissiveMap: pic, emissiveIntensity: 0.3 }), 0, 0, 0.03); q.castShadow = false;
  return { g, photo: p, set: (flash, out) => { fl.visible = flash > 0.02; fl.scale.setScalar(0.4 + 2.2 * flash); fl.material.opacity = clamp(flash) * 0.9; p.visible = out > 0.01; p.position.y = lerp(3.4, 1.9, out); p.position.z = 0.5; } };
}

// ------------------------------------------------------------ border post at x = 0
export function makeBorder() {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
  box(s, 0.7, 0.014, 11, '#ffffff', 0, 0.012, 0); box(s, 3.4, 3, 3, '#eef1f2', -1, 1.5, -9.6); box(s, 4.4, 0.3, 4, '#c8473c', -1, 3.1, -9.6); box(s, 1.8, 1.2, 0.1, '#5f8296', -1, 1.9, -8.08); box(s, 0.5, 1.2, 0.5, '#4a525a', 0, 0.6, -6.4);
  for (const [z, c] of [[-13, 0], [8.4, 0]]) { box(s, 0.16, 8, 0.16, '#d5dade', 0.3, 4, z); }
  bake(s);
  const flags = [[-13, ['#2f8f57', '#ffffff', '#2f8f57']], [8.4, ['#e8a33a', '#d8553a', '#e8a33a']]].map(([z, cs]) => { const f = new THREE.Group(); f.position.set(0.3, 7.2, z); g.add(f); const cells = []; for (let i = 0; i < 7; i++) cs.forEach((c, k) => cells.push([mesh(f, new THREE.BoxGeometry(0.46, 0.55, 0.05), c, 0.3 + i * 0.44, 0.55 - k * 0.55, 0), i])); return cells; });
  const arm = new THREE.Group(); arm.position.set(0, 1.15, -6.4); g.add(arm); for (let i = 0; i < 9; i++) box(arm, 0.18, 0.3, 1.25, i % 2 ? '#ffffff' : '#d8332a', 0, 0, 0.6 + i * 1.25);
  return { g, set: t => { arm.rotation.x = -1.25; for (const f of flags) for (const [m, i] of f) { m.position.z = 0.16 * Math.sin(t * 7 - i * 0.8) * (i + 1) / 4; } } };
}

// ------------------------------------------------------------ airliner, nose at +x, about 36 m long, origin at the middle of the cabin
export function makePlane() {
  const g = new THREE.Group(), W = '#f4f7f9', B = '#2f6fb0', G = '#b9c4cc';
  mesh(g, new THREE.CylinderGeometry(2, 2, 24, 14).rotateZ(Math.PI / 2), W); mesh(g, new THREE.SphereGeometry(2, 14, 10).scale(2, 1, 1), W, 12, 0, 0); mesh(g, new THREE.CylinderGeometry(2, 0.5, 8, 14).rotateZ(-Math.PI / 2).rotateX(Math.PI), W, -16, 0.5, 0).rotation.z = -0.1;
  box(g, 1.1, 0.7, 2.3, '#33424e', 14.1, 0.75, 0); for (const q of [-1, 1]) { box(g, 26, 0.28, 0.06, B, 0, -0.35, q * 1.99); for (let i = 0; i < 20; i++) box(g, 0.5, 0.62, 0.08, '#41586a', -10.5 + i * 1.1, 0.5, q * 1.95); }
  const wing = (x, y, r, s, t, sw, th, m) => { for (const q of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(-r, 0); f.lineTo(-sw - t, s); f.lineTo(-sw, s); f.closePath(); const e = new THREE.ExtrudeGeometry(f, { depth: th, bevelEnabled: false }).rotateX(Math.PI / 2); if (q < 0) { e.scale(1, 1, -1); const ix = e.toNonIndexed(), p = ix.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = V(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, a.x, a.y, a.z); } ix.computeVertexNormals(); const o = mesh(g, ix, m, x, y, 0); o.rotation.x = 0.07; } else { const o = mesh(g, e, m, x, y, 0); o.rotation.x = -0.07; } } };
  wing(5, -0.9, 7.5, 17, 2.2, 8, 0.4, G); wing(-15.5, 1.2, 3.6, 6.5, 1.4, 3.2, 0.25, G);
  { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(-5, 0); f.lineTo(-6.8, 6.4); f.lineTo(-4.2, 6.4); f.closePath(); mesh(g, new THREE.ExtrudeGeometry(f, { depth: 0.35, bevelEnabled: false }), B, -13.2, 1.6, -0.17); }
  for (const q of [-1, 1]) { mesh(g, new THREE.CylinderGeometry(1.05, 0.8, 3.6, 12).rotateZ(-Math.PI / 2), B, 3.2, -2.1, q * 6.2); mesh(g, new THREE.CylinderGeometry(0.85, 0.85, 0.1, 12).rotateZ(Math.PI / 2), '#2b323b', 5.05, -2.1, q * 6.2); }
  bake(g); return g;
}

// ------------------------------------------------------------ mum's kitchen: back wall at z = -1.6, open towards +z
export function makeKitchen() {
  const g = new THREE.Group(); box(g, 9, 0.1, 6, '#d9b48a', 0, -0.05, 1); for (let i = 0; i < 9; i++) box(g, 0.03, 0.02, 6, '#c59d72', -4 + i, 0.005, 1);
  box(g, 9, 5, 0.2, '#f3dfb4', 0, 2.5, -1.7); box(g, 9, 1.25, 0.06, '#8fc0b4', 0, 0.62, -1.58);
  box(g, 1.7, 1.5, 0.08, '#ffffff', -1.0, 2.45, -1.58); box(g, 1.5, 1.3, 0.06, new THREE.MeshBasicMaterial({ color: '#a9dcf0' }), -1.0, 2.45, -1.55); box(g, 1.5, 0.35, 0.06, new THREE.MeshBasicMaterial({ color: '#93c86c' }), -1.0, 1.97, -1.54); box(g, 0.07, 1.4, 0.1, '#ffffff', -1.0, 2.45, -1.52); for (const q of [-1, 1]) box(g, 0.42, 1.8, 0.14, '#e2705a', -1.0 + q * 0.95, 2.45, -1.46);
  box(g, 3.6, 0.95, 0.8, '#fbf6ea', 1.4, 0.47, -1.15); box(g, 3.7, 0.08, 0.9, '#8a5a3a', 1.4, 0.98, -1.13); for (let i = 0; i < 3; i++) { box(g, 1.05, 0.75, 0.04, '#e9dfc8', 0.25 + i * 1.15, 0.45, -0.74); box(g, 0.3, 0.05, 0.06, '#8d959c', 0.25 + i * 1.15, 0.72, -0.7); }
  mesh(g, new THREE.CylinderGeometry(0.3, 0.27, 0.36, 14), '#d8453a', 0.75, 1.2, -1.1); mesh(g, new THREE.CylinderGeometry(0.31, 0.31, 0.05, 14), '#b9342b', 0.75, 1.4, -1.1); box(g, 0.14, 0.07, 0.07, '#2b323b', 0.75, 1.46, -1.1);
  box(g, 2.6, 0.85, 0.5, '#8fc0b4', 1.6, 2.75, -1.4); mesh(g, new THREE.CylinderGeometry(0.12, 0.1, 0.2, 10), '#f4f1ea', 1.7, 1.12, -1.0); mesh(g, new THREE.CylinderGeometry(0.2, 0.15, 0.26, 8), '#c9714a', -1.6, 1.72, -1.38); mesh(g, new THREE.IcosahedronGeometry(0.26, 0), '#5aa548', -1.6, 2.0, -1.38);
  bake(g); return g;
}

// ------------------------------------------------------------ a window seat; the wall and window are at z = -0.75, the seat faces +x
export function makeCabin() {
  const g = new THREE.Group(), W = '#eceff1', X = 0.62, Y = 1.32, a = 0.36, b = 0.5; g.userData = {};
  { const s = new THREE.Shape(); s.moveTo(-4, -1); s.lineTo(4, -1); s.lineTo(4, 4); s.lineTo(-4, 4); for (const x of [X - 1.55, X, X + 1.55]) { const h = new THREE.Path(); h.absellipse(x, Y, a, b, 0, Math.PI * 2, true); s.holes.push(h); } mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 24 }), W, 0, 0, -0.85); }
  for (const x of [X - 1.55, X, X + 1.55]) mesh(g, new THREE.TorusGeometry(1, 0.13, 6, 28).scale(a * 1.08, b * 1.06, 0.4), '#d3d9dd', x, Y, -0.74);
  box(g, 8, 1.6, 1.1, '#dfe4e7', 0, 3.2, -0.4); box(g, 8, 0.06, 1.14, new THREE.MeshBasicMaterial({ color: '#c3ccd2' }), 0, 2.38, -0.4); box(g, 8, 0.1, 6, '#7e8994', 0, -0.05, 1);
  const seat = x => { box(g, 0.62, 0.22, 0.72, '#3565a0', x, 0.42, 0); const k = box(g, 0.2, 1.15, 0.72, '#3565a0', x - 0.36, 0.95, 0); k.rotation.z = 0.12; const h = box(g, 0.18, 0.3, 0.5, '#f0f2f4', x - 0.43, 1.46, 0); h.rotation.z = 0.12; box(g, 0.5, 0.4, 0.6, '#59636c', x, 0.15, 0); }; seat(0); seat(2.0);
  box(g, 0.62, 0.05, 0.7, '#f7f7f4', 0.72, 0.78, 0); box(g, 0.04, 0.5, 0.05, '#aeb8bf', 1.03, 0.55, 0.3);
  mesh(g, new THREE.CylinderGeometry(0.19, 0.14, 0.05, 16), '#ffffff', 0.68, 0.83, 0.08); mesh(g, new THREE.IcosahedronGeometry(0.09, 1).scale(1.3, 0.7, 1), '#c9803f', 0.66, 0.88, 0.05); mesh(g, new THREE.IcosahedronGeometry(0.055, 0), '#5aa548', 0.76, 0.88, 0.12); mesh(g, new THREE.IcosahedronGeometry(0.05, 0), '#e2604a', 0.68, 0.87, 0.18); mesh(g, new THREE.CylinderGeometry(0.055, 0.045, 0.16, 12), new THREE.MeshStandardMaterial({ color: '#ffb02e', emissive: '#ff9a10', emissiveIntensity: 0.3 }), 0.9, 0.88, -0.18); mesh(g, new THREE.BoxGeometry(0.14, 0.05, 0.1), '#f2d9a2', 0.88, 0.83, 0.24);
  bake(g); return g;
}
