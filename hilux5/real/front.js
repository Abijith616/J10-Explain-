// The 2026 Hilux face, built from corners measured on the photo. Right half only (z >= 0); Shell.build mirrors it.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, lerp, clamp, mesh } from './kit.js';
import { Shell, inset, round, shapeIn } from './solid.js';
import { LIFT, onPlane, f1, f2 } from './photo.js';
import { textMat } from './look.js';
import { box, rbox, tube, cyl } from './parts.js';
const w = (x, y, z) => V(x, y - LIFT, z), key = p => [p.x, p.y, p.z].map(v => Math.round(v * 400)).join();
export const bow = z => .035 * Math.max(0, 1 - (z / .52) ** 2);              // the whole face is slightly curved in plan
export const nose = z => 2.512 - 1.22 * Math.max(0, z - .5);
export const lip = z => (z < .5 ? 1.174 : 1.174 + (z - .5) * .182) - LIFT;   // bonnet edge / top of the lamps
const P = {                                                                  // measured corners: x forward, y up, z out
  ST: w(2.514, 1.168, .499), SB: w(2.512, 1.100, .499), sT: w(2.499, 1.097, .557), sB: w(2.505, .908, .540),
  TI: w(2.392, 1.017, .692), TO: w(2.281, 1.016, .826), IN: w(2.409, .916, .641), BO: w(2.261, .785, .846),
  BR: w(2.596, .883, .520), MT: w(2.597, .843, .510), GT: w(2.522, .733, .628), GM: w(2.468, .662, .697),
  NU: w(2.614, .720, .450), NL: w(2.629, .632, .385), BC: w(2.632, .555, .484), BB: w(2.440, .462, .651), CH: w(2.263, 1.054, .849), CL: w(2.258, .747, .863),
};
const T = (x, y, a, b, c) => onPlane(f2(x, y), a, b, c), at0 = (p, dx = 0) => V(p.x + dx, p.y, 0);
// flat faces with softly rolled edges: each face has a flat middle and a thin rim whose normal leans to its neighbour
class Panels {
  constructor() { this.F = []; }
  face(mat, pts, o = {}) { const n = V(0, 0, 0); pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; n.add(V((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y))); }); n.normalize(); if (n.dot(o.out || V(1, 0, .35)) < 0) { pts = [...pts].reverse(); n.negate(); } this.F.push({ mat, pts, n, grp: o.grp || mat, r: o.r ?? .010 }); return this; }
  into(S) {
    const E = new Map(), ek = (a, b) => [key(a), key(b)].sort().join('|'); for (const f of this.F) f.pts.forEach((a, i) => { const k = f.grp + ek(a, f.pts[(i + 1) % f.pts.length]); (E.get(k) || E.set(k, []).get(k)).push(f.n); });
    const out = [], tri = (f, p, n) => out.push({ mat: f.mat, p, n });
    for (const f of this.F) {
      const e1 = f.pts[1].clone().sub(f.pts[0]).normalize(), e2 = f.n.clone().cross(e1), o = f.pts[0], two = f.pts.map(p => { const d = p.clone().sub(o); return [d.dot(e1), d.dot(e2)]; }), up = f.pts.map((p, i) => p.clone().sub(o).dot(f.n)), N = f.pts.length;
      const en = f.pts.map((a, i) => { const b = f.pts[(i + 1) % N]; if (Math.abs(a.z) < 1e-4 && Math.abs(b.z) < 1e-4) return null; const l = E.get(f.grp + ek(a, b)), s = V(0, 0, 0); l.forEach(n => s.add(n)); return l.length > 1 ? s.normalize() : f.n; });
      const mid = two.map((b, i) => { const a = two[(i + N - 1) % N], c = two[(i + 1) % N], q = (en[(i + N - 1) % N] ? 1 : 0), r = (en[i] ? 1 : 0), nn = (p, s) => { const x = s[0] - p[0], y = s[1] - p[1], l = Math.hypot(x, y); return [-y / l, x / l]; }, m = nn(a, b), n = nn(b, c), det = m[0] * n[1] - m[1] * n[0], A = q * f.r, B = r * f.r; if (Math.abs(det) < .08) return [b[0] + (m[0] + n[0]) / 2 * Math.max(A, B), b[1] + (m[1] + n[1]) / 2 * Math.max(A, B)]; const k = [(A * n[1] - B * m[1]) / det, (m[0] * B - n[0] * A) / det], L = Math.hypot(...k), lim = 2.5 * f.r; return [b[0] + k[0] * Math.min(1, lim / (L || 1)), b[1] + k[1] * Math.min(1, lim / (L || 1))]; });
      const M = mid.map((m, i) => o.clone().addScaledVector(e1, m[0]).addScaledVector(e2, m[1]).addScaledVector(f.n, up[i]));
      // pressed metal is never dead flat: a slight crown keeps the sun from lighting a whole panel at once
      const cen = V(0, 0, 0); M.forEach(p => cen.addScaledVector(p, 1 / N)); const C = M.map(p => { const k = p.clone().sub(cen); if (M.some(q => Math.abs(q.z) < 1e-4)) k.z = 0; return f.n.clone().addScaledVector(k, f.mat === 'red' ? .55 : .25).normalize(); });
      for (const t of THREE.ShapeUtils.triangulateShape(mid.map(m => new THREE.Vector2(...m)), [])) tri(f, t.map(i => M[i]), t.map(i => C[i]));
      for (let i = 0; i < N; i++) { const j = (i + 1) % N, n = en[i] || f.n; tri(f, [f.pts[i], f.pts[j], M[j]], [n, n, C[j]]); tri(f, [f.pts[i], M[j], M[i]], [n, C[j], C[i]]); }
    }
    for (const t of out) { const g = t.p[1].clone().sub(t.p[0]).cross(t.p[2].clone().sub(t.p[0])); if (g.lengthSq() < 1e-14) continue; if (g.dot(t.n[2]) < 0) { t.p.reverse(); t.n.reverse(); } S.T.push(t); }
  }
}
// bend everything in plan; long triangles are sliced first so they follow the curve
export function bend(S) {
  for (let k = 1; k < 9; k++) { const z = k * .065, L = []; for (const t of S.T) { const s = t.p.map(p => p.z - z); if (s.every(v => v >= -1e-5) || s.every(v => v <= 1e-5)) { L.push(t); continue; } const A = [], B = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (s[i] >= 0) A.push([t.p[i], t.n[i]]); if (s[i] <= 0) B.push([t.p[i], t.n[i]]); if (s[i] * s[j] < 0) { const q = s[i] / (s[i] - s[j]), m = [t.p[i].clone().lerp(t.p[j], q), t.n[i].clone().lerp(t.n[j], q).normalize()]; A.push(m); B.push(m); } } for (const l of [A, B]) for (let i = 1; i < l.length - 1; i++) L.push({ ...t, p: [l[0][0], l[i][0], l[i + 1][0]], n: [l[0][1], l[i][1], l[i + 1][1]] }); } S.T = L; }
  for (const t of S.T) { t.n = t.n.map((n, i) => { const z = t.p[i].z, sl = z < .52 ? .035 * 2 * z / .27 : 0; return V(n.x, n.y, n.z + n.x * sl).normalize(); }); t.p = t.p.map(p => p.clone().setX(p.x + bow(p.z))); }
}
// a pierced sheet of stretched hexagons, really cut through
function honeycomb(g, outline, mat, { pitch, row, bar, depth, place, x0 = 0, y0 = 0, rim = 0 }) {
  const s = new THREE.Shape(outline.map(p => new THREE.Vector2(...p))), inn = inset(outline, rim), v = row * .60, d = row - v, U = outline.map(p => p[0]), W = outline.map(p => p[1]);
  const clip = (Q, a, b) => { const o = []; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], f = r => (b[0] - a[0]) * (r[1] - a[1]) - (b[1] - a[1]) * (r[0] - a[0]), A = f(p), B = f(q); if (A >= 0) o.push(p); if (A * B < 0) { const t = A / (A - B); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return o; };
  const ccw = inn.reduce((q, a, i) => { const b = inn[(i + 1) % inn.length]; return q + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? inn : [...inn].reverse();
  for (let j = Math.floor((Math.min(...W) - y0) / row) - 1; j <= (Math.max(...W) - y0) / row + 1; j++) for (let i = Math.floor((Math.min(...U) - x0) / pitch) - 1; i <= (Math.max(...U) - x0) / pitch + 1; i++) {
    const cx = x0 + (i + (j & 1 ? .5 : 0)) * pitch, cy = y0 + j * row, a = pitch / 2 - bar / 2, k = 1 - bar * .55 / row; let h = [[a, -v / 2 * k], [a, v / 2 * k], [0, (v / 2 + d) * k], [-a, v / 2 * k], [-a, -v / 2 * k], [0, -(v / 2 + d) * k]].map(([x, y]) => [cx + x, cy + y]);
    for (let q = 0; q < ccw.length && h.length > 2; q++) h = clip(h, ccw[q], ccw[(q + 1) % ccw.length]); if (h.length < 3) continue; const ar = Math.abs(h.reduce((z, p, q) => { const n = h[(q + 1) % h.length]; return z + p[0] * n[1] - n[0] * p[1]; }, 0) / 2); if (ar < 6e-5) continue;
    const r = round(h, .005, 2); s.holes.push(new THREE.Path(r.map(p => new THREE.Vector2(...p))));
  }
  const q = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .0022, bevelThickness: .0022, bevelSegments: 2, curveSegments: 3 }).toNonIndexed(), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const p = place(A.getX(i), A.getY(i), A.getZ(i)); A.setXYZ(i, p.x, p.y, p.z); } q.deleteAttribute('normal'); q.deleteAttribute('uv'); return mesh(g, toCreasedNormals(q, .6), mat);
}
export const lampOut = round([[557, 205], [800, 180], [1297, 113], [1312, 190], [1255, 265], [1195, 297], [640, 314], [557, 296]].map(p => f2(...p)), 2, 4);
export function buildFront(g, M, wing) {
  const S = new Shell(() => 1), F = new Panels(), red = (...a) => F.face('red', a), up = V(1, .6, .2);
  const { ST, SB, sT, sB, TI, TO, IN, BO, BR, MT, GT, GM, NU, NL, BC, BB, CH, CL } = P;
  const FR = T(920, 970, BR, IN, CL), LB = w(2.172, 1.130, .795), BL = w(2.497, 1.086, .566), EB = w(2.232, .532, .864), zp = (x, y, z) => onPlane(f2(x, y), V(0, 0, z), V(1, 0, z), V(0, 1, z)), E2 = zp(945, 1180, .725);
  const side = (x, y) => { const p = wing.solve('side', x, y - LIFT); return V(x, y - LIFT, p ? p.z : .87); }, tail = side(2.030, 1.150), s1 = side(1.93, 1.075), s2 = side(1.825, 1.005), a1 = w(1.925, .882, .874), a2 = w(2.085, .690, .870), a3 = w(2.15, .610, .868), a4 = w(2.205, .532, .865);
  // red panels
  red(at0(sB), sB, BR, at0(BR)); red(at0(BR), BR, MT, at0(MT)); F.face('red', [sT, LB, CH, BL], { r: .004 }); F.face('red', [LB, tail, CH], { r: .004 });
  { const q = (x, y) => onPlane(f2(x, y), LB, tail, V(LB.x, LB.y + .1, LB.z)); F.face('red', [LB, q(1190, 304), q(1262, 279), q(1318, 200), tail], { out: V(1, 0, 1), r: .002 }); F.face('red', [tail, q(1318, 200), side(2.03, 1.215)], { out: V(1, 0, 1), r: .001 }); }
  red(BL, CH, CL, BO, TO, TI, IN, sB); F.face('red', [BR, sB, IN, BO, CL, FR], { out: up }); red(MT, BR, FR, E2, GM, GT); red(FR, CL, EB, E2);
  F.face('red', [CH, tail, s1, s2, a1, a2, CL], { out: V(.2, 0, 1) }); F.face('red', [CL, a2, a3, a4, EB], { out: V(.2, 0, 1) });
  // grey bumper blade, in three folds
  const C1 = NU.clone().lerp(GT, .30), PT = T(515, 1088, NU, GT, GM), PB = T(532, 1168, BC, GM, PT), B0 = w(2.545, .452, 0); const gun = (o, ...a) => F.face('gun', a, { out: o, r: .008 });
  gun(up, at0(NL), NL, NU, C1, BC, at0(BC)); gun(up, C1, GT, GM, PT, PB, BC); gun(V(1, -.5, .2), at0(BC), BC, PB, BB, B0);
  const back = (p, d = .05, y = 0) => V(p.x - d, p.y + y, p.z); gun(V(0, 1, 0), NU, GT, back(GT, .07), back(NU, .09)); gun(V(.2, 1, 0), NL, NU, back(NU, .09), back(NL, .09)); gun(V(0, 1, 0), at0(NL), NL, back(NL, .09), at0(NL, -.09)); gun(V(0, -1, 0), B0, BB, back(BB, .22, -.01), at0(B0, -.25));
  // dark frame round the mouth
  const MI = w(2.50, .826, .425), MJ = w(2.515, .722, .470), tr = (o, ...a) => F.face('trim', a, { out: o, r: .006 }); F.face('flare', [MT, GT, MJ, MI], { out: V(1, 0, -1), r: .006 }); tr(V(1, -1, 0), at0(MT), MT, MI, at0(MI));
  F.face('black', [at0(MI, -.02), back(MI, .02), back(MJ, .02), V(MJ.x - .02, .58, .44), V(MJ.x - .02, .56, 0)]);
  // fog pod and corner valance
  const PO = zp(905, 1308, .712), PG = zp(862, 1004, .700), pod = [PT, GM, PG, PO, BB, PB]; F.face('trim', pod, { r: .007 }); F.face('trim', [GM, E2, PO, PG]); const V2 = w(2.17, .505, .872), V3 = w(2.235, .452, .842), V4 = w(2.20, .395, .83), V5 = w(2.38, .395, .66);
  F.face('trim', [E2, EB, a4, V2, V3, PO]); F.face('trim', [PO, V3, V4, V5], { r: .006 }); F.face('black', [PO, V5, w(2.25, .395, .50), BB], { out: V(.3, -1, 0) });
  const c = (x, y) => T(x, y, GM, PB, BB), R0 = [c(600, 1100), c(820, 1052), c(822, 1204), c(618, 1162)], nP = PB.clone().sub(GM).cross(BB.clone().sub(GM)).normalize(); if (nP.x < 0) nP.negate(); const R1 = R0.map((p, i) => p.clone().lerp(R0[1].clone().add(R0[2]).multiplyScalar(.5), i === 0 || i === 3 ? .45 : .12).addScaledVector(nP, -.045));
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.face('bezel', [R0[i], R0[j], R1[j], R1[i]].map(p => p.clone().addScaledVector(nP, .0015)), { out: V(1, [-1, 0, 1, 0][i], 0), r: .003 }); } F.face('black', R1);
  // corner intake: gloss surround running back to a deep honeycomb
  const SL = [TI, TO, BO, IN], deep = [w(2.325, .992, .705), w(2.235, .990, .805), w(2.215, .825, .818), w(2.335, .905, .685)]; [[0, V(.4, -1, 0)], [1, V(.5, 0, -1)], [2, V(.5, 1, -.5)], [3, V(.6, 0, 1)]].forEach(([i, o]) => { const j = (i + 1) % 4; F.face(i === 2 ? 'trim' : 'bezel', [SL[i], SL[j], deep[j], deep[i]], { out: o, r: .006 }); }); F.face('black', deep.map(p => back(p, .02)));
  F.into(S); S.cut('photo', [f2(600, 1100), f2(820, 1052), f2(822, 1204), f2(618, 1162)], null, t => t.mat === 'trim' && t.p[0].z > .5 && t.p[0].x > 2.2);
  // gloss strip between the lamps
  const strip = new Panels(); strip.face('piano', [at0(ST), ST, SB, at0(SB)], { r: .004 }); strip.face('black', [V(ST.x - .004, ST.y - .002, 0), V(ST.x - .004, ST.y - .002, ST.z), V(ST.x - .10, ST.y + .012, ST.z), V(ST.x - .10, ST.y + .012, 0)], { out: V(0, 1, 0), r: .001 }); strip.face('black', [at0(SB, -.03), back(SB, .03), back(sB, .03), at0(sB, -.03)]); strip.face('red', [back(SB, .003), sT, BL, sB, V(sB.x, sB.y, .517), V(SB.x - .003, SB.y, .517)], { r: .002 }); strip.into(S);
  bend(S);
  // lamp: a curved glass over light bars, traced on the photo
  const L = new Shell((x, y, z) => x - (nose(z) - .15 * Math.max(0, 1.10 - LIFT - y) - .9 * Math.max(0, z - .83)), { side: .05, top: .05 }), px = a => a.map(p => f2(...p)); L.patch('front', [.47, .90], [1.03 - LIFT, 1.26 - LIFT], .007, [1.8, 2.7], -9, 'x'); L.T.forEach(t => { t.mat = 'x'; });
  const bk = new Shell((x, y, z) => x - (nose(z) + bow(z) - .07 - .9 * Math.max(0, z - .80)), { side: .05, top: .05 }); bk.patch('front', [0, .86], [1.05 - LIFT, 1.30 - LIFT], .03, [1.8, 2.7], -9, 'black'); bk.T = bk.T.filter(t => t.p.every(p => p.y < lip(p.z) + .004)); bk.build(g, M);
  const out = lampOut; L.cut('photo', out, 'rimL'); L.T = L.T.filter(t => t.mat === 'rimL'); const glass = L.T.map(t => ({ ...t, mat: 'clear' })), on = m => t => t.mat === m;
  L.cut('photo', px([[566, 216], [800, 190], [1284, 126], [1294, 190], [1245, 256], [1190, 288], [645, 304], [566, 290]]), 'house', on('rimL'));
  const bit = (a, m, o = 'house') => L.cut('photo', px(a), m, on(o));
  // light guide: a thick frosted moulding with a rolled edge, brightest along its middle
  bit([[1187, 147], [1290, 128], [1293, 142], [1190, 168]], 'bezel');
  const LG = px([[595, 211], [1135, 150], [1187, 147], [1180, 275], [1170, 291], [917, 299], [955, 277], [1085, 261], [1098, 248], [1140, 174], [885, 212], [590, 241]]), fwd = V(.9, 0, .44);
  L.emboss('photo', LG, 'lamp', .012, 1.7, { wall: 'guide', dir: fwd, ok: on('house') }); L.cut('photo', inset(LG, 2.9), 'core', on('lamp'));
  bit([[640, 244], [705, 243], [752, 281], [672, 277]], 'reflector'); bit([[885, 217], [952, 226], [965, 244], [940, 274]], 'reflector'); bit([[967, 244], [1062, 240], [1082, 255], [950, 274]], 'bezel'); bit([[960, 222], [1125, 185], [1092, 243], [1065, 236], [975, 238]], 'bezel');
  for (let i = 0; i < 8; i++) { const y = 138 + i * 18; bit([[1196 - i * 2, y], [1282, y - 9], [1280, y + 2], [1194 - i * 2, y + 12]], 'reflector'); }
  for (const [x0, x1] of [[1215, 1219], [1240, 1244], [1264, 1268]]) bit([[x0, 130], [x1, 130], [x1 - 10, 280], [x0 - 10, 280]], 'house', 'reflector');
  for (const t of L.T) { const k = { rimL: 0, house: -.030, bezel: -.036, lamp: -.026, guide: -.026, core: -.026, reflector: -.024 }[t.mat]; t.p = t.p.map(p => p.clone().addScaledVector(V(.9, 0, .44), k)); if (t.mat === 'reflector') t.n = t.n.map(n => n.clone().add(V(0, .16, 0)).normalize()); if (t.mat === 'rimL') t.mat = 'piano'; } const sit = new Map(), down = p => { if (p.z < .74) return p; const k = key(p); if (!sit.has(k)) { const q = wing.solve('side', p.x, p.y); sit.set(k, q ? q.z : 9); } const d = sit.get(k) + .002; return p.z > d ? V(p.x, p.y, d) : p; }; for (const l of [L.T, glass]) for (const t of l) t.p = t.p.map(down);      // the lamp's tail lies on the wing
  const G = new Shell(() => 1); G.T = glass; G.build(g, M);
  for (const p of [[820, 254]]) { const c = onPlane(f2(...p), V(nose(.6), 1, .6), V(nose(.7), 1, .7), V(nose(.6), 1.1, .6)); for (const q of [1, -1]) { const m = mesh(g, new THREE.SphereGeometry(.024, 32, 20), M.piano, c.x - .042, c.y, q * (c.z - .012)); m.scale.set(.8, 1, 1); const r = mesh(g, new THREE.TorusGeometry(.0265, .003, 8, 36).rotateY(Math.PI / 2), M.bezel, c.x - .030, c.y, q * (c.z - .012)); r.rotation.y = -q * .7; } }
  S.T.push(...L.T); S.build(g, M);
  // grille: one sheet of stretched hexagons across the whole face
  const top = SB.y - .020, bot = sB.y - .003, gx = y => lerp(sB.x, SB.x, (y - sB.y) / (SB.y - sB.y)); honeycomb(g, [[-.518, bot], [.518, bot], [.518, SB.y - .007], [-.518, SB.y - .007]], M.red, { pitch: .1065, row: .0305, bar: .0095, depth: .022, x0: 0, y0: (top + bot) / 2, rim: .016, place: (u, v, z) => V(gx(v) - .022 + z + bow(u), v, u) });
  for (let i = 0; i < 5; i++) rbox(g, .006, .006, .62, .002, M.bezel, 2.40, bot + .03 + i * .032, 0);
  for (const q of [1, -1]) { const e = V(-.84, 0, .54), o = V(2.318, 0, .712); honeycomb(g, [[-.03, .940], [-.03, .862], [.145, .772], [.150, .938]].map(([a, b]) => [a, b]).reverse(), M.bezel, { pitch: .034, row: .0155, bar: .0042, depth: .006, x0: .01, y0: .9, rim: .002, place: (u, v, z) => V(o.x + e.x * u + z * .5, v, q * (o.z + e.z * u + z * .8)) }); }
  // lower grille, radar panel, plate
  for (let i = 0; i < 4; i++) tube(g, Array.from({ length: 13 }, (_, k) => { const z = (k / 6 - 1) * .43; return V(2.502 + bow(z), .752 - LIFT + i * .024, z); }), .0042, M.bezel, 36, 6); for (const z of [-.33, -.22, -.11, .11, .22, .33]) box(g, .006, .10, .005, M.bezel, 2.498 + bow(z), .788 - LIFT, z); rbox(g, .016, .088, .125, .006, M.piano, 2.552, .782 - LIFT, 0); rbox(g, .012, .098, .139, .006, M.bezel, 2.546, .782 - LIFT, 0);
  rbox(g, .05, .040, .86, .012, M.trim, 2.535, .722 - LIFT, 0); box(g, .01, .07, .76, M.black, 2.535, .668 - LIFT, 0);
  rbox(g, .010, .134, .376, .003, M.plate, 2.688, .651 - LIFT, 0); { const m = new THREE.Mesh(new THREE.PlaneGeometry(.405, .060).rotateY(Math.PI / 2), textMat('HILUX', '900 128px Arial', { color: '#f2f3f4', roughness: .5 }, { sx: 2.05, sp: '8px', h: 175 })); m.position.set(2.6945, .651 - LIFT, 0); m.userData = { keep: true, badge: true }; g.add(m); } rbox(g, .05, .05, .2, .01, M.black, 2.655, .651 - LIFT, 0);
  // raised TOYOTA lettering
  for (const [o, m] of [[.0035, M.steel], [.0055, M.letter]]) { const n = 40, a = .262, q = new THREE.PlaneGeometry(1, 1, n, 1), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const u = A.getX(i), z = -u * a * 2; A.setXYZ(i, 2.513 + bow(z) + o, 1.134 - LIFT + A.getY(i) * .066, z); } q.computeVertexNormals(); const r = mesh(g, q, m.isMeshStandardMaterial && m.userData.text ? m : textMat('TOYOTA', '900 120px Arial', { color: '#8d9296', metalness: .7, roughness: .3 }, { sx: 1.14, sp: '40px', h: 128 })); r.userData.keep = true; r.userData.badge = true; r.castShadow = false; }
  rbox(g, .012, .012, .016, .003, M.piano, 2.535, 1.05 - LIFT, .03);
  for (const q of [1, -1]) { const f = R1[0].clone().add(R1[1]).add(R1[2]).add(R1[3]).multiplyScalar(.25).addScaledVector(nP, .020), G = new THREE.Group(); G.position.set(f.x, f.y, q * f.z); G.rotation.y = -q * .35; g.add(G); cyl(G, .036, .03, M.piano, 0, 0, 0, 'x', 36); cyl(G, .027, .034, M.bezel, 0, 0, 0, 'x', 36); cyl(G, .021, .036, M.reflector, 0, 0, 0, 'x', 36); const b = mesh(G, new THREE.SphereGeometry(.029, 28, 18), M.lens, .014, 0, 0); b.scale.x = .22; }
  for (const q of [1, -1]) { const s = T(938, 912, BR, IN, CL); cyl(g, .011, .006, M.red, s.x, s.y, q * s.z, 'x', 20); }
  // painted skid plate: folded, with pressed slots
  const K = new Panels(), k = (x, y, z) => w(x, y, z), up2 = V(1, -.4, .2), a = k(2.47, .435, 0), b = k(2.47, .435, .235), c0 = k(2.44, .425, .44), d0 = k(2.33, .300, 0), e0 = k(2.33, .300, .24), f0 = k(2.30, .330, .455), h0 = k(2.0, .285, 0), i0 = k(2.0, .285, .24), j0 = k(2.0, .32, .42); K.face('skid', [a, b, e0, d0], { out: up2 }); K.face('skid', [b, c0, f0, e0], { out: up2 }); K.face('skid', [d0, e0, i0, h0], { out: V(0, -1, 0) }); K.face('skid', [e0, f0, j0, i0], { out: V(0, -1, .2) }); const Z = new Shell(() => 1); K.into(Z);
  for (let r = 0; r < 3; r++) for (const [z0, z1] of [[.018, .088], [.105, .175]]) { const y = .412 - r * .034 - LIFT, s = r * .012; Z.cut('front', round([[z0 + s, y], [z1 + s, y], [z1 + s + .006, y - .016], [z0 + s + .006, y - .016]], .003), 'black', () => true); } Z.build(g, M);
  rbox(g, .05, .055, .9, .01, M.trim, 2.42, .432 - LIFT, 0); box(g, .5, .25, 1.15, M.black, 2.05, .56 - LIFT, 0);
}
