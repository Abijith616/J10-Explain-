// The real thing, parked next to ours on "Badly." Our own low-poly hypercar: orange front, carbon rear, no badges, no numbers.
// One faceted shell; every coloured region (glass, side curve, lights, intakes, wheel arches) is cut out of it exactly.
import * as THREE from 'three';
import { V, lerp, M, mesh, box, bake } from './kit.js';
import { loft, paint, hit, curve, circle } from './cut.js';
import { tube, makeWheel, makeSeat, makeBrake, GLASS } from './cars.js';
const C = { orange: '#f58220', carbon: '#4a5059', gloss: '#30353c', black: '#16181b', mesh: '#23272c', silver: '#aeb6bd' };
const DS = (c, o = {}) => M(c, { side: THREE.DoubleSide, roughness: 0.5, ...o });
// half sections, rows sill .. centre line, as [z, y]
const KEYS = [
  [2.27, [.80, .15], [.85, .30], [.86, .45], [.81, .60], [.62, .655], [.42, .685], [.21, .70], [0, .705]],
  [1.85, [.90, .13], [.96, .32], [.98, .52], [.91, .755], [.69, .745], [.46, .765], [.23, .785], [0, .79]],
  [1.40, [.95, .13], [1.0, .34], [1.02, .59], [.93, .835], [.72, .805], [.48, .82], [.24, .84], [0, .845]],
  [0.98, [.93, .12], [.97, .33], [.985, .58], [.93, .82], [.77, .835], [.53, .855], [.27, .885], [0, .89]],
  [0.55, [.93, .12], [.94, .33], [.95, .57], [.93, .79], [.81, .86], [.63, .985], [.33, 1.06], [0, 1.08]],
  [0.10, [.93, .12], [.93, .33], [.94, .57], [.93, .79], [.81, .87], [.61, 1.115], [.33, 1.19], [0, 1.205]],
  [-0.40, [.94, .12], [.94, .33], [.95, .57], [.94, .80], [.82, .89], [.59, 1.125], [.32, 1.205], [0, 1.215]],
  [-0.90, [.95, .12], [.97, .34], [1.0, .60], [.98, .84], [.85, .925], [.58, 1.085], [.31, 1.165], [0, 1.18]],
  [-1.31, [.97, .12], [1.01, .36], [1.03, .62], [1.0, .875], [.86, .95], [.57, 1.03], [.30, 1.09], [0, 1.105]],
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
const FX = 1.40, RX = -1.31, WF = 0.345, WR = 0.36;

export function buildChiron({ paint: col = C.orange } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(); car.add(g);
  const base = loft(KEYS, ST, plan); let T = base.map(t => ({ ...t, mat: 'carbon' }));
  const P = (...a) => { T = paint(T, ...a); };
  // orange front and door
  P('side shoulder', 'side', [...SWEEP, [.6, .17], [2.6, .17], [2.6, 1.0], [.9, 1.0]], 'orange');
  P('top shoulder', 'top', [[2.6, -.1], [2.6, 1.2], [.80, 1.2], [.80, .8], [.93, .55], [1.03, .3], [1.06, -.1]], 'orange');
  P('front', 'front', [[-.1, .1], [1.1, .1], [1.1, .9], [-.1, .9]], 'orange');
  P('top', 'top', [[2.6, -.1], [2.6, .075], [1.7, .085], [1.0, .15], [1.0, -.1]], 'gloss');
  const door = [[.70, .868], [.46, .985], [.12, 1.068], [-.24, 1.068], [-.51, .98], [-.66, .84], [-.66, .815], [.62, .815]];
  P('side shoulder top', 'side', door, 'gloss');
  P('side shoulder top', 'side', [[.56, .855], [.42, .955], [.12, 1.04], [-.18, 1.043], [-.27, .845]], 'glass');
  P('side shoulder top', 'side', [[-.31, .845], [-.235, 1.03], [-.47, .96], [-.59, .85]], 'glass');
  // glass
  P('top shoulder', 'top', [[1.07, -.1], [1.04, .3], [.94, .56], [.79, .775], [.70, .80], [.10, .585], [.16, .3], [.18, -.1]], 'gloss');
  P('top shoulder', 'top', [[1.0, -.1], [.97, .29], [.87, .53], [.73, .715], [.19, .53], [.235, .28], [.25, -.1]], 'glass');
  // deep air intake inside the curve
  P('side shoulder', 'side', [[-.66, .82], [-.735, .78], [-.735, .62], [-.60, .435], [-.34, .285], [-.10, .235], [-.36, .43], [-.50, .64], [-.55, .82]], 'black');
  // arches, sills
  P('side', 'side', [[-3, 0], [3, 0], [3, .175], [-3, .175]], 'gloss');
  P('side shoulder', 'side', circle(FX, WF, WF + .055), null); P('side shoulder', 'side', circle(RX, WR, WR + .055), null);
  // face
  P('front', 'front', [[-.1, 0], [1.1, 0], [1.1, .37], [.80, .435], [.66, .44], [.24, .36], [.18, .47], [-.1, .47]], 'gloss');
  P('front', 'front', [[.27, .20], [.62, .20], [.735, .345], [.66, .395], [.27, .32]], 'mesh');
  P('side', 'side', [[1.88, 0], [3, 0], [3, .44], [2.02, .37]], 'gloss');
  const shoe = [[0, .695], [.08, .68], [.145, .635], [.178, .56], [.185, .46], [.17, .30], [.15, .17]];
  P('front top', 'front', [[-.1, .17], [-.1, .695], ...shoe], 'mesh');
  P('front', 'front', [[.40, .487], [.845, .505], [.845, .59], [.70, .585], [.44, .53]], 'black');
  // vents on the wings, engine deck, tail
  P('top shoulder', 'top', [[1.50, .62], [1.50, .80], [1.36, .84], [1.36, .66]], 'black');
  P('top', 'top', [[-1.02, .10], [-.96, .40], [-1.12, .50], [-1.62, .42], [-1.62, .10]], 'black');
  P('top', 'top', [[-1.70, .10], [-1.70, .44], [-1.98, .44], [-1.98, .10]], 'mesh');
  P('shoulder', 'side', [[-.92, .90], [-.90, .97], [-1.22, .985], [-1.34, .94]], 'black');
  P('rear', 'front', [[-.1, .1], [.80, .1], [.86, .42], [.86, .72], [-.1, .75]], 'mesh');
  const mats = { orange: DS(col), carbon: DS(C.carbon), gloss: DS(C.gloss), black: DS(C.black, { roughness: 0.9 }), mesh: DS(C.mesh, { roughness: 0.95 }), glass: GLASS };
  const by = {};
  for (const t of T) for (const s of [1, -1]) for (const p of s > 0 ? t.p : [t.p[0], t.p[2], t.p[1]]) (by[t.mat] ||= []).push(p.x, p.y, p.z * s);
  for (const [k, l] of Object.entries(by)) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); const o = mesh(g, q, mats[k]); if (k === 'glass') o.castShadow = false; }

  const on = (proj, u, v, out = 0.01, back) => { const h = hit(base, proj, u, v, back); return h && h.p.clone().addScaledVector(h.n, out); };
  const line = (proj, pts, r, mat, out = 0.005, back) => { const l = pts.map(([u, v]) => on(proj, u, v, out, back)).filter(Boolean); for (const s of [1, -1]) tube(g, l.map(p => V(p.x, p.y, p.z * s)), r, mat, l.length * 2, 5, 0.3); };
  const flip = (p, s) => V(p.x, p.y, p.z * s), seam = '#7a4a22', o = mats.orange;
  line('side', SWEEP, 0.021, o, 0.006);
  line('side', [[.70, .80], [.73, .60], [.66, .40], [.52, .21]], 0.005, seam); line('side', [[-.48, .80], [-.45, .62], [-.31, .42], [-.08, .24]], 0.005, seam);
  line('side', [[-.24, .69], [-.38, .69]], 0.013, o, 0.018);
  line('top', [[1.12, .55], [1.5, .53], [1.85, .44], [2.05, .33]], 0.005, seam);
  line('side', circle(FX, WF, WF + .06, 24).slice(1, 12), 0.012, o, 0.002); line('side', circle(RX, WR, WR + .06, 24).slice(1, 12), 0.012, mats.carbon, 0.002);
  // horseshoe: a raised frame round a dark mesh
  const hs = shoe.map(([z, y]) => on('front', z, y, 0.022)); tube(g, [...hs.slice(1).reverse().map(p => flip(p, -1)), ...hs], 0.02, C.gloss, 40, 6);
  for (let i = 0; i < 9; i++) { const y = .20 + i * .052, w = y < .5 ? .155 : .155 * Math.sqrt(Math.max(0, 1 - ((y - .5) / .2) ** 2)); const a = on('front', w, y, .006), m = on('front', 0, y, .006); if (a && m) tube(g, [flip(a, -1), m, a], 0.0045, '#4a515a', 4, 4); }
  for (let i = 0; i < 4; i++) line('front', [[.28, .225 + i * .034], [.45, .225 + i * .04], [.64, .232 + i * .042]], 0.0045, '#3d434b', 0.004);
  line('front', [[.25, .365], [.45, .405], [.66, .445], [.82, .435]], 0.017, C.gloss, 0.008);
  // four square lamps a side under an orange brow
  const LED = M('#ffffff', { emissive: '#eaf5ff', emissiveIntensity: 0.9, roughness: 0.2 });
  for (let i = 0; i < 4; i++) { const h = hit(base, 'front', .505 + i * .083, .522 + i * .0085); for (const s of [1, -1]) { const m = mesh(g, new THREE.TorusGeometry(0.024, 0.0075, 4, 8), LED), n = V(h.n.x, h.n.y * .3, h.n.z * s); m.position.copy(flip(h.p, s)).addScaledVector(n, .012); m.lookAt(m.position.clone().add(n)); } }
  line('front', [[.40, .528], [.55, .56], [.70, .592], [.80, .592]], 0.011, o, 0.008);
  // roof spine, louvres, engine covers
  const sp = []; for (let x = .12; x > -2.1; x -= .16) sp.push(on('top', x, 0.001, 0.008)); tube(g, sp, 0.016, mats.carbon, 30, 5);
  line('top', [[.1, .36], [-.4, .35], [-.95, .43], [-1.6, .46], [-2.1, .42]], 0.007, C.gloss, 0.002);
  for (const s of [1, -1]) { box(g, .34, .05, .16, C.silver, -1.32, 1.04, s * .26).rotation.z = 0.24; for (let i = 0; i < 5; i++) { const p = on('top', -1.73 - i * .055, .27, .006); box(g, .02, .014, .32, C.gloss, p.x, p.y, s * .27); } }
  // tail: one red line across, twin pipe, fins
  const RED = M('#d0281e', { emissive: '#ff2a1a', emissiveIntensity: 0.55, roughness: 0.4 });
  const tl = [0, .2, .45, .7, .86].map(z => on('front', z, .665 + z * z * .05, 0.012, true)); tube(g, [...tl.slice(1).reverse().map(p => flip(p, -1)), ...tl], 0.017, RED, 24, 5);
  for (let i = 0; i < 6; i++) line('front', [[0, .40 + i * .038], [.4, .40 + i * .038], [.78, .41 + i * .038]], 0.004, '#3d434b', 0.004, true);
  for (const s of [1, -1]) { box(g, .16, .10, .19, C.silver, -2.25, .335, s * .105); box(g, .165, .072, .155, C.black, -2.255, .335, s * .105); for (const z of [.34, .54, .74]) box(g, .36, .17, .022, C.gloss, -2.06, .20, s * z).rotation.z = -0.25; }
  box(g, .5, .03, 1.6, C.gloss, -1.98, .20, 0).rotation.z = -0.25;
  // splitter, skirts
  const S = new THREE.Shape(); [[1.75, 1.0], [1.95, .97], [2.12, .72], [2.30, .28], [2.33, 0]].forEach(([x, z], i) => i ? S.lineTo(x, z) : S.moveTo(x, z)); [[2.30, -.28], [2.12, -.72], [1.95, -.97], [1.75, -1.0]].forEach(p => S.lineTo(...p));
  mesh(g, new THREE.ExtrudeGeometry(S, { depth: .03, bevelEnabled: false }).rotateX(Math.PI / 2), C.gloss, 0, .125, 0);
  for (const s of [1, -1]) { box(g, 1.86, .035, .13, C.gloss, .05, .115, s * .95); for (const z of [.16, .30]) box(g, .16, .09, .014, C.gloss, 2.24, .15, s * z); box(g, .22, .05, .02, C.gloss, .9, .16, s * 1.01); }
  // wing: a shallow arch on two leaning struts, tips turned down
  { const pr = [[.17, -.01], [.05, .022], [-.13, .05], [-.17, .072], [-.14, .035], [.05, .0]], zs = [-1.0, -.93, -.6, -.2, .2, .6, .93, 1.0], dy = z => 1.33 - .055 * z * z - (Math.abs(z) > .95 ? .13 : 0), l = [];
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < pr.length; k++) { const q = (z, [a, b]) => V(-2.0 - .06 * z * z + a, dy(z) + b, z), n = pr[(k + 1) % pr.length], A = q(zs[i], pr[k]), B = q(zs[i + 1], pr[k]), D = q(zs[i + 1], n), E = q(zs[i], n); for (const p of [A, B, D, A, D, E]) l.push(p.x, p.y, p.z); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(g, q, mats.carbon);
    for (const s of [1, -1]) { box(g, .36, .17, .02, mats.carbon, -2.06, 1.22, s * 1.0); const a = V(-1.72, .93, s * .56), b = V(-1.98, 1.30, s * .5), m = box(g, .2, a.distanceTo(b), .035, mats.gloss, (a.x + b.x) / 2, (a.y + b.y) / 2, s * .53); m.rotation.z = Math.atan2(a.x - b.x, b.y - a.y); m.rotation.x = -s * .12; } }
  // mirrors
  for (const s of [1, -1]) { const a = on('side', .62, .81, 0), p = V(.60, .93, s * 1.07); const c = mesh(g, new THREE.IcosahedronGeometry(.1, 1).scale(.85, .62, 1.15), mats.gloss); c.position.copy(p); const u = mesh(g, new THREE.IcosahedronGeometry(.095, 1).scale(.85, .3, 1.1), o); u.position.copy(p).add(V(0, -.045, 0)); tube(g, [flip(a, s), p.clone().add(V(0, -.05, -s * .04))], .02, o, 1, 5); }
  for (const z of [.02, -.42]) { const l = [[.95, z + .02], [.80, z + .22], [.72, z + .40]].map(([x, q]) => { const p = on('top', x, Math.abs(q), .016); return V(p.x, p.y, q); }); tube(g, l, .009, C.black, 6, 4); }
  // cabin and underbody
  box(g, 1.9, .06, 1.7, C.black, .05, .16, 0); box(g, 4.1, .05, 1.16, C.black, 0, .17, 0); box(g, .05, .85, 1.1, C.black, -.72, .6, 0);
  for (const a of [[FX, WF], [RX, WR]]) for (const s of [1, -1]) { const r = a[1] + .05, W = new THREE.Shape(); W.absarc(0, 0, r, 0, Math.PI); W.lineTo(-r, 0); mesh(g, new THREE.ExtrudeGeometry(W, { depth: .03, bevelEnabled: false, curveSegments: 10 }), C.black, a[0], a[1], s * .62 - .015); for (let i = 0; i < 9; i++) { const u = (i + .5) / 9 * Math.PI; box(g, r * .37, .015, .25, C.black, a[0] + Math.cos(u) * (r + .012), a[1] + Math.sin(u) * (r + .012), s * .735).rotation.z = u + Math.PI / 2; } }
  box(g, .34, .16, 1.42, C.gloss, .68, .75, 0); box(g, .03, .035, 1.36, o, .50, .80, 0);
  { const w = mesh(g, new THREE.TorusGeometry(.14, .018, 5, 12).rotateY(Math.PI / 2), C.black, .38, .82, -.36); w.rotation.z = .35; tube(g, [[.6, .76, -.36], [.38, .82, -.36]], .02, C.black, 1, 5); }
  for (const s of [1, -1]) { const e = makeSeat('#33373d', .46); e.scale.set(1, .86, 1); e.position.set(-.12, .15, s * .36); g.add(e); for (const z of [-.13, .13]) { const b = box(g, .02, .46, .035, o, -.265, .60, s * .36 + z); b.rotation.z = .2; } }
  bake(g);
  const wheels = [];
  for (const [x, r, w] of [[FX, WF, .27], [RX, WR, .34]]) for (const s of [1, -1]) { const b = makeBrake(1); b.scale.setScalar(r * .58 / .225); b.position.set(x, r, s * (.985 - w / 2)); car.add(b); const k = makeWheel(r, w, 2); k.position.set(x, r, s * (.995 - w / 2)); car.add(k); wheels.push(k); }
  car.userData = { wheels }; return car;
}
