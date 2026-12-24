// Shared low-poly toolkit + models for the Germany episode. Everything faces +x. No text, no brands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const vlerp = (a, b, t) => a.clone().lerp(b, t);
export const ease = x => 1 - Math.pow(1 - clamp(x), 3);
export const inOut = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const backOut = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mats = new Map();
export function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, flatShading: true, ...o }));
  return mats.get(k);
}
export function mesh(p, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m;
}
export const box = (p, w, h, d, c, x = 0, y = 0, z = 0) => mesh(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const clean = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };

// merge every mesh of a group into one mesh per material; sub-groups marked userData.keep stay separate
export function bake(g) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map(), keep = [];
  (function walk(o) {
    for (const c of [...o.children]) {
      if (c.userData.keep) { keep.push(c); continue; }
      if (c.isMesh) {
        const geo = clean(c.geometry.clone()).applyMatrix4(inv.clone().multiply(c.matrixWorld));
        if (!by.has(c.material)) by.set(c.material, []);
        by.get(c.material).push(geo);
      }
      walk(c);
    }
  })(g);
  for (const k of keep) if (k.parent !== g) g.attach(k);
  for (const c of [...g.children]) if (!c.userData.keep) g.remove(c);
  for (const [m, l] of by) { const q = mesh(g, mergeGeometries(l), m); if (m.transparent) q.castShadow = false; }
  return g;
}

// a scene set: static scenery merged per colour
export class Stage {
  constructor(scene) { this.g = new THREE.Group(); this.s = {}; scene.add(this.g); }
  geo(c, g, x = 0, y = 0, z = 0, ry = 0) { g = clean(g); if (ry) g.rotateY(ry); g.translate(x, y, z); (this.s[c] ||= []).push(g); }
  box(w, h, d, c, x, y, z, ry = 0) { this.geo(c, new THREE.BoxGeometry(w, h, d), x, y, z, ry); }
  // box in a local frame at (ox, oz) rotated by ry
  lbox(ox, oz, ry, w, h, d, c, x, y, z, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.translate(x, y, z); g.rotateY(ry); this.geo(c, g, ox, 0, oz);
  }
  flush() { for (const [c, l] of Object.entries(this.s)) mesh(this.g, mergeGeometries(l), M(c)); this.s = {}; }
}

// ------------------------------------------------------------ scenery
export function pine(S, x, z, s, r, y = 0) {
  const c = r() > 0.5 ? '#2f7a4d' : '#3a8a55';
  S.box(0.3 * s, 1 * s, 0.3 * s, '#7a5236', x, y + 0.5 * s, z);
  for (const [k, rad, h] of [[1.7, 1.35, 1.9], [2.8, 1.05, 1.7], [3.8, 0.7, 1.5]]) S.geo(c, new THREE.ConeGeometry(rad * s, h * s, 6), x, y + k * s, z, r() * 3);
}
export function tree(S, x, z, s, r, y = 0) {
  S.box(0.28 * s, 1.7 * s, 0.28 * s, '#7a5236', x, y + 0.85 * s, z);
  S.geo(r() > 0.5 ? '#5aa548' : '#74b84e', new THREE.IcosahedronGeometry(1.25 * s, 0), x, y + 2.5 * s, z, r() * 3);
}
const WALL = ['#f7f0df', '#f4e2b8', '#f3d3bd', '#e8ecdf', '#f7f0df'], ROOF = ['#b5483a', '#c25a41', '#9c4336'], BEAM = '#6b4128';
// half-timbered house; front looks along local +z
export function timber(S, ox, oz, ry, r, k = 1) {
  const L = (w, h, d, c, x, y, z, rz) => S.lbox(ox, oz, ry, w * k, h * k, d * k, c, x * k, y * k, z * k, rz);
  const wall = WALL[Math.floor(r() * WALL.length)], roof = ROOF[Math.floor(r() * 3)], h = 5.2, w = 6.6, d = 6.4;
  L(w, 2.5, d, wall, 0, 1.25, 0); L(w + 0.4, 2.7, d + 0.4, wall, 0, 3.85, 0);
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.2, 0); s.lineTo(w / 2 + 0.2, 0); s.lineTo(0, 4); s.closePath();
  const gab = new THREE.ExtrudeGeometry(s, { depth: d + 0.4, bevelEnabled: false }).translate(0, h, -(d + 0.4) / 2).scale(k, k, k).rotateY(ry);
  S.geo(wall, gab, ox, 0, oz);
  const ang = Math.atan2(4, w / 2 + 0.2), len = Math.hypot(4, w / 2 + 0.2) + 0.7;
  for (const q of [-1, 1]) L(len, 0.28, d + 1.2, roof, q * (w / 4 + 0.22), h + 1.95, 0, -q * ang);
  const f = d / 2 + 0.24;
  for (const y of [2.6, 5.15]) L(w + 0.5, 0.24, 0.14, BEAM, 0, y, f);
  for (const x of [-3.35, -1.1, 1.1, 3.35]) L(0.22, 2.6, 0.14, BEAM, x, 3.85, f);
  L(0.2, 2.9, 0.12, BEAM, -2.2, 3.85, f, 0.7); L(0.2, 2.9, 0.12, BEAM, 2.2, 3.85, f, -0.7);
  L(0.22, 3.3, 0.14, BEAM, 0, 6.8, f); L(3.4, 0.22, 0.14, BEAM, 0, 6.8, f);
  for (const sd of [-1, 1]) { for (const z of [-3.2, -1, 1, 3.2]) L(0.14, 2.6, 0.2, BEAM, sd * (w / 2 + 0.24), 3.85, z); L(0.14, 0.22, d + 0.4, BEAM, sd * (w / 2 + 0.24), 2.6, 0); }
  L(1.2, 1.2, 0.18, '#9cc9de', 0, 4, f); L(1.4, 0.3, 0.4, '#d8453a', 0, 3.3, f + 0.15);
  for (const x of [-2.1, 2.1]) L(1.2, 1.1, 0.12, '#9cc9de', x, 1.5, d / 2 + 0.03);
  L(1.1, 2, 0.14, ['#3a6b4c', '#7a3b2c', '#345b7c'][Math.floor(r() * 3)], 0, 1, d / 2 + 0.04);
  L(0.7, 1.8, 0.7, '#8d6a5c', 1.7, h + 3, -1.6);
}
export function church(S, x, z, ry = 0, k = 1) {
  const L = (w, h, d, c, a, b, e, rz) => S.lbox(x, z, ry, w * k, h * k, d * k, c, a * k, b * k, e * k, rz);
  L(7, 6, 12, '#f7f0df', 0, 3, 0); for (const q of [-1, 1]) L(5.6, 0.3, 12.6, '#9c4336', q * 1.9, 7.7, 0, -q * 0.8);
  L(4.4, 13, 4.4, '#f1e6cb', 0, 6.5, 7); L(4.8, 0.5, 4.8, BEAM, 0, 13, 7); L(1.6, 1.6, 4.5, '#5f7f92', 0, 10.8, 7);
  S.geo('#4c7f78', new THREE.ConeGeometry(3.3 * k, 9 * k, 4).rotateY(Math.PI / 4).translate(0, 17.7 * k, 7 * k).rotateY(ry), x, 0, z);
}
export function turbine(parent, x, z, s = 1, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  mesh(g, new THREE.CylinderGeometry(0.35, 0.75, 26, 8), '#f4f5f3', 0, 13, 0); box(g, 2.6, 1.1, 1.1, '#e6e9ea', 0.2, 26.2, 0);
  bake(g);
  const r = new THREE.Group(); r.position.set(-1.3, 26.2, 0); g.add(r);
  for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.rotation.x = i * Math.PI * 2 / 3; r.add(b); box(b, 0.16, 11, 0.8, '#fbfbf8', 0, 5.8, 0); box(b, 0.18, 1.6, 0.82, '#d8453a', 0, 10.5, 0); }
  mesh(r, new THREE.IcosahedronGeometry(0.75, 0), '#e6e9ea'); bake(r);
  g.userData.rotor = r; return g;
}
export function hill(S, x, z, rx, ry, rz, c) { S.geo(c, new THREE.IcosahedronGeometry(1, 2).scale(rx, ry, rz), x, -0.5, z); }
export function peak(S, x, z, r, h, rot = 0) {
  S.geo('#8296a5', new THREE.ConeGeometry(r, h, 6), x, h / 2 - 0.5, z, rot);
  S.geo('#f6fafc', new THREE.ConeGeometry(r * 0.38, h * 0.38, 6), x, h * 0.81 - 0.3, z, rot);
}
// blank speed-limit sign: red ring, white centre, no number. Disc faces -x (towards drivers heading +x)
export function makeSign(k = 1) {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6), '#9aa1a8', 0, 1.45, 0);
  mesh(g, new THREE.CylinderGeometry(0.62, 0.62, 0.08, 20), '#d9291f', -0.08, 2.75, 0).rotation.z = Math.PI / 2;
  mesh(g, new THREE.CylinderGeometry(0.43, 0.43, 0.1, 20), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.3 }), -0.09, 2.75, 0).rotation.z = Math.PI / 2;
  bake(g); g.scale.setScalar(k); return g;
}
export function makeLight(arm = true) {                      // faces -x; three lamps
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.09, 0.11, 5.4, 6), '#4a5058', 0, 2.7, 0);
  if (arm) box(g, 0.12, 0.12, 3.6, '#4a5058', 0, 5.4, -1.8);
  const heads = arm ? [[4.9, -3.4], [3, 0]] : [[4.6, 0]];
  for (const [y, z] of heads) box(g, 0.42, 1.7, 0.62, '#24282d', -0.05, y, z);
  bake(g); const lamps = [];
  for (const [y0, z] of heads) ['#ff3426', '#ffb52e', '#38d26a'].forEach((c, i) => {
    const m = mesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), new THREE.MeshStandardMaterial({ color: '#2f3338' }), -0.29, y0 + 0.52 - i * 0.52, z);
    m.rotation.z = Math.PI / 2; m.userData = { c, i }; lamps.push(m);
  });
  g.userData.set = n => lamps.forEach(m => { const on = m.userData.i === n; m.material.color.set(on ? m.userData.c : '#33383d'); m.material.emissive.set(on ? m.userData.c : '#000'); m.material.emissiveIntensity = 1.3; });
  g.userData.set(0); return g;
}
export function cone(S, x, z, k = 1) {
  S.box(0.5 * k, 0.06, 0.5 * k, '#e8622a', x, 0.03, z);
  S.geo('#f2702d', new THREE.ConeGeometry(0.2 * k, 0.75 * k, 7), x, 0.4 * k, z); S.geo('#ffffff', new THREE.CylinderGeometry(0.1 * k, 0.135 * k, 0.18 * k, 7), x, 0.42 * k, z);
}

// ------------------------------------------------------------ vehicles
const RUB = () => M('#202226', { roughness: 0.95 });
function wheel(p, r, w, x, z, rim = '#c4cad0') {
  const g = new THREE.Group(); g.userData.keep = true; g.position.set(x, r, z); p.add(g);
  for (const [rr, ww, m] of [[r, w, RUB()], [r * 0.6, w + 0.03, M(rim)], [r * 0.2, w + 0.06, M('#5b626a')]]) mesh(g, new THREE.CylinderGeometry(rr, rr, ww, 12), m).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) { const b = box(g, r * 0.12, r * 0.5, w + 0.045, '#8b939b'); const a = i * Math.PI * 0.4; b.position.set(Math.sin(a) * r * 0.32, Math.cos(a) * r * 0.32, 0); b.rotation.z = -a; }
  bake(g); g.userData.r = r; return g;
}
function extrude(pts, w, bevel = 0) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
  const d = w - 2 * bevel;
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, -d / 2);
}
export const GLASS = new THREE.MeshStandardMaterial({ color: '#a8d4e6', transparent: true, opacity: 0.24, roughness: 0.15, flatShading: true, depthWrite: false });
// open = see-through cabin with room for a driver
export function makeHatch(color, { open = false } = {}) {
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.keep = true; g.add(b);
  mesh(b, extrude([[-1.85, 0.34], [1.8, 0.34], [1.92, 0.5], [1.86, 0.8], [0.95, 0.98], [-1.8, 1.0], [-1.92, 0.7]], 1.78, 0.06), color);
  const cab = [[1.0, 0.98], [0.28, 1.56], [-1.35, 1.56], [-1.8, 1.0]];
  if (open) {
    mesh(b, extrude(cab, 1.46), GLASS);
    box(b, 2.5, 0.05, 1.4, '#33373d', -0.4, 1.0, 0);
    const bar = (x0, y0, x1, y1, z) => { const m = box(b, Math.hypot(x1 - x0, y1 - y0), 0.09, 0.09, color, (x0 + x1) / 2, (y0 + y1) / 2, z); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); };
    for (const z of [-0.72, 0.72]) { bar(1.0, 0.98, 0.28, 1.56, z); bar(-1.8, 1, -1.35, 1.56, z); bar(-0.6, 1, -0.6, 1.56, z); }
  } else mesh(b, extrude(cab, 1.46), M('#48677c', { roughness: 0.3 }));
  box(b, 1.75, 0.09, 1.52, color, -0.54, 1.6, 0);
  if (!open) for (const z of [-0.74, 0.74]) box(b, 0.12, 0.56, 0.03, color, -0.6, 1.28, z);
  for (const s of [-1, 1]) {
    box(b, 0.06, 0.18, 0.36, M('#fff6d2', { emissive: '#fff0b0', emissiveIntensity: 0.5 }), 1.93, 0.68, s * 0.62);
    box(b, 0.14, 0.14, 0.2, color, 0.7, 1.08, s * 0.97);
    for (const x of [-1.2, 1.2]) mesh(b, new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12), '#2a2d32', x, 0.4, s * 0.885).rotation.x = Math.PI / 2;
  }
  box(b, 0.08, 0.16, 1.7, '#2a2d32', 1.93, 0.42, 0); box(b, 0.08, 0.16, 1.7, '#2a2d32', -1.95, 0.42, 0); box(b, 0.03, 0.15, 0.5, '#f5f5f0', -1.99, 0.6, 0);
  bake(b);
  const tl = new THREE.MeshStandardMaterial({ color: '#a3201a', emissive: '#ff2a1a', emissiveIntensity: 0.15, flatShading: true });
  for (const s of [-1, 1]) box(b, 0.06, 0.2, 0.3, tl, -1.95, 0.8, s * 0.68);
  const wheels = [[1.2, -0.8], [1.2, 0.8], [-1.2, -0.8], [-1.2, 0.8]].map(([x, z]) => wheel(g, 0.34, 0.24, x, z));
  g.userData = { body: b, wheels, brake: k => { tl.emissiveIntensity = lerp(0.15, 2.2, k); } };
  return g;
}
export function makeVan(color, L = 5) {
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.keep = true; g.add(b);
  mesh(b, extrude([[-L / 2, 0.4], [L / 2, 0.4], [L / 2, 1.1], [L / 2 - 0.55, 1.4], [L / 2 - 1.1, 2.25], [-L / 2, 2.25]], 1.9, 0.05), color);
  const m = box(b, 0.06, 0.75, 1.6, '#48677c', L / 2 - 0.78, 1.8, 0); m.rotation.z = 0.57;
  for (const s of [-1, 1]) box(b, 0.9, 0.55, 0.04, '#48677c', L / 2 - 1.6, 1.75, s * 0.965);
  bake(b);
  const wheels = [[L / 2 - 1, -0.86], [L / 2 - 1, 0.86], [-L / 2 + 1, -0.86], [-L / 2 + 1, 0.86]].map(([x, z]) => wheel(g, 0.38, 0.24, x, z));
  g.userData = { body: b, wheels, brake() {} }; return g;
}
export function makeTruck(cabC, boxC) {
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.keep = true; g.add(b);
  box(b, 2, 2.6, 2.3, cabC, 5, 1.9, 0); box(b, 0.06, 0.95, 2.1, '#48677c', 6.02, 2.4, 0); box(b, 11, 0.3, 2, '#33373d', 0, 0.8, 0); box(b, 9.6, 2.9, 2.45, boxC, -1, 2.45, 0);
  bake(b);
  const wheels = []; for (const x of [5, 2.6, -3.4, -4.5]) for (const z of [-1, 1]) wheels.push(wheel(g, 0.48, 0.3, x, z));
  g.userData = { body: b, wheels, brake() {} }; return g;
}
function lugWheel(p, r, w, x, z) {
  const g = new THREE.Group(); g.userData.keep = true; g.position.set(x, r, z); p.add(g);
  for (const [rr, ww, m] of [[r * 0.93, w, RUB()], [r * 0.56, w + 0.05, M('#c8372d')], [r * 0.36, w + 0.09, M('#a82a22')], [r * 0.13, w + 0.16, M('#f2e6c4')]]) mesh(g, new THREE.CylinderGeometry(rr, rr, ww, 14), m).rotation.x = Math.PI / 2;
  const n = 14;                                       // chevron lugs like a real farm tyre
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = (i + (s > 0 ? 0.5 : 0)) / n * Math.PI * 2, h = new THREE.Group(); h.rotation.z = a; g.add(h);
    box(h, r * 0.15, r * 0.14, w * 0.56, RUB(), 0, r * 0.95, s * w * 0.25).rotation.y = s * 0.45;
  }
  bake(g); g.userData.r = r; return g;
}
export function makeTractor() {
  const G = '#3f9b45', D = '#2f7a38', C = '#f3e7c6', K = '#33373d';
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.keep = true; g.add(b);
  box(b, 3.3, 0.5, 0.7, K, 0.2, 0.95, 0);
  mesh(b, extrude([[0.25, 1.2], [2.1, 1.12], [2.28, 1.3], [2.2, 1.72], [1.7, 1.95], [0.25, 2.1]], 1.02, 0.08), G);
  mesh(b, extrude([[2.18, 1.18], [2.36, 1.3], [2.3, 1.7], [2.2, 1.74]], 0.8), K);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(b, 0.75, 0.05, 0.03, D, 1.1, 1.42 + i * 0.13, s * 0.52);
    mesh(b, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), M('#fff6d2', { emissive: '#fff0b0', emissiveIntensity: 0.6 }), 2.36, 1.52, s * 0.27).rotation.z = Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) box(b, 0.5, 0.42, 0.13, '#5a6067', 2.62, 0.92, -0.42 + i * 0.17);   // front weights
  box(b, 0.16, 0.16, 1.5, K, 1.5, 0.62, 0);
  mesh(b, new THREE.CylinderGeometry(0.09, 0.09, 1.1, 7), K, 0.75, 2.5, 0.42);                       // exhaust, kinked at the top
  mesh(b, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 7), '#7c848c', 0.75, 3.3, 0.42);
  mesh(b, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 7), '#7c848c', 0.65, 3.82, 0.42).rotation.z = 0.55;
  box(b, 1.75, 0.6, 1.3, D, -0.7, 1.35, 0);                                                            // cab
  mesh(b, extrude([[0.2, 1.65], [0.05, 3.1], [-1.5, 3.1], [-1.65, 1.65]], 1.34), GLASS);
  const bar = (x0, y0, x1, y1, z) => { const m = box(b, Math.hypot(x1 - x0, y1 - y0), 0.1, 0.1, K, (x0 + x1) / 2, (y0 + y1) / 2, z); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); };
  for (const z of [-0.67, 0.67]) { bar(0.2, 1.65, 0.05, 3.1, z); bar(-1.65, 1.65, -1.5, 3.1, z); bar(-0.7, 1.65, -0.72, 3.1, z); }
  mesh(b, extrude([[0.35, 3.08], [0.2, 3.3], [-1.6, 3.36], [-1.85, 3.12]], 1.7, 0.06), C);
  for (const z of [-0.5, 0.5]) box(b, 0.1, 0.14, 0.22, '#fff6d2', 0.36, 3.2, z);
  mesh(b, new THREE.CylinderGeometry(0.1, 0.12, 0.2, 8), M('#ff9a1f', { emissive: '#ff8a10', emissiveIntensity: 0.9 }), -1.3, 3.5, 0.45);
  const arc = new THREE.Shape(); arc.absarc(0, 0, 1.24, 0.25, 2.95, false); arc.absarc(0, 0, 1.12, 2.95, 0.25, true);
  for (const s of [-1, 1]) {
    mesh(b, new THREE.ExtrudeGeometry(arc, { depth: 0.72, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -0.36), G, -0.85, 1.02, s * 1.02);
    box(b, 0.05, 0.16, 0.24, '#d62a20', -2.06, 1.62, s * 1.05); box(b, 0.05, 0.42, 0.2, K, 0.25, 2.4, s * 1.05); box(b, 0.05, 0.05, 0.4, K, 0.2, 2.6, s * 0.86);
  }
  // slow-vehicle triangle, hitch
  const tri = r => new THREE.CylinderGeometry(r, r, 0.06, 3).rotateY(Math.PI / 2).rotateZ(Math.PI / 2);
  mesh(b, tri(0.42), '#d62a20', -1.72, 1.42, 0); mesh(b, tri(0.24), '#ff9a2a', -1.76, 1.42, 0);
  box(b, 0.5, 0.12, 0.3, K, -1.75, 0.8, 0);
  bake(b);
  const wheels = [lugWheel(g, 1.02, 0.6, -0.85, -1.02), lugWheel(g, 1.02, 0.6, -0.85, 1.02), lugWheel(g, 0.62, 0.42, 1.5, -0.88), lugWheel(g, 0.62, 0.42, 1.5, 0.88)];
  g.userData = { body: b, wheels, brake() {}, pipe: V(0.56, 4.0, 0.42) }; return g;
}
// giant hand reaching down; grip point at the origin, fingers along -y
export function makeHand() {
  const sk = '#eab98d', g = new THREE.Group();
  const st = new THREE.Group(); st.userData.keep = true; g.add(st);
  box(st, 3.4, 1.1, 3.2, sk, 0, 3.3, 0); mesh(st, new THREE.CylinderGeometry(1.1, 1.0, 3, 8), sk, 0, 5, 0);
  mesh(st, new THREE.CylinderGeometry(1.75, 1.55, 2.2, 8), '#ffffff', 0, 7, 0); mesh(st, new THREE.CylinderGeometry(1.9, 2.0, 24, 8), '#3a5f9a', 0, 19.4, 0); bake(st);
  const f = [];
  const finger = (x, z, s, w) => { const a = new THREE.Group(); a.userData.keep = true; a.position.set(x, 3.1, z); g.add(a); box(a, w, 2.0, 0.7, sk, 0, -0.9, s * 0.15); const t = box(a, w * 0.94, 1.2, 0.62, sk, 0, -2.25, s * 0.02); t.rotation.x = s * 0.3; bake(a); f.push([a, s]); };
  for (let i = 0; i < 4; i++) finger(-1.28 + i * 0.85, 1.45, 1, 0.74);
  finger(0.3, -1.45, -1, 0.95);
  g.userData.open = k => f.forEach(([a, s]) => { a.rotation.x = -s * lerp(0.02, 0.75, k); });
  return g;
}
