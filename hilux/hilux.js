// Two red Hiluxes for episode 06. Metres, facing +x, wheels on y = 0. No badges, no lettering.
//   buildNewHilux()  double cab, the one "you" drive      buildOldHilux()  1980s single cab, the Top Gear legend
// userData: wheels [{spin, steer}], tailgate (rotation.z 0 = shut, 1.5 = open), lamps (headlight material), parts
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, lerp, clamp, M, mesh, box, bake } from './kit.js';
import { paint, hit, PR } from './cut.js';

const C = { newRed: '#a81519', oldRed: '#b32a20', trim: '#3b3f44', black: '#1b1d20', mesh: '#24272b', tyre: '#34373b', silver: '#aab1b7', chrome: '#cdd4da', amber: '#f0821e', seat: '#3a3e44', frame: '#2a2d31' };
const DS = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6, ...o });
const tri = (z, a, b, c, o) => { const n = b.clone().sub(a).cross(c.clone().sub(a)); return n.length() < 1e-8 ? [] : [{ zone: z, p: n.dot(o) > 0 ? [a, b, c] : [a, c, b] }]; };
const quad = (z, a, b, c, d, o) => [...tri(z, a, b, c, o), ...tri(z, a, c, d, o)];

// ---- shells (right half only, mirrored on output)
// keys: [x, [z, y] * n] from nose to tail; rows 0..sh climb the side, the rest cross the top to the centre line
function bodyShell(K, sh, plan, step = 0.16) {
  const S = [];
  for (let i = 0; i < K.length - 1; i++) { const n = Math.max(1, Math.round((K[i][0] - K[i + 1][0]) / step)); for (let q = 0; q < n; q++) S.push([i, q / n]); } S.push([K.length - 2, 1]);
  const sec = S.map(([i, t]) => { const x = lerp(K[i][0], K[i + 1][0], t); return K[i].slice(1).map((r, j) => { const z = lerp(r[0], K[i + 1][j + 1][0], t), y = lerp(r[1], K[i + 1][j + 1][1], t); return V(plan(x, y, z), y, z); }); });
  const T = [], N = sec[0].length;
  for (let i = 0; i < sec.length - 1; i++) for (let j = 0; j < N - 1; j++) { const a = sec[i][j], o = V(0, (a.y - 0.8) * (j >= sh ? 3 : 0.3), j >= sh ? a.z * 0.3 : 1); T.push(...quad(j < sh ? 'side' : 'top', a, sec[i][j + 1], sec[i + 1][j + 1], sec[i + 1][j], o)); }
  for (const [s, zone, d, X] of [[sec[0], 'front', 1, K[0]], [sec.at(-1), 'rear', -1, K.at(-1)]]) {
    const top = s.slice(sh), g = Array.from({ length: sh + 1 }, (_, j) => top.map((t, m) => { if (j === sh) return t; const z = s[j].z * t.z / top[0].z; return V(plan(X[0], s[j].y, z), s[j].y, z); }));
    for (let j = 0; j < sh; j++) for (let m = 0; m < top.length - 1; m++) T.push(...quad(zone, g[j][m], g[j + 1][m], g[j + 1][m + 1], g[j][m + 1], V(d, 0, 0)));
  }
  return T;
}
// levels: [y, screen centre x, A pillar x, z at A, C pillar x, z at C, rear centre x]; then the roof closes over
function cabShell(L, crown) {
  const ring = ([y, xs, xa, za, xc, zc, xr]) => {
    const p = []; for (const f of [0, .3, .6, .85]) p.push(V(lerp(xs, xa, f ** 2.2), y, za * f)); p.push(V(xa, y, za));
    for (const f of [.25, .5, .75]) p.push(V(lerp(xa, xc + .06, f), y, lerp(za, zc, f) + .012 * Math.sin(f * Math.PI))); p.push(V(xc + .06, y, zc), V(xc, y, zc - .07));
    for (const f of [.55, .25, 0]) p.push(V(lerp(xr, xc, f), y, (zc - .07) * f)); return p;
  };
  const zn = i => i < 4 ? 'front' : i < 9 ? 'side' : 'rear', T = [], R = L.map(ring), mid = V(-.05, 1.3, 0);
  for (let l = 0; l < R.length - 1; l++) for (let i = 0; i < R[l].length - 1; i++) { const a = R[l][i], b = R[l + 1][i + 1]; T.push(...quad(zn(i), a, R[l + 1][i], b, R[l][i + 1], a.clone().add(b).multiplyScalar(.5).sub(mid))); }
  let last = R.at(-1); const cx = (last[0].x + last.at(-1).x) / 2, y0 = last[0].y;
  for (const [f, h] of [[.88, .55], [.6, .85], [.3, 1], [0, 1]]) { const nx = R.at(-1).map(p => V(cx + (p.x - cx) * f, y0 + crown * h, p.z * f)); for (let i = 0; i < nx.length - 1; i++) T.push(...quad('top', last[i], nx[i], nx[i + 1], last[i + 1], V(0, 1, 0))); last = nx; }
  return T;
}
const AX = { front: [1, 0, 0], rear: [-1, 0, 0], side: [0, 0, 1], top: [0, 1, 0] };
// the part of a shell inside `poly`, moved out (or in) with side walls: raised panels, sunk grilles
function panel(T, zones, proj, poly, mat, out) {
  const zs = zones.split(' '), l = paint(T.filter(t => zs.includes(t.zone)), zones, proj, poly, '#in').filter(t => t.mat === '#in'), d = V(...AX[zs[0]]).multiplyScalar(out), E = new Map(), R = [];
  const k = p => p.toArray().map(v => Math.round(v * 2e4)).join();
  for (const t of l) { R.push({ zone: t.zone, mat, p: t.p.map(p => p.clone().add(d)) }); for (let i = 0; i < 3; i++) { const a = t.p[i], b = t.p[(i + 1) % 3], q = [k(a), k(b)].sort().join('|'); E.has(q) ? E.set(q, 0) : E.set(q, [a, b]); } }
  for (const e of E.values()) if (e) { const [a, b] = e, c = b.clone().add(d), f = a.clone().add(d); R.push({ zone: 'wall', mat, p: [a, b, c] }, { zone: 'wall', mat, p: [a, c, f] }); }
  return R;
}
function skin(g, T, mats, crease = 0.5) {
  const by = {};
  for (const t of T) for (const s of [1, -1]) for (const p of s > 0 ? t.p : [t.p[0], t.p[2], t.p[1]]) (by[t.mat] ||= []).push(p.x, p.y, p.z * s);
  for (const [k, l] of Object.entries(by)) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); const m = mesh(g, toCreasedNormals(q, crease), mats[k]); if (mats[k].transparent) m.castShadow = false; }
}
// a strip wrapped round the front corner in one piece: rows [angle seen from inside the wing, y low, y high]
function wrap(T, rows, out, mat, [cx, cz] = [1.8, .35], depth = .03) {
  const ts = T.filter(t => t.zone !== 'rear' && t.p.some(p => p.x > 1.6)), ray = new THREE.Ray(), h = V(0, 0, 0), L = [];
  const at = (a, y) => { const d = V(Math.cos(a * Math.PI / 180), 0, Math.sin(a * Math.PI / 180)); ray.set(V(cx, y, cz), d); let m = 0; for (const t of ts) if (ray.intersectTriangle(...t.p, false, h)) m = Math.max(m, Math.hypot(h.x - cx, h.z - cz)); return k => V(cx, y, cz).addScaledVector(d, m + k); };
  const S = []; for (let i = 0; i < rows.length - 1; i++) { const n = Math.max(1, Math.ceil((rows[i + 1][0] - rows[i][0]) / 3)); for (let q = i ? 1 : 0; q <= n; q++) S.push(rows[i].map((v, j) => lerp(v, rows[i + 1][j], q / n))); }
  const G = S.map(([a, b, t]) => [0, .5, 1].map(f => at(a, lerp(b, t, f)))), o = V(1, 0, 1), q = (a, b, c, d, n) => L.push(...quad('lamp', a, b, c, d, n).map(t => ({ ...t, mat })));
  for (let i = 0; i < G.length - 1; i++) { const [A, B] = [G[i], G[i + 1]]; for (const j of [0, 1]) q(A[j](out), A[j + 1](out), B[j + 1](out), B[j](out), o); q(A[2](out), A[2](-depth), B[2](-depth), B[2](out), V(0, 1, 0)); q(A[0](out), A[0](-depth), B[0](-depth), B[0](out), V(0, -1, 0)); }
  for (const [E, n] of [[G[0], V(0, 0, -1)], [G.at(-1), V(-1, 0, 0)]]) q(E[0](out), E[2](out), E[2](-depth), E[0](-depth), n);
  return L;
}
// age the paint: irregular patches cut into the red panels only. spec = { mat: [count, size, yMin, yMax] }
function wear(T, spec, seed = 1) {
  if (!spec) return T; let k = seed; const R = () => { const s = Math.sin(++k * 91.7) * 43758.5453; return s - Math.floor(s); };
  for (const [mat, [n, size, y0, y1]] of Object.entries(spec)) for (let i = 0; i < n; i++) {
    const side = R() < .62, cx = lerp(-2.5, 2.3, R()), cy = side ? lerp(y0, y1, R()) : R() * .8, w = size * (.5 + R()), h = side ? w * .55 : w * .7, m = 7;
    const poly = Array.from({ length: m }, (_, q) => { const a = q / m * Math.PI * 2, f = .6 + R() * .55; return [cx + Math.cos(a) * w * f, cy + Math.sin(a) * h * f]; });
    T = [...T.filter(t => t.mat !== 'red'), ...paint(T.filter(t => t.mat === 'red'), side ? 'side' : 'top', side ? 'side' : 'top', poly, mat)];
  }
  return T;
}
// ---- small parts
const tube = (g, pts, r, mat, seg = 0, sides = 6) => mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2), seg || Math.max(1, pts.length * 2), r, sides), mat);
const flip = (p, s) => V(p.x, p.y, p.z * s);
const dense = (P, n = 6) => P.flatMap((a, i) => i === P.length - 1 ? [a] : Array.from({ length: n }, (_, k) => [lerp(a[0], P[i + 1][0], k / n), lerp(a[1], P[i + 1][1], k / n)]));
function line(g, T, proj, pts, r, mat, out = 0.001, back = false) { const l = dense(pts).map(([u, v]) => { const h = hit(T, proj, u, v, back); return h && h.p.clone().addScaledVector(V(...(back ? AX.rear : AX[proj])), out); }).filter(Boolean); if (l.length > 1) for (const s of [1, -1]) tube(g, l.map(p => flip(p, s)), r, mat, l.length, 4); }
const block = (g, pts, w, mat, x, y, z, axis = 'z', bev = 0) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), q = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }).translate(0, 0, -w / 2 + bev); if (axis === 'x') q.rotateY(Math.PI / 2); if (axis === 'y') q.rotateX(-Math.PI / 2); return mesh(g, q, mat, x, y, z); };
const cyl = (g, r, h, mat, x, y, z, ax = 'z', n = 12, r2 = r) => { const q = new THREE.CylinderGeometry(r2, r, h, n); if (ax === 'z') q.rotateX(Math.PI / 2); if (ax === 'x') q.rotateZ(-Math.PI / 2); return mesh(g, q, mat, x, y, z); };
const ring = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// wheel-arch flare: inner edge, flat face, then a bevel back on to the body; plus the dark liner behind
function flare(g, T, inner, outer, z, mat, lip = 0.06) {
  const L = [], n = inner.length, q = (a, b, c, d) => L.push(...tri('s', a, b, c, V(0, .01, 1)), ...tri('s', a, c, d, V(0, .01, 1)));
  const sk = ([x, y]) => { const h = hit(T, 'side', x, y); return V(x, y, (h ? h.p.z : z - .03) - .004); };
  for (let i = 0; i < n - 1; i++) { const I = [i, i + 1].map(k => V(...inner[k], z)), O = [i, i + 1].map(k => sk(outer[k])), F = [i, i + 1].map(k => V(lerp(inner[k][0], outer[k][0], .55), lerp(inner[k][1], outer[k][1], .55), z)), B = I.map(p => V(p.x, p.y, z - lip)); q(I[0], F[0], F[1], I[1]); q(F[0], O[0], O[1], F[1]); q(B[0], I[0], I[1], B[1]); }
  skin(g, L.map(t => ({ ...t, mat: 'a' })), { a: mat }, 0.12);
  for (const s of [1, -1]) for (let i = 0; i < n - 1; i++) { const [a, b] = [inner[i], inner[i + 1]], m = box(g, Math.hypot(b[0] - a[0], b[1] - a[1]) + .02, .012, .27, C.black, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s * (z - lip - .125)); m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); }
}
export function makeHiluxWheel(r, w, style) {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s); const ty = DS(C.tyre, { roughness: .95 }), R = r * (style === 'new' ? .66 : .58);
  const pr = [[R, -.42], [R * 1.1, -.5], [r * .93, -.5], [r * .985, -.4], [r * .985, .4], [r * .93, .5], [R * 1.1, .5], [R, .42]].map(([a, b]) => new THREE.Vector2(a, b * w));
  mesh(s, toCreasedNormals(new THREE.LatheGeometry(pr, 28).rotateX(Math.PI / 2), .6), ty);
  const nT = style === 'new' ? 26 : 22; for (let i = 0; i < nT; i++) for (const q of [-1, 1]) { const a = (i + q * .25) / nT * Math.PI * 2, m = box(s, r * .15, r * .05, w * .36, C.tyre, Math.cos(a) * r * .978, Math.sin(a) * r * .978, q * w * .26); m.rotation.z = a + Math.PI / 2; }
  const rim = DS(style === 'new' ? '#3d4146' : '#26282b', { roughness: .5 }), face = DS(C.silver, { roughness: .4 });
  mesh(s, new THREE.CylinderGeometry(R * 1.01, R * 1.01, w * .8, 28, 1, true).rotateX(Math.PI / 2), rim);
  for (const q of [-1, 1]) {
    mesh(s, new THREE.TorusGeometry(R * .97, R * .055, 5, 28), style === 'new' ? rim : DS('#2c2e31'), 0, 0, q * w * .42);
    if (style === 'new') {
      cyl(s, R * .95, w * .1, C.black, 0, 0, q * w * .05, 'z', 24);
      for (let i = 0; i < 6; i++) {
        const S = new THREE.Group(); S.rotation.z = i / 6 * Math.PI * 2; s.add(S);
        block(S, [[-.10, .16], [.10, .16], [.13, .52], [.30, .86], [.14, .96], [-.14, .96], [-.30, .86], [-.13, .52]].map(p => p.map(v => v * R)), w * .1, rim, 0, 0, q * w * .32);
        block(S, [[-.03, .62], [.10, .60], [.27, .85], [.13, .94], [-.06, .945]].map(p => p.map(v => v * R)), w * .05, face, 0, 0, q * w * .385);
      }
      cyl(s, R * .24, w * .2, rim, 0, 0, q * w * .32, 'z', 12); cyl(s, R * .15, w * .06, face, 0, 0, q * w * .43, 'z', 10);
    } else {
      const sh = new THREE.Shape(); sh.absarc(0, 0, R * .96, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * R * .72, Math.sin(a) * R * .72, R * .115, 0, Math.PI * 2, true); sh.holes.push(h); }
      mesh(s, new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false, curveSegments: 10 }), DS('#54585d', { roughness: .55 }), 0, 0, q * w * .24 - .006);
      cyl(s, R * .95, .01, C.black, 0, 0, q * w * .12, 'z', 20);
      mesh(s, new THREE.TorusGeometry(R * .5, R * .05, 5, 20), DS('#4a4e53'), 0, 0, q * w * .25);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(s, R * .05, .03, C.silver, Math.cos(a) * R * .36, Math.sin(a) * R * .36, q * w * .27, 'z', 6); }
      cyl(s, R * .2, w * .34, '#55595e', 0, 0, q * w * .3, 'z', 12); cyl(s, R * .13, w * .1, C.silver, 0, 0, q * w * .5, 'z', 10);
    }
  }
  bake(s); g.userData = { spin: s, r }; return g;
}
function seat(g, x, y, z, w) { box(g, .48, .16, w, C.seat, x + .06, y, z).rotation.z = .08; box(g, .14, .58, w, C.seat, x - .24, y + .3, z).rotation.z = .2; box(g, .09, .17, w * .5, C.seat, x - .33, y + .68, z).rotation.z = .15; }
function cockpit(g, x, y, hw, low) {
  box(g, .34, .22, hw * 2, C.trim, x, y - .13, 0); box(g, .2, .05, hw * 2 - .04, '#33373c', x - .06, y, 0); box(g, .02, .1, .3, '#0c0e10', x - .18, y - .09, 0);
  const w = mesh(g, new THREE.TorusGeometry(.17, .017, 6, 18).rotateY(Math.PI / 2), C.black, x - .3, y - .03, -hw * .5); w.rotation.z = .4; tube(g, [V(x - .1, y - .13, -hw * .5), V(x - .3, y - .03, -hw * .5)], .02, C.black);
  const b = box(g, .02, .03, .32, C.black, x - .3, y - .03, -hw * .5); b.rotation.z = .4; box(g, .1, low, .1, C.black, x - .35, y - .1 - low, 0);
}
function chassis(g, s) {
  for (const q of [1, -1]) box(g, 1.0, s.top - .55, .02, C.black, s.fx, (s.top + .55) / 2, q * (s.fz + .12)); box(g, .9, .02, s.fz * 2 + .2, C.black, s.fx, s.top - .02, 0);
  const y = s.fy; for (const q of [1, -1]) box(g, s.x0 - s.x1, .13, .08, C.frame, (s.x0 + s.x1) / 2, y, q * s.fz);
  for (let i = 0; i < 6; i++) box(g, .07, .09, s.fz * 2, C.frame, lerp(s.x0 - .1, s.x1 + .1, i / 5), y, 0);
  for (const [x, dz] of [[s.fx, .12], [s.rx, 0]]) { cyl(g, .045, s.track * 2, '#34373b', x, s.r, 0, 'z', 8); mesh(g, new THREE.IcosahedronGeometry(.14, 1), '#34373b', x, s.r, dz); }
  tube(g, [V(s.fx - .9, y - .02, .06), V(s.rx + .1, s.r + .02, 0)], .035, '#4a4e53'); tube(g, [V(s.fx - .15, s.r + .05, .12), V(s.fx - .9, y - .03, .1)], .028, '#4a4e53');
  for (const q of [1, -1]) { for (let i = 0; i < 3; i++) box(g, 1.15 - i * .28, .014, .06, '#3b3f44', s.rx, s.r - .06 - i * .016, q * (s.fz + .1)); const d = tube(g, [V(s.rx - .1, s.r - .03, q * (s.fz - .05)), V(s.rx + .12, y + .1, q * (s.fz - .1))], .028, '#70767c'); d.castShadow = false; cyl(g, .05, .3, '#3b3f44', s.fx, y + .02, q * (s.fz + .1), 'y', 8); }
  box(g, .75, .2, .3, C.frame, s.tank, y - .05, -.2); box(g, .7, .32, .5, '#2f3236', s.fx - .1, y + .05, 0);
  tube(g, [V(s.fx - .5, y - .07, .26), V(s.rx + .5, y - .07, .26), V(s.rx - .25, y + .02, .3), V(s.x1 - .02, y - .08, .42)], .028, '#6d7378', 16);
}
// open load bed: walls, ribbed floor, wheel boxes, and a hinged tailgate
function bed(g, car, s, body, inner) {
  const { x0, x1, y0, y1, w } = s, L = x0 - x1, mx = (x0 + x1) / 2, h = y1 - y0;
  box(g, L, .03, w * 2, inner, mx, y0, 0); for (let i = 0; i < 11; i++) box(g, L - .06, .018, .05, inner, mx, y0 + .022, lerp(-w + .12, w - .12, i / 10));
  for (const q of [1, -1]) { box(g, L, h, .02, inner, mx, y0 + h / 2, q * w); for (let i = 0; i < 3; i++) box(g, .05, h - .06, .03, inner, x0 - .1 - i * (L - .2) / 2, y0 + h / 2, q * (w - .012)); const a = ring(0, 0, s.ar, 0, 180, 10); block(g, a, .2, inner, s.rx, y0 + s.ay, q * (w - .1), 'z', .015); }
  box(g, .025, h, w * 2, inner, x0, y0 + h / 2, 0); for (const z of [-.66, -.33, 0, .33, .66]) box(g, .04, h - .08, .06, inner, x0 - .012, y0 + h / 2, z * w);
  box(g, .07, y0 - s.gy0 + .05, w * 2, '#1b1d20', x1 + .055, (y0 + s.gy0) / 2 - .02, 0);
  const t = new THREE.Group(); t.position.set(x1 - .01, s.gy0, 0); t.userData.keep = true; s.gate(t); bake(t); g.add(t); return t;
}
function finish(car, g, s, tailgate, lamps, tail) {
  bake(g); const wheels = [];
  if (s.dent) for (const c of g.children) { const p = c.geometry?.attributes.position; if (!p) continue; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = clamp((y - .9) / .8); p.setY(i, y - s.dent * up * (.55 + .45 * Math.sin(x * 4.1 + 1) * Math.cos(z * 3.3))); p.setZ(i, z + s.dent * .35 * up * Math.sin(x * 2.3 + y * 3)); } p.needsUpdate = true; c.geometry.computeVertexNormals(); }
  for (const [x, front] of [[s.fx, 1], [s.rx, 0]]) for (const q of [1, -1]) { const st = new THREE.Group(); st.position.set(x, s.r, q * s.track); const w = makeHiluxWheel(s.r, s.ww, s.style); st.add(w); car.add(st); wheels.push({ spin: w.userData.spin, steer: front ? st : null, side: q }); }
  Object.assign(car.userData, { wheels, tailgate, lamps, tail, radius: s.r, body: g, bed: s.bed, seat: s.seat,
    roll: d => wheels.forEach(w => { w.spin.rotation.z = -d / s.r; }), steer: a => wheels.forEach(w => w.steer && (w.steer.rotation.y = a)) });
  return car;
}
const shared = red => ({ red: DS(red, { roughness: .34, metalness: .05 }), trim: DS(C.trim, { roughness: .75 }), black: DS(C.black, { roughness: .9 }), mesh: DS(C.mesh, { roughness: .9 }), silver: DS(C.silver, { roughness: .45 }), chrome: DS(C.chrome, { roughness: .25, metalness: .2 }),
  glass: DS('#5d7480', { transparent: true, opacity: .42, roughness: .1, depthWrite: false }), house: DS('#23272c', { roughness: .25 }), lamp: DS('#f3f8fb', { emissive: '#dff0ff', emissiveIntensity: .35, roughness: .2 }), tail: DS('#c01217', { emissive: '#ff1a10', emissiveIntensity: .25, roughness: .35 }), amber: DS(C.amber, { emissive: C.amber, emissiveIntensity: .15, roughness: .4 }), white: DS('#e9edf0', { roughness: .3 }), inner: DS('#7d1215', { roughness: .7 }), soot: DS('#2b2320', { roughness: .95 }), rust: DS('#70391f', { roughness: .95 }), dust: DS('#a68a68', { roughness: .95 }), bare: DS('#8d8a86', { roughness: .7 }) });

// ================================================================ NEW HILUX: 5.32 m long, 3.085 m wheelbase
export function buildNewHilux({ red = C.newRed, worn = null } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(); car.add(g); const m = shared(red), FX = 1.542, RX = -1.542;
  const K = [
    [2.40, [.80, .44], [.86, .62], [.885, .82], [.875, 1.0], [.855, 1.125], [.81, 1.145], [.62, 1.154], [.33, 1.162], [0, 1.165]],
    [2.18, [.83, .44], [.88, .62], [.905, .82], [.895, 1.02], [.87, 1.155], [.81, 1.185], [.62, 1.21], [.33, 1.235], [0, 1.24]],
    [1.75, [.85, .45], [.89, .62], [.91, .84], [.90, 1.07], [.87, 1.19], [.80, 1.225], [.62, 1.265], [.33, 1.29], [0, 1.295]],
    [1.10, [.86, .47], [.885, .64], [.90, .86], [.895, 1.10], [.875, 1.235], [.82, 1.275], [.62, 1.325], [.33, 1.35], [0, 1.355]],
    [0.90, [.86, .48], [.885, .64], [.90, .86], [.895, 1.10], [.875, 1.24], [.82, 1.28], [.62, 1.31], [.33, 1.33], [0, 1.33]],
    [-1.05, [.86, .48], [.885, .64], [.90, .86], [.895, 1.12], [.88, 1.285], [.84, 1.325], [.62, 1.325], [.33, 1.325], [0, 1.325]],
    [-1.80, [.86, .50], [.89, .64], [.905, .86], [.90, 1.12], [.885, 1.29], [.845, 1.325], [.62, 1.325], [.33, 1.325], [0, 1.325]],
    [-2.68, [.83, .52], [.86, .66], [.88, .86], [.88, 1.12], [.87, 1.285], [.835, 1.32], [.62, 1.32], [.33, 1.32], [0, 1.32]],
  ];
  const plan = (x, y, z) => { const f = clamp((x - 1.75) / .65), r = clamp((-2.3 - x) / .38), a = Math.abs(z) / .9; return x - f * (.05 * a * a + .27 * a ** 5) + r * .05 * a ** 4 - f * f * .1 * clamp((y - .98) / .2) ** 2; };
  const base = bodyShell(K, 5, plan); let T = base.map(t => ({ ...t, mat: 'red' })); const P = (...a) => { T = paint(T, ...a); }, add = (...a) => T.push(...panel(base, ...a));
  // openings
  P('top', 'top', [[.92, -.1], [.92, .78], [-1.0, .78], [-1.0, -.1]], null); P('top', 'top', [[-1.09, -.1], [-1.09, .775], [-2.72, .775], [-2.72, -.1]], null);
  P('rear', 'front', [[-.1, .77], [.725, .77], [.725, 1.4], [-.1, 1.4]], null);
  const aF = [[2.03, .42], [1.985, .70], [1.81, .895], [1.30, .895], [1.125, .70], [1.05, .42]], aR = [[-1.06, .42], [-1.125, .70], [-1.30, .895], [-1.80, .895], [-1.97, .70], [-2.02, .42]];
  P('side front', 'side', [...aF, [1.05, 0], [2.03, 0]], null); P('side', 'side', [...aR, [-2.02, 0], [-1.06, 0]], null);
  P('side rear', 'side', [[-2.10, .3], [-2.24, .70], [-2.9, .765], [-2.9, .3]], null);
  // face, top to bottom: slim dark strip, lamps, red panel, dark mouth, side slots, dark lower bumper, silver skid plate
  const strip = [[-.1, 1.085], [-.1, 1.146], [.533, 1.132], [.533, 1.055]]; P('front', 'front', strip, null); add('front', 'front', strip, 'black', -.012);
  add('front', 'front', [[-.1, .905], [-.1, 1.06], [.52, 1.045], [.58, .895]], 'red', .025);
  const mouth = [[-.1, .60], [-.1, .885], [.56, .875], [.62, .82], [.56, .60]]; P('front', 'front', mouth, null); add('front', 'front', mouth, 'mesh', -.07);
  const slot = [[.645, .80], [.90, .975], [.90, .80], [.80, .715]]; P('front', 'front', slot, 'black'); P('side', 'side', [[2.5, .80], [2.5, .985], [2.20, .955], [2.13, .83]], 'black');
  const low = [[.565, .84], [.63, .84], [.80, .69], [1.0, .62], [1.0, .3], [-.1, .3], [-.1, .60], [.53, .60]]; add('front', 'front', low, 'trim', .05); add('side', 'side', [[2.5, .3], [2.5, .62], [2.22, .63], [2.03, .52], [2.03, .3]], 'trim', .03);
  add('front', 'front', [[-.1, .43], [-.1, .545], [.50, .545], [.60, .50], [.56, .43]], 'silver', .085);
  add('front', 'front', [[-.1, .735], [-.1, .765], [.575, .765], [.565, .735]], 'trim', .0);
  // headlamp: one dark wedge round the corner, holding a single Z of light (slim top line, slash, foot)
  T.push(...wrap(base, [[18, 1.042, 1.132], [50, 1.028, 1.128], [64, 1.046, 1.138], [80, 1.120, 1.162]], .014, 'house'));
  T.push(...wrap(base, [[20.5, 1.109, 1.121], [55, 1.103, 1.117]], .020, 'lamp'), ...wrap(base, [[46, 1.040, 1.054], [50, 1.040, 1.078], [55, 1.044, 1.117], [59, 1.070, 1.121], [68, 1.112, 1.132]], .020, 'lamp'), ...wrap(base, [[30, 1.047, 1.050], [33, 1.045, 1.055], [46, 1.040, 1.054]], .020, 'lamp'));
  // tail lamps wrap round the corner
  P('side', 'side', [[-2.38, 1.245], [-2.8, 1.255], [-2.8, .855], [-2.63, .865], [-2.51, 1.10]], 'black'); P('rear', 'front', [[.735, .855], [1, .855], [1, 1.255], [.735, 1.245]], 'black');
  add('side', 'side', [[-2.44, 1.225], [-2.665, 1.235], [-2.665, .89], [-2.645, .89], [-2.55, 1.10]], 'tail', .01); add('rear', 'front', [[.75, .89], [.75, 1.23], [.875, 1.23], [.875, 1.09], [.80, 1.09], [.80, .89]], 'tail', .01); add('rear', 'front', [[.815, .90], [.815, 1.07], [.87, 1.07], [.87, .90]], 'white', .006);
  P('side', 'side', [[1.05, .3], [1.05, .515], [-1.08, .515], [-1.08, .3]], 'trim');
  skin(g, wear(T, worn, 3), m, .42);
  flare(g, base, [[2.013, .54], ...aF.slice(1)], [[2.09, .56], [2.07, .79], [1.88, 1.02], [1.22, 1.02], [1.0, .78], [.93, .52]], .924, m.red); flare(g, base, aR, [[-.93, .52], [-1.0, .78], [-1.22, 1.02], [-1.88, 1.02], [-2.11, .78], [-2.16, .56]], .924, m.red);
  // cab
  const cb = cabShell([[1.24, 1.26, .99, .855, -1.02, .86, -1.05], [1.30, 1.17, .955, .84, -1.025, .845, -1.05], [1.42, .975, .82, .80, -1.01, .805, -1.035], [1.56, .745, .60, .75, -.985, .755, -1.005], [1.67, .51, .36, .705, -.955, .71, -.97], [1.725, .33, .17, .655, -.92, .66, -.935]], .045);
  let A = cb.map(t => ({ ...t, mat: 'red' })); const Q = (...a) => { A = paint(A, ...a); };
  Q('front', 'front', [[-.1, 1.2], [.86, 1.2], [.80, 1.335], [.745, 1.50], [.69, 1.64], [.62, 1.692], [-.1, 1.706]], 'black'); Q('front', 'front', [[-.1, 1.345], [.745, 1.345], [.705, 1.50], [.645, 1.64], [.585, 1.672], [-.1, 1.684]], 'glass');
  Q('side', 'side', [[.90, 1.262], [.795, 1.41], [.50, 1.645], [.30, 1.69], [-.70, 1.70], [-.85, 1.675], [-.845, 1.55], [-.70, 1.285]], 'black');
  Q('side', 'side', [[.79, 1.285], [.735, 1.42], [.475, 1.622], [.29, 1.668], [.045, 1.672], [.07, 1.29]], 'glass'); Q('side', 'side', [[-.09, 1.295], [-.115, 1.674], [-.655, 1.676], [-.665, 1.31]], 'glass'); Q('side', 'side', [[-.69, 1.325], [-.68, 1.674], [-.80, 1.655], [-.805, 1.555]], 'glass');
  Q('rear', 'front', [[-.1, 1.36], [.70, 1.36], [.665, 1.52], [.61, 1.675], [-.1, 1.685]], 'black'); Q('rear', 'front', [[-.1, 1.385], [.67, 1.385], [.64, 1.52], [.585, 1.655], [-.1, 1.665]], 'glass');
  skin(g, wear(A, worn, 40), m, .5);
  // shut lines, handles, roof ribs, bonnet creases
  const sl = (T, pr, pts, r = .0045, o = 0, b) => line(g, T, pr, pts, r, m.black, o, b);
  sl(base, 'side', [[1.03, 1.24], [1.045, 1.0], [1.03, .72], [.985, .53], [-.80, .53], [-.89, .68], [-.965, .95], [-.985, 1.28]]); sl(base, 'side', [[-.01, 1.27], [-.03, .53]]); sl(base, 'side', [[-1.065, 1.31], [-1.065, .9]], .008); sl(cb, 'side', [[-.985, 1.28], [-.93, 1.5]], .004);
  sl(base, 'top', [[2.02, .80], [1.75, .795], [1.12, .79]]); sl(base, 'side', [[2.05, 1.05], [1.96, .99]]);
  for (const z of [.22, .46]) line(g, cb, 'top', [[.2, z * 1.02], [-.82, z]], .010, m.red, -.004); line(g, base, 'top', [[2.18, .40], [1.7, .52], [1.14, .60]], .012, m.red, -.006);
  for (const q of [1, -1]) {
    for (const [x, y] of [[.16, 1.125], [-.73, 1.15]]) { cyl(g, .05, .012, m.black, x, y, q * .899, 'z', 10); box(g, .23, .036, .03, m.trim, x, y, q * .918); }
    // mirror
    const mr = block(g, [[-.07, -.07], [.09, -.055], [.12, .02], [.07, .075], [-.07, .085]], .21, m.trim, .86, 1.325, q * 1.02, 'z', .025); mr.rotation.y = q * .12; box(g, .012, .11, .16, m.silver, .765, 1.33, q * 1.02); block(g, [[-.05, 0], [.07, 0], [.03, .07], [-.03, .07]], .13, m.trim, .87, 1.24, q * .905);
    // step, flaps, fog lamp
    box(g, 1.94, .055, .17, m.trim, -.01, .385, q * .855); box(g, 1.8, .012, .1, '#3d4247', -.01, .418, q * .875); for (const x of [.75, 0, -.75]) box(g, .06, .05, .4, C.frame, x, .40, q * .62);
    for (const [x, y] of [[1.06, .40], [-2.06, .41]]) box(g, .025, .32, .26, m.black, x, y, q * .80).rotation.z = x < 0 ? -.12 : -.08;
    const h = hit(base, 'front', .69, .585); { const n = V(h.n.x, 0, h.n.z * q).normalize(), c = flip(h.p, q).add(V(.05, 0, 0)), f = new THREE.Group(); f.position.copy(c); f.rotation.y = Math.atan2(-n.z, n.x); g.add(f); cyl(f, .05, .03, m.black, 0, 0, 0, 'x', 14); cyl(f, .036, .036, m.lamp, 0, 0, 0, 'x', 14); }
    // rear bumper corners
    block(g, [[-2.10, .50], [-2.23, .725], [-2.67, .765], [-2.70, .50], [-2.4, .47]], .06, m.trim, 0, 0, q * .86, 'z', .012); box(g, .30, .14, .02, m.black, -2.42, .62, q * .893);
    block(g, [[-2.50, .52], [-2.50, .90], [-2.56, .94], [-2.80, .80], [-2.80, .60], [-2.66, .30]].map(([x, z]) => [x, -z * q]), .235, m.trim, 0, .625, 0, 'y', .012); box(g, .012, .06, .14, m.tail, -2.80, .60, q * .72);
  }
  block(g, [[-2.45, -.56], [-2.72, -.56], [-2.74, 0], [-2.72, .56], [-2.45, .56]], .16, m.trim, 0, .575, 0, 'y', .01); box(g, .01, .09, .40, m.black, -2.742, .575, 0); box(g, .2, .06, .07, C.frame, -2.72, .47, 0);
  for (let i = 0; i < 5; i++) { const y = .635 + i * .05; line(g, base, 'front', [[0, y], [.54, y]], .006, m.trim, -.055); }
  { const a = block(g, [[-.05, 0], [.06, 0], [-.03, .045], [-.06, .045]], .035, m.trim, -.72, 1.765, 0); a.castShadow = true; }
  for (const z of [-.38, .22]) { const w = []; for (const f of [0, .5, 1]) { const h = hit(cb, 'front', Math.abs(z + f * .5), 1.335 + f * .018); if (h) w.push(V(h.p.x + .016, h.p.y, z + f * .5)); } tube(g, w, .009, m.black, 6, 4); }
  // cabin
  box(g, 2.0, .05, 1.62, C.black, 0, .56, 0); box(g, .04, .72, 1.6, C.black, -.97, .93, 0); box(g, .04, .6, 1.6, C.black, .98, .86, 0); cockpit(g, .74, 1.24, .74, .35);
  for (const z of [-.38, .38]) { seat(g, .08, .80, z, .5); } seat(g, -.68, .82, 0, 1.36); for (const q of [1, -1]) box(g, 1.85, .62, .03, C.trim, 0, .90, q * .82);
  chassis(g, { x0: 2.15, x1: -2.6, fy: .50, fz: .43, fx: FX, rx: RX, r: .385, top: 1.12, track: .77, tank: -.5 });
  const gate = bed(g, car, { x0: -1.10, x1: -2.645, y0: .80, y1: 1.31, w: .765, rx: RX, ar: .40, ay: -.16, gy0: .775, gate: t => {
    const p = box(t, .055, .535, 1.43, m.red, .0, .268, 0); block(t, [[-.035, .49], [-.065, .545], [.03, .56], [.03, .49]], 1.43, m.red, 0, 0, 0); block(t, [[-.02, .05], [-.055, .13], [-.034, .38], [-.02, .40]], 1.22, m.red, 0, 0, 0); box(t, .03, .085, .27, m.trim, -.036, .455, 0); box(t, .012, .04, .19, m.black, -.053, .45, 0); box(t, .02, .02, 1.40, m.trim, 0, .565, 0); box(t, .015, .42, 1.3, m.inner, .032, .28, 0);
  } }, m.red, m.inner);
  box(g, .02, .06, 1.5, m.black, -2.635, .77, 0); for (const q of [1, -1]) box(g, .012, .53, .02, m.black, -2.668, 1.04, q * .722);
  for (const q of [1, -1]) box(g, 1.56, .018, .06, m.trim, -1.87, 1.332, q * .80);
  return finish(car, g, { fx: FX, rx: RX, r: .385, ww: .265, track: .79, style: 'new', bed: { x0: -1.10, x1: -2.62, y: .83, w: .75 }, seat: V(.08, .88, -.38) }, gate, m.lamp, m.tail);
}

// ================================================================ OLD HILUX: 1980s short-bed single cab 4x4, 4.43 m, 2.6 m wheelbase
export function buildOldHilux({ red = C.oldRed, bar = false, worn = null, dent = 0 } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(); car.add(g); const m = shared(red), FX = 1.30, RX = -1.30;
  m.inner = DS('#8a2019', { roughness: .75 });
  const K = [
    [1.99, [.76, .60], [.785, .70], [.80, .865], [.785, .90], [.77, 1.01], [.735, 1.045], [.56, 1.06], [.50, 1.075], [0, 1.085]],
    [1.55, [.76, .56], [.79, .68], [.81, .885], [.79, .925], [.77, 1.065], [.735, 1.095], [.565, 1.11], [.50, 1.13], [0, 1.14]],
    [.80, [.76, .54], [.79, .66], [.81, .90], [.79, .945], [.77, 1.125], [.735, 1.155], [.565, 1.17], [.50, 1.185], [0, 1.195]],
    [.62, [.76, .54], [.79, .66], [.81, .90], [.79, .945], [.77, 1.13], [.735, 1.155], [.565, 1.16], [.50, 1.16], [0, 1.16]],
    [-.66, [.76, .54], [.79, .66], [.81, .90], [.79, .945], [.78, 1.13], [.755, 1.155], [.565, 1.155], [.50, 1.155], [0, 1.155]],
    [-2.38, [.76, .58], [.785, .68], [.805, .90], [.785, .945], [.775, 1.13], [.75, 1.155], [.565, 1.155], [.50, 1.155], [0, 1.155]],
  ];
  const plan = (x, y, z) => { const f = clamp((x - 1.6) / .4), a = Math.abs(z) / .8; return x - f * .07 * a ** 4 + f * .05 * clamp((y - .8) / .25) - clamp((-2.2 - x) / .18) * -.03 * a ** 6; };
  const base = bodyShell(K, 5, plan); let T = base.map(t => ({ ...t, mat: 'red' })); const P = (...a) => { T = paint(T, ...a); }, add = (...a) => T.push(...panel(base, ...a));
  P('top', 'top', [[.62, -.1], [.62, .70], [-.60, .70], [-.60, -.1]], null); P('top', 'top', [[-.71, -.1], [-.71, .70], [-2.5, .70], [-2.5, -.1]], null); P('rear', 'front', [[-.1, .66], [.665, .66], [.665, 1.3], [-.1, 1.3]], null);
  const aF = [[FX + .455, .44], ...ring(FX, .43, .455, 14, 166, 12), [FX - .455, .44]], aR = [[RX + .455, .44], ...ring(RX, .43, .455, 14, 166, 12), [RX - .455, .44]];
  P('side front', 'side', [...aF, [FX - .455, 0], [FX + .455, 0]], null); P('side', 'side', [...aR, [RX - .455, 0], [RX + .455, 0]], null);
  // flat square face: dark grille, square lamps, amber corners
  const gr = [[-.1, .765], [-.1, 1.0], [.71, 1.0], [.71, .765]]; P('front', 'front', gr, null); add('front', 'front', gr, 'black', -.045);
  P('front', 'front', [[.715, .765], [.715, 1.0], [.9, 1.0], [.9, .765]], 'amber'); P('side', 'side', [[2.1, .765], [2.1, 1.0], [1.80, 1.0], [1.83, .765]], 'amber');
  skin(g, wear(T, worn, 3), m, .42);
  for (const [a, x] of [[aF, FX], [aR, RX]]) flare(g, base, a, [[x + .56, .55], ...ring(x, .43, .555, 14, 166, 12), [x - .56, .55]], .845, m.red, .05);
  const cb = cabShell([[1.12, .93, .755, .755, -.62, .765, -.64], [1.18, .86, .71, .74, -.625, .75, -.645], [1.32, .69, .56, .70, -.62, .71, -.635], [1.48, .50, .385, .655, -.605, .665, -.62], [1.62, .335, .235, .615, -.585, .625, -.60], [1.685, .22, .13, .575, -.555, .585, -.57]], .04);
  let A = cb.map(t => ({ ...t, mat: 'red' })); const Q = (...a) => { A = paint(A, ...a); };
  Q('front', 'front', [[-.1, 1.185], [.70, 1.185], [.655, 1.34], [.61, 1.49], [.575, 1.61], [.545, 1.64], [-.1, 1.652]], 'black'); Q('front', 'front', [[-.1, 1.212], [.665, 1.212], [.625, 1.34], [.58, 1.49], [.545, 1.605], [.525, 1.62], [-.1, 1.630]], 'glass');
  Q('side', 'side', [[.62, 1.172], [.19, 1.605], [.14, 1.625], [-.41, 1.625], [-.455, 1.60], [-.475, 1.172]], 'black'); Q('side', 'side', [[.555, 1.196], [.175, 1.585], [.13, 1.60], [-.40, 1.60], [-.43, 1.58], [-.448, 1.196]], 'glass');
  Q('side', 'side', [[-.52, 1.27], [-.50, 1.61], [-.535, 1.61], [-.565, 1.27]], 'black'); Q('rear', 'front', [[-.1, 1.225], [.60, 1.225], [.55, 1.60], [-.1, 1.61]], 'black'); Q('rear', 'front', [[-.1, 1.25], [.572, 1.25], [.525, 1.578], [-.1, 1.588]], 'glass');
  skin(g, wear(A, worn, 40), m, .5);
  const sl = (T, pr, pts, r = .0045, o = 0, b) => line(g, T, pr, pts, r, m.black, o, b);
  sl(base, 'side', [[.685, 1.14], [.70, .9], [.69, .60], [-.47, .60], [-.50, .7], [-.50, 1.14]]); sl(cb, 'side', [[-.50, 1.15], [-.475, 1.6]], .004); sl(base, 'side', [[-.675, 1.15], [-.675, .55]], .009); sl(base, 'top', [[1.97, .735], [1.4, .735], [.86, .73]]); sl(base, 'side', [[.80, 1.12], [.80, .9], [.77, .56]], .004);
  for (const l of [[[1.75, .905], [.84, .925], [-.45, .925]], [[-.72, .925], [-2.34, .92]]]) line(g, base, 'side', l, .007, DS('#7d1b14'), -.003);
  line(g, base, 'top', [[1.93, .53], [.90, .53]], .008, DS('#8e2018'), -.004);
  // grille bars and lamps
  const fx = z => (hit(base, 'front', z, .88)?.p.x ?? 2) - .03;
  for (let i = 0; i < 6; i++) box(g, .03, .013, .84, m.trim, fx(.2), .785 + i * .039, 0); for (const z of [-.28, -.14, 0, .14, .28]) box(g, .026, .22, .012, m.trim, fx(.2), .883, z);
  for (const q of [1, -1]) {
    box(g, .035, .205, .25, m.chrome, fx(.56) + .008, .883, q * .565); box(g, .035, .165, .205, m.lamp, fx(.56) + .016, .883, q * .565);
    // door handle, mirror on two arms
    box(g, .15, .04, .02, m.black, -.38, 1.045, q * .797); box(g, .11, .018, .02, m.chrome, -.38, 1.05, q * .808);
    const mz = q * .90; tube(g, [V(.55, 1.06, q * .79), V(.56, 1.10, mz), V(.53, 1.18, mz)], .012, m.black, 8); tube(g, [V(.50, 1.13, q * .77), V(.53, 1.15, mz)], .009, m.black); block(g, [[-.035, -.075], [.035, -.07], [.04, .06], [.02, .08], [-.035, .08]], .17, m.trim, .535, 1.26, mz, 'z', .012); box(g, .008, .12, .135, m.silver, .488, 1.263, mz);
    // tail lamps in the corner posts, mud flaps, rope hooks
    box(g, .03, .30, .095, m.trim, -2.385, .88, q * .725); box(g, .035, .115, .075, m.tail, -2.39, .955, q * .725); box(g, .035, .075, .075, m.amber, -2.39, .855, q * .725); box(g, .035, .06, .075, m.white, -2.39, .78, q * .725);
    for (const x of [FX - .47, RX - .47]) box(g, .02, .30, .22, m.black, x, .42, q * .71).rotation.z = -.06;
    for (const x of [-.95, -1.5, -2.1]) tube(g, [V(x - .05, 1.10, q * .79), V(x - .05, 1.08, q * .815), V(x + .05, 1.08, q * .815), V(x + .05, 1.10, q * .79)], .007, m.black, 6, 4);
    box(g, 1.68, .025, .055, m.red, -1.53, 1.162, q * .74);
    // black bumper ends
    block(g, [[1.70, .80], [1.70, .84], [1.98, .84], [2.12, .76], [2.12, .70]].map(([x, z]) => [x, -z * q]), .17, m.trim, 0, .66, 0, 'y', .008); box(g, .02, .055, .15, m.amber, 2.128, .67, q * .52); box(g, .02, .05, .09, m.black, 2.126, .665, q * .24);
    // rear bumperettes
    block(g, [[-2.36, .40], [-2.50, .43], [-2.50, .74], [-2.44, .79], [-2.24, .79], [-2.24, .74], [-2.36, .70]].map(([x, z]) => [x, -z * q]), .13, m.trim, 0, .53, 0, 'y', .008);
  }
  block(g, [[1.92, .585], [2.105, .575], [2.125, .60], [2.125, .72], [2.105, .745], [1.92, .745]], 1.52, m.trim, 0, 0, 0); 
  block(g, [[1.80, .42], [1.98, .43], [2.05, .50], [2.06, .59], [1.80, .59]], 1.42, m.red, 0, 0, 0, 'z', .015); box(g, .55, .015, .8, '#4a4e53', 1.6, .42, 0).rotation.z = .12;
  for (const q of [1, -1]) box(g, .012, .48, .02, m.black, -2.372, .91, q * .668);
  box(g, .10, .10, .9, m.trim, -2.40, .52, 0); box(g, .16, .05, .06, C.frame, -2.47, .48, 0); box(g, .012, .09, .34, m.black, -2.455, .53, 0);
  for (const z of [-.42, .10]) { const w = []; for (const f of [0, .5, 1]) { const h = hit(cb, 'front', Math.abs(z + f * .44), 1.205 + f * .02); if (h) w.push(V(h.p.x + .014, h.p.y, z + f * .44)); } tube(g, w, .008, m.black, 6, 4); }
  tube(g, [V(.80, 1.17, .69), V(.40, 1.72, .64)], .004, m.black, 2, 4);
  if (bar) { for (const q of [1, -1]) { tube(g, [V(-.80, .72, q * .62), V(-.80, 1.55, q * .62), V(-.80, 1.72, q * .50), V(-.80, 1.77, 0)], .034, m.black, 18, 8); tube(g, [V(-.80, 1.68, q * .56), V(-1.55, 1.13, q * .62)], .028, m.black, 2, 8); } for (const z of [-.36, 0, .36]) { cyl(g, .085, .07, m.black, -.77, 1.89, z, 'x', 14); cyl(g, .072, .02, m.lamp, -.73, 1.89, z, 'x', 14); box(g, .02, .08, .02, m.black, -.79, 1.80, z); } }
  box(g, 1.3, .05, 1.48, C.black, .0, .60, 0); box(g, .04, .55, 1.46, C.black, -.58, .90, 0); box(g, .04, .5, 1.46, C.black, .68, .86, 0); cockpit(g, .52, 1.13, .66, .3); seat(g, -.16, .82, 0, 1.24); for (const q of [1, -1]) box(g, 1.2, .5, .03, C.trim, .05, .88, q * .74);
  chassis(g, { x0: 1.85, x1: -2.3, fy: .52, fz: .40, fx: FX, rx: RX, r: .37, top: .98, track: .69, tank: -.35 });
  const gate = bed(g, car, { x0: -.72, x1: -2.36, y0: .72, y1: 1.145, w: .69, rx: RX, ar: .40, ay: -.12, gy0: .665, gate: t => {
    box(t, .045, .49, 1.325, m.red, 0, .245, 0); const f = (y0, y1, z0, z1) => box(t, .024, y1 - y0, z1 - z0, m.red, -.033, (y0 + y1) / 2, (z0 + z1) / 2); f(.38, .49, -.66, .66); f(0, .09, -.66, .66); f(.09, .38, -.66, -.55); f(.09, .38, .55, .66); box(t, .02, .045, .17, m.black, -.043, .43, 0); box(t, .02, .02, .12, m.chrome, -.053, .435, 0); box(t, .012, .4, 1.24, m.inner, .027, .26, 0);
  } }, m.red, m.inner);
  return finish(car, g, { dent, fx: FX, rx: RX, r: .37, ww: .235, track: .725, style: 'steel', bed: { x0: -.74, x1: -2.33, y: .745, w: .68 }, seat: V(-.12, .90, -.33) }, gate, m.lamp, m.tail);
}
