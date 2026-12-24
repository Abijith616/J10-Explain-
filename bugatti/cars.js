// One parametric low-poly body for the little city car AND the finished monster, so one can morph into the other.
// Everything faces +x, metres, wheels on y=0. No badges, no text.
// buildCar(spec) -> Group with userData.parts = { name: Group }. Each part pivots on its own centre (userData.home = position in the car).
import * as THREE from 'three';
import { V, clamp, lerp, smooth, M, mesh, box, bake } from './kit.js';

export const COL = { blue: '#9ad8ee', cream: '#efe6d2', dark: '#2b2f36', carbon: '#3b414b', chrome: '#dde3e8', silver: '#b9c1c9', orange: '#f07a26', tyre: '#202226' };
export const GLASS = new THREE.MeshStandardMaterial({ color: '#b9dcea', transparent: true, opacity: 0.34, roughness: 0.12, flatShading: true, depthWrite: false, side: THREE.DoubleSide });
const DS = (c, o = {}) => M(c, { side: THREE.DoubleSide, roughness: 0.55, ...o });
const LIT = () => M('#fff7dc', { emissive: '#fff0b8', emissiveIntensity: 0.45, roughness: 0.3 });
const RED = () => M('#c22a22', { emissive: '#ff2a1a', emissiveIntensity: 0.25, roughness: 0.4 });

// ------------------------------------------------------------ specs (all plain numbers: lerpSpec works on everything)
export const FIAT = {
  fx: 1.07, rx: -1.2, ar: 0.35, ay: 0.29, wr: 0.29, ww: 0.17, wz: 0.70,           // axles, arch radius / centre, wheel radius / width / track
  xf: [1.66, 1.75, 1.78, 1.78, 1.74, 1.63], xr: [-1.64, -1.75, -1.78, -1.77, -1.74, -1.69],
  bf: [0.24, 0.26, 0.27, 0.27, 0.24, 0.17], br: [0.14, 0.17, 0.18, 0.17, 0.14, 0.1],
  wp: [0.92, 0.98, 1, 1, 0.98, 0.91], w: 0.8, taper: 0.11, flare: 0.04,
  sill: 0.21, topX: [1.62, 1.35, 0.7, -0.45, -1.75], topY: [0.83, 0.90, 0.965, 0.965, 1.0],
  hood: 0.09, cowl: 0.15, df: 0.6, dm: 0.1, dr: -0.42, bp: -0.52,
  rf: 0.17, rr: -1.36, ry: [1.43, 1.41], rh: 0.05, rw: 0.56, rwr: 0.52, bulge: 0.07, crown: 0.05,
  duo: 0, wing: 0, open: 0, light: 0.115,
};
// the finished car: longer, wider, much lower, fat tyres, engine out in the open, still the same face
export const MONSTER = {
  fx: 1.42, rx: -1.45, ar: 0.40, ay: 0.35, wr: 0.36, ww: 0.36, wz: 0.86,
  xf: [2.24, 2.28, 2.24, 2.2, 2.12, 2.0], xr: [-2.18, -2.26, -2.3, -2.3, -2.26, -2.16],
  bf: [0.26, 0.26, 0.24, 0.2, 0.18, 0.12], br: [0.2, 0.2, 0.2, 0.18, 0.14, 0.1],
  wp: [0.96, 1, 1, 0.99, 0.95, 0.86], w: 1.0, taper: 0.1, flare: 0.09,
  sill: 0.13, topX: [2.1, 1.5, 0.95, -0.45, -2.25], topY: [0.70, 0.86, 0.84, 0.84, 0.90],
  hood: 0.05, cowl: 0.16, df: 0.72, dm: 0.12, dr: -0.5, bp: -0.62,
  rf: 0.06, rr: -1.75, ry: [1.18, 1.02], rh: 0.03, rw: 0.56, rwr: 0.5, bulge: 0.05, crown: 0.04,
  duo: 1, wing: 1, open: 1, light: 0.13,
};
export function lerpSpec(a, b, k) {
  const o = {};
  for (const q of Object.keys(a)) o[q] = Array.isArray(a[q]) ? a[q].map((v, i) => lerp(v, b[q][i], k)) : lerp(a[q], b[q], k);
  return o;
}

// ------------------------------------------------------------ body maths
const F = [0, 0.38, 0.74, 0.94], FR = [0, 0.2, 0.42, 0.64, 0.84, 1], ARC = [1, 0.87, 0.5, 0, -0.5, -0.87, -1];
const NC = 26, NJ = 6;                                    // columns: 0-3 front, 4-10 front arch, 11 df, 12 dm, 13 dr, 14 bp, 15-21 rear arch, 22-25 rear
const pw = (X, Y, x) => { for (let i = 1; i < X.length; i++) if (x >= X[i]) return lerp(Y[i], Y[i - 1], clamp((x - X[i]) / (X[i - 1] - X[i]))); return Y[Y.length - 1]; };

function grid(s) {
  const sx = [...ARC.map(a => s.fx + s.ar * a), s.df, s.dm, s.dr, s.bp, ...ARC.map(a => s.rx + s.ar * a)];
  const halfW = (x, j) => {
    const end = x > 0 ? s.xf[j] : -s.xr[j], t = clamp(Math.abs(x) / end), g = a => Math.exp(-Math.pow((x - a) / (s.ar * 1.25), 2));
    return s.w * s.wp[j] * (1 - s.taper * Math.pow(t, 4)) + s.flare * (g(s.fx) + g(s.rx)) * [0.6, 0.8, 1, 1, 0.6, 0.1][j];
  };
  const P = [];
  for (let j = 0; j < NJ; j++) {
    const row = [];
    for (let c = 0; c < NC; c++) {
      let x, z;
      if (c < 4) { x = s.xf[j] - s.bf[j] * F[c] ** 2; z = F[c] * halfW(s.xf[j] - s.bf[j], j); }
      else if (c < 22) { x = sx[c - 4]; z = halfW(x, j); }
      else { const f = F[25 - c]; x = s.xr[j] + s.br[j] * f * f; z = f * halfW(s.xr[j] + s.br[j], j); }
      const top = pw(s.topX, s.topY, x);
      let y = lerp(s.sill, top, FR[j]);
      for (const a of [s.fx, s.rx]) { const d = Math.abs(x - a); if (c > 3 && c < 22 && d <= s.ar + 1e-6) y = Math.max(y, Math.min(top - 0.04 * (NJ - j), s.ay + Math.sqrt(Math.max(0, s.ar ** 2 - d * d)) + 0.004 * j)); }
      row.push(V(x, y, z));
    }
    P.push(row);
  }
  const T = P[NJ - 1], CF = [1, 0.74, 0.38, 0];
  // bonnet: front edge, then one row per front-arch column
  const H = [[T[3], T[2], T[1], T[0]]];
  for (let c = 4; c <= 10; c++) H.push(CF.map(f => V(T[c].x + (c - 4) / 6 * s.cowl * (1 - f * f), T[c].y + s.hood * (1 - f * f) * smooth(-1.5, 5, c - 4), T[c].z * f)));
  // cabin rings: 0-2 windscreen (centre out), 3.. = body columns 10..21, then rear corner, rear centre
  const base = [H[7][3], H[7][2], H[7][1], ...T.slice(10)], K = [0, 0.08, 0.5, 0.9, 1], NG = base.length;
  const rx0 = T[10].x, rx1 = T[21].x;
  const roofAt = (t, f, bow = 0) => V(lerp(s.rf, s.rr, t) + bow, lerp(s.ry[0], s.ry[1], t) + s.rh * Math.sin(Math.PI * clamp(t)) + s.crown * (1 - f * f), lerp(s.rw, s.rwr, t) * f);
  const roof = base.map((p, i) => i < 3 ? roofAt(0, F[i], 0.09 * (1 - F[i] ** 2)) : i < 15 ? roofAt((rx0 - p.x) / (rx0 - rx1), 1) : roofAt(1, F[NG - 1 - i], -0.07 * (1 - F[NG - 1 - i] ** 2)));
  const G = K.map(k => base.map((p, i) => {
    const q = p.clone().lerp(roof[i], k), b = s.bulge * Math.sin(Math.PI * k);
    if (i < 3) { q.x += b; q.y += b * 0.4; } else if (i < 15) q.z += b; else { q.x -= b; q.y += b * 0.4; } return q;
  }));
  const R = [];
  for (let i = 3; i < 15; i++) R.push(CF.map((f, m) => m === 0 ? roof[i] : i === 3 ? roof[3 - m] : roofAt((rx0 - base[i].x) / (rx0 - rx1), f)));
  R.push([roof[15], roof[16], roof[17], roof[18]]);
  return { P, H, G, R, NG, sx };
}

class Panel {
  constructor() { this.m = new Map(); }
  quad(mat, a, b, c, d) {
    if (!this.m.has(mat)) this.m.set(mat, []);
    const l = this.m.get(mat);
    for (const s of [1, -1]) for (const t of s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) l.push(t.x, t.y, t.z * s);
  }
  side(mat, sgn, a, b, c, d) { if (!this.m.has(mat)) this.m.set(mat, []); const l = this.m.get(mat); for (const t of sgn > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) l.push(t.x, t.y, t.z * sgn); }
  into(g) {
    for (const [mat, l] of this.m) {
      const out = [], A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0);
      for (let i = 0; i < l.length; i += 9) { A.set(l[i], l[i + 1], l[i + 2]); B.set(l[i + 3], l[i + 4], l[i + 5]); C.set(l[i + 6], l[i + 7], l[i + 8]); if (B.clone().sub(A).cross(C.clone().sub(A)).length() > 1e-7) for (let k = 0; k < 9; k++) out.push(l[i + k]); }
      if (!out.length) continue;
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); q.computeVertexNormals();
      const o = mesh(g, q, mat); if (mat.transparent) o.castShadow = false;
    }
  }
}
export function tube(p, pts, r, mat, seg = 0, sides = 6, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(pts.map(a => a.isVector3 ? a : V(...a)), false, 'catmullrom', tension);
  return mesh(p, new THREE.TubeGeometry(c, seg || pts.length * 3, r, sides, false), mat);
}
const discX = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n).rotateZ(-Math.PI / 2);
const discZ = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2);

// ------------------------------------------------------------ separate parts, all reusable on the pile
export function makeWheel(r = 0.29, w = 0.17, style = 0) {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
  const prof = [[r * 0.62, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.93, w / 2], [r * 0.62, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  mesh(s, new THREE.LatheGeometry(prof, 16).rotateX(Math.PI / 2), M(COL.tyre, { roughness: 0.95, side: THREE.DoubleSide }));
  mesh(s, discZ(r * 0.64, w * 0.5, 16), style ? '#1c1e22' : '#8d969e');
  const n = style ? 5 : 10, c = style ? '#4a5058' : COL.chrome;
  for (const q of [-1, 1]) {
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = box(s, r * (style ? 0.13 : 0.08), r * 0.54, w * 0.12, c, Math.sin(a) * r * 0.34, Math.cos(a) * r * 0.34, q * w * 0.33); b.rotation.z = -a; }
    mesh(s, new THREE.TorusGeometry(r * 0.62, r * 0.045, 4, 16), c, 0, 0, q * w * 0.42);
    mesh(s, discZ(r * 0.15, w * 0.14, 8), style ? COL.orange : '#9aa3ab', 0, 0, q * w * 0.36);
  }
  bake(s); g.userData = { r, spin: s }; return g;
}
export function makeSeat(c = COL.cream, w = 0.46) {
  const g = new THREE.Group();
  box(g, 0.46, 0.14, w, c, 0.06, 0.2, 0).rotation.z = 0.08; box(g, 0.4, 0.12, w * 0.8, COL.dark, 0.04, 0.08, 0);
  for (const q of [-1, 1]) { box(g, 0.44, 0.08, 0.07, c, 0.07, 0.29, q * w * 0.42).rotation.z = 0.08; box(g, 0.1, 0.5, 0.07, c, -0.18, 0.5, q * w * 0.42).rotation.z = 0.2; }
  box(g, 0.13, 0.58, w, c, -0.23, 0.5, 0).rotation.z = 0.2; box(g, 0.1, 0.17, w * 0.5, c, -0.31, 0.9, 0).rotation.z = 0.15;
  return bake(g);
}
export function makeBench(c = COL.cream, w = 1.0) {
  const g = new THREE.Group();
  box(g, 0.44, 0.16, w, c, 0.05, 0.2, 0).rotation.z = 0.08; box(g, 0.36, 0.12, w * 0.9, COL.dark, 0.03, 0.08, 0);
  box(g, 0.13, 0.52, w, c, -0.22, 0.48, 0).rotation.z = 0.2; box(g, 0.012, 0.5, 0.02, '#b9ae97', -0.14, 0.49, 0).rotation.z = 0.2;
  for (const q of [-1, 1]) { box(g, 0.1, 0.15, w * 0.22, c, -0.3, 0.83, q * w * 0.26).rotation.z = 0.15; box(g, 0.03, 0.03, 0.05, '#c9372c', 0.0, 0.3, q * 0.12); }
  return bake(g);
}
// the honest little engine: four cylinders, one belt, no drama
export function makeSmallEngine() {
  const g = new THREE.Group();
  box(g, 0.34, 0.26, 0.5, '#8b949c', 0, 0.2, 0); box(g, 0.28, 0.12, 0.42, '#6d757d', 0, 0.05, 0); box(g, 0.24, 0.12, 0.48, '#3b4149', 0, 0.39, 0);
  for (let i = 0; i < 4; i++) box(g, 0.07, 0.05, 0.05, '#d2473a', 0, 0.47, -0.17 + i * 0.113);
  for (const [y, z, r] of [[0.12, 0.27, 0.09], [0.32, 0.27, 0.06]]) mesh(g, discZ(r, 0.04, 10), '#33383f', 0.03, y, z);
  box(g, 0.02, 0.22, 0.03, '#1b1d21', 0.1, 0.22, 0.27); mesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10), '#2c3138', -0.02, 0.5, -0.05);
  for (let i = 0; i < 4; i++) tube(g, [[0.16, 0.26, -0.17 + i * 0.113], [0.25, 0.2, -0.12 + i * 0.08], [0.25, 0.04, 0]], 0.024, '#a4785a', 5, 5);
  return bake(g);
}
export function makeGearbox(k = 0) {                       // 0 = small original, 1 = large replacement
  const g = new THREE.Group(), c = k ? '#aab3bb' : '#7d868e';
  mesh(g, new THREE.CylinderGeometry(0.2, 0.13, 0.22, 8).rotateZ(-Math.PI / 2), c, 0.12, 0, 0);
  box(g, 0.34, 0.22, 0.2, c, -0.12, 0, 0); for (let i = 0; i < 4; i++) box(g, 0.025, 0.26, 0.24, '#626a72', -0.02 - i * 0.075, 0, 0);
  mesh(g, discX(0.06, 0.14, 8), '#3b4149', -0.34, 0, 0); mesh(g, discX(0.15, 0.03, 10), '#3b4149', 0.245, 0, 0);
  if (k) { box(g, 0.3, 0.05, 0.16, COL.orange, -0.12, 0.135, 0); for (const q of [-1, 1]) mesh(g, discZ(0.12, 0.08, 10), '#5b636b', -0.24, -0.02, q * 0.14); g.scale.setScalar(2.1); } else { box(g, 0.03, 0.24, 0.03, '#33383f', -0.14, 0.22, 0); mesh(g, new THREE.IcosahedronGeometry(0.035, 0), '#1c1e22', -0.14, 0.36, 0); }
  const o = new THREE.Group(); o.add(g); return bake(o);
}
export function makeBrake(k = 0) {
  const g = new THREE.Group(), r = k ? 0.225 : 0.125;
  mesh(g, discZ(r, k ? 0.05 : 0.022, 16), '#a9b1b8'); mesh(g, discZ(r * 0.45, k ? 0.09 : 0.05, 10), '#5b636b');
  if (k) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; mesh(g, discZ(0.014, 0.056, 6), '#3a4047', Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, 0); }
  box(g, r * 0.5, r * 1.1, k ? 0.12 : 0.07, k ? COL.orange : '#6d757d', -r * 0.82, 0, 0);
  return bake(g);
}
export function makeSuspension(k = 0, half = 0.62) {       // one axle: beam, two springs, arms
  const g = new THREE.Group(), c = k ? '#8f989f' : '#4a5159', s = k ? COL.orange : '#c9372c', r = k ? 0.075 : 0.05, h = k ? 0.34 : 0.32;
  mesh(g, discZ(k ? 0.05 : 0.032, half * 2, 8), c);
  for (const q of [-1, 1]) {
    mesh(g, discZ(0.08, 0.07, 8), '#33383f', 0, 0, q * half);
    const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 9; pts.push(V(Math.cos(a) * r, 0.05 + i / 40 * h, q * half * 0.8 + Math.sin(a) * r)); }
    tube(g, pts, k ? 0.017 : 0.012, s, 60, 4); mesh(g, new THREE.CylinderGeometry(r * 0.38, r * 0.38, h + 0.1, 6), '#d3d9de', 0, 0.05 + h / 2, q * half * 0.8);
    tube(g, [[0.3, 0.02, q * half * 0.35], [0, 0, q * half * 0.95]], 0.022, c, 1, 5); if (k) tube(g, [[-0.3, 0.02, q * half * 0.35], [0, 0, q * half * 0.95]], 0.022, c, 1, 5);
  }
  return bake(g);
}
export function makeRadiator(w = 0.62, h = 0.46) {
  const g = new THREE.Group();
  box(g, 0.07, h, w, '#565e67', 0, h / 2 + 0.05, 0);
  for (let i = 0; i < 9; i++) box(g, 0.085, h * 0.92, 0.014, '#98a1a9', 0, h / 2 + 0.05, (i / 8 - 0.5) * w * 0.9);
  for (const q of [-1, 1]) box(g, 0.11, h + 0.06, 0.07, '#23262b', 0, h / 2 + 0.05, q * (w / 2 + 0.02));
  box(g, 0.1, 0.045, w + 0.1, COL.silver, 0, h + 0.06, 0); box(g, 0.1, 0.045, w + 0.1, COL.silver, 0, 0.035, 0);
  mesh(g, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), '#d8a23a', 0, h + 0.1, w * 0.3);
  tube(g, [[0, h * 0.85, w / 2 + 0.04], [-0.1, h * 0.85, w / 2 + 0.08], [-0.16, h * 0.7, w / 2 + 0.08]], 0.035, '#1c1e22', 5, 6);
  return bake(g);
}

// ------------------------------------------------------------ the car
// opts.engine: a Group to sit behind the cabin (finished car only)
export function buildCar(s = FIAT, { paint = COL.blue, engine = null } = {}) {
  const car = new THREE.Group(), B = grid(s), { P, H, G, R, NG } = B, parts = {}, raw = {};
  const duo = s.duo > 0.5, body = DS(paint), dark = DS(COL.dark, { roughness: 0.8 }), rear = duo ? DS(COL.carbon) : body;
  const pan = n => raw[n] ||= new Panel(), fm = c => c >= 13 && duo ? rear : body;
  // lower body
  for (let j = 0; j < NJ - 1; j++) for (let c = 0; c < NC - 1; c++) {
    const q = [P[j][c], P[j + 1][c], P[j + 1][c + 1], P[j][c + 1]];
    if (c >= 11 && c < 13 && j >= 1) { for (const d of [1, -1]) pan(d > 0 ? 'doorR' : 'doorL').side(body, d, ...q); continue; }
    if (c < 4 && j < 3) { pan('bumperF').quad(j === 0 || (j === 1 && c < 2) ? dark : body, ...q); continue; }
    if (c >= 21 && j < 3) { pan('bumperR').quad(j === 0 || (duo && j < 2) ? dark : rear, ...q); continue; }
    if (c >= 22 && j >= 3) { pan('hatch').quad(duo && j === 3 ? dark : rear, ...q); continue; }
    pan('shell').quad(j === 0 && c > 9 && c < 16 ? dark : duo && c === 13 && j > 0 && j < 4 ? dark : fm(c), ...q);
  }
  for (let i = 0; i < H.length - 1; i++) for (let m = 0; m < 3; m++) pan('bonnet').quad(duo && m === 2 ? DS(COL.carbon) : body, H[i][m], H[i][m + 1], H[i + 1][m + 1], H[i + 1][m]);
  // cabin
  for (let k = 0; k < G.length - 1; k++) for (let i = 0; i < NG - 1; i++) {
    const q = [G[k][i], G[k + 1][i], G[k + 1][i + 1], G[k][i + 1]], mid = k === 1 || k === 2;
    if (i < 3) { pan('windscreen').quad(k === 3 || k === 0 ? dark : GLASS, ...q); continue; }
    if (i === 3) { pan('shell').quad(body, ...q); continue; }
    if (i === 4 || i === 5) { for (const d of [1, -1]) pan(d > 0 ? 'doorR' : 'doorL').side(mid ? GLASS : k === 0 ? body : dark, d, ...q); continue; }
    if (i >= 16) { if (s.open > 0.5) continue; pan('hatch').quad(k === 2 ? GLASS : rear, ...q); continue; }
    if (s.open > 0.5 && i >= 11) { if (k === 0) pan('shell').quad(rear, ...q); continue; }
    pan('shell').quad(mid && i === 7 ? GLASS : (i === 6 && mid) || (k === 3 && (i === 6 || i === 7)) ? dark : rear, ...q);
  }
  for (let i = 0; i < R.length - 1; i++) for (let m = 0; m < 3; m++) { if (s.open > 0.5 && i >= 8) continue; pan('roof').quad(duo ? rear : i >= 9 ? DS(COL.cream) : body, R[i][m], R[i][m + 1], R[i + 1][m + 1], R[i + 1][m]); }

  const part = (n, x = 0, y = 0, z = 0) => { if (!parts[n]) { const g = new THREE.Group(); g.position.set(x, y, z); parts[n] = g; car.add(g); } return parts[n]; };
  for (const [n, p] of Object.entries(raw)) p.into(part(n));
  // sample a point and outward normal on the lower body
  const at = (j, c, sg = 1) => {
    const j0 = Math.min(NJ - 2, Math.floor(j)), c0 = Math.min(NC - 2, Math.floor(c)), u = j - j0, v = c - c0;
    const a = P[j0][c0].clone().lerp(P[j0][c0 + 1], v), b = P[j0 + 1][c0].clone().lerp(P[j0 + 1][c0 + 1], v), p = a.clone().lerp(b, u);
    const n = b.clone().sub(a).cross(P[j0][c0 + 1].clone().sub(P[j0][c0])).normalize(); if (n.dot(p.clone().setY(0)) < 0) n.negate();
    p.z *= sg; n.z *= sg; return { p, n };
  };
  const stick = (g, geo, mat, { p, n }, out = 0) => { const o = mesh(g, geo, mat); { const zz = n.clone().cross(V(0, 1, 0)).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(n, zz.clone().cross(n), zz)); } o.position.copy(p).addScaledVector(n, out); return o; };
  const seam = (g, pts, r = 0.0075, c = '#3f5966') => tube(g, pts, r, c, pts.length * 2, 4, 0.1);
  // ---- face: round lights, whiskers, little chrome bumper
  const L = s.light;
  for (const q of [-1, 1]) {
    const a = at(4.05, 2.35, q), g = part('lights');
    a.n.y *= 0.4; a.n.normalize();
    stick(g, discX(L * 1.12, 0.07, 14), COL.chrome, a, -0.014); stick(g, discX(L * 0.92, 0.09, 14), LIT(), a, -0.012); stick(g, discX(L * 0.4, 0.1, 8), '#cfd6da', a, -0.012);
    const b = at(2.6, 2.4, q); stick(g, discX(L * 0.62, 0.05, 12), COL.chrome, b, 0); stick(g, discX(L * 0.46, 0.07, 12), LIT(), b, 0.004);
    const ws = [0.25, 0.7, 1, 1.35].map(c => { const o = at(3.45, c, q); return o.p.addScaledVector(o.n, 0.01); }); tube(part('bumperF'), ws, 0.017, COL.chrome, 6, 5);
    const m = at(4.95, 10.7, q), mg = part('mirrors'), mp = m.p.clone().add(V(-0.03, 0.07, q * 0.11));
    const cap = mesh(mg, new THREE.IcosahedronGeometry(0.095, 1).scale(0.8, 0.72, 1.05), duo ? COL.carbon : paint); cap.position.copy(mp); tube(mg, [m.p, mp], 0.02, COL.dark, 1, 5); box(mg, 0.012, 0.09, 0.13, '#cfe3ec', mp.x - 0.068, mp.y, mp.z);
    const d = parts[q > 0 ? 'doorR' : 'doorL'], h = at(4.15, 12.6, q); stick(d, new THREE.BoxGeometry(0.03, 0.03, 0.15), COL.chrome, h, 0.018);
    // door seams
    const e = o => o.p.addScaledVector(o.n, 0.004);
    seam(d, [1, 2, 3, 4, 5].map(j => e(at(j, 11, q)))); seam(d, [1, 2, 3, 4, 5].map(j => e(at(j, 12.98, q)))); seam(d, [11, 12, 12.98].map(c => e(at(1, c, q))));
    if (!duo) { const t = at(4.0, 21.75, q); t.n.x -= 0.3; t.n.normalize(); stick(g, new THREE.BoxGeometry(0.05, 0.26, 0.15), COL.chrome, t, 0); stick(g, new THREE.BoxGeometry(0.06, 0.22, 0.115), RED(), t, 0.004); }
    // chrome bumper blades
    tube(part('bumperF'), [1.7, 2.2, 3, 3.5, 4].map(c => { const o = at(1.85, c, q); return o.p.addScaledVector(o.n, 0.012); }), 0.02, COL.chrome, 8, 5);
    if (!duo) tube(part('bumperR'), [21.4, 22.3, 23.2, 24, 25].map(c => { const o = at(1.9, c, q); return o.p.addScaledVector(o.n, 0.01); }), 0.02, COL.chrome, 8, 5);
    // bonnet shut line
    const bl = H.map(r => r[0].clone().lerp(r[1], 0.12)); bl.forEach(p => { p.z *= q; p.y += 0.006; }); seam(parts.bonnet, bl);
  }
  seam(parts.bonnet, [...H[0].map(p => p.clone().multiply(V(1, 1, -1))), ...H[0].slice(0, 3).reverse()].map(p => p.clone().add(V(0.004, -0.004, 0))));
  { const p = at(1.55, 0); box(part('bumperF'), 0.02, 0.1, 0.44, '#f4f4ee', p.p.x + 0.012, p.p.y, 0); if (!duo) { const r = at(3.05, 25); box(parts.hatch, 0.02, 0.1, 0.42, '#f4f4ee', r.p.x - 0.012, r.p.y, 0); } }
  for (const q of [0, 1]) tube(part('windscreen'), [G[0][0].clone().add(V(0.02, 0.02, 0.05 + q * 0.42)), G[0][0].clone().add(V(-0.01, 0.045, -0.42 + q * 0.42))], 0.011, '#1c1e22', 1, 4);
  if (duo) {
    const g = part('tail');
    // sweeping side line in body colour
    for (const q of [-1, 1]) { const o = (v, d = 0.012) => v.clone().setZ((v.z + d) * q), c = [o(G[3][3], 0), o(G[3][4]), o(G[3][5]), o(G[3][6]), o(G[1][6].clone().lerp(G[1][7], 0.8), 0.015), o(P[4][14], 0.015), o(P[2][13].clone().lerp(P[2][14], 0.75), 0.015), o(P[1][13]), o(P[1][12]), o(P[1][11])];
      tube(g, c, 0.026, paint, 34, 5); }
    const bar = [-1, -0.6, 0, 0.6, 1].map(f => { const o = at(3.55, 25 - Math.abs(f) * 2.6, Math.sign(f) || 1); return o.p.addScaledVector(o.n, 0.015); }); tube(g, bar, 0.024, RED(), 12, 5);
    const ex = at(1.3, 25).p; for (const q of [-0.21, -0.07, 0.07, 0.21]) { mesh(g, discX(0.062, 0.16, 8), COL.chrome, ex.x - 0.04, ex.y, q); mesh(g, discX(0.045, 0.165, 8), '#101114', ex.x - 0.042, ex.y, q); }
    for (const q of [-0.72, -0.46, 0.46, 0.72]) box(g, 0.34, 0.16, 0.025, COL.dark, s.xr[0] + 0.05, s.sill + 0.04, q);
    // front splitter + skirts
    const sp = new THREE.Shape(); sp.moveTo(s.xf[0] - 0.4, -s.w * 0.98); sp.lineTo(s.xf[0] - 0.1, -s.w * 0.86); sp.lineTo(s.xf[0] + 0.08, -0.35); sp.lineTo(s.xf[0] + 0.08, 0.35); sp.lineTo(s.xf[0] - 0.1, s.w * 0.86); sp.lineTo(s.xf[0] - 0.4, s.w * 0.98);
    mesh(g, new THREE.ExtrudeGeometry(sp, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2), COL.dark, 0, s.sill + 0.01, 0);
    for (const q of [-1, 1]) box(g, s.fx - s.rx - s.ar * 2.1, 0.04, 0.12, COL.dark, (s.fx + s.rx) / 2, s.sill, q * s.w * 0.98);
  }
  if (s.wing > 0.5) {
    const g = part('wing'), k = s.wing, y = lerp(0.9, 1.3, k), x = s.xr[5] + 0.12, sh = [[0.2, 0.0], [-0.14, 0.045], [-0.2, 0.085], [-0.12, 0.075], [0.2, 0.035]];
    const S = new THREE.Shape(); sh.forEach(([a, b], i) => i ? S.lineTo(a, b) : S.moveTo(a, b)); S.closePath();
    mesh(g, new THREE.ExtrudeGeometry(S, { depth: s.w * 1.8, bevelEnabled: false }).translate(0, 0, -s.w * 0.9), COL.carbon, x, y, 0);
    for (const q of [-1, 1]) { box(g, 0.44, 0.17, 0.03, COL.carbon, x, y + 0.03, q * s.w * 0.9); tube(g, [[x + 0.12, 0.84, q * 0.5], [x + 0.02, lerp(0.85, 1.1, k), q * 0.52], [x + 0.02, y + 0.02, q * 0.56]], 0.035, COL.carbon, 4, 4); }
  }
  // ---- inside
  const fl = part('floor'), fw = s.w * 0.84, x0 = s.xr[0] + 0.12, x1 = s.xf[0] - 0.14, fy = s.sill + 0.03, inz = s.wz - s.ww / 2 - 0.05;
  box(fl, (s.fx - s.ar) - (s.rx + s.ar), 0.05, fw * 2, COL.dark, (s.fx + s.rx) / 2, fy, 0);
  box(fl, x1 - x0, 0.05, inz * 2, COL.dark, (x0 + x1) / 2, fy, 0); box(fl, s.fx - s.rx - s.ar * 1.6, 0.09, 0.2, '#3a4048', (s.fx + s.rx) / 2, fy + 0.06, 0);
  for (const x of [s.dm + 0.1, s.dr]) box(fl, 0.09, 0.05, fw * 1.9, '#3a4048', x, fy + 0.04, 0);
  for (const a of [s.fx, s.rx]) for (const q of [-1, 1]) { const r = s.ar * 0.93, W = new THREE.Shape(); W.absarc(0, 0, r, 0, Math.PI, false); W.lineTo(-r, 0); mesh(fl, new THREE.ExtrudeGeometry(W, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }), COL.dark, a, s.ay, q * inz - 0.015);
    for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7 * Math.PI, o = box(fl, r * 0.47, 0.02, s.w * 0.92 - inz, COL.dark, a + Math.cos(u) * r, s.ay + Math.sin(u) * r, q * (s.w * 0.92 + inz) / 2); o.rotation.z = u + Math.PI / 2; } }
  const sy = fy - 0.0, sc = duo ? '#3a3f47' : COL.cream, squash = clamp((s.ry[0] - fy - 0.1) / 1.08, 0.7, 1);
  for (const [n, q] of [['seatL', -1], ['seatR', 1]]) { const g = part(n, s.dr + 0.28, sy, q * 0.34); const o = makeSeat(sc); o.scale.y = squash; g.add(o); }
  if (!duo) { const g = part('bench', s.rx + 0.38, sy + 0.1, 0); g.add(makeBench(COL.cream)); }
  const ds = part('dash'), dx = B.sx[6] - 0.08, dy = pw(s.topX, s.topY, dx) - 0.07;
  box(ds, 0.24, 0.16, s.w * 1.62, COL.dark, dx, dy, 0); box(ds, 0.03, 0.09, s.w * 1.5, duo ? paint : COL.cream, dx - 0.13, dy - 0.01, 0);
  { const o = mesh(ds, new THREE.TorusGeometry(0.15, 0.018, 5, 12).rotateY(Math.PI / 2), '#1c1e22', dx - 0.26, dy + 0.02, -0.34); o.rotation.z = 0.4; const c = mesh(ds, discX(0.05, 0.03, 8), '#3a4048', dx - 0.26, dy + 0.02, -0.34); c.rotation.z = 0.4; tube(ds, [[dx - 0.1, dy - 0.02, -0.34], [dx - 0.26, dy + 0.02, -0.34]], 0.02, '#1c1e22', 1, 5); }
  // ---- mechanical
  const big = duo ? 1 : 0;
  if (!duo) { part('engine', s.fx + 0.06, s.sill + 0.08, 0.08).add(makeSmallEngine()); part('gearbox', s.fx - 0.02, s.sill + 0.2, -0.32).add(makeGearbox(0)); parts.gearbox.children[0].rotation.y = Math.PI / 2; const r = part('radiator', s.xf[1] - 0.2, s.sill + 0.02, 0); r.add(makeRadiator(0.6, 0.34)); }
  if (engine) { const g = part('w16', s.rx + 0.22, s.sill + 0.09, 0); g.add(engine); }
  for (const [n, x] of [['F', s.fx], ['R', s.rx]]) {
    part('suspension' + n, x, s.wr, 0).add(makeSuspension(big, s.wz - 0.14));
    for (const [m, q] of [['L', -1], ['R', 1]]) {
      const b = part('brake' + n + m, x, s.wr, q * (s.wz - s.ww * 0.1)); const o = makeBrake(big); o.scale.setScalar(s.wr * 0.56 / (big ? 0.225 : 0.15)); b.add(o);
      const w = part('wheel' + n + m, x, s.wr, q * s.wz); w.add(makeWheel(s.wr, s.ww, big));
    }
  }
  // bake each part, pivot on its own centre
  for (const [n, g] of Object.entries(parts)) {
    if (!/^(wheel|w16)/.test(n)) {
      bake(g); const b = new THREE.Box3(); for (const c of g.children) { c.geometry.computeBoundingBox(); b.union(c.geometry.boundingBox); }
      const m = b.getCenter(V(0, 0, 0)); g.children.forEach(c => c.geometry.translate(-m.x, -m.y, -m.z)); g.position.add(m);
    }
    g.userData.home = g.position.clone();
  }
  car.userData = { parts, spec: s, wheels: Object.keys(parts).filter(n => n.startsWith('wheel')).map(n => parts[n].children[0]) };
  return car;
}
