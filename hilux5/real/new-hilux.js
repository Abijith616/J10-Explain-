// 2026 Hilux double cab. The face, wings, arches and mirrors are traced from "Real hilux 2026.png" (see photo.js, front.js).
import * as THREE from 'three';
import { V, lerp, mesh, bake } from './kit.js';
import { Shell, smax, ss, pchip, round } from './solid.js';
import { makeMats, textMat } from './look.js';
import { box, rbox, tube, cyl, block, seat, cockpit, bed, finish } from './parts.js';
import { LIFT } from './photo.js';
import { lampOut, buildFront, nose, lip, bow } from './front.js';
import { wheel26 } from './wheel26.js';
const FX = 1.5425, RX = -1.5425, r = .388, UP = P => P.map(([x, y, q]) => [x, y - LIFT, q]);
const W = pchip([[.40, .80], [.48, .845], [.56, .872], [.64, .876], [.76, .880], [.90, .892], [1.02, .900], [1.10, .901], [1.17, .893], [1.25, .875], [1.34, .845]]);
const B = pchip([[-2.9, 1.335], [-1.1, 1.328], [-.9, 1.30], [.75, 1.265], [1.0, 1.330], [1.3, 1.316], [1.7, 1.284], [2.1, 1.243], [2.35, 1.203], [2.60, 1.150]]);
const Wd = pchip([[.90, .892], [1.02, .898], [1.09, .889], [1.15, .866], [1.20, .838], [1.25, .803], [1.30, .762], [1.36, .72]]);          // door skin leaning in to the windows
const GX = -1.060, GW = .008;                                              // the gap between cab and bed: two separate bodies, 16 mm apart
const arch = (x, y, c) => Math.hypot((x - c) * .92, y - .42);
function body(x, y, z) {
  z = Math.abs(z);
  const dr = x > GX ? ss(1.70, .95, x) : 0; let w = lerp(lerp(W(y), Wd(y), y > .9 ? dr : 0), Math.max(W(y), .888), ss(1.66, 1.9, x)) - .075 * ss(1.75, 2.55, x) ** 1.3 - .03 * ss(-2.2, -2.75, x);
  w += .020 * (ss(.84, .52, arch(x, y, FX)) + ss(.82, .50, arch(x, y, RX)));
  const ny = nose(z) + bow(z) + .004 - .45 * Math.max(0, y - lip(z));
  const e = z - (.60 + (x - 2.4) * -.10), bon = x > .9 ? (.020 * ss(.06, -.06, e) * ss(2.5, 2.15, x) - .050 * z * z - .02 * z ** 6) * ss(.9, 1.15, x) : 0;
  const f = smax(smax(z - w, y - (lerp(B(x), 1.42, x > GX ? ss(1.06, .94, x) : 0) + bon), .075), smax(x - ny, -2.685 + .05 * z ** 4 - x, .01), .085);
  return x > GX ? smax(f, -1.045 + (y - 1.3) * .24 + .05 * z * z - x, .06) : f;                  // the cab's rear corner, same as the roof above it
}
// cab: windscreen from both pillars in the photo, side from the door features in the photo and the side view
const Rf = pchip([[-1.1, 1.765], [-.6, 1.803], [-.15, 1.814], [.25, 1.802], [.5, 1.780], [.7, 1.748], [.85, 1.715]]), Sd = pchip([[1.15, .812], [1.20, .797], [1.305, .757], [1.345, .742], [1.45, .712], [1.50, .700], [1.585, .668], [1.635, .645], [1.685, .622], [1.727, .604], [1.80, .570]]);
const Ws = pchip([[1.15, 1.525], [1.20, 1.455], [1.28, 1.345], [1.354, 1.242], [1.423, 1.150], [1.503, 1.038], [1.593, .904], [1.672, .774], [1.71, .706], [1.78, .570], [1.85, .43]]);
function cab(x, y, z) {
  z = Math.abs(z); const a = z * z, ws = (x - Ws(y) + .12 * a) * .6, side = z - (Sd(y) + .020 * ss(.3, .9, x) - .012 * ss(-.4, -1.05, x));
  const top = y - (Rf(x) - .035 * a - .03 * a * a), back = -1.045 + (y - 1.3) * .24 + .05 * a - x;
  return smax(smax(smax(ws, top, .05), side, .045), back, .06);
}
export function buildNewHilux({ red = '#b4030a', sportsBar = true } = {}) {
  const car = new THREE.Group(), g = new THREE.Group(), M = makeMats({ red }); car.add(g); g.position.y = LIFT; M.red.userData.weather.x = .04;
  const S = new Shell(body, { diag: 1 }); S.patch('diag', [-1.75, -.55], [1.0, 1.34], .012, [1.2, 2.7], .2); for (const [a, b, st] of [[-2.74, GX - GW, .016], [GX + GW, -.90, .007], [-.90, 2.58, .016]]) S.patch('side', [a, b], [.42, 1.345], st, [0, 1.1], .25); for (const [a, b] of [[-2.74, GX - GW], [GX + GW, 2.60]]) { S.patch('top', [a, b], [0, .90], .014, [.9, 1.5], .25); } S.patch('front', [0, .90], [1.06, 1.34], .014, [1.5, 2.8], .05); S.patch('top', [2.20, 2.56], [.36, .80], .005, [.9, 1.5], .1); S.patch('front', [.36, .80], [1.10, 1.30], .005, [1.5, 2.8], .05); S.patch('rear', [.55, .90], [.84, 1.31], .008, [.5, -GX - GW], .12); S.patch('rear', [0, .88], [.50, 1.33], .03, [2.3, 2.9], .30);
  const any = () => true; buildFront(g, M, S);
  // everything ahead of the bumper seam and under the bonnet edge belongs to front.js
  const seam = [[2.105, lip(.847) + .002], [2.022, 1.247 - LIFT], [2.010, 1.20 - LIFT], [2.030, 1.150 - LIFT], [1.93, 1.075 - LIFT], [1.825, 1.005 - LIFT], [1.825, .3]]; S.cut('front', [[-.1, .3], [-.1, lip(0)], [.5, lip(.5)], [.847, lip(.847)], [1.2, lip(1.2)], [1.2, .3]], null, t => t.p[0].x > 2.1); S.cut('side', [...seam.slice(3), [3, .3], [3, 1.150 - LIFT]], null, any); S.cut('photo', lampOut, null, t => t.p[0].x > 1.9 && t.p[0].z > .4);
  S.cut('side', [[-1.04, 1.30], [1.02, 1.30], [1.02, 1.5], [-1.04, 1.5]], null, any);
  S.cut('top', [[1.24, -.1], [1.20, .70], [.90, .76], [-1.0, .78], [-1.0, -.1]], null); S.cut('top', [[-1.09, -.1], [-1.09, .785], [-2.9, .785], [-2.9, -.1]], null, any); S.cut('rear', [[-.1, .77], [.725, .77], [.725, 1.5], [-.1, 1.5]], null);
  // arches, traced
  const aF = round(UP([[2.10, .505], [2.02, .680], [1.895, .865], [1.79, .948], [1.38, .948], [1.245, .865], [1.145, .690], [1.11, .52]]), .10, 8, true), oF = round(UP([[2.235, .530], [2.108, .700], [1.958, .884], [1.81, 1.068], [1.35, 1.068], [1.155, .925], [1.065, .745], [1.04, .52]]), .12, 8, true);
  const aR = round(UP([[-1.045, .53], [-1.10, .72], [-1.235, .900], [-1.36, .982], [-1.74, .982], [-1.88, .890], [-1.985, .70], [-2.03, .53]]), .10, 8, true), oR = round(UP([[-.95, .53], [-1.005, .75], [-1.10, .945], [-1.27, 1.105], [-1.82, 1.105], [-2.01, .940], [-2.11, .74], [-2.16, .56]]), .12, 8, true);
  const low = t => t.p[0].y < 1 && t.p[0].z > .3; S.cut('side', aF, null, low); S.cut('side', aR, null, low); S.cut('side', [[-2.12, .3], [-2.26, .70], [-2.9, .765], [-2.9, .3]], null, t => t.p[0].x < -2);
  // tail lamps
  const tail = round([[-2.37, 1.245], [-2.9, 1.262], [-2.9, .845], [-2.63, .865], [-2.52, 1.09]], .02), back = t => t.p[0].x < -2.3; S.emboss('side', tail, 'piano', .006, .006, { ok: t => t.p[0].x < -2.3 && t.n[0].z > .5 }); const rb = t => t.p[0].x < -2.3 && t.n[0].x < -.6, sb = t => t.p[0].x < -2.3 && t.n[0].z > .5; S.cut('rear', [[.735, .845], [1, .845], [1, 1.262], [.735, 1.255]], 'piano', rb);
  S.cut('side', [[-2.44, 1.222], [-2.70, 1.235], [-2.70, .885], [-2.645, .885], [-2.56, 1.09]], 'tail2', t => t.mat === 'piano' && sb(t)); S.cut('side', [[-2.475, 1.208], [-2.70, 1.220], [-2.70, .90], [-2.655, .90], [-2.60, 1.07]], 'tail', t => t.mat === 'tail2' && sb(t)); S.cut('rear', [[.75, .885], [.75, .965], [.805, .965], [.805, 1.20], [.75, 1.20], [.75, 1.235], [.90, 1.235], [.90, .885]], 'tail', t => t.mat === 'piano' && rb(t)); S.cut('rear', [[.755, .98], [.755, 1.185], [.793, 1.185], [.793, .98]], 'white', t => t.mat === 'piano' && rb(t));
  S.cut('side', [[1.1, .3], [1.1, .505], [-1.1, .505], [-1.1, .3]], 'trim'); S.cut('side', [[1.7, .3], [1.7, .505], [1.1, .505], [1.1, .3]], null); S.cut('side', [[-1.1, .3], [-1.1, .53], [-2.4, .53], [-2.4, .3]], null);
  // shut lines
  S.cut('side', [[-1.0, 1.30], [GX, 1.30], [GX, 1.5], [-1.0, 1.5]], null, any); S.cut('top', [[GX, -.1], [GX, .785], [-1.2, .785], [-1.2, -.1]], null, any);
  for (const [x, y] of [[.19, 1.118], [-.80, 1.142]]) S.dish('side', x, y, .066, .040, .012);      // finger recesses behind the handles
  S.line(); S.T = S.T.filter(t => t.mat !== 'inner' || !t.p.some(p => p.x > GX - .03 && p.x < -.968 && p.y > 1.10));      // no lining in the tight rear corner, it would poke out
  S.groove('side', [[2.024, 1.096], [1.926, 1.022], [1.818, .950]], { r: .008, w: .0022, lip: .004 });
  S.groove('side', [[1.046, 1.34], [1.034, 1.12], [1.03, .78], [1.0, .545], [.90, .52], [-.78, .52], [-.875, .62], [-.945, .92], [-.945, 1.34]]); S.groove('side', [[-.016, 1.34], [-.02, .52]]); S.groove('side', [[GX, 1.40], [GX, .55]], { w: 2 * GW, lip: .007 });
  const h2 = (x, y) => [420 + x / 4, y / 4]; S.groove('photo', [h2(818, 885), h2(812, 832), h2(1086, 792), h2(1096, 765), h2(1083, 690)], { r: 2, w: .0016, lip: .004 });
  S.build(g, M);
  // inside the cab-to-bed gap: both painted edges turn inwards to a dark wall, and the cab's shoulder is closed on top
  const jamb = (x, y1, zi, nx) => { const P = [], N = [], n = 40, skin = y => { const p = S.solve('side', x, y); return p ? p.z - .0034 : null; }; let a = null; for (let i = 0; i <= n; i++) { const y = lerp(.56, y1, i / n), z = skin(y); if (z === null) break; if (a) P.push([a.z, a.y], [zi, a.y], [zi, y], [a.z, a.y], [zi, y], [z, y]); a = { y, z }; }
    for (const q of [1, -1]) { const G = new THREE.BufferGeometry(), O = []; for (let i = 0; i < P.length; i += 3) { const [a, b, c] = P.slice(i, i + 3), k = ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])) * nx * q; O.push(...(k > 0 ? [a, b, c] : [a, c, b])); } const L = O.map(([z, y]) => [x, y, z * q]).flat(); G.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [nx, 0, 0]), 3)); mesh(g, G, M.red); } };
  jamb(GX + GW, 1.30, .66, -1); jamb(GX - GW, 1.32, .66, 1); for (const q of [1, -1]) box(g, .06, .74, .02, M.trim, GX, .93, q * .655);
  const prof = [[0, -.06], [0, .024], [.05, .034], [.80, .034], [.94, .024], [1, .018], [1, -.02]]; S.flare(g, aF, oF, M.flare, prof, M.black, (x, z) => lerp(z, .876, ss(1.84, 2.02, x))); S.flare(g, aR, oR, M.flare, prof, M.black);
  // cab and glass
  const C = new Shell(cab, { top: .42 }); C.patch('side', [-1.10, 1.45], [1.18, 1.80], .0115, [0, 1], .25); C.patch('front', [0, .87], [1.20, 1.80], .011, [-.3, 1.7], .12); C.patch('top', [-1.1, .95], [0, .76], .016, [1.4, 1.95], .30); C.patch('rear', [0, .87], [1.22, 1.80], .010, [.5, 1.3], .25);
  const mn = (t, k) => Math.min(...t.n.map(n => n[k])), fr = t => mn(t, 'x') > .05 && t.p[0].x > .5;
  C.emboss('front', round([[-.1, 1.20], [.752, 1.20], [.735, 1.28], [.720, 1.354], [.703, 1.423], [.684, 1.503], [.656, 1.593], [.626, 1.668], [.590, 1.712], [.45, 1.722], [-.1, 1.728]], .022), 'piano', -.004, .005, { ok: fr, wall: 'trim' });
  C.cut('front', round([[-.1, 1.335], [.672, 1.335], [.655, 1.423], [.634, 1.503], [.606, 1.593], [.580, 1.655], [.545, 1.682], [.42, 1.692], [-.1, 1.698]], .03), 'glass', t => fr(t) && t.mat === 'piano');
  // side windows: one sunk black surround; each door has its own glass and the door seam runs up the middle pillar
  const sd = t => mn(t, 'z') > .05;
  C.emboss('side', round([[1.03, 1.285], [.985, 1.365], [.865, 1.465], [.733, 1.565], [.583, 1.649], [.435, 1.699], [.252, 1.722], [.04, 1.735], [-.40, 1.738], [-.70, 1.730], [-.80, 1.717, .03], [-.849, 1.642, .03], [-.716, 1.338, .03], [-.016, 1.309]], .03), 'trim', -.006, .005, { ok: sd });
  const win = P => C.emboss('side', P, 'glass', -.004, .003, { ok: t => t.mat === 'trim' && sd(t), wall: 'rubber' });
  win(round([[.965, 1.325], [.94, 1.368], [.845, 1.447], [.718, 1.543], [.573, 1.625], [.43, 1.674], [.25, 1.697], [.055, 1.710, .012], [.112, 1.325, .012]], .03)); win(round([[-.115, 1.337], [-.150, 1.712], [-.672, 1.706], [-.680, 1.358]], .012)); win(round([[-.708, 1.372], [-.700, 1.704], [-.785, 1.694], [-.822, 1.638]], .012));
  C.emboss('rear', round([[-.1, 1.36], [.66, 1.36], [.61, 1.54], [.555, 1.70], [-.1, 1.71]], .04), 'piano', -.005, .006, { wall: 'trim' }); C.cut('rear', round([[-.1, 1.39], [.625, 1.39], [.58, 1.54], [.53, 1.675], [-.1, 1.685]], .04), 'glass', t => t.mat === 'piano' && t.n[0].x < -.3);
  for (const z of [.17, .38]) C.emboss('top', round([[.25, z - .045], [.25, z + .045], [-.86, z + .045], [-.86, z - .045]], .04), 'red', .005, .04);
  C.line(.016, 'head');
  C.groove('side', [[1.046, 1.18], [1.047, 1.383], [1.006, 1.418], [.815, 1.557], [.650, 1.665], [.435, 1.738], [.252, 1.757], [-.05, 1.765], [-.50, 1.768], [-.83, 1.762], [-.90, 1.735], [-.925, 1.665], [-.945, 1.541], [-.945, 1.18]], { r: .05 });
  C.groove('side', [[-.016, 1.18], [-.016, 1.309], [-.050, 1.765]], { mats: ['red', 'trim'] });
  C.groove('top', [[.66, .535], [.30, .548], [-.95, .535]], { w: .008, lip: .007, depth: .010, r: .1 }); C.build(g, M);
  // badges
  const badge = o => { o.userData.badge = true; return o; }; for (const s of [1, -1]) badge(S.decal(g, 'side', [1.03 - .30, 1.03 - .06], [1.145 - LIFT, 1.177 - LIFT], textMat('HILUX', '900 130px Arial', { color: '#0c0d0e', roughness: .35 }, { sx: 1.55, sp: '14px', h: 173 }), .004, s, 10, 2));
  for (const q of [1, -1]) {
    for (const [x, y] of [[.19, 1.118], [-.80, 1.142]]) { const p = S.at('side', x, y), b = .014; tube(g, [V(x - .115, y, q * (p.z + b)), V(x - .085, y + .002, q * (p.z + b + .030)), V(x + .085, y + .002, q * (p.z + b + .030)), V(x + .115, y, q * (p.z + b))], .0145, M.piano, 20, 10, .5); }
    // door mirror: a teardrop shell, a lower arm, an indicator strip
    { const m = new THREE.Group(); m.position.set(1.07, 1.374, q * .800); m.scale.set(1.3, 1.72, 1.0); g.add(m); const sh = new THREE.SphereGeometry(1, 48, 32), A = sh.attributes.position; for (let i = 0; i < A.count; i++) { let x = A.getX(i), y = A.getY(i), z = A.getZ(i); const t = (z + 1) / 2, f = (v, e) => Math.sign(v) * Math.abs(v) ** e; y = f(y, .75) * (y > 0 ? lerp(.060, .030, t ** 1.6) : lerp(.050, .034, t)); x = x < -.25 ? -.25 * .10 + (x + .25) * .006 : f(x, .8) * lerp(.10, .060, t ** 1.5); A.setXYZ(i, x - t * .035, y + .002 - t * t * .012, q * (.035 + .125 + f(z, .78) * .125)); } sh.computeVertexNormals(); mesh(m, sh, M.piano);
      const gl = mesh(m, new THREE.SphereGeometry(1, 32, 20).scale(.004, .042, .100), M.mirror, -.050, .002, q * .155); gl.castShadow = false;
      { const a = tube(m, [V(-.03, -.060, q * -.085), V(-.01, -.052, q * -.05), V(.022, -.050, q * .04), V(.018, -.046, q * .14), V(.0, -.036, q * .23)], .022, M.trim, 30, 14); a.scale.y = .9; } tube(m, [V(.070, -.020, q * .09), V(.060, -.022, q * .19), V(.030, -.020, q * .262)], .0065, M.reflector, 16, 8); }
    block(g, [[1.10, 1.262], [.93, 1.262], [.90, 1.30], [.90, 1.375], [.945, 1.375]], .03, M.trim, 0, 0, q * .785, 'z', .006);
    // side step
    block(g, [[.965, .735], [1.02, .80], [.97, .955], [-.95, .955], [-1.02, .80], [-.965, .735]].map(([x, z]) => [x, -z * q]), .065, M.trim, 0, .415, 0, 'y', .014); for (let i = 0; i < 34; i++) rbox(g, .028, .008, .085, .003, M.black, -.86 + i * .052, .450, q * .885); for (const x of [.75, 0, -.75]) box(g, .06, .05, .4, M.frame, x, .42, q * .62);
    block(g, [[-2.09, .50], [-2.23, .725], [-2.67, .765], [-2.70, .50], [-2.4, .47]], .07, M.trim, 0, 0, q * .86, 'z', .014); rbox(g, .28, .13, .02, .008, M.black, -2.42, .62, q * .897);
    block(g, [[-2.50, .52], [-2.50, .90], [-2.56, .94], [-2.80, .80], [-2.80, .60], [-2.66, .30]].map(([x, z]) => [x, -z * q]), .235, M.trim, 0, .625, 0, 'y', .018); rbox(g, .012, .05, .13, .004, M.tail, -2.80, .60, q * .71); box(g, .05, .53, .05, M.red, -2.642, 1.045, q * .752); rbox(g, 1.56, .022, .075, .008, M.trim, -1.87, 1.337, q * .825);
    for (const x of [1.0, -1.02]) tube(g, [V(x, .5, q * .6), V(x, .5, q * .8)], .02, M.frame);
  }
  block(g, [[-2.45, -.56], [-2.72, -.56], [-2.74, 0], [-2.72, .56], [-2.45, .56]], .16, M.trim, 0, .575, 0, 'y', .014); rbox(g, .01, .09, .40, .004, M.black, -2.742, .575, 0); box(g, .2, .06, .07, M.frame, -2.72, .47, 0); box(g, .02, .26, 1.66, M.black, -2.60, .70, 0);
  // wipers
  for (const z of [-.60, .02]) { const w = []; for (let f = 0; f <= 1.001; f += .125) { const u = z + f * .52, p = C.at('front', Math.abs(u), 1.335 + f * .018, .012, 1.5, -.3); if (p) w.push(V(p.x, p.y, u)); } tube(g, w, .0055, M.black, 20, 6); } box(g, .12, .010, 1.0, M.black, 1.335, 1.298, 0);
  block(g, [[-.07, 0], [.09, 0], [-.03, .055], [-.07, .05]], .035, M.piano, -.72, 1.775, 0, 'z', .012);
  if (sportsBar) for (const q of [1, -1]) { block(g, [[-1.10, 1.335], [-1.60, 1.335], [-1.56, 1.40], [-1.30, 1.62], [-1.19, 1.70], [-1.10, 1.70]], .075, M.trim, 0, 0, q * .735, 'z', .02); block(g, [[-1.20, 1.40], [-1.47, 1.40], [-1.26, 1.58], [-1.20, 1.60]], .08, M.piano, 0, 0, q * .735, 'z', .008); } if (sportsBar) rbox(g, .09, .055, 1.5, .02, M.trim, -1.155, 1.675, 0);
  // cabin
  box(g, 2.0, .05, 1.62, M.black, 0, .56, 0); box(g, .04, .66, 1.36, M.black, -.95, .90, 0); box(g, .04, .66, 1.6, M.black, .98, .89, 0); cockpit(g, .76, 1.27, .74, M); for (const z of [-.38, .38]) seat(g, .08, .80, z, .5, M); seat(g, -.68, .82, 0, 1.36, M); for (const q of [1, -1]) box(g, 1.85, .66, .03, M.dash, 0, .92, q * .765); rbox(g, .03, .07, .24, .02, M.piano, .47, 1.63, 0);
  // under the floor: one dark pan, axles and the spare; nothing showy
  box(g, 3.6, .10, 1.10, M.frame, -.2, .47, 0); for (const x of [FX, RX]) { cyl(g, .05, 1.5, M.frame, x, r - LIFT, 0); mesh(g, new THREE.SphereGeometry(.13, 20, 14), M.frame, x, r - LIFT, 0); } box(g, 1.25, .02, 1.15, M.black, FX, 1.02, 0); for (const q of [1, -1]) { box(g, 1.1, .50, .02, M.black, FX, .80, q * .47); box(g, 1.1, .20, .02, M.black, RX, .65, q * .47); }
  const gate = bed(g, { x0: -1.10, x1: -2.645, y0: .80, y1: 1.31, w: .775, rx: RX, ar: .42, ay: -.16, gy0: .775, gate: t => {
    block(t, [[.03, 0], [.03, .56], [-.060, .552], [-.056, .505], [-.028, .46], [-.034, .36], [-.052, .13], [-.030, .02]], 1.452, M.red, 0, 0, 0, 'z', .008); rbox(t, .03, .075, .28, .012, M.trim, -.045, .445, 0); rbox(t, .012, .032, .20, .004, M.black, -.062, .44, 0); rbox(t, .05, .02, 1.42, .008, M.trim, -.02, .565, 0); box(t, .015, .42, 1.3, M.inner, .036, .28, 0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.78, .085).rotateY(-Math.PI / 2), textMat('TOYOTA', '900 120px Arial', { color: '#650306', roughness: .4 }, { sx: 1.15, sp: '60px', h: 112 })); m.position.set(-.0485, .245, 0); m.rotation.z = -.075; m.userData = { keep: true, badge: true }; t.add(m);
  } }, M);
  finish(car, g, { fx: FX, rx: RX, r, ww: .265, track: .80, old: false, bed: { x0: -1.10, x1: -2.62, y: .83 + LIFT, w: .75 }, seat: V(.08, .88 + LIFT, -.38), make: () => wheel26(r, .265, M) }, gate, M); return car;
}
