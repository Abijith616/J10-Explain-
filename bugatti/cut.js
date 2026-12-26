// Faceted shells with crisp regions cut into them: loft a body, then paint or remove polygons seen from the side / top / front.
import * as THREE from 'three';
import { V } from './kit.js';
export const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
// lofted shell: half sections front to back, each row [z, y]; `plan` bends nose and tail; `sh` = index of the shoulder row
export function loft(KEYS, ST, plan, sh = 3) {
  const N = KEYS[0].length - 1, section = x => {
    let i = 0; while (i < KEYS.length - 2 && x < KEYS[i + 1][0]) i++;
    const k = j => KEYS[Math.min(KEYS.length - 1, Math.max(0, j))], t = (k(i)[0] - x) / (k(i)[0] - k(i + 1)[0]), out = [];
    for (let j = 1; j <= N; j++) { const g = q => cat(k(i - 1)[j][q], k(i)[j][q], k(i + 1)[j][q], k(i + 2)[j][q], t); out.push([g(0), g(1)]); }
    return out;
  };
  const T = [], add = (zone, a, b, c) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.length() < 1e-7) return;
    const o = zone === 'front' ? V(1, 0, 0) : zone === 'rear' ? V(-1, 0, 0) : V(0, a.y + b.y + c.y - 1.5, a.z + b.z + c.z);
    T.push({ zone, p: n.dot(o) > 0 ? [a, b, c] : [a, c, b] });
  };
  const quad = (z, a, b, c, d, f) => f ? (add(z, a, b, c), add(z, a, c, d)) : (add(z, a, b, d), add(z, b, c, d));
  const S = ST.map(x => section(x).map(([z, y]) => V(plan(x, y, z), y, z)));
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < N - 1; j++) quad(j < sh ? 'side' : j === sh ? 'shoulder' : 'top', S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j], (i + j) % 2);
  for (const [e, zone] of [[0, 'front'], [S.length - 1, 'rear']]) {
    const s = section(ST[e]), fr = s.slice(sh).map(q => q[0] / s[sh][0]);
    const g = Array.from({ length: sh + 1 }, (_, j) => fr.map((f, m) => { const z = s[j][0] * f, y = j === sh ? s[sh + m][1] : s[j][1]; return V(plan(ST[e], y, z), y, z); }));
    for (let j = 0; j < sh; j++) for (let m = 0; m < fr.length - 1; m++) quad(zone, g[j][m], g[j + 1][m], g[j + 1][m + 1], g[j][m + 1], (j + m) % 2);
  }
  return T;
}
export const PR = { side: p => [p.x, p.y], top: p => [p.x, p.z], front: p => [p.z, p.y] };
export const inside = (P, u, v) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > v !== e > v && u < (d - a) * (v - b) / (e - b) + a) c = !c; } return c; };
const hits = (t, a, b) => { let lo = 0, hi = 1; for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3], r = t[(i + 2) % 3], s = (x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), w = Math.sign(s(...r)) || 1, A = s(...a) * w, B = s(...b) * w; if (A < 0 && B < 0) return false; if (A < 0) lo = Math.max(lo, A / (A - B)); else if (B < 0) hi = Math.min(hi, A / (A - B)); } return hi - lo > 1e-6; };
function split(t, pr, a, b) {
  const s = t.p.map(p => { const [u, v] = pr(p); return ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]); }).map(v => Math.abs(v) < 1e-5 ? 0 : v);
  if (s.every(v => v >= 0) || s.every(v => v <= 0)) return [t];
  const side = [[], []];
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, p = t.p[i], q = t.p[j]; if (s[i] >= 0) side[0].push(p); if (s[i] <= 0) side[1].push(p); if (s[i] * s[j] < 0) { const m = p.clone().lerp(q, s[i] / (s[i] - s[j])); side[0].push(m); side[1].push(m); } }
  return side.flatMap(l => l.length < 3 ? [] : l.slice(2).map((_, i) => ({ ...t, p: [l[0], l[i + 1], l[i + 2]] })));
}
export function paint(T, zones, proj, poly, mat) {
  const pr = PR[proj]; zones = zones.split(' '); const out = [];
  for (const t of T) {
    if (!zones.includes(t.zone)) { out.push(t); continue; }
    let l = [t];
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; l = l.flatMap(q => hits(q.p.map(pr), a, b) ? split(q, pr, a, b) : [q]); });
    for (const q of l) { const c = q.p.map(pr), u = (c[0][0] + c[1][0] + c[2][0]) / 3, v = (c[0][1] + c[1][1] + c[2][1]) / 3; if (!inside(poly, u, v)) out.push(q); else if (mat) out.push(typeof mat === 'string' ? { ...q, mat } : { ...q, ...mat }); }
  }
  return out;
}
// point on the shell seen from the side / above / in front / behind
export function hit(T, proj, u, v, back = false) {
  const pr = PR[proj], ax = { side: 'z', top: 'y', front: 'x' }[proj]; let best = null;
  for (const t of T) {
    const [a, b, c] = t.p.map(pr), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    const l = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (v - c[1])) / d, m = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (v - c[1])) / d, n = 1 - l - m;
    if (l < -1e-4 || m < -1e-4 || n < -1e-4) continue;
    const p = t.p[0].clone().multiplyScalar(l).addScaledVector(t.p[1], m).addScaledVector(t.p[2], n), k = back ? -p[ax] : p[ax];
    if (!best || k > best.k) best = { k, p, t, w: [l, m, n], n: t.p[1].clone().sub(t.p[0]).cross(t.p[2].clone().sub(t.p[0])).normalize() };
  }
  return best;
}
export const curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map(p => [p.x, p.y]);
export const circle = (x, y, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]);
