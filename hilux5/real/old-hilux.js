// The 1988 Top Gear Hilux, after "Top gear Original hilux.png": single cab, bull bar, cream steel wheels, worn red paint.
import * as THREE from 'three';
import { V, mesh } from './kit.js';
import { Shell, smax, ss, pchip, round } from './solid.js';
import { makeMats, textMat, plateMat, lensMat } from './look.js';
import { box, rbox, tube, cyl, block, seat, cockpit, chassis, bed, finish } from './parts.js';
const FX = 1.30, RX = -1.30, r = .385;
const W = pchip([[.48, .745], [.56, .768], [.68, .786], [.84, .797], [.895, .800], [.925, .792], [1.0, .786], [1.08, .776], [1.16, .755]]);
const B = pchip([[-2.5, 1.160], [-.66, 1.160], [.45, 1.160], [.62, 1.166], [.82, 1.196], [1.1, 1.190], [1.55, 1.145], [1.85, 1.100], [2.02, 1.070]]);
const arch = (x, y, c) => Math.hypot(x - c, y - .42);
function body(x, y, z) {
  z = Math.abs(z); const lip = c => .052 * ss(.615, .50, arch(x, y, c)) * ss(1.02, .86, y);
  const w = W(y) - .03 * ss(1.6, 2.05, x) + lip(FX) + lip(RX) + .010 * ss(1.02, .96, y) * ss(.86, .92, y) * 0;
  const nose = 2.005 - .035 * z * z - .05 * ss(.60, .80, z) + .03 * (y - .9) - .12 * ss(.78, .60, y) * .3;
  const bon = x > .5 ? (-.016 * z * z - .05 * z ** 6) * ss(.50, 1.0, x) + .012 * ss(.56, .50, z) * ss(.8, 1.0, x) : 0;
  return smax(smax(z - w, y - (B(x) + bon), .05), smax(x - nose, -2.385 + .03 * z ** 6 - x, .01), .035);
}
const Rf = pchip([[-.65, 1.655], [-.35, 1.700], [-.05, 1.708], [.18, 1.692], [.4, 1.64]]), Sd = pchip([[1.10, .748], [1.20, .742], [1.35, .712], [1.50, .668], [1.62, .628], [1.72, .590]]);
function cab(x, y, z) {
  z = Math.abs(z); const a = z * z; const ws = x - (.915 - (y - 1.18) * (1.30 + .16 * (y - 1.18)) - .13 * a - .10 * a * a), side = z - (Sd(y) - .02 * ss(.3, .9, x));
  return smax(smax(smax(ws, y - (Rf(x) - .035 * a - .03 * a * a), .09), side, .06), -.635 + (y - 1.15) * .13 + .03 * a - x, .06);
}
export function buildOldHilux({ red = '#a8090b', bullBar = true, bar = true, plate = 'E473 CJN' } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(), M = makeMats({ red, old: true }); car.add(g); const any = () => true;
  const S = new Shell(body); S.patch('side', [-2.43, 2.03], [.50, 1.17], .013, [0, 1], .25); S.patch('top', [-2.43, 2.03], [0, .84], .014, [.8, 1.4], .25); S.patch('front', [0, .80], [.56, 1.10], .016, [1.6, 2.2], .05); S.patch('rear', [0, .80], [.52, 1.165], .03, [2, 2.6], .3);
  for (const t of ['side', 'top']) S.cut(t, t === 'side' ? [[.56, 1.10], [.86, 1.10], [.86, 1.3], [.56, 1.3]] : [[.56, .66], [.86, .66], [.86, .9], [.56, .9]], null, k => k.p.every(p => p.y > 1.09 && p.z > .65)); S.patch('side', [.55, .87], [1.07, 1.22], .003, [0, 1], .1); S.patch('top', [.55, .87], [.655, .80], .003, [.8, 1.4], .1);      // door corner under the pillar
  S.patch('top', [1.84, 2.02], [0, .80], .005, [.8, 1.4], .1); S.patch('front', [0, .80], [1.02, 1.10], .005, [1.6, 2.2], .02);      // fine skin over the tight front edge
  S.cut('top', [[.66, -.1], [.66, .715], [-.60, .715], [-.60, -.1]], null); S.cut('top', [[-.71, -.1], [-.71, .705], [-2.6, .705], [-2.6, -.1]], null, any); S.cut('rear', [[-.1, .66], [.665, .66], [.665, 1.4], [-.1, 1.4]], null);
  const ring = c => Array.from({ length: 27 }, (_, i) => { const a = (9 + i * 162 / 26) * Math.PI / 180; return [c + Math.cos(a) * .47, .42 + Math.sin(a) * .455]; }), aF = ring(FX), aR = ring(RX), low = t => t.p[0].y < 1 && t.p[0].z > .3;
  S.cut('side', [...aF, [FX - .47, .2], [FX + .47, .2]], null, low); S.cut('side', [...aR, [RX - .47, .2], [RX + .47, .2]], null, low);
  // face
  const nose = t => t.p[0].x > 1.9 && t.n[0].x > .5;
  S.cut('front', [[-.1, .752], [-.1, 1.026], [.80, 1.026], [.80, .752]], 'black', nose);
  S.emboss('front', [[-.1, .775], [-.1, 1.008], [.447, 1.008], [.447, .775]], 'black', -.05, .004, { ok: nose, wall: 'black', dir: V(1, 0, 0) });
  S.emboss('front', round([[.480, .778], [.480, 1.004], [.742, 1.004], [.742, .778]], .012), 'black', -.05, .006, { ok: nose, wall: 'black', dir: V(1, 0, 0) });
  S.cut('side', [[2.1, .752], [2.1, 1.026], [1.872, 1.026], [1.885, .752]], 'black', t => t.p[0].x > 1.85 && t.n[0].z > .3);
  // swage line, shut lines
  S.line(); S.T = S.T.filter(t => t.mat !== 'inner' || !t.p.some(p => p.x > 1.82));      // no lining round the nose, it would poke out
  S.groove('side', [[-.64, 1.2], [-.64, .5]], { w: .010, lip: .008, depth: .012 });
  S.groove('side', [[.735, 1.142], [.745, .95], [.735, .68], [.66, .585], [.55, .575], [-.44, .575], [-.52, .62], [-.545, .72], [-.545, 1.2]], { w: .0045, lip: .006 });
  S.groove('top', [[1.93, .722], [1.5, .735], [.80, .742], [.72, .742]], { w: .004, r: .2 });
  S.build(g, M);
  const prof = [[0, -.045], [0, .004], [.10, .009], [.4, .006], [1, -.004]]; for (const [a, c] of [[aF, FX], [aR, RX]]) S.flare(g, a, a.map(([x, y]) => [c + (x - c) * 1.07, .42 + (y - .42) * 1.07]), M.red, prof, M.black);
  // face: one grey frame across grille and lamps, following the curve of the nose
  const nx = z => 2.005 - .035 * z * z - .05 * ss(.60, .80, Math.abs(z));
  const strip = (m, z0, z1, y0, y1, out, deep) => { const n = Math.max(1, Math.round(Math.abs(z1 - z0) / .03)), P = []; const q4 = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, c = .003, f = (z, y, o) => [nx(z) + .03 * (y - .9) + o, y, z]; const R = [[y0, -deep], [y0, out - c], [y0 + c, out], [y1 - c, out], [y1, out - c], [y1, -deep]]; for (let k = 0; k < 5; k++) q4(f(a, ...R[k]), f(a, ...R[k + 1]), f(b, ...R[k + 1]), f(b, ...R[k])); if (!i) q4(f(a, y0, -deep), f(a, y1, -deep), f(a, y1, out), f(a, y0, out)); if (i === n - 1) q4(f(b, y0, out), f(b, y1, out), f(b, y1, -deep), f(b, y0, -deep)); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.computeVertexNormals(); return mesh(g, G, m); };
  strip(M.grey, -.762, .762, 1.004, 1.024, .010, .03); strip(M.grey, -.762, .762, .756, .778, .012, .03); strip(M.grey, -.445, .445, .884, .898, .002, .018); strip(M.grey, -.014, .014, .776, 1.006, .004, .02);
  for (let i = 0; i < 10; i++) strip(M.trim, -.447, .447, .786 + i * .0225, .793 + i * .0225, -.028, .045);
  const ty = new THREE.Mesh(new THREE.PlaneGeometry(.235, .040).rotateY(Math.PI / 2), textMat('TOYOTA', '900 120px Arial', { color: '#d5d8da', roughness: .35, metalness: .6 }, { sx: 1.1, sp: '18px', h: 170 })); ty.position.set(nx(.3) - .006, .952, -.300); ty.userData = { keep: true, badge: true }; g.add(ty);
  const rr = (u, v, w, h) => { const k = .84, a = Math.max(0, Math.abs(u) - k), b = Math.max(0, Math.abs(v) - k), d = Math.hypot(a, b) || 1, lim = Math.max(a, b) / d; return [Math.sign(u) * (Math.min(Math.abs(u), k) + a * lim) * w, Math.sign(v) * (Math.min(Math.abs(v), k) + b * lim) * h]; };   // rounded rectangle
  const sheet = (m, cz, cy, w, h, X, keep) => { const n = 28, G = new THREE.PlaneGeometry(1, 1, n, n), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const u = -p.getX(i) * 2, v = p.getY(i) * 2, [a, b] = rr(u, v, w, h); p.setXYZ(i, X(u, v), cy + b, cz + a); } G.computeVertexNormals(); const o = mesh(g, G, m); if (keep) o.userData.keep = true; return o; };
  const L = lensMat();
  for (const q of [1, -1]) {
    strip(M.grey, q * .446, q * .480, .776, 1.006, .010, .03); strip(M.grey, q * .742, q * .762, .776, 1.006, .010, .03);
    const cz = q * .611, cy = .891, x0 = 1.990;
    { const ring = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)), [z, y] = rr(c * k, s * k, .116, .098); ring.push(V(x0 - .004, cy + y, cz + z)); } const N = ring.length, P = [], I = []; for (let i = 0; i <= N; i++) { const p = ring[i % N], dy = p.y - cy, dz = p.z - cz; for (const [f, x] of [[1.05, -.030], [1.045, .002], [1.0, .007], [.95, .003], [.93, -.012]]) P.push(p.x + x, cy + dy * f, cz + dz * f); } for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; I.push(a, a + 1, b, b, a + 1, b + 1); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.setIndex(I); G.computeVertexNormals(); mesh(g, G, M.chrome); }
    sheet(M.bowl, cz, cy, .110, .092, (u, v) => x0 - .052 + .042 * Math.min(1, (u * u + v * v) * .62));                         // reflector bowl
    mesh(g, new THREE.SphereGeometry(.013, 20, 14).scale(1.2, 1, 1), M.lamp, x0 - .040, cy, cz);
    sheet(L, cz, cy, .110, .092, (u, v) => x0 + .004 - .008 * (u * u + v * v) * .5, true);                                     // moulded glass
    { const P = [], I = [], U = [], n = 9, m = 8, rows = []; for (let j = 0; j <= m; j++) { const y = .768 + j / m * .252; for (let i = 0; i <= n; i++) { const p = S.at('side', 1.968 - i / n * .082, y); P.push(p.x, p.y, q * (p.z + .004)); U.push(i / n, j / m); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; q > 0 ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); mesh(g, G, M.side); }      // clear corner lamp
  }
  // cab
  const C = new Shell(cab, { top: .5 }); C.patch('side', [-.68, .95], [1.11, 1.68], .008, [0, .9], .25); C.patch('front', [0, .76], [1.12, 1.70], .008, [-.2, 1.1], .22); C.patch('top', [-.68, .6], [0, .66], .014, [1.4, 1.8], .3); C.patch('rear', [0, .76], [1.12, 1.70], .014, [.3, .8], .25);
  const mn = (t, k) => Math.min(...t.n.map(n => n[k])), fr = t => mn(t, 'x') > .08, sd = t => mn(t, 'z') > .2;
  C.emboss('front', round([[-.1, 1.185], [.700, 1.185], [.655, 1.35], [.605, 1.52], [.565, 1.632], [-.1, 1.650]], .035), 'black', -.005, .006, { ok: fr }); C.cut('front', round([[-.1, 1.212], [.668, 1.212], [.624, 1.35], [.574, 1.52], [.540, 1.608], [-.1, 1.626]], .035), 'glass', t => fr(t) && t.mat === 'black');
  C.emboss('side', round([[.645, 1.190], [.245, 1.585], [.15, 1.628], [-.40, 1.632], [-.462, 1.60], [-.49, 1.190]], .035), 'black', -.006, .006, { ok: sd }); C.cut('side', round([[.50, 1.212], [.40, 1.405], [.225, 1.570], [.14, 1.606], [-.39, 1.609], [-.435, 1.58], [-.462, 1.212]], .03), 'glass', t => sd(t) && t.mat === 'black'); C.cut('side', [[.435, 1.20], [.435, 1.40], [.418, 1.415], [.418, 1.20]], 'black', t => sd(t) && t.mat === 'glass');
  C.emboss('rear', round([[-.1, 1.225], [.61, 1.225], [.55, 1.60], [-.1, 1.61]], .04), 'black', -.005, .006); C.cut('rear', round([[-.1, 1.25], [.58, 1.25], [.525, 1.578], [-.1, 1.588]], .04), 'glass', t => t.mat === 'black' && t.n[0].x < -.3);
  C.line(.016, 'head'); C.T = C.T.filter(t => t.mat !== 'head' || !t.p.some(p => p.y < 1.19)); C.groove('side', [[-.545, 1.14], [-.515, 1.62], [-.43, 1.660], [.15, 1.656]], { w: .004, r: .06 }); C.build(g, M);
  const d = S.decal(g, 'side', [-1.99, -1.66], [.965, 1.05], textMat('4x4', 'italic 900 210px Arial', { color: '#1b1211', roughness: .6 }, { w: 640, h: 200 }), .003, 1, 8, 2); d.userData.badge = true; const d2 = S.decal(g, 'side', [-1.99, -1.66], [.965, 1.05], d.material, .003, -1, 8, 2); d2.userData.badge = true;
  for (const q of [1, -1]) {
    // side rubbing strip, white pinstripe, repeater
    rbox(g, 1.20, .050, .014, .005, M.trim, .10, .80, q * (S.at('side', .1, .80).z + .002)); { const w = []; for (let x = .72; x >= -2.3; x -= .1) { if (Math.abs(x - RX) < .5) continue; w.push(x); } for (const x of w) { const p = S.at('side', x, .918); box(g, .104, .009, .002, M.white, x - .05, .921, q * (p.z + .001)); } }
    rbox(g, .05, .03, .012, .005, M.amber, .86, 1.065, q * .785);
    // handle, mirror on its arm
    rbox(g, .17, .048, .012, .006, M.black, -.40, 1.045, q * .782); rbox(g, .125, .020, .018, .006, M.trim, -.395, 1.052, q * .790);
    const mz = q * .93; tube(g, [V(.60, 1.07, q * .775), V(.63, 1.09, q * .86), V(.615, 1.18, mz), V(.60, 1.24, mz)], .013, M.black, 20); rbox(g, .065, .155, .205, .03, M.trim, .59, 1.295, mz).rotation.y = q * .1; rbox(g, .004, .125, .172, .002, M.mirror, .5565, 1.295, mz).rotation.y = q * .1;
    // tail lamps, flaps, load rail with hooks
    rbox(g, .03, .32, .10, .01, M.trim, -2.388, .88, q * .725); rbox(g, .035, .125, .08, .01, M.tail, -2.395, .955, q * .725); rbox(g, .035, .08, .08, .01, M.amber, -2.395, .848, q * .725); rbox(g, .035, .06, .08, .01, M.white, -2.395, .772, q * .725);
    for (const x of [FX - .49, RX - .49]) { const f = rbox(g, .014, .34, .25, .005, M.black, x, .39, q * .72); f.rotation.z = -.06; }
    tube(g, [V(-.74, 1.205, q * .735), V(-2.33, 1.205, q * .735)], .0095, M.steel, 2); for (let i = 0; i < 8; i++) cyl(g, .007, .05, M.steel, -.80 - i * .214, 1.182, q * .735, 'y', 8);
    box(g, .05, .48, .035, M.red, -2.35, .905, q * .688);
    // bumper and ends
    rbox(g, .012, .052, .155, .006, M.amber, 2.128, .655, q * .565); rbox(g, .008, .07, .175, .006, M.black, 2.124, .655, q * .565);
    block(g, [[-2.36, .40], [-2.50, .43], [-2.50, .74], [-2.44, .79], [-2.24, .79], [-2.24, .74], [-2.36, .70]].map(([x, z]) => [x, -z * q]), .13, M.trim, 0, .53, 0, 'y', .012);
  }
  block(g, round([[1.90, .572], [2.095, .565], [2.122, .59], [2.124, .72], [2.10, .742], [1.90, .742]], .02), 1.62, M.trim, 0, 0, 0, 'z', .012);
  block(g, round([[1.82, .415], [2.02, .425], [2.065, .49], [2.07, .572], [1.82, .572]], .03), 1.50, M.red, 0, 0, 0, 'z', .02);
  if (plate) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.52, .111).rotateY(Math.PI / 2), plateMat(plate, '#eceae2', '#17181a', '900 165px Arial', .98)); p.position.set(2.180, .668, .09); p.userData = { keep: true, badge: true }; g.add(p); rbox(g, .03, .115, .524, .003, M.trim, 2.162, .668, .09); }
  if (bullBar) {
    const X = 2.225, T = (p, r = .0175, m = M.bar, n = 0) => tube(g, p, r, m, n, 12, .35);
    for (const q of [1, -1]) {                                                            // upper loop round the lamp, smaller lower loop round the bumper
      T([[X, 1.036, 0], [X, 1.036, .60], [X - .004, 1.034, .74], [X - .018, 1.018, .815], [X - .030, .97, .845], [X - .032, .86, .848], [X - .028, .80, .835], [X - .014, .772, .795], [X - .002, .766, .70], [X, .766, .42]].map(([x, y, z]) => V(x, y, z * q)), .0175, M.bar, 70);
      T([[X, .766, .735], [X + .002, .70, .742], [X + .002, .61, .738], [X, .570, .715], [X, .553, .66], [X, .550, .42]].map(([x, y, z]) => V(x, y, z * q)), .0165, M.bar, 36);
      block(g, round([[-.050, .44], [-.006, .44], [.030, .56], [.034, .66], [.034, 1.02], [.018, 1.082], [-.012, 1.082], [.006, 1.02], [.006, .66], [0, .58]], .012), .040, M.bar, X + .002, 0, q * .395, 'z', .005);
      rbox(g, .006, .28, .0415, .002, M.rusty, X + .0345, .755, q * .395); rbox(g, .30, .06, .030, .008, M.rusty, 2.06, .475, q * .395); cyl(g, .024, .05, M.rusty, X - .01, .46, q * .395, 'z', 16);
      rbox(g, .012, .13, .05, .004, M.rusty, X - .03, .700, q * .785); 
    }
    rbox(g, .012, .036, .76, .004, M.rusty, X + .004, .772, 0); const hoop = [[X, 1.03, -.49], [X - .005, 1.11, -.485], [X - .03, 1.165, -.43], [X - .04, 1.178, -.34], [X - .04, 1.180, 0], [X - .04, 1.178, .34], [X - .03, 1.165, .43], [X - .005, 1.11, .485], [X, 1.03, .49]]; T(hoop.map(p => V(...p)), .0205, M.bar, 60);
  }
  for (const q of [1, -1]) box(g, .012, .48, .02, M.gap, -2.372, .91, q * .668); rbox(g, .10, .10, .9, .02, M.trim, -2.40, .52, 0); box(g, .16, .05, .06, M.frame, -2.47, .48, 0);
  if (plate) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.52, .111).rotateY(-Math.PI / 2), plateMat(plate, '#eceae2', '#17181a', '900 165px Arial', .98)); p.position.set(-2.456, .53, 0); p.userData = { keep: true, badge: true }; g.add(p); }
  for (const z of [-.42, .10]) { const w = []; for (let f = 0; f <= 1.001; f += .125) { const u = z + f * .46, p = C.at('front', Math.abs(u), 1.222 + f * .035, .014, 1.1, -.2); if (p) w.push(V(p.x, p.y, u)); } tube(g, w, .007, M.black, 20, 6); const a = w[4]; tube(g, [V(a.x + .10, 1.205, a.z - .2), a], .007, M.black, 4, 6); }
  if (bar) { tube(g, [V(-.80, .76, -.62), V(-.80, 1.50, -.60), V(-.80, 1.66, -.52), V(-.80, 1.735, -.34), V(-.80, 1.745, 0), V(-.80, 1.735, .34), V(-.80, 1.66, .52), V(-.80, 1.50, .60), V(-.80, .76, .62)], .034, M.bar, 60, 14, .5); for (const q of [1, -1]) tube(g, [V(-.80, 1.62, q * .55), V(-1.50, .80, q * .60)], .027, M.bar, 4, 12); }
  box(g, 1.3, .05, 1.46, M.black, 0, .60, 0); box(g, .04, .50, 1.38, M.black, -.58, .90, 0); box(g, .04, .50, 1.38, M.black, .66, .88, 0); cockpit(g, .55, 1.155, .66, M, true); seat(g, -.16, .82, 0, 1.24, M); for (const q of [1, -1]) box(g, 1.2, .50, .03, M.dash, .05, .87, q * .705); rbox(g, .02, .06, .20, .01, M.black, .30, 1.56, 0);
  box(g, 1.1, .02, 1.3, M.black, 1.35, .96, 0); box(g, .02, .4, 1.2, M.black, 1.86, .80, 0);
  chassis(g, { x0: 1.85, x1: -2.3, fy: .54, fz: .40, fx: FX, rx: RX, r, track: .69, tank: -.35 }, M);
  const gate = bed(g, { x0: -.72, x1: -2.36, y0: .72, y1: 1.145, w: .695, rx: RX, ar: .42, ay: -.12, gy0: .665, mat: M.inner, gate: t => {
    rbox(t, .045, .49, 1.325, .01, M.red, 0, .245, 0); const f = (y0, y1, z0, z1) => rbox(t, .024, y1 - y0, z1 - z0, .008, M.red, -.030, (y0 + y1) / 2, (z0 + z1) / 2); f(.38, .49, -.66, .66); f(0, .09, -.66, .66); f(.08, .39, -.66, -.55); f(.08, .39, .55, .66); rbox(t, .02, .05, .18, .008, M.black, -.043, .43, 0); rbox(t, .02, .02, .12, .006, M.trim, -.053, .435, 0); box(t, .012, .4, 1.24, M.inner, .027, .26, 0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.80, .13).rotateY(-Math.PI / 2), textMat('TOYOTA', '900 130px Arial', { color: '#e6e2da', roughness: .6 }, { sx: 1.1, sp: '50px', h: 166 })); m.position.set(-.0235, .235, 0); m.userData = { keep: true, badge: true }; t.add(m);
  } }, M);
  return finish(car, g, { fx: FX, rx: RX, r, ww: .225, track: .745, old: true, bed: { x0: -.74, x1: -2.33, y: .745, w: .68 }, seat: V(-.12, .90, -.33) }, gate, M);
}
