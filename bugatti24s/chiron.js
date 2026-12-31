// Our own low-poly hypercar, corrected 2026-12-31 (episode 04 used chiron-old.js). No badges, no numbers.
// userData: wheels (spin), brakes (groups), lamps and tail (light materials: set emissiveIntensity).
// One faceted shell; every coloured region (glass, side curve, lights, intakes, wheel arches) is cut out of it exactly.
import * as THREE from 'three';
import { V, lerp, M, mesh, box, bake } from './kit.js';
import { loft, paint, hit, curve, circle, inside } from './cut.js';
import { makeSeat, makeBrake, GLASS } from './cars.js';
import { tube, densify, hexEdges, makeWheel } from './chiron-parts.js';
const C = { orange: '#f58220', carbon: '#4a5059', gloss: '#30353c', black: '#16181b', mesh: '#23272c', silver: '#aeb6bd' };
const DS = (c, o = {}) => M(c, { side: THREE.DoubleSide, roughness: 0.5, ...o });
// half sections, rows sill .. centre line, as [z, y]
const KEYS = [
  [2.27, [.85, .15], [.90, .30], [.91, .45], [.85, .60], [.62, .655], [.42, .685], [.21, .70], [0, .705]],
  [1.85, [1.0, .13], [1.035, .32], [1.04, .52], [.94, .755], [.69, .745], [.46, .765], [.23, .785], [0, .79]],
  [1.40, [.99, .13], [1.02, .34], [1.03, .59], [.93, .835], [.72, .805], [.48, .82], [.24, .84], [0, .845]],
  [0.98, [.93, .12], [.97, .33], [.985, .58], [.93, .82], [.77, .835], [.53, .855], [.27, .885], [0, .89]],
  [0.55, [.93, .12], [.94, .33], [.95, .57], [.93, .79], [.81, .86], [.63, .985], [.33, 1.06], [0, 1.08]],
  [0.10, [.93, .12], [.93, .33], [.94, .57], [.93, .79], [.81, .87], [.61, 1.115], [.33, 1.19], [0, 1.205]],
  [-0.40, [.94, .12], [.94, .33], [.95, .57], [.94, .80], [.82, .89], [.59, 1.125], [.32, 1.205], [0, 1.215]],
  [-0.90, [.95, .12], [.97, .34], [1.0, .60], [.98, .84], [.85, .925], [.58, 1.085], [.31, 1.165], [0, 1.18]],
  [-1.31, [1.0, .12], [1.025, .36], [1.03, .62], [1.0, .875], [.86, .95], [.57, 1.03], [.30, 1.09], [0, 1.105]],
  [-1.80, [.95, .17], [1.0, .36], [1.02, .60], [.97, .85], [.82, .92], [.55, .955], [.28, .985], [0, .995]],
  [-2.25, [.87, .27], [.92, .40], [.94, .58], [.89, .79], [.72, .85], [.48, .87], [.24, .88], [0, .885]],
];
const ST = [2.27, 2.12, 1.97, 1.8, 1.6, 1.4, 1.2, 1.05, .92, .78, .62, .46, .3, .14, -.05, -.25, -.45, -.65, -.85, -1.05, -1.25, -1.45, -1.65, -1.85, -2.05, -2.25];
const plan = (x, y, z) => {                                  // nose and tail are bowed in plan and lean back with height
  const f = Math.max(0, (x - 1.15) / 1.12), r = Math.max(0, (-1.6 - x) / 0.65);
  return x - 0.50 * f * f * Math.pow(Math.abs(z), 1.9) - 0.16 * f ** 3 * Math.max(0, (y - 0.3) / 0.4) ** 2 + 0.2 * r * r * z * z;
};
// the big side curve: up from the windscreen base, over the window, round behind the door and forward along the sill
const SWEEP = curve([[.80, .875], [.50, 1.0], [.14, 1.095], [-.25, 1.095], [-.55, 1.0], [-.74, .82], [-.76, .62], [-.62, .42], [-.36, .27], [.05, .185]], 30);
const FX = 1.40, RX = -1.31, WF = 0.345, WR = 0.36, AF = WF + .045, AR = WR + .045;

// horseshoe (half, top to bottom), headlamp slot and lower intake, all seen from the front as [z, y]
const SHOE = [[.055, .685], [.10, .664], [.138, .63], [.163, .585], [.176, .53], [.18, .46], [.175, .38], [.165, .29], [.153, .205], [.13, .165]];
const LAMP = [[.30, .505], [.56, .488], [.80, .488], [.85, .505], [.845, .578], [.74, .588], [.55, .572], [.32, .527]];
const INTAKE = [[.27, .215], [.60, .20], [.775, .235], [.80, .30], [.755, .365], [.62, .375], [.28, .315]];

export function buildChiron({ paint: col = C.orange } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(); car.add(g);
  const base = loft(KEYS, ST, plan); let T = base.map(t => ({ ...t, mat: 'carbon' }));
  const P = (...a) => { T = paint(T, ...a); };
  const extra = {};
  const put = (m, ps) => { for (const s of [1, -1]) for (const p of s > 0 ? ps : [ps[0], ps[2], ps[1]]) (extra[m] ||= []).push(p.x, p.y, p.z * s); };
  // cut a polygon out of the shell and sink a floor behind it, with walls; hex = cell size of a honeycomb laid over the floor
  const DIR = { side: V(0, 0, -1), top: V(0, -1, 0), front: V(-1, 0, 0) };
  const recess = (zones, proj, poly, depth, { wall = 'gloss', floor = 'black', back = false, hex = 0 } = {}) => {
    T = paint(T, zones, proj, poly, null);
    const d = DIR[proj].clone().multiplyScalar(back ? -1 : 1), uv = densify(poly, .05), at = (u, v) => hit(base, proj, u, v, back)?.p;
    const H = uv.map(q => [q, at(...q)]).filter(q => q[1]), I = H.map(q => q[1].clone().addScaledVector(d, depth));
    H.forEach(([, a], i) => { const j = (i + 1) % H.length, b = H[j][1]; if (Math.abs(a.z) < 1e-3 && Math.abs(b.z) < 1e-3) return; if (wall) { put(wall, [a, b, I[j]]); put(wall, [a, I[j], I[i]]); } });
    for (const f of THREE.ShapeUtils.triangulateShape(H.map(q => new THREE.Vector2(...q[0])), [])) put(floor, f.map(i => I[i]));
    if (hex) for (const [a, b] of [...hexEdges(poly, hex, inside), ...uv.map((a, i) => [a, uv[(i + 1) % uv.length]]).filter(([a, b]) => a[0] > 1e-6 || b[0] > 1e-6)]) {   // cells, then a border
      const A = at(...a), B = at(...b); if (!A || !B) continue; const o = depth * .4, t = hex * .085, n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...n) || 1, w = proj === 'front' ? V(0, n[1] / l * t, n[0] / l * t) : proj === 'side' ? V(n[0] / l * t, n[1] / l * t, 0) : V(n[0] / l * t, 0, n[1] / l * t);
      A.addScaledVector(d, o); B.addScaledVector(d, o); const q = [A.clone().add(w), B.clone().add(w), B.clone().sub(w), A.clone().sub(w)]; put('wire', [q[0], q[1], q[2]]); put('wire', [q[0], q[2], q[3]]);
    }
  };
  // orange front and door
  P('side shoulder', 'side', [...SWEEP, [.6, .17], [2.6, .17], [2.6, 1.0], [.9, 1.0]], 'orange');
  P('top shoulder', 'top', [[2.6, -.1], [2.6, 1.2], [.80, 1.2], [.80, .8], [.93, .55], [1.03, .3], [1.06, -.1]], 'orange');
  P('front', 'front', [[-.1, .1], [1.1, .1], [1.1, .9], [-.1, .9]], 'orange');
  P('top', 'top', [[2.6, -.1], [2.6, .075], [1.7, .085], [1.0, .15], [1.0, -.1]], 'gloss');
  const door = [...SWEEP.filter(p => p[1] > .815), [-.74, .815], [.80, .815]];
  P('side shoulder top', 'side', door, 'gloss');
  P('side shoulder top', 'side', [[.56, .855], [.42, .955], [.12, 1.04], [-.18, 1.043], [-.27, .845]], 'glass');
  P('side shoulder top', 'side', [[-.31, .845], [-.235, 1.03], [-.47, .96], [-.59, .85]], 'glass');
  // glass
  P('top shoulder', 'top', [[1.07, -.1], [1.04, .3], [.94, .56], [.79, .775], [.70, .80], [.10, .585], [.16, .3], [.18, -.1]], 'gloss');
  P('top shoulder', 'top', [[1.0, -.1], [.97, .29], [.87, .53], [.73, .715], [.19, .53], [.235, .28], [.25, -.1]], 'glass');
  // deep air intake inside the curve
  recess('side shoulder', 'side', [[-.60, .80], [-.72, .77], [-.725, .62], [-.59, .435], [-.34, .29], [-.12, .235], [-.34, .43], [-.47, .62], [-.52, .80]], .13, { wall: 'gloss', hex: .05 });
  // arches, sills
  P('side', 'side', [[-3, 0], [3, 0], [3, .175], [-3, .175]], 'gloss');
  P('side shoulder', 'side', circle(FX, WF, AF, 48), null); P('side shoulder', 'side', circle(RX, WR, AR, 48), null);
  // face
  P('front', 'front', [[-.1, 0], [1.1, 0], [1.1, .37], [.80, .435], [.66, .44], [.24, .36], [.18, .47], [-.1, .47]], 'gloss');
  P('side', 'side', [[1.88, 0], [3, 0], [3, .44], [2.02, .37]], 'gloss');
  recess('front side', 'front', INTAKE, .10, { hex: .05 });
  recess('front top', 'front', [[0, .69], ...SHOE, [0, .165]], .06, { wall: null, hex: .042 });
  recess('front side', 'front', LAMP, .085, { wall: 'black' });
  // vents on the wings, engine deck, tail
  recess('top shoulder', 'top', [[1.52, .64], [1.52, .78], [1.36, .81], [1.33, .68]], .05);
  recess('top', 'top', [[-1.02, .08], [-1.0, .36], [-1.12, .44], [-1.60, .40], [-1.60, .08]], .10);
  P('top', 'top', [[-1.70, .10], [-1.70, .44], [-1.98, .44], [-1.98, .10]], 'mesh');
  // tail: mesh caves either side of a painted centre panel, above and below the light bar
  recess('rear', 'front', [[.36, .635], [.83, .635], [.84, .43], [.70, .43]], .12, { back: true, hex: .05 });
  recess('rear', 'front', [[0, .69], [.80, .69], [.79, .755], [.55, .785], [0, .80]], .10, { back: true, hex: .05 });
  const FRAME = DS('#1b1e22', { roughness: .4 });
  const INNER = M('#1d2024', { side: THREE.BackSide });       // trim colour on the inside of the panels
  const mats = { orange: M(col, { roughness: .62 }), carbon: M(C.carbon, { roughness: .8 }), gloss: M(C.gloss, { roughness: .6 }), wire: DS('#6a727b'), black: DS(C.black, { roughness: 0.9 }), mesh: DS(C.mesh, { roughness: 0.95 }), glass: GLASS };
  const by = {};
  for (const t of T) for (const s of [1, -1]) for (const p of s > 0 ? t.p : [t.p[0], t.p[2], t.p[1]]) (by[t.mat] ||= []).push(p.x, p.y, p.z * s);
  for (const [k, l] of Object.entries(by)) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); const o = mesh(g, q, mats[k]); if (k === 'glass') o.castShadow = false; else if (!mats[k].side) mesh(g, q, INNER); }
  for (const [k, l] of Object.entries(extra)) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(g, q, k === 'wire' ? mats.wire : DS(k === 'gloss' ? C.gloss : '#0f1113', { roughness: .9 })); }

  const on = (proj, u, v, out = 0.01, back) => { const h = hit(base, proj, u, v, back); return h && h.p.clone().addScaledVector(h.n, out); };
  const line = (proj, pts, r, mat, out = 0.005, back, taper = .06, step = .12) => { const l = densify(pts, step, false).map(([u, v]) => on(proj, u, v, out, back)).filter(Boolean); for (const s of [1, -1]) tube(g, l.map(p => V(p.x, p.y, p.z * s)), r, mat, l.length * 2, 6, 0.3, taper); };
  const flip = (p, s) => V(p.x, p.y, p.z * s), seam = '#7a4a22', o = mats.orange;
  line('side', SWEEP, 0.021, o, 0.004, false, .04, 9);
  line('side', [[.70, .80], [.73, .60], [.66, .40], [.52, .21]], 0.005, seam); line('side', [[-.48, .80], [-.45, .62], [-.31, .42], [-.08, .24]], 0.005, seam);
  line('side', [[-.24, .69], [-.38, .69]], 0.013, o, 0.018);
  line('top', [[1.12, .55], [1.5, .53], [1.85, .44], [2.05, .33]], 0.005, seam);
  for (const [ax, wr, ar, m] of [[FX, WF, AF, o], [RX, WR, AR, mats.carbon]]) {
    const a0 = -Math.asin((wr - .15) / ar), ring = Array.from({ length: 41 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / 40; return [Math.cos(a), Math.sin(a)]; });
    const rim = ring.map(([c, q]) => { const f = r => hit(base, 'side', ax + c * r, wr + q * r)?.p; return f(ar + .004) || V(ax + c * ar, wr + q * ar, .95); });
    for (const s of [1, -1]) {
      tube(g, rim.map(p => flip(p, s)), .012, m, 60, 6, .5, .03);
      const l = [], A = rim.map(p => V(p.x, p.y, (p.z - .004) * s)), B = ring.map(([c, q]) => V(ax + c * ar, wr + q * ar, .56 * s)), c0 = V(ax, .15, .56 * s);
      for (let i = 0; i < 40; i++) for (const p of [A[i], A[i + 1], B[i + 1], A[i], B[i + 1], B[i], c0, B[i], B[i + 1]]) l.push(p.x, p.y, p.z);
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(g, q, DS('#121416', { roughness: .95 }));
    }
  }
  // horseshoe: a solid metal frame standing proud of the nose, honeycomb sunk behind it
  { const half = [[0, .69], ...SHOE], full = [...half.map(([z, y]) => [-z, y]).reverse().slice(0, -1), ...half], N = full.length, l = [], W = .03;
    const X = (z, y) => hit(base, 'front', Math.abs(z), Math.min(.69, Math.max(.16, y)))?.p.x ?? 2.2;
    const R = full.map(([z, y], i) => { const a = full[(i + N - 1) % N], b = full[(i + 1) % N], n = [b[1] - a[1], a[0] - b[0]], q = Math.hypot(...n), oz = z - n[0] / q * W, oy = y - n[1] / q * W, x = X(z, y), xo = X(oz, oy); return [V(x - .055, y, z), V(x + .022, y, z), V(xo + .026, (y + oy * 2) / 3, (z + oz * 2) / 3), V(xo - .03, oy, oz)]; });
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const a = R[i], b = R[(i + 1) % N]; for (const p of [a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]]) l.push(p.x, p.y, p.z); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); const f = mesh(g, q, FRAME); f.receiveShadow = false; f.userData.keep = true; }
  line('front', [[.25, .365], [.45, .405], [.66, .445], [.82, .435]], 0.012, C.gloss, 0.004);
  // four square projector lamps a side, stepped back round the corner, under a painted brow
  const LED = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#eaf5ff', emissiveIntensity: .9, roughness: .2, flatShading: true });
  for (let i = 0; i < 4; i++) { const z = .508 + i * .091, h = hit(base, 'front', z, .533 + i * .002); for (const s of [1, -1]) {
    const u = new THREE.Group(), n = V(1, 0, h.n.z / Math.max(.2, h.n.x) * .55 * s).normalize(); u.position.copy(flip(h.p, s)).add(V(-.062, 0, 0)); u.lookAt(u.position.clone().add(n)); g.add(u); u.position.copy(flip(h.p, s)).add(V(-.062, 0, 0));
    box(u, .080, .066, .04, '#59616a', 0, 0, -.012); box(u, .066, .052, .012, '#15181b', 0, 0, .010);
    for (const e of [-1, 1]) { box(u, .062, .008, .004, LED, 0, e * .022, .017); box(u, .008, .052, .004, LED, e * .028, 0, .017); }
    box(u, .026, .020, .006, LED, 0, 0, .017); } }
  line('front', [[.30, .531], [.55, .577], [.74, .593], [.835, .585]], .010, o, .002);
  // roof spine, louvres, engine covers
  line('top', [[.10, .001], [-2.1, .001]], .014, mats.carbon, .004, false, .05, .06);
  line('top', [[.02, .36], [-.4, .35], [-.95, .47], [-1.6, .47], [-2.1, .42]], .006, C.gloss, .003, false, .06, .06);
  for (let i = 0; i < 5; i++) { const x = -1.14 - i * .10, p = on('top', x, .24, 0); for (const s of [1, -1]) box(g, .055, .05, .26, C.silver, x, p.y - .065, s * .24).rotation.z = .2; }
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const p = on('top', -1.73 - i * .055, .27, .006); box(g, .02, .014, .32, C.gloss, p.x, p.y, s * .27); }
  // tail: one red line across, inside the body edges; one oval housing with two twin pipes; finned diffuser
  const RED = new THREE.MeshStandardMaterial({ color: '#d0281e', emissive: '#ff2a1a', emissiveIntensity: .55, roughness: .4, flatShading: true });
  { const tl = [0, .2, .4, .6, .74, .82].map(z => on('front', z, .662, .004, true)), all = [...tl.slice(1).reverse().map(p => flip(p, -1)), ...tl]; tube(g, all.map(p => p.clone().add(V(.012, 0, 0))), .027, C.gloss, 30, 6, .5, .02); tube(g, all.map(p => p.clone().add(V(-.012, 0, 0))), .016, RED, 30, 6, .5, .02); }
  { const oval = (w, h, r) => { const q = new THREE.Shape(); q.moveTo(-w + r, -h); q.absarc(w - r, -h + r, r, -Math.PI / 2, 0); q.absarc(w - r, h - r, r, 0, Math.PI / 2); q.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); q.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return q; };
    const slab = (w, h, r, d, c, x, z) => mesh(g, new THREE.ExtrudeGeometry(oval(w, h, r), { depth: d, bevelEnabled: false, curveSegments: 3 }).rotateY(-Math.PI / 2), c, x, .335, z);
    slab(.25, .075, .06, .22, C.gloss, -2.08, 0);
    for (const s of [1, -1]) for (const e of [.055, .165]) { slab(.05, .048, .03, .06, C.silver, -2.26, s * e); slab(.038, .036, .022, .004, '#0b0c0d', -2.32, s * e); } }
  { const l = [], q = new THREE.BufferGeometry(); for (const p of [V(-1.78, .15, -.60), V(-1.78, .15, .60), V(-2.2, .29, .76), V(-1.78, .15, -.60), V(-2.2, .29, .76), V(-2.2, .29, -.76)]) l.push(p.x, p.y, p.z); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(g, q, DS(C.gloss)); }
  const fin = new THREE.Shape([[-1.80, .16], [-2.19, .30], [-2.24, .27], [-2.24, .15], [-2.12, .10], [-1.86, .10]].map(p => new THREE.Vector2(...p)));
  for (const s of [1, -1]) for (const z of [.33, .50, .68]) mesh(g, new THREE.ExtrudeGeometry(fin, { depth: .02, bevelEnabled: false }), C.gloss, 0, 0, s * z - .01);
  // splitter, skirts
  const blade = (pts, y, d) => { const S = new THREE.Shape([...pts, ...pts.map(([x, z]) => [x, -z]).reverse()].map(p => new THREE.Vector2(...p))); mesh(g, new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: false }).rotateX(Math.PI / 2), C.gloss, 0, y, 0); };
  blade([[1.80, .97], [1.93, .96], [2.09, .74], [2.24, .40], [2.31, .10], [2.31, 0]], .135, .03);
  blade([[.94, 0], [.94, .93], [.80, 1.0], [-.76, 1.02], [-.86, .95], [-.86, 0]], .125, .03);
  // wing: level with the roof; low in the middle, stepped up outside the struts, tips swept down
  { const pr = [[.17, -.008], [.06, .022], [-.12, .036], [-.18, .052], [-.15, .018], [.05, -.018]], zs = [-.93, -.56, -.44, 0, .44, .56, .93], dy = z => Math.abs(z) < .5 ? 1.095 : 1.125 + (Math.abs(z) > .9 ? .025 : 0), l = [], WX = -2.03;
    const at = (z, [a, b]) => V(WX - .05 * z * z + a, dy(z) + b, z);
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < pr.length; k++) { const n = pr[(k + 1) % pr.length], A = at(zs[i], pr[k]), B = at(zs[i + 1], pr[k]), D = at(zs[i + 1], n), E = at(zs[i], n); for (const p of [A, B, D, A, D, E]) l.push(p.x, p.y, p.z); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(g, q, DS(C.carbon));
    const tip = new THREE.Shape([[.17, .02], [-.20, .06], [-.23, -.13], [.03, -.13]].map(p => new THREE.Vector2(...p)));
    for (const s of [1, -1]) {
      const e = mesh(g, new THREE.ExtrudeGeometry(tip, { depth: .018, bevelEnabled: false }), mats.carbon, WX - .045, 1.15, s * .94 - .009); e.rotation.x = s * -.12;
      // strut: swept back and outward from the deck to the underside
      const rows = [[-1.70, .40], [-1.80, .42], [-1.92, .45], [-2.0, .47]].map(([x, z], i) => { const f = on('top', x, z, 0); return V(x, lerp(f.y - .03, 1.09, [0, .30, .72, 1][i]), z); }), v = [];
      const sec = p => [V(p.x + .08, p.y, (p.z - .016) * s), V(p.x + .08, p.y, (p.z + .016) * s), V(p.x - .08, p.y, (p.z + .016) * s), V(p.x - .08, p.y, (p.z - .016) * s)];
      for (let i = 0; i < 3; i++) { const a = sec(rows[i]), b = sec(rows[i + 1]); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; for (const p of [a[k], a[m], b[m], a[k], b[m], b[k]]) v.push(p.x, p.y, p.z); } }
      const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); w.computeVertexNormals(); mesh(g, w, DS(C.gloss)); } }
  // mirrors: a pod with a flat glass face, on a proper arm
  for (const s of [1, -1]) { const a = on('side', .60, .80, -.01), p = V(.60, .915, s * 1.09), k = new THREE.IcosahedronGeometry(1, 2), b = k.attributes.position;
    for (let i = 0; i < b.count; i++) b.setXYZ(i, Math.max(-.35, b.getX(i)) * .10, b.getY(i) * .052, b.getZ(i) * .092); k.computeVertexNormals(); mesh(g, k, o, p.x, p.y, p.z);
    mesh(g, new THREE.CylinderGeometry(1, 1, .004, 12).rotateZ(Math.PI / 2).scale(1, .041, .075), M('#c9d6de', { roughness: .15 }), p.x - .037, p.y, p.z);
    tube(g, [flip(a, s), V(.61, .85, s * 1.02), V(.61, .885, s * 1.07)], .018, C.gloss, 6, 6); }
  // one wiper, parked along the foot of the screen
  tube(g, [[.83, -.52], [.915, -.32], [.955, -.1], [.955, .1], [.92, .28]].map(([x, z]) => { const p = on('top', x, Math.abs(z), .012); return V(p.x, p.y, z); }), .008, C.black, 16, 5);
  // cabin and underbody
  box(g, 1.9, .06, 1.7, C.black, .05, .16, 0); box(g, 4.1, .05, 1.16, C.black, 0, .17, 0); box(g, .05, .85, 1.1, C.black, -.72, .6, 0);
  box(g, .34, .16, 1.42, C.gloss, .68, .70, 0); 
  { const w = mesh(g, new THREE.TorusGeometry(.13, .017, 6, 18).rotateY(Math.PI / 2), C.black, .37, .70, -.36); w.rotation.z = .35; tube(g, [[.6, .66, -.36], [.37, .70, -.36]], .02, C.black, 1, 5);
    const hub = new THREE.Group(); hub.position.set(.37, .70, -.36); hub.rotation.z = .35; g.add(hub); mesh(hub, new THREE.CylinderGeometry(.034, .034, .022, 10).rotateZ(Math.PI / 2), C.gloss); for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) box(hub, .014, .12, .026, C.gloss, 0, Math.cos(a) * .07, Math.sin(a) * .07).rotation.x = a; }
  for (const s of [1, -1]) { const e = makeSeat('#33373d', .46); e.scale.set(1, .86, 1); e.position.set(-.12, .15, s * .36); g.add(e); }
  bake(g);
  const wheels = [], brakes = [];
  for (const [x, r, w, out] of [[FX, WF, .27, .965], [RX, WR, .34, 1.0]]) for (const s of [1, -1]) { const b = makeBrake(1); b.scale.setScalar(r * .60 / .225); b.position.set(x, r, s * (out - w * .62)); car.add(b); brakes.push(b); const k = makeWheel(r, w, s); k.position.set(x, r, s * (out - w / 2)); car.add(k); wheels.push(k); }
  car.userData = { wheels, brakes, lamps: LED, tail: RED, colours: { 'Grille frame': [FRAME], 'Honeycomb mesh': [mats.wire], 'Front paint': [mats.orange], 'Rear paint': [mats.carbon, DS(C.carbon)] } }; return car;
}
