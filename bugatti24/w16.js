// The W16: low-poly, flywheel end faces +x, sits on y=0. No badges. userData.parts each carry an `ex` vector for the exploded view.
import * as THREE from 'three';
import { V, M, mesh, box, bake } from './kit.js';
import { tube, COL } from './cars.js';
const A = '#c3cad0', B = '#99a2aa', D = '#5f6770', K = '#262a30', K2 = '#363b43', T = '#d5dade';
const alu = c => M(c, { roughness: 0.42, metalness: 0.25 });
const disc = (r, h, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).rotateZ(-Math.PI / 2);
// profile given as [z, y], extruded along x and centred on x = 0
function prof(pts, len, bevel = 0) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(-z, y) : s.moveTo(-z, y)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: len - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, -(len - 2 * bevel) / 2).rotateY(Math.PI / 2);
}
export function makePiston() {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10), alu(T), 0, 0.2, 0); for (const y of [0.215, 0.19]) mesh(g, new THREE.CylinderGeometry(0.077, 0.077, 0.008, 10), K2, 0, y, 0);
  box(g, 0.035, 0.18, 0.025, B, 0, 0.08, 0); mesh(g, new THREE.TorusGeometry(0.036, 0.016, 5, 10), B, 0, -0.03, 0); return bake(g);
}
function turbo(q) {
  const g = new THREE.Group();
  mesh(g, new THREE.TorusGeometry(0.115, 0.06, 6, 10).rotateY(Math.PI / 2), alu(A)); mesh(g, disc(0.11, 0.1, 10), alu(B), -0.02, 0, 0);
  mesh(g, disc(0.085, 0.09, 10, 0.1), alu(T), 0.065, 0, 0); mesh(g, disc(0.078, 0.092, 10), '#15171a', 0.067, 0, 0);
  mesh(g, disc(0.06, 0.1, 8), alu(D), -0.12, 0, 0); mesh(g, new THREE.TorusGeometry(0.085, 0.05, 5, 9).rotateY(Math.PI / 2), '#8a6f5d', -0.2, 0, 0);
  tube(g, [[0, 0.1, q * 0.1], [0, 0.2, q * 0.1]], 0.05, alu(A), 1, 7); bake(g);
  const f = new THREE.Group(); f.userData.keep = true; f.position.x = 0.115; g.add(f);
  for (let i = 0; i < 7; i++) { const b = box(f, 0.012, 0.062, 0.02, T, 0, Math.cos(i / 7 * 6.2832) * 0.036, Math.sin(i / 7 * 6.2832) * 0.036); b.rotation.set(i / 7 * 6.2832, 0.5, 0); }
  mesh(f, disc(0.018, 0.03, 6), T); bake(f); g.userData.fan = f; return g;
}
// one true size for every shot: about a metre long, fills the finished car's bay, hopeless in the little one
export const W16_SIZE = 0.58;
export function makeW16() {
  const e = new THREE.Group(), parts = {}, fans = [];
  const part = (n, x, y, z) => { const g = new THREE.Group(); g.userData.ex = V(x, y, z); parts[n] = g; e.add(g); return g; };
  { const g = part('block', 0, 0, 0);
    mesh(g, prof([[-0.24, 0.16], [0.24, 0.16], [0.36, 0.34], [0.62, 0.6], [0.4, 0.84], [0.1, 0.56], [-0.1, 0.56], [-0.4, 0.84], [-0.62, 0.6], [-0.36, 0.34]], 1.0), alu(D));
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const b = box(g, 0.035, 0.34, 0.05, B, -0.4 + i * 0.2, 0.44, q * 0.47); b.rotation.x = q * 0.78; } }
  { const g = part('sump', 0, -0.35, 0); mesh(g, prof([[-0.2, 0.02], [0.2, 0.02], [0.27, 0.17], [-0.27, 0.17]], 0.94), K2); for (let i = 0; i < 6; i++) box(g, 0.02, 0.05, 0.42, D, -0.36 + i * 0.145, 0.035, 0); }
  for (const q of [-1, 1]) {
    const s = q > 0 ? 'R' : 'L';
    { const g = part('head' + s, 0, 0.3, q * 0.4), h = new THREE.Group(); h.position.set(0, 0.8, q * 0.6); h.rotation.x = q * 0.8; g.add(h);
      mesh(h, prof([[-0.19, -0.1], [0.19, -0.1], [0.19, 0.03], [0.13, 0.1], [-0.13, 0.1], [-0.19, 0.03]], 1.02, 0.01), alu(A));
      for (let i = 0; i < 4; i++) { box(h, 0.1, 0.05, 0.12, K, -0.36 + i * 0.24, 0.12, 0); for (const z of [-0.17, 0.17]) box(h, 0.03, 0.03, 0.03, T, -0.42 + i * 0.28, 0.05, z); } }
    { const g = part('cover' + s, 0, 0.75, q * 0.18);
      mesh(g, prof([[q * 0.17, 0.96], [q * 0.2, 1.17], [q * 0.27, 1.25], [q * 0.44, 1.25], [q * 0.55, 1.14], [q * 0.58, 0.96]], 0.98, 0.02), alu(T));
      mesh(g, prof([[q * 0.3, 1.26], [q * 0.32, 1.295], [q * 0.4, 1.295], [q * 0.42, 1.26]], 0.52, 0.008), alu(A), 0.06, 0, 0);
      for (let i = 0; i < 9; i++) { const b = box(g, 0.026, 0.13, 0.035, K, -0.25 + i * 0.052, 1.205, q * 0.535); b.rotation.x = q * 0.78; }
      for (const x of [-0.4, 0.42]) mesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.02, 6), D, x, 1.272, q * 0.3);
      box(g, 0.9, 0.2, 0.3, alu(B), 0, 0.92, q * 0.38); }
    { const g = part('pipes' + s, 0.55, 0.35, q * 0.3);
      for (const [z, d] of [[0.29, 0], [0.45, 1]]) { tube(g, [[0.46, 1.09, q * z], [0.66 + d * 0.03, 1.08, q * (z + 0.03)], [0.8 - d * 0.05, 0.95, q * (z + 0.2)], [0.7 - d * 0.12, 0.8, q * (z + 0.36)], [0.45 - d * 0.22, 0.72, q * (0.8 + d * 0.02)], [0.3 - d * 0.42, 0.56, q * 0.86]], 0.068, alu(T), 14, 8, 0.6);
        mesh(g, disc(0.085, 0.06, 8), K, 0.52, 1.09, q * z); } }
    for (let t = 0; t < 2; t++) { const g = part('turbo' + s + t, t ? -0.15 : 0.25, -0.12, q * 0.75), u = turbo(q); u.position.set(0.3 - t * 0.42, 0.34, q * 0.76); g.add(u); fans.push(u.userData.fan); }
    { const g = part('manifold' + s, -0.1, 0, q * 0.45); for (let i = 0; i < 4; i++) tube(g, [[-0.36 + i * 0.24, 0.62, q * 0.62], [-0.38 + i * 0.22, 0.52, q * 0.72], [-0.34 + i * 0.15, 0.36, q * 0.64]], 0.038, '#9b7d68', 5, 6); tube(g, [[0.2, 0.34, q * 0.62], [-0.35, 0.32, q * 0.62], [-0.62, 0.36, q * 0.66], [-0.74, 0.6, q * 0.62]], 0.065, alu(B), 8, 7); box(g, 0.05, 0.19, 0.19, alu(A), -0.76, 0.66, q * 0.62); }
    { const g = part('intake' + s, -0.6, 0.35, q * 0.2); tube(g, [[-0.42, 1.08, q * 0.38], [-0.68, 1.1, q * 0.4], [-0.78, 1.0, q * 0.28], [-0.66, 0.96, q * 0.13], [-0.45, 0.98, q * 0.1]], 0.085, K, 12, 8); for (const [x, z] of [[-0.55, 0.39], [-0.55, 0.115]]) mesh(g, disc(0.098, 0.04, 8), alu(B), x, z > 0.2 ? 1.09 : 0.965, q * z); }
  }
  { const g = part('plenum', 0, 0.95, 0); mesh(g, prof([[-0.1, 0.55], [-0.2, 0.8], [-0.165, 1.08], [-0.1, 1.17], [0.1, 1.17], [0.165, 1.08], [0.2, 0.8], [0.1, 0.55]], 1.02, 0.01), K);
    for (const z of [-0.05, -0.017, 0.017, 0.05]) box(g, 0.92, 0.025, 0.014, K2, 0, 1.185, z); for (const q of [-1, 1]) { box(g, 0.8, 0.02, 0.032, alu(T), 0, 1.18, q * 0.09); mesh(g, disc(0.06, 0.05, 8), K2, 0.53, 0.98, q * 0.075); } }
  { const g = part('plate', 0.6, 0, 0), s = new THREE.Shape(), pts = [[-0.76, 0.6], [-0.42, 0.56], [-0.2, 0.74], [0.2, 0.74], [0.42, 0.56], [0.76, 0.6], [0.74, 0.5], [0.4, 0.22], [0.2, 0.03], [-0.2, 0.03], [-0.4, 0.22], [-0.74, 0.5]];
    pts.forEach(([z, y], i) => i ? s.lineTo(-z, y) : s.moveTo(-z, y)); mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).rotateY(Math.PI / 2), alu(B), 0.51, 0, 0);
    mesh(g, disc(0.315, 0.02, 14), K2, 0.582, 0.39, 0);
    for (const q of [-1, 1]) { const b = box(g, 0.03, 0.12, 0.12, alu(T), 0.585, 0.5, q * 0.53); b.rotation.x = 0.78; box(g, 0.04, 0.03, 0.13, D, 0.6, 0.5, q * 0.53).rotation.x = 0.78; box(g, 0.04, 0.13, 0.03, D, 0.6, 0.5, q * 0.53).rotation.x = 0.78; }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; mesh(g, disc(0.013, 0.03, 6), T, 0.58, 0.39 + Math.cos(a) * 0.335, Math.sin(a) * 0.335); } }
  const fw = (() => { const g = part('flywheel', 1.0, 0, 0), s = new THREE.Group(); s.position.set(0.625, 0.39, 0); s.userData.keep = true; g.add(s);
    mesh(s, new THREE.TorusGeometry(0.265, 0.026, 4, 28).rotateY(Math.PI / 2), alu(T)); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832, b = box(s, 0.045, 0.035, 0.026, T, 0, Math.cos(a) * 0.298, Math.sin(a) * 0.298); b.rotation.x = a; }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = box(s, 0.025, 0.2, 0.045, A, 0.005, Math.cos(a) * 0.165, Math.sin(a) * 0.165); b.rotation.x = a; }
    mesh(s, disc(0.085, 0.05, 10), alu(B), 0.012, 0, 0); mesh(s, disc(0.04, 0.07, 8), K, 0.02, 0, 0); for (let i = 0; i < 6; i++) mesh(s, disc(0.011, 0.07, 5), T, 0.02, Math.cos(i * 1.047) * 0.062, Math.sin(i * 1.047) * 0.062);
    bake(s); return s; })();
  // sixteen pistons, hidden inside until it is taken apart
  { const g = part('pistons', 0, 0, 0); for (const q of [-1, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const p = makePiston(); p.userData.keep = true; p.userData.ex = V((i - 1.5) * 0.14, 0.95 + r * 0.0, q * (0.55 + r * 0.32)); p.position.set(-0.36 + i * 0.24, 0.6, q * (0.42 + r * 0.05)); p.userData.home = p.position.clone(); p.rotation.x = q * 0.78; g.add(p); } g.visible = false; }
  for (const [n, g] of Object.entries(parts)) if (n !== 'pistons' && n !== 'flywheel' && !n.startsWith('turbo')) bake(g);
  e.userData = { parts, flywheel: fw, fans,
    explode(k) { for (const [n, g] of Object.entries(parts)) { g.position.copy(g.userData.ex).multiplyScalar(k); if (n === 'pistons') { g.visible = k > 0.03; g.children.forEach(p => { p.position.copy(p.userData.home).addScaledVector(p.userData.ex, k); p.rotation.x = Math.sign(p.userData.home.z) * 0.78 * (1 - k); }); } } },
    spin(a) { fw.rotation.x = a; fans.forEach((f, i) => { f.rotation.x = a * 3 + i; }); } };
  return e;
}
// little workshop crane (gantry) with chain and hook; hook height is set per frame
export function makeCrane(h = 4.2, span = 4.4) {
  const g = new THREE.Group(), Y = '#f2b632';
  for (const q of [-1, 1]) { box(g, 0.2, h, 0.2, Y, 0, h / 2, q * span / 2); box(g, 1.7, 0.14, 0.24, Y, 0, 0.2, q * span / 2); for (const x of [-0.7, 0.7]) { mesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10).rotateX(Math.PI / 2), K, x, 0.11, q * span / 2); const b = box(g, 0.1, 1.05, 0.1, Y, x * 0.55, 0.66, q * span / 2); b.rotation.z = x * 0.95; } }
  box(g, 0.26, 0.3, span + 0.5, Y, 0, h, 0); for (let i = 0; i < 7; i++) { const b = box(g, 0.27, 0.12, 0.16, K, 0, h, (i - 3) * span / 7.5); b.rotation.x = 0.6; }
  box(g, 0.42, 0.34, 0.5, '#d8453a', 0, h - 0.28, 0); bake(g);
  const c = new THREE.Group(); c.userData.keep = true; g.add(c);
  const chain = box(c, 0.05, 1, 0.05, K2), hook = new THREE.Group(); c.add(hook);
  box(hook, 0.16, 0.2, 0.16, '#d8453a', 0, 0.1, 0); const t = mesh(hook, new THREE.TorusGeometry(0.1, 0.032, 5, 10, 4.6), D, 0, -0.1, 0); t.rotation.z = 2.2;
  g.userData = { hook, set(y) { hook.position.y = y; const top = h - 0.4; chain.scale.y = top - y - 0.15; chain.position.y = (top + y + 0.15) / 2; } }; g.userData.set(2.4); return g;
}
