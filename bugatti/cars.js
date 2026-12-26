// One parametric low-poly body for the little city car AND the finished monster, so one can morph into the other.
// Everything faces +x, metres, wheels on y=0. No badges, no text.
// buildCar(spec) -> Group with userData.parts = { name: Group }. Each part pivots on its own centre (userData.home = position in the car).
import * as THREE from 'three';
import { loft, paint as cut, hit, curve, circle } from './cut.js';
import { V, clamp, lerp, smooth, M, mesh, box, bake } from './kit.js';

export const COL = { blue: '#8fc7ec', cream: '#efe6d2', dark: '#2b2f36', carbon: '#4a5059', chrome: '#cfd6dc', silver: '#b9c1c9', orange: '#f07a26', tyre: '#2a2c30' };
export const GLASS = new THREE.MeshStandardMaterial({ color: '#a3bfcc', transparent: true, opacity: 0.36, roughness: 0.12, flatShading: true, depthWrite: false, side: THREE.DoubleSide });
const DS = (c, o = {}) => M(c, { side: THREE.DoubleSide, roughness: 0.55, ...o });
const LIT = () => M('#fff7dc', { emissive: '#fff0b8', emissiveIntensity: 0.45, roughness: 0.3 });
const RED = () => M('#c22a22', { emissive: '#ff2a1a', emissiveIntensity: 0.25, roughness: 0.4 });

// ------------------------------------------------------------ specs (all plain numbers: lerpSpec works on everything)
// The body is modelled once, as the little car; `k` warps it into the finished one (longer, wider, much lower), so the change can happen live.
export const FIAT = { kl: 0, kw: 0, kh: 0, fx: 1.07, rx: -1.23, ar: 0.352, wr: 0.302, ww: 0.185, wz: 0.715, w: 0.80, sill: 0.2, xf: 1.76, xr: -1.74, dash: 0.60, dashY: 0.92, seat: -0.12, roof: 1.5, duo: 0, light: 0.108 };
export const MONSTER = { kl: 1, kw: 1, kh: 1, fx: 1.42, rx: -1.45, ar: 0.415, wr: 0.36, ww: 0.34, wz: 0.87, w: 0.99, sill: 0.13, xf: 2.24, xr: -2.22, dash: 0.80, dashY: 0.76, seat: -0.12, roof: 1.18, duo: 1, light: 0.116 };
// change one thing at a time: t = fat tyres, w = wide body, l = longer, h = lower (each 0..1)
export function mixSpec({ t = 0, w = 0, l = 0, h = 0 }) {
  const o = {}, by = { kl: l, fx: l, rx: l, xf: l, xr: l, dash: l, seat: l, kh: h, sill: h, dashY: h, roof: h, kw: w, w, ar: w, wr: w, light: w, ww: t, wz: t };
  for (const q in FIAT) o[q] = lerp(FIAT[q], MONSTER[q], by[q] || 0);
  return o;
}
export function lerpSpec(a, b, k) {
  const o = {};
  for (const q of Object.keys(a)) o[q] = Array.isArray(a[q]) ? a[q].map((v, i) => lerp(v, b[q][i], k)) : lerp(a[q], b[q], k);
  return o;
}

// ------------------------------------------------------------ the shell, in little-car space
const low = (a, b, c, d) => [[a, b], [a + 0.045, 0.35], [c, 0.57], [c - 0.03, d]];
const KEYS = [
  [1.76, [.68, .19], [.72, .33], [.735, .49], [.70, .69], [.575, .775], [.45, .805], [.30, .825], [.15, .835], [0, .84]],
  [1.45, ...low(.745, .19, .80, .80), [.665, .865], [.50, .90], [.33, .925], [.165, .938], [0, .942]],
  [1.07, ...low(.765, .19, .825, .845), [.71, .915], [.53, .955], [.35, .983], [.175, .996], [0, 1.0]],
  [.76, ...low(.765, .19, .82, .86), [.725, .94], [.56, .985], [.375, 1.02], [.19, 1.04], [0, 1.045]],
  [.45, ...low(.76, .19, .815, .87), [.738, .955], [.635, 1.12], [.46, 1.225], [.23, 1.27], [0, 1.28]],
  [.15, ...low(.76, .19, .815, .875), [.742, .965], [.672, 1.19], [.555, 1.375], [.29, 1.452], [0, 1.468]],
  [-.25, ...low(.76, .19, .815, .88), [.745, .97], [.68, 1.21], [.572, 1.415], [.30, 1.495], [0, 1.512]],
  [-.70, ...low(.76, .19, .82, .885), [.748, .975], [.678, 1.21], [.568, 1.41], [.298, 1.488], [0, 1.505]],
  [-1.10, ...low(.765, .19, .832, .89), [.755, .98], [.672, 1.18], [.55, 1.355], [.288, 1.435], [0, 1.452]],
  [-1.38, ...low(.755, .20, .825, .88), [.735, .975], [.645, 1.125], [.52, 1.255], [.272, 1.33], [0, 1.346]],
  [-1.60, [.73, .22], [.78, .36], [.795, .57], [.765, .84], [.70, .93], [.605, 1.02], [.48, 1.095], [.25, 1.14], [0, 1.152]],
  [-1.74, [.69, .25], [.735, .37], [.75, .56], [.715, .77], [.64, .855], [.54, .905], [.41, .94], [.205, .96], [0, .966]],
];
const ST = [1.76, 1.66, 1.54, 1.4, 1.24, 1.07, .9, .76, .63, .5, .36, .22, .08, -.1, -.3, -.5, -.7, -.88, -1.05, -1.2, -1.34, -1.47, -1.6, -1.74];
const bend = (x, y, z) => { const f = Math.max(0, (x - .95) / .81), r = Math.max(0, (-1.25 - x) / .49); return x - .62 * f * f * Math.pow(Math.abs(z), 2) - .32 * f ** 3 * Math.max(0, y - .46) ** 1.6 - .1 * f ** 3 * Math.max(0, .36 - y) + .28 * r * r * z * z + .1 * r ** 3 * Math.max(0, y - .5); };
const pl = (X, Y, x) => { let i = 1; while (i < X.length - 1 && x > X[i]) i++; return Y[i - 1] + (x - X[i - 1]) * (Y[i] - Y[i - 1]) / (X[i] - X[i - 1]); };
export function warp(p, s) {
  const { x, y, z } = p; if (!s.kl && !s.kw && !s.kh) return p.clone();
  const up = smooth(0.92, 1.5, y), g = a => Math.exp(-(((x - a) / 0.42) ** 2)), side = smooth(0.4, 0.75, Math.abs(z));
  const X = pl([-1.8, -1.23, -0.55, 0.45, 1.07, 1.8], [-2.3, -1.45, -0.64, 0.62, 1.42, 2.28], x);
  const Y = pl([0, 0.2, 0.6, 0.95, 1.52], [0, 0.13, 0.5, 0.79, 1.17], y) - 0.1 * up * smooth(-0.6, -1.4, x) + 0.05 * side * (1 - up) * (g(1.07) * 0.8 + g(-1.23)) * smooth(0.5, 0.85, y);
  const Z = z * lerp(1.2, 1.06, up) + Math.sign(z) * 0.05 * side * (1 - up) * (g(1.07) + g(-1.23));
  return V(lerp(x, X, s.kl), lerp(y, Y, s.kh), lerp(z, Z, s.kw));
}
// side curve of the finished car, borrowed from something much more expensive
const SWEEP = curve([[.50, .975], [.24, 1.225], [-.10, 1.385], [-.45, 1.39], [-.72, 1.24], [-.83, .98], [-.78, .70], [-.60, .46], [-.30, .30], [.12, .245]], 26);
const SCREEN = [[.835, -.1], [.80, .36], [.69, .60], [.60, .70], [.10, .52], [.155, .28], [.165, -.1]];
const WIN = [[.44, .985], [.21, 1.205], [.02, 1.325], [-.16, 1.36], [-.60, 1.36], [-.84, 1.325], [-1.02, 1.235], [-1.15, 1.09], [-1.16, 1.025], [-1.12, .99]];
const base = loft(KEYS, ST, bend), cache = {};
function shell(duo) {                                         // cut and coloured, still in little-car space
  if (cache[duo]) return cache[duo];
  let T = base.map(t => ({ ...t, mat: 'body', part: 'shell' })); const P = (...a) => { T = cut(T, ...a); };
  if (duo) {
    P('side shoulder top rear', 'side', [[-3, 0], [.12, 0], ...[...SWEEP].reverse(), [.50, 2], [-3, 2]], 'rear');
    P('side shoulder', 'side', [[-.80, .97], [-.755, .70], [-.58, .48], [-.28, .315], [-.02, .27], [-.30, .46], [-.49, .70], [-.56, .97]], 'dark');
    P('top front', 'top', [[.6, -.1], [.6, .15], [2, .12], [2, -.1]], 'rear');
  }
  P('side shoulder top front', 'side', [[1.36, 0], [2, 0], [2, .485], [1.36, .485]], { part: 'bumperF' });
  P('side shoulder rear', 'side', [[-1.50, 0], [-2, 0], [-2, .52], [-1.50, .52]], { part: 'bumperR' });
  P('side rear', 'side', [[-2, 0], [3, 0], [3, .235], [-2, .235]], 'dark');
  P('front', 'front', [[-.1, 0], [1, 0], [1, .225], [-.1, .225]], 'dark');
  // bonnet, screen, roof, tailgate
  P('top shoulder', 'top', [[2, -.1], [2, .30], [1.62, .44], [1.30, .585], [.95, .66], [.60, .70], [.69, .60], [.80, .36], [.835, -.1]], { part: 'bonnet' });
  P('front', 'front', [[-.1, .70], [.14, .703], [.27, .716], [.36, .745], [.41, .79], [.42, 1], [-.1, 1]], { part: 'bonnet' });
  P('top shoulder', 'top', SCREEN, { mat: 'dark', part: 'windscreen' });
  P('top shoulder', 'top', [[.765, -.1], [.735, .34], [.63, .56], [.555, .635], [.165, .487], [.21, .27], [.22, -.1]], 'glass');
  P('top', 'top', [[.165, -.1], [.155, .28], [.10, .515], [-.3, .53], [-.75, .53], [-1.30, .49], [-1.32, -.1]], { part: 'roof' });
  if (!duo) P('top', 'top', [[-1.02, -.1], [-1.0, .515], [-1.30, .49], [-1.32, -.1]], 'cream');
  P('top shoulder', 'top', [[-1.32, -.1], [-1.30, .50], [-1.42, .60], [-2, .60], [-2, -.1]], { part: 'hatch' });
  P('rear', 'front', [[-.1, .52], [.52, .52], [.58, .70], [.60, 1.2], [-.1, 1.2]], { part: 'hatch' });
  P('top', 'top', [[-1.355, -.1], [-1.345, .43], [-1.60, .47], [-1.63, .42], [-1.64, -.1]], 'dark');
  P('top', 'top', [[-1.385, -.1], [-1.375, .39], [-1.575, .43], [-1.60, .38], [-1.605, -.1]], 'glass');
  if (duo) P('top', 'top', [[-.86, -.1], [-.86, .40], [-1.10, .47], [-1.55, .47], [-1.60, .40], [-1.60, -.1]], null);
  // side glass in one black frame, then the door around the front half of it
  P('shoulder top', 'side', duo ? [...WIN.slice(0, 5), [-.70, 1.24], [-.80, 1.06], [-.79, .99]] : WIN, 'dark');
  P('shoulder top', 'side', [[.33, 1.015], [.17, 1.175], [.0, 1.29], [-.16, 1.328], [-.50, 1.328], [-.50, 1.015]], 'glass');
  P('shoulder top', 'side', duo ? [[-.60, 1.02], [-.60, 1.30], [-.68, 1.21], [-.765, 1.06], [-.765, 1.02]] : [[-.60, 1.02], [-.60, 1.328], [-.83, 1.295], [-1.0, 1.21], [-1.115, 1.08], [-1.115, 1.02]], 'glass');
  P('side shoulder top', 'side', [[.50, .25], [.545, .45], [.54, .80], [.47, .97], [.21, 1.215], [.02, 1.335], [-.16, 1.37], [-.55, 1.37], [-.55, .60], [-.51, .36], [-.42, .25]], { part: 'door' });
  // face: wide lower grille and the slot above the plate
  P('front', 'front', [[-.1, .275], [.50, .285], [.585, .33], [.56, .405], [-.1, .405]], 'dark');
  if (!duo) P('rear', 'front', [[-.1, .27], [.42, .27], [.46, .33], [-.1, .33]], 'dark');
  return cache[duo] = T;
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
  mesh(s, discZ(r * 0.64, w * 0.5, 16), style ? '#1c1e22' : '#5f676f');
  const n = style ? 5 : 14, c = style ? '#4a5058' : COL.chrome, h2 = style === 2 ? '#525961' : c;
  const spoke = (q, a0, r0, a1, r1, t, d) => { const A = V(Math.sin(a0) * r0, Math.cos(a0) * r0, 0), B = V(Math.sin(a1) * r1, Math.cos(a1) * r1, 0), m = box(s, r * t, A.distanceTo(B), w * d, h2, (A.x + B.x) / 2, (A.y + B.y) / 2, q * w * 0.36); m.rotation.z = -Math.atan2(B.x - A.x, B.y - A.y); };
  for (const q of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      if (style === 2) { spoke(q, a, r * 0.1, a, r * 0.32, 0.11, 0.14); for (const e of [-1, 1]) spoke(q, a, r * 0.28, a + e * 0.3, r * 0.64, 0.07, 0.12); }
      else spoke(q, a, r * 0.1, a, r * 0.61, style ? 0.13 : 0.062, 0.12);
    }
    mesh(s, new THREE.TorusGeometry(r * (style === 2 ? 0.66 : 0.62), r * 0.045, 4, 16), h2, 0, 0, q * w * 0.42);
    mesh(s, discZ(r * (style ? 0.09 : 0.15), w * 0.16, 8), style ? COL.orange : '#9aa3ab', 0, 0, q * w * 0.37);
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
  const car = new THREE.Group(), parts = {}, duo = s.duo > 0.5, k = s.kl;
  const mats = { body: DS(paint), rear: duo ? DS(COL.carbon) : DS(paint), dark: DS(COL.dark, { roughness: 0.8 }), cream: DS(COL.cream), glass: GLASS };
  const part = (n, x = 0, y = 0, z = 0) => { if (!parts[n]) { const g = new THREE.Group(); g.position.set(x, y, z); parts[n] = g; car.add(g); } return parts[n]; };
  let T = shell(duo).map(t => ({ ...t, p: t.p.map(p => warp(p, s)) }));
  for (const a of [s.fx, s.rx]) T = cut(T, 'side shoulder', 'side', circle(a, s.wr, s.ar, 22), null);
  { const by = {};
    for (const t of T) for (const q of [1, -1]) { const n = t.part === 'door' ? (q > 0 ? 'doorR' : 'doorL') : t.part, l = ((by[n] ||= {})[t.mat] ||= []); for (const p of q > 0 ? t.p : [t.p[0], t.p[2], t.p[1]]) l.push(p.x, p.y, p.z * q); }
    for (const n of ['bumperF', 'shell', 'bumperR', 'doorR', 'doorL', 'hatch', 'bonnet', 'windscreen', 'roof']) for (const [m, l] of Object.entries(by[n])) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); const o = mesh(part(n), q, mats[m]); if (m === 'glass') o.castShadow = false; } }
  // a point on the skin (little-car coordinates in, car coordinates and normal out), mirrored by sg
  const at = (proj, u, v, sg = 1, back) => { const h = hit(base, proj, u, v, back); if (!h) throw Error('off the body: ' + [proj, u, v]); const [a, b, c] = h.t.p.map(p => warp(p, s)), p = a.clone().multiplyScalar(h.w[0]).addScaledVector(b, h.w[1]).addScaledVector(c, h.w[2]), n = b.sub(a).cross(c.sub(a)).normalize(); p.z *= sg; n.z *= sg; return { p, n }; };
  const off = (o, d) => o.p.clone().addScaledVector(o.n, d);
  const stick = (g, geo, mat, { p, n }, out = 0) => { const o = mesh(g, geo, mat), zz = n.clone().cross(V(0, 1, 0)).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(n, zz.clone().cross(n), zz)); o.position.copy(p).addScaledVector(n, out); return o; };
  const run = (g, proj, pts, q, r, c, d = 0.003, back) => tube(g, pts.map(([u, v]) => off(at(proj, u, v, q, back), d)), r, c, pts.length * 3, 5, 0.4);
  const seam = '#48687c', L = s.light, lens = M('#dfe8ee', { emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.15 }), soft = M('#9aa6b0', { roughness: 0.3 });
  for (const q of [-1, 1]) {
    // round lamps: chrome ring, clear lens, inner reflector
    const g = part('lights'), a = at('front', .53, .71, q); a.n.set(0.86, 0.26, 0.44 * q).normalize();
    stick(g, discX(L * 1.12, 0.09, 18), COL.chrome, a, -0.02); stick(g, discX(L * 0.98, 0.1, 18), soft, a, -0.018); stick(g, discX(L * 0.8, 0.108, 16), lens, a, -0.016); stick(g, discX(L * 0.42, 0.118, 12), soft, a, -0.014); stick(g, discX(L * 0.26, 0.124, 10), '#f4f8fa', a, -0.013);
    const b = at('front', .60, .53, q); b.n.set(0.86, 0.05, 0.5 * q).normalize(); stick(g, discX(L * 0.56, 0.05, 14), COL.chrome, b, 0); stick(g, discX(L * 0.42, 0.064, 12), lens, b, 0); stick(g, discX(L * 0.2, 0.07, 8), soft, b, 0);
    const f = part('bumperF'), fog = at('front', .475, .335, q); stick(f, discX(0.036, 0.03, 10), COL.chrome, fog, 0); stick(f, discX(0.025, 0.036, 10), lens, fog, 0);
    run(part('bonnet'), 'front', [[.075, .625], [.18, .632], [.29, .628], [.36, .61]], q, 0.0135, COL.chrome, 0.012);
    { const l = [.235, .36, .49, .61, .69].map(z => off(at('front', z, .425, q), 0.01)); for (const x of [1.44, 1.385]) l.push(off(at('side', x, .425, q), 0.01)); for (const y of [-0.011, 0.011]) tube(f, l.map(p => p.clone().add(V(0, y, 0))), 0.0165, COL.chrome, 20, 5, 0.4); }
    // mirrors
    const mg = part('mirrors'), m = at('side', .40, .97, q), mp = m.p.clone().add(V(0.02, 0.06, q * 0.13)), cap = mesh(mg, new THREE.IcosahedronGeometry(0.1, 1).scale(0.72, 0.66, 1.05), duo ? COL.carbon : paint); cap.position.copy(mp); tube(mg, [m.p, mp.clone().add(V(0, -0.03, 0))], 0.026, COL.dark, 1, 5); box(mg, 0.012, 0.09, 0.14, '#cfe3ec', mp.x - 0.062, mp.y, mp.z);
    // door: shut line and handle
    const d = part(q > 0 ? 'doorR' : 'doorL');
    run(d, 'side', [[.46, .965], [.54, .80], [.545, .45], [.50, .25], [.0, .25], [-.42, .25], [-.51, .36], [-.55, .60], [-.55, .97]].slice(0, duo ? 4 : 9), q, 0.0065, seam); tube(d, [[-.31, .845], [-.37, .85], [-.47, .85]].map(([u, v], i) => off(at('side', u, v, q), i === 1 ? 0.03 : 0.02)), 0.015, COL.chrome, 6, 6);
    // bonnet shut line and creases, roof gutters, wheel lips
    tube(part('bonnet'), [...[[.001, .70], [.14, .703], [.27, .716], [.36, .745], [.405, .785]].map(([z, y]) => at('front', z, y, q)), ...[[1.50, .49], [1.30, .60], [.95, .665], [.63, .705]].map(([x, z]) => at('top', x, z, q))].map(o => off(o, 0.003)), 0.0065, seam, 30, 5, 0.4);
    if (!duo) run(part('bonnet'), 'top', [[1.30, .17], [1.0, .20], [.86, .22]], q, 0.004, '#8fc0de', 0.001);
    run(part('roof'), 'top', [[.11, .515], [-.3, .53], [-.75, .53], [-1.0, .515], [-1.27, .49]], q, 0.0095, COL.dark, 0.001);
    for (const [x, c] of [[s.fx, paint], [s.rx, duo ? COL.carbon : paint]]) { const l = []; for (let i = 1; i < 14; i++) { const u = i / 14 * Math.PI, h = hit(T, 'side', x + Math.cos(u) * (s.ar + 0.006), s.wr + Math.sin(u) * (s.ar + 0.006)); if (h) l.push(V(h.p.x, h.p.y, (h.p.z + 0.002) * q)); } tube(part('shell'), l, duo ? 0.016 : 0.012, DS(c), 24, 5); }
    if (!duo) {
      const t = at('side', -1.60, .80, q); t.n.set(-0.62, 0.08, 0.78 * q).normalize(); stick(g, new THREE.BoxGeometry(0.06, 0.30, 0.165), COL.chrome, t, -0.008); stick(g, new THREE.BoxGeometry(0.066, 0.27, 0.135), RED(), t, -0.004); stick(g, new THREE.BoxGeometry(0.072, 0.06, 0.09), '#f1ece6', t, -0.003);
      const l = [.0, .25, .45, .60].map(z => off(at('front', z, .445, q, true), 0.01)); for (const x of [-1.52, -1.45]) l.push(off(at('side', x, .445, q), 0.01)); tube(part('bumperR'), l, 0.019, COL.chrome, 16, 5, 0.4);
      run(part('hatch'), 'front', [[0, .53], [.50, .53], [.57, .70]], q, 0.005, seam, 0.002, true);
    }
  }
  // blank plates, body colour at the front like a car nobody has registered
  { const p = at('front', 0.001, .425); box(part('bumperF'), 0.03, 0.10, 0.44, DS(paint), p.p.x + 0.002, p.p.y, 0); box(parts.bumperF, 0.02, 0.012, 0.36, COL.dark, p.p.x + 0.012, p.p.y + 0.062, 0); if (!duo) { const r = at('front', 0.001, .66, 1, true); box(part('hatch'), 0.02, 0.1, 0.42, '#f0f1ec', r.p.x - 0.012, r.p.y, 0); box(parts.hatch, 0.03, 0.025, 0.3, COL.chrome, r.p.x - 0.02, r.p.y + 0.085, 0); } }
  for (const z of [.02, -.40]) tube(part('windscreen'), [[.80, z], [.735, z + .20], [.685, z + .40]].map(([x, w]) => { const p = off(at('top', x, Math.abs(w)), 0.016); p.z *= Math.sign(w) || 1; return p; }), 0.0095, '#15171a', 8, 4);
  mesh(part('windscreen'), new THREE.BoxGeometry(0.03, 0.05, 0.17), COL.dark, warp(V(.13, 1.36, 0), s).x, warp(V(.13, 1.36, 0), s).y - 0.01, 0);
  if (duo) {
    const g = part('tail');
    for (const q of [-1, 1]) run(g, 'side', SWEEP.filter((_, i) => i % 2 === 0), q, 0.022, DS(paint), 0.006);
    const bar = [0, .2, .4, .6, .68].map(z => off(at('front', z, .70, 1, true), 0.014)), m = p => V(p.x, p.y, -p.z); tube(g, [...bar.slice(1).reverse().map(m), ...bar], 0.02, RED(), 18, 5);
    const ex = at('front', 0.001, .42, 1, true).p; for (const q of [-0.21, -0.07, 0.07, 0.21]) { mesh(g, discX(0.062, 0.16, 8), COL.chrome, ex.x - 0.04, ex.y, q); mesh(g, discX(0.045, 0.165, 8), '#101114', ex.x - 0.042, ex.y, q); }
    for (const q of [-0.72, -0.46, 0.46, 0.72]) box(g, 0.34, 0.16, 0.025, COL.dark, s.xr + 0.12, s.sill + 0.04, q);
    const sp = new THREE.Shape(); [[1.72, 1.0], [1.95, .92], [2.14, .62], [2.29, .25], [2.29, -.25], [2.14, -.62], [1.95, -.92], [1.72, -1.0]].forEach(([x, z], i) => i ? sp.lineTo(x, z) : sp.moveTo(x, z));
    mesh(g, new THREE.ExtrudeGeometry(sp, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2), COL.dark, s.xf - 2.24, s.sill + 0.02, 0);
    for (const q of [-1, 1]) box(g, s.fx - s.rx - s.ar * 2.1, 0.04, 0.12, COL.dark, (s.fx + s.rx) / 2, s.sill, q * s.w * 0.98);
    box(g, 0.04, s.roof - s.sill - 0.24, 1.12, COL.dark, -0.80, (s.roof + s.sill) / 2 - 0.05, 0);   // bulkhead behind the seats
    const wg = part('wing'), y = lerp(0.95, 1.3, k), x = s.xr + 0.16, S = new THREE.Shape(); [[0.2, 0.0], [-0.14, 0.045], [-0.2, 0.085], [-0.12, 0.075], [0.2, 0.035]].forEach(([a, b], i) => i ? S.lineTo(a, b) : S.moveTo(a, b)); S.closePath();
    mesh(wg, new THREE.ExtrudeGeometry(S, { depth: s.w * 1.8, bevelEnabled: false }).translate(0, 0, -s.w * 0.9), COL.carbon, x, y, 0);
    for (const q of [-1, 1]) { const f = at('top', -1.66, .50, q).p; box(wg, 0.44, 0.17, 0.03, COL.carbon, x, y + 0.03, q * s.w * 0.9); tube(wg, [f, [x + 0.02, y + 0.02, f.z]], 0.035, COL.carbon, 2, 4); }
  }
  // ---- inside
  const fl = part('floor'), fw = s.w * 0.84, x0 = s.xr + 0.14, x1 = s.xf - 0.36, fy = s.sill + 0.03, inz = s.wz - s.ww / 2 - 0.05;
  box(fl, (s.fx - s.ar) - (s.rx + s.ar), 0.05, fw * 2, COL.dark, (s.fx + s.rx) / 2, fy, 0);
  box(fl, x1 - x0, 0.05, inz * 2, COL.dark, (x0 + x1) / 2, fy, 0); box(fl, s.fx - s.rx - s.ar * 1.6, 0.09, 0.2, '#3a4048', (s.fx + s.rx) / 2, fy + 0.06, 0);
  for (const x of [0.2, -0.45]) box(fl, 0.09, 0.05, fw * 1.9, '#3a4048', x, fy + 0.04, 0);
  for (const a of [s.fx, s.rx]) for (const q of [-1, 1]) { const r = s.ar * 0.99, W = new THREE.Shape(); W.absarc(0, 0, r, 0, Math.PI, false); W.lineTo(-r, 0); mesh(fl, new THREE.ExtrudeGeometry(W, { depth: 0.03, bevelEnabled: false, curveSegments: 10 }), COL.dark, a, s.wr, q * inz - 0.015);
    for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7 * Math.PI, o = box(fl, r * 0.47, 0.02, s.w * 0.955 - inz, COL.dark, a + Math.cos(u) * r, s.wr + Math.sin(u) * r, q * (s.w * 0.955 + inz) / 2); o.rotation.z = u + Math.PI / 2; } }
  const sy = fy - 0.0, sc = duo ? '#3a3f47' : COL.cream, squash = clamp((s.roof - fy - 0.14) / 1.06, 0.7, 1.06);
  for (const [n, q] of [['seatL', -1], ['seatR', 1]]) { const g = part(n, s.seat, sy, q * 0.35); const o = makeSeat(sc); o.scale.y = squash; g.add(o); }
  if (!duo) { const g = part('bench', s.rx + 0.38, sy + 0.1, 0); g.add(makeBench(COL.cream)); }
  const ds = part('dash'), dx = s.dash, dy = s.dashY - 0.05;
  box(ds, 0.24, 0.16, s.w * 1.62, COL.dark, dx, dy, 0); box(ds, 0.03, 0.09, s.w * 1.5, duo ? paint : COL.cream, dx - 0.13, dy - 0.01, 0);
  { const o = mesh(ds, new THREE.TorusGeometry(0.15, 0.018, 5, 12).rotateY(Math.PI / 2), '#1c1e22', dx - 0.26, dy + 0.02, -0.34); o.rotation.z = 0.4; const c = mesh(ds, discX(0.05, 0.03, 8), '#3a4048', dx - 0.26, dy + 0.02, -0.34); c.rotation.z = 0.4; tube(ds, [[dx - 0.1, dy - 0.02, -0.34], [dx - 0.26, dy + 0.02, -0.34]], 0.02, '#1c1e22', 1, 5); }
  // ---- mechanical
  const big = duo ? 1 : 0;
  if (!duo) { part('engine', s.fx + 0.06, s.sill + 0.08, 0.08).add(makeSmallEngine()); part('gearbox', s.fx - 0.02, s.sill + 0.2, -0.32).add(makeGearbox(0)); parts.gearbox.children[0].rotation.y = Math.PI / 2; const r = part('radiator', s.xf - 0.24, s.sill + 0.02, 0); r.add(makeRadiator(0.6, 0.34)); }
  if (engine) { const g = part('w16', s.rx + 0.08, s.sill + 0.06, 0); g.add(engine); }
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
