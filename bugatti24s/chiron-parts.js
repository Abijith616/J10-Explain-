// Small helpers for chiron.js: tapered tubes that follow the skin, polygon subdivision, honeycomb, wheels.
import * as THREE from 'three';
import { V, M, mesh, box, bake } from './kit.js';
export function tube(p, pts, r, mat, seg = 0, sides = 6, tension = 0.5, taper = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map(a => a.isVector3 ? a : V(...a)), false, 'catmullrom', tension), n = seg || pts.length * 3, g = new THREE.TubeGeometry(c, n, r, sides, false);
  if (taper) { const b = g.attributes.position; for (let i = 0; i <= n; i++) { const t = i / n, k = Math.max(.02, Math.min(1, Math.min(t, 1 - t) / taper)); if (k < 1) { const o = c.getPointAt(t); for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; b.setXYZ(q, o.x + (b.getX(q) - o.x) * k, o.y + (b.getY(q) - o.y) * k, o.z + (b.getZ(q) - o.z) * k); } } } g.computeVertexNormals(); }
  return mesh(p, g, mat);
}
export function densify(P, step, closed = true) {
  const out = [], n = closed ? P.length : P.length - 1;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  if (!closed) out.push(P[P.length - 1]); return out;
}
// honeycomb edges clipped to a polygon; cells are centred on u = 0 so mirrored halves join up
export function hexEdges(P, cell, inside) {
  const us = P.map(p => p[0]), vs = P.map(p => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), R = cell / Math.sqrt(3), seen = new Set(), out = [];
  const isIn = p => inside(P, Math.max(p[0], 1e-5), p[1]);
  for (let j = Math.floor(v0 / (R * 1.5)) - 1; j <= v1 / (R * 1.5) + 1; j++) for (let i = Math.floor(u0 / cell) - 1; i <= u1 / cell + 1; i++) {
    const cu = (i + (j & 1) / 2) * cell, cv = j * R * 1.5, k = Array.from({ length: 6 }, (_, q) => [cu + Math.sin(q * Math.PI / 3) * R, cv + Math.cos(q * Math.PI / 3) * R]);
    for (let q = 0; q < 6; q++) { let a = k[q], b = k[(q + 1) % 6]; const id = Math.round((a[0] + b[0]) * 5e3) + ',' + Math.round((a[1] + b[1]) * 5e3); if (seen.has(id)) continue; seen.add(id);
      if (u0 < 1e-6 && Math.min(a[0], b[0]) < -1e-6) { if (Math.max(a[0], b[0]) <= 1e-6) continue; const t = -a[0] / (b[0] - a[0]), m = [0, a[1] + (b[1] - a[1]) * t]; if (a[0] < 0) a = m; else b = m; }
      const A = isIn(a), B = isIn(b); if (!A && !B) continue;
      if (A !== B) { let lo = A ? a : b, hi = A ? b : a; for (let z = 0; z < 12; z++) { const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]; isIn(m) ? lo = m : hi = m; } if (A) b = lo; else a = lo; }
      out.push([a, b]); }
  }
  return out;
}
// round tyre, slim sidewall, open Y spokes on the outside (side = +1 / -1) so the brake shows behind them
export function makeWheel(r, w, side = 1) {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s); const R = r * .75, h = '#5b636c';
  const lathe = (pts, c) => mesh(s, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40).rotateX(Math.PI / 2), M(c, { side: THREE.DoubleSide, roughness: .9 }));
  lathe([[R, -w / 2], [r * .95, -w / 2], [r, -w * .38], [r, w * .38], [r * .95, w / 2], [R, w / 2]], '#26282c');
  lathe([[R, -w * .49], [R * .93, -w * .3], [R * .93, w * .3], [R, w * .49]], '#33383e');
  mesh(s, new THREE.TorusGeometry(R * .985, r * .022, 6, 40), h, 0, 0, side * w * .48);
  const bar = (a0, r0, a1, r1, t, z0, z1) => { const A = V(Math.sin(a0) * r0, Math.cos(a0) * r0, side * z0), B = V(Math.sin(a1) * r1, Math.cos(a1) * r1, side * z1), m = box(s, r * t, A.distanceTo(B), w * .09, h, ...A.clone().add(B).multiplyScalar(.5).toArray()); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); };
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; bar(a, r * .08, a, r * .36, .10, w * .36, w * .38); for (const e of [-1, 1]) bar(a, r * .33, a + e * .30, R * .97, .06, w * .38, w * .44); }
  mesh(s, new THREE.CylinderGeometry(r * .10, r * .12, w * .10, 12).rotateX(Math.PI / 2), '#8d959d', 0, 0, side * w * .39);
  bake(s); g.userData = { r, spin: s }; return g;
}
