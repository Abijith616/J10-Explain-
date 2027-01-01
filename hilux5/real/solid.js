// Smooth car bodies: a body is a rounded implicit solid f(p) < 0. Rays find its skin, normals come from its gradient,
// then lamps, glass and panel gaps are cut into it as exact polygons seen from the side / front / top.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, lerp, mesh } from './kit.js';
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ramp = (x, k) => x < -k ? 0 : x > k ? x : (x + k) ** 2 / (4 * k);          // max(0, x) with a soft knee
export function pchip(P) {                                                             // smooth curve through points, no overshoot
  const n = P.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h.push(P[i + 1][0] - P[i][0]); d.push((P[i + 1][1] - P[i][1]) / h[i]); }
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]));
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const t = (x - P[i][0]) / h[i], a = t * t, b = a * t; return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + t) * h[i] * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h[i] * m[i + 1]; };
}
export const AX = { side: V(0, 0, 1), front: V(1, 0, 0), rear: V(-1, 0, 0), top: V(0, 1, 0), diag: V(.63, 0, .7766) };
const PT = { diag: (u, v, w) => V(-.7766 * u + .63 * w, v, .63 * u + .7766 * w), side: (u, v, w) => V(u, v, w), front: (u, v, w) => V(w, v, u), rear: (u, v, w) => V(-w, v, u), top: (u, v, w) => V(u, w, v) };
import { photo, cam } from './photo.js';
const PR = { photo: p => photo(p), side: p => [p.x, p.y], front: p => [p.z, p.y], rear: p => [p.z, p.y], top: p => [p.x, p.z], wrap: p => [Math.atan2(p.z - .30, p.x - 1.75) * .62, p.y] };
const inside = (P, u, v) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > v !== e > v && u < (d - a) * (v - b) / (e - b) + a) c = !c; } return c; };
const area = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const edgeDist = (P, u, v) => { let m = 9; P.forEach((a, i) => { const b = P[(i + 1) % P.length], x = b[0] - a[0], y = b[1] - a[1], t = clamp(((u - a[0]) * x + (v - a[1]) * y) / (x * x + y * y || 1)); m = Math.min(m, Math.hypot(u - a[0] - t * x, v - a[1] - t * y)); }); return m; };
export function round(P, r, n = 5, open = false) {                                     // round every corner of a polygon
  return P.flatMap((b, i) => {
    if (open && (i === 0 || i === P.length - 1)) return [b];
    const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], R = b[2] ?? r, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(R, la * .48, lc * .48);
    if (k < 1e-4) return [[b[0], b[1]]];
    const s = [lerp(b[0], a[0], k / la), lerp(b[1], a[1], k / la)], e = [lerp(b[0], c[0], k / lc), lerp(b[1], c[1], k / lc)];
    return Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return [0, 1].map(j => (1 - t) ** 2 * s[j] + 2 * t * (1 - t) * b[j] + t * t * e[j]); });
  });
}
export const shapeIn = inside;
export function inset(P, d) {
  const s = Math.sign(area(P));
  return P.map((b, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], N = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [-y / l * s, x / l * s]; }, m = N(a, b), n = N(b, c), k = d / Math.max(.35, (1 + m[0] * n[0] + m[1] * n[1])); return [b[0] + (m[0] + n[0]) * k, b[1] + (m[1] + n[1]) * k]; });
}
export function ribbon(pts, w) {                                                        // a polyline widened to a thin polygon
  const L = [], R = []; pts.forEach((b, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], x = c[0] - a[0], y = c[1] - a[1], l = Math.hypot(x, y); L.push([b[0] - y / l * w / 2, b[1] + x / l * w / 2]); R.push([b[0] + y / l * w / 2, b[1] - x / l * w / 2]); }); return [...L, ...R.reverse()];
}
const hits = (t, a, b) => { let lo = 0, hi = 1; for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3], r = t[(i + 2) % 3], s = (x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), w = Math.sign(s(...r)) || 1, A = s(...a) * w, B = s(...b) * w; if (A < 0 && B < 0) return false; if (A < 0) lo = Math.max(lo, A / (A - B)); else if (B < 0) hi = Math.min(hi, A / (A - B)); } return hi - lo > 1e-6; };
function split(t, pr, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = t.p.map(p => { const [u, v] = pr(p), q = ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / L; return Math.abs(q) < 1e-5 ? 0 : q; });
  if (s.every(v => v >= 0) || s.every(v => v <= 0)) return [t];
  const S = [[], []];
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, P = [t.p[i], t.n[i]]; if (s[i] >= 0) S[0].push(P); if (s[i] <= 0) S[1].push(P); if (s[i] * s[j] < 0) { const k = s[i] / (s[i] - s[j]), m = [t.p[i].clone().lerp(t.p[j], k), t.n[i].clone().lerp(t.n[j], k).normalize()]; S[0].push(m); S[1].push(m); } }
  return S.flatMap(l => l.length < 3 ? [] : l.slice(2).map((_, i) => ({ ...t, p: [l[0][0], l[i + 1][0], l[i + 2][0]], n: [l[0][1], l[i + 1][1], l[i + 2][1]] })));
}
const faces = proj => proj === 'photo' ? () => true : proj === 'wrap' ? t => t.p[0].x > 1.62 && t.p[0].z > .1 : t => t.n[0].dot(AX[proj]) > .12;
export class Shell {
  constructor(f, weight = {}) { this.f = f; this.T = []; this.weight = weight; }
  solve(axis, u, v, hi = 1.4, lo = 0) {                                                // outermost skin point along the axis
    const at = w => this.f(...PT[axis](u, v, w).toArray()); let a = hi, b = null;
    for (let w = hi; w >= lo; w -= .05) { if (at(w) < 0) { b = w; break; } a = w; } if (b === null) return null;
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; at(m) < 0 ? b = m : a = m; } return PT[axis](u, v, b);
  }
  normal(p, e = .003) { const f = this.f, { x, y, z } = p; return V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); }
  at(axis, u, v, out = 0, hi, lo) { const p = this.solve(axis, u, v, hi, lo); return p && p.addScaledVector(this.normal(p), out); }
  patch(axis, [u0, u1], [v0, v1], step, [lo, hi], keep = .3, mat = 'red') {
    const nu = Math.ceil((u1 - u0) / step), nv = Math.ceil((v1 - v0) / step), G = [];
    for (let i = 0; i <= nu; i++) { G.push([]); for (let j = 0; j <= nv; j++) { const p = this.solve(axis, lerp(u0, u1, i / nu), lerp(v0, v1, j / nv), hi, lo); G[i].push(p && { p, n: this.normal(p) }); } }
    const A = AX[axis], add = (...q) => { if (q.some(x => !x) || Math.max(...q.map(x => x.n.dot(A))) < keep) return; const dep = q.map(x => x.p.dot(A)); if (keep > -1 && Math.max(...dep) - Math.min(...dep) > Math.max(.15, step * 6)) return; const g = q[1].p.clone().sub(q[0].p).cross(q[2].p.clone().sub(q[0].p)); if (g.dot(A) < 0) q = [q[0], q[2], q[1]]; this.T.push({ mat, p: q.map(x => x.p), n: q.map(x => x.n) }); };
    const from = this.T.length;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1]; add(a, b, c); add(a, c, d); }
    // every patch keeps only the skin that faces it most, so patches meet in a line instead of overlapping
    const wt = k => this.weight[k] ?? (k === 'diag' ? 0 : 1), own = n => n.dot(A) * wt(axis) - Math.max(...Object.entries(AX).map(([k, v]) => k === axis ? -9 : n.dot(v) * wt(k))) + .06, fresh = this.T.splice(from);
    for (const t of fresh) { const s = t.n.map(own); if (s.every(v => v >= 0)) { this.T.push(t); continue; } if (s.every(v => v <= 0)) continue;
      const l = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (s[i] >= 0) l.push([t.p[i], t.n[i]]); if (s[i] * s[j] < 0) { const k = s[i] / (s[i] - s[j]); l.push([t.p[i].clone().lerp(t.p[j], k), t.n[i].clone().lerp(t.n[j], k).normalize()]); } }
      for (let i = 1; i < l.length - 1; i++) this.T.push({ mat: t.mat, p: [l[0][0], l[i][0], l[i + 1][0]], n: [l[0][1], l[i][1], l[i + 1][1]] }); }
    return this;
  }
  cut(proj, poly, mat, ok = faces(proj)) {
    const pr = PR[proj], U = poly.map(p => p[0]), W = poly.map(p => p[1]), B = [Math.min(...U), Math.max(...U), Math.min(...W), Math.max(...W)], out = [];
    for (const t of this.T) {
      const q = t.p.map(pr);
      if (Math.max(q[0][0], q[1][0], q[2][0]) < B[0] || Math.min(q[0][0], q[1][0], q[2][0]) > B[1] || Math.max(q[0][1], q[1][1], q[2][1]) < B[2] || Math.min(q[0][1], q[1][1], q[2][1]) > B[3] || !ok(t)) { out.push(t); continue; }
      let l = [t]; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue; l = l.flatMap(x => hits(x.p.map(pr), a, b) ? split(x, pr, a, b) : [x]); }
      for (const x of l) { const c = x.p.map(pr); if (!inside(poly, (c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3)) out.push(x); else if (mat) out.push({ ...x, mat: typeof mat === 'function' ? mat(x) : mat }); }
    }
    this.T = out; return this;
  }
  // raise (out > 0) or sink a polygon, with a chamfered edge; `wall` colours the edge
  emboss(proj, poly, mat, out, bev = .01, { wall = mat, dir = null, keep = false, ok } = {}) {
    const pr = PR[proj], f0 = ok || faces(proj), before = keep ? this.clip(proj, poly, keep, f0) : [];
    this.cut(proj, poly, '#e', f0).cut(proj, inset(poly, bev), '#f', t => t.mat === '#e');
    for (const t of this.T) if (t.mat === '#e' || t.mat === '#f') {
      t.p = t.p.map((p, i) => p.clone().addScaledVector(dir || t.n[i], out * clamp(edgeDist(poly, ...pr(p)) / bev)));
      if (t.mat === '#e') { const g = t.p[1].clone().sub(t.p[0]).cross(t.p[2].clone().sub(t.p[0])).normalize(); if (g.lengthSq() > .5) t.n = [g, g, g]; t.mat = wall; } else t.mat = mat;
    }
    this.T.push(...before); return this;
  }
  // a smooth shallow bowl pressed into the skin
  dish(proj, cx, cy, rx, ry, d) {
    const pr = PR[proj], ring = s => Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return [cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s]; });
    this.cut(proj, ring(1), '#d', t => t.mat === 'red' && faces(proj)(t)); for (const s of [.88, .75, .62, .48, .33, .18]) this.cut(proj, ring(s), '#d', t => t.mat === '#d');
    for (const t of this.T) if (t.mat === '#d') { const n = t.n; t.n = n.map((m, i) => { const [x, y] = pr(t.p[i]), X = x - cx, Y = y - cy, k = Math.max(0, 1 - (X / rx) ** 2 - (Y / ry) ** 2); return m.clone().add(V(-4 * d * k * X / rx ** 2, -4 * d * k * Y / ry ** 2, 0)).normalize(); }); t.p = t.p.map((p, i) => { const [x, y] = pr(p), k = Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2); return p.clone().addScaledVector(n[i], -d * k * k); }); t.mat = 'red'; }
    return this;
  }
  clip(proj, poly, mat, ok) { const s = new Shell(this.f); s.T = this.T.map(t => ({ ...t })); s.cut(proj, poly, '#k', ok); return s.T.filter(t => t.mat === '#k').map(t => ({ ...t, mat })); }
  // a real panel gap: both edges roll inwards, with a narrow recessed floor between them. Sizes in metres (u = units per metre of the view)
  groove(proj, pts, { w = .0035, lip = .006, depth = .009, r = .05, mats = ['red'], floor = 'seam', u = proj === 'photo' ? 360 : 1 } = {}) {
    const L = round(pts, r, 6, true), ok = faces(proj), pr = PR[proj], h = w * u / 2, e = lip * u, D3 = { side: (a, b) => V(a, b, 0), front: (a, b) => V(0, b, a), rear: (a, b) => V(0, b, a), top: (a, b) => V(a, 0, b), photo: (a, b) => { const R = cam.d.clone().cross(cam.U); return V(R.x * a - cam.U.x * b, R.y * a - cam.U.y * b, -(R.z * a - cam.U.z * b)); } }[proj];
    this.cut(proj, ribbon(L, 2 * (h + e)), t => '#o' + t.mat, t => mats.includes(t.mat) && ok(t)).cut(proj, ribbon(L, 2 * h + e), t => '#m' + t.mat.slice(2), t => t.mat.startsWith('#o')).cut(proj, ribbon(L, 2 * h), '#i', t => t.mat.startsWith('#m'));
    const near = ([x, y]) => { let b = [9e9]; for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], X = q[0] - p[0], Y = q[1] - p[1], k = clamp(((x - p[0]) * X + (y - p[1]) * Y) / (X * X + Y * Y || 1)), a = p[0] + X * k - x, c = p[1] + Y * k - y, d = Math.hypot(a, c); if (d < b[0]) b = [d, a / (d || 1), c / (d || 1)]; } return b; };
    for (const t of this.T) if (t.mat[0] === '#') {
      const N = t.p.map(p => near(pr(p))), k = N.map(([d]) => clamp(1 - (d - h) / e));
      if (t.mat === '#i') { t.p = t.p.map((p, i) => p.clone().addScaledVector(t.n[i], -depth)); t.mat = floor; continue; }
      const n = t.n; t.p = t.p.map((p, i) => p.clone().addScaledVector(n[i], -.0035 * k[i] ** 2)); t.n = n.map((m, i) => m.clone().addScaledVector(D3(N[i][1], N[i][2]), 1.3 * k[i]).normalize()); t.mat = t.mat.slice(2);
    }
    return this;
  }
  // dark lining just inside the painted skin, so paint never shows through the glass
  line(d = .014, mat = 'inner') { this.T.push(...this.T.filter(t => t.mat === 'red').map(t => ({ mat, p: [0, 2, 1].map(i => t.p[i].clone().addScaledVector(t.n[i], -d)), n: [0, 2, 1].map(i => t.n[i].clone().negate()) }))); return this; }
  build(g, M) {
    const by = {}; for (const t of this.T) (by[t.mat] ||= []).push(t);
    for (const [k, l] of Object.entries(by)) {
      const P = [], N = []; for (const s of [1, -1]) for (const t of l) for (const i of s > 0 ? [0, 1, 2] : [0, 2, 1]) { P.push(t.p[i].x, t.p[i].y, t.p[i].z * s); N.push(t.n[i].x, t.n[i].y, t.n[i].z * s); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (!M[k]) throw new Error('no material ' + k); const m = mesh(g, q, M[k]); if (M[k].transparent) { m.castShadow = false; m.renderOrder = 2; }
    }
  }
  // textured sheet lying on the skin. side = +1/-1 picks the flank; text always reads the right way round
  decal(g, axis, [u0, u1], [v0, v1], mat, out = .002, side = 1, n = 24, m = 4, shear = 0) {
    const P = [], U = [], I = [], flip = axis === 'front' ? -1 : axis === 'side' ? side : 1;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = lerp(v0, v1, j / m), u = lerp(u0, u1, i / n) + shear * (j / m), p = this.at(axis, axis === 'side' ? u : Math.abs(u), v, out, axis === 'side' ? 1.4 : 3, -3) || V(0, -5, 0); P.push(p.x, p.y, axis === 'side' ? p.z * side : Math.abs(u) < 1e-9 ? 0 : p.z * Math.sign(u)); U.push(flip > 0 ? i / n : 1 - i / n, j / m); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; flip > 0 ? I.push(a, b, d, a, d, c) : I.push(b, a, c, b, c, d); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); const r = mesh(g, q, mat); r.userData.keep = true; r.castShadow = false; return r;
  }
  // wheel-arch moulding swept between two open curves; prof = [fraction across, height above skin]
  flare(g, inner, outer, mat, prof, liner, base = (x, z) => z) {
    const P = [], n = inner.length, quad = (a, b, c, d) => P.push(a, b, c, a, c, d);
    const row = i => prof.map(([q, h]) => { const x = lerp(inner[i][0], outer[i][0], q), y = lerp(inner[i][1], outer[i][1], q), p = this.solve('side', x, y); return V(x, y, base(x, p ? p.z : .87) + h); }), R = inner.map((_, i) => row(i));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < prof.length - 1; j++) quad(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]);
    for (const s of [1, -1]) { const q = new THREE.BufferGeometry().setFromPoints(P.map(p => V(p.x, p.y, p.z * s))); mesh(g, toCreasedNormals(q, .45), mat); }
    const L = []; for (let i = 0; i < n - 1; i++) { const a = R[i][0], b = R[i + 1][0], A = V(a.x, a.y, .46), B = V(b.x, b.y, .46); L.push(a, b, B, a, B, A); }
    for (const s of [1, -1]) mesh(g, toCreasedNormals(new THREE.BufferGeometry().setFromPoints(L.map(p => V(p.x, p.y, p.z * s))), .7), liner);
  }
}
