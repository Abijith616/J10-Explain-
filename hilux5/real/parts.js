// Wheels, interior, chassis and load bed shared by both trucks (layout carried over from tools/hilux.js)
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, lerp, mesh, bake } from './kit.js';
import { sidewall, weather } from './look.js';
export const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => mesh(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const rbox = (g, w, h, d, r, m, x = 0, y = 0, z = 0) => mesh(g, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
export const tube = (g, pts, r, m, seg = 0, sides = 10, ten = .2) => mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', ten), seg || Math.max(1, pts.length * 5), r, sides), m);
export const cyl = (g, r, h, m, x, y, z, ax = 'z', n = 24, r2 = r) => { const q = new THREE.CylinderGeometry(r2, r, h, n); if (ax === 'z') q.rotateX(Math.PI / 2); if (ax === 'x') q.rotateZ(-Math.PI / 2); return mesh(g, q, m, x, y, z); };
export const block = (g, pts, w, m, x = 0, y = 0, z = 0, axis = 'z', bev = .006) => { const q = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelOffset: -bev, bevelThickness: bev, bevelSegments: 2 }).translate(0, 0, -w / 2 + bev); if (axis === 'x') q.rotateY(Math.PI / 2); if (axis === 'y') q.rotateX(-Math.PI / 2); return mesh(g, toCreasedNormals(q, .5), m, x, y, z); };
const lathe = (g, pts, m, n = 64) => mesh(g, toCreasedNormals(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n).rotateX(Math.PI / 2), .5), m);
const side = {};
function tyreWall(M, old) { const k = old ? 'o' : 'n'; if (!side[k]) { const t = sidewall(old ? ['RADIAL  4x4', '7.00 R16'] : ['ALL  TERRAIN', '265/60 R18']); const m = M.tyre.clone(); m.bumpMap = t; m.bumpScale = 2.2; weather(m, { dust: old ? .07 : .03, top: 9 }); side[k] = m; } return side[k]; }
export function wheel(r, w, old, M) {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s); const R = r * (old ? .56 : .635), h = w / 2, T = M.tyre;
  // carcass
  lathe(s, [[r * .955, -h * .80], [r * .972, -h * .6], [r * .975, 0], [r * .972, h * .6], [r * .955, h * .80]], T);
  for (const q of [1, -1]) {
    lathe(s, [[r * .955, q * h * .80], [r * .93, q * h * .93], [r * .90, q * h * .99]], T);
    const A = r * .90, B = R * 1.06, P = [], U = [], I = [], n = 96, m = 6;          // sidewall, with moulded lettering
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const f = j / m, a = i / n * Math.PI * 2, rr = lerp(B, A, f); P.push(Math.cos(a) * rr, Math.sin(a) * rr, q * h * (.90 + .13 * Math.sin(Math.PI * (.15 + f * .75)))); U.push(q > 0 ? 1 - i / n : i / n, f); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; q > 0 ? I.push(a, c, b, b, c, c + 1) : I.push(a, b, c, b, c + 1, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const sw = mesh(s, G, tyreWall(M, old)); sw.userData.keep = true;
  }
  const nT = old ? 52 : 44;                                                             // tread
  for (let i = 0; i < nT; i++) for (const [z, ww, ph, tw] of old ? [[-.80, .32, 0, 0], [-.40, .33, .5, 0], [0, .33, 0, 0], [.40, .33, .5, 0], [.80, .32, 0, 0]] : [[-.80, .36, 0, .1], [-.36, .32, .5, .45], [0, .24, 0, -.4], [.36, .32, .5, .45], [.80, .36, 0, .1]]) {
    const a = (i + ph) / nT * Math.PI * 2, e = Math.abs(z) > .7 ? .962 : .980, b = mesh(s, new THREE.BoxGeometry(r * Math.PI * 2 / nT * (old ? 1.01 : .76), r * .045, ww * h), T, Math.cos(a) * r * e, Math.sin(a) * r * e, z * h); b.rotation.set(0, 0, a + Math.PI / 2); b.rotateY(tw); if (Math.abs(z) > .7) b.rotateX(Math.sign(z) * .16);
  }
  // rim barrel and lip
  lathe(s, [[R * 1.07, h * .90], [R * 1.05, h * .97], [R * 1.00, h * .96], [R * .955, h * .86], [R * .94, h * .4], [R * .90, -h * .2], [R * .94, -h * .7], [R * 1.07, -h * .9]], M.rim); lathe(s, [[R * .92, h * .5], [R * .89, -h * .2], [R * .92, -h * .7]], M.barrel);
  cyl(s, R * .93, .01, M.black, 0, 0, -h * .35, 'z', 32);
  for (const q of [1, -1]) {                                                             // same face on both sides, so any wheel fits any corner
    const z0 = q * h;
    if (!old) {
      cyl(s, R * .70, .02, M.steel, 0, 0, z0 * .05, 'z', 40); cyl(s, R * .36, .05, M.frame, 0, 0, z0 * .1, 'z', 24);
      for (let i = 0; i < 6; i++) { const S = new THREE.Group(); S.rotation.z = (i + .5) / 6 * Math.PI * 2; s.add(S);
        for (const e of [1, -1]) { const b = block(S, [[-.015 * e, .20], [.155 * e, .22], [.175 * e, .44], [.455 * e, .87], [.235 * e, .955], [.045 * e, .56]].map(p => p.map(v => v * R)), .034, M.rim, 0, 0, z0 * .70, 'z', .007); b.rotation.x = -q * .05; }
        block(S, [[-.13, .18], [.13, .18], [.10, .44], [0, .55], [-.10, .44]].map(p => p.map(v => v * R)), .022, M.rim, 0, 0, z0 * .62);
        cyl(s, R * .036, .022, M.steel, Math.sin(i / 3 * Math.PI) * R * .25, Math.cos(i / 3 * Math.PI) * R * .25, z0 * .80, 'z', 6);
      }
      cyl(s, R * .30, .045, M.rim, 0, 0, z0 * .66, 'z', 32); cyl(s, R * .155, .03, M.rim, 0, 0, z0 * .82, 'z', 24, q > 0 ? R * .145 : R * .155); mesh(s, new THREE.TorusGeometry(R * .10, R * .012, 6, 24).scale(1, .72, 1), M.steel, 0, 0, z0 * .82 + q * .016);
    } else {
      const sh = new THREE.Shape(); sh.absarc(0, 0, R * .95, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = new THREE.Path(), c = Math.cos(a), d = Math.sin(a); for (let k = 0; k <= 16; k++) { const t = -k / 16 * Math.PI * 2, u = R * (.735 + .075 * Math.cos(t)), v = R * .125 * Math.sin(t); p[k ? 'lineTo' : 'moveTo'](c * u - d * v, d * u + c * v); } sh.holes.push(p); }
      mesh(s, toCreasedNormals(new THREE.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 40 }), .5), M.rim, 0, 0, z0 * .36 - .004);
      lathe(s, [[R * .58, z0 * .38], [R * .53, z0 * .50], [R * .46, z0 * .53], [R * .40, z0 * .48], [0, z0 * .46]], M.rim); cyl(s, R * .93, .008, M.black, 0, 0, z0 * .18, 'z', 32);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(s, R * .05, .03, M.rusty, Math.cos(a) * R * .33, Math.sin(a) * R * .33, z0 * .55, 'z', 6); }
      cyl(s, R * .23, h * .55, M.rusty, 0, 0, z0 * .66, 'z', 24); cyl(s, R * .17, h * .2, M.trim, 0, 0, z0 * 1.0, 'z', 24);
    }
  }
  bake(s); g.userData = { spin: s, r }; return g;
}
export function seat(g, x, y, z, w, M) { rbox(g, .50, .17, w, .06, M.seat, x + .06, y, z).rotation.z = .08; rbox(g, .15, .60, w, .06, M.seat, x - .24, y + .31, z).rotation.z = .2; const n = w > .9 ? [-.42, .42] : [0]; for (const o of n) { rbox(g, .10, .19, .26, .045, M.seat, x - .335, y + .70, z + o).rotation.z = .15; for (const q of [-.06, .06]) cyl(g, .007, .12, M.steel, x - .32, y + .60, z + o + q, 'y', 6); } }
export function cockpit(g, x, y, hw, M, old) {
  rbox(g, .42, .26, hw * 2, .07, M.dash, x, y - .15, 0); rbox(g, .20, .06, .42, .03, M.dash, x - .12, y + .0, -hw * .5); box(g, .01, .12, old ? .2 : .30, M.piano, x - .215, y - .08, 0);
  const c = V(x - .32, y - .04, -hw * .5), w = new THREE.Group(); w.position.copy(c); w.rotation.z = .42; g.add(w); mesh(w, new THREE.TorusGeometry(.185, .016, 10, 36).rotateY(Math.PI / 2), M.black); cyl(w, .055, .04, M.black, 0, 0, 0, 'x', 20);
  for (const a of old ? [.3, Math.PI - .3] : [0, Math.PI, -Math.PI / 2]) { const b = box(w, .016, .17, .034, M.black, 0, Math.sin(a) * .1, Math.cos(a) * .1); b.rotation.x = Math.PI / 2 - a; }
  tube(g, [V(x - .05, y - .16, c.z), c], .025, M.black); rbox(g, .55, .22, .22, .03, M.dash, x - .55, y - .46, 0);
}
export function chassis(g, s, M) {
  const y = s.fy, F = M.frame; for (const q of [1, -1]) box(g, s.x0 - s.x1, .13, .08, F, (s.x0 + s.x1) / 2, y, q * s.fz);
  for (let i = 0; i < 6; i++) box(g, .07, .09, s.fz * 2, F, lerp(s.x0 - .1, s.x1 + .1, i / 5), y, 0);
  box(g, s.x0 - s.x1 - .4, .02, s.fz * 2.6, M.black, (s.x0 + s.x1) / 2, y + .11, 0);
  for (const [x, dz] of [[s.fx, .12], [s.rx, 0]]) { cyl(g, .045, s.track * 2, F, x, s.r, 0, 'z', 12); mesh(g, new THREE.SphereGeometry(.14, 20, 14), F, x, s.r, dz); }
  tube(g, [V(s.fx - .9, y - .02, .06), V(s.rx + .1, s.r + .02, 0)], .035, F); tube(g, [V(s.fx - .15, s.r + .05, .12), V(s.fx - .9, y - .03, .1)], .028, F);
  for (const q of [1, -1]) { for (let i = 0; i < 3; i++) box(g, 1.15 - i * .28, .014, .06, F, s.rx, s.r - .06 - i * .016, q * (s.fz + .1)); tube(g, [V(s.rx - .1, s.r - .03, q * (s.fz - .05)), V(s.rx + .12, y + .1, q * (s.fz - .1))], .028, M.trim); cyl(g, .05, .3, M.trim, s.fx, y + .02, q * (s.fz + .1), 'y', 16); tube(g, [V(s.fx + .05, s.r - .05, q * .15), V(s.fx, s.r - .07, q * (s.track - .12))], .025, F); }
  box(g, .75, .2, .3, F, s.tank, y - .05, -.2); box(g, .7, .32, .5, F, s.fx - .1, y + .05, 0);
  tube(g, [V(s.fx - .5, y - .07, .26), V(s.rx + .5, y - .07, .26), V(s.rx - .25, y + .02, .3), V(s.x1 - .02, y - .08, .42)], .028, M.rusty, 30);
}
export function bed(g, s, M) {
  const { x0, x1, y0, y1, w } = s, L = x0 - x1, mx = (x0 + x1) / 2, h = y1 - y0, I = s.mat || M.inner;
  box(g, L, .03, w * 2, I, mx, y0, 0); for (let i = 0; i < 13; i++) rbox(g, L - .06, .022, .055, .008, I, mx, y0 + .022, lerp(-w + .10, w - .10, i / 12));
  for (const q of [1, -1]) { box(g, L, h, .02, I, mx, y0 + h / 2, q * w); for (let i = 0; i < 4; i++) rbox(g, .07, h - .10, .03, .01, I, x0 - .12 - i * (L - .24) / 3, y0 + h / 2, q * (w - .012)); const a = Array.from({ length: 21 }, (_, i) => [Math.cos(i * Math.PI / 20) * s.ar, Math.max(0, Math.sin(i * Math.PI / 20) * s.ar + s.ay)]); block(g, a, .2, I, s.rx, y0, q * (w - .1), 'z', .03); }
  box(g, .025, h, w * 2, I, x0, y0 + h / 2, 0); for (const z of [-.66, -.33, 0, .33, .66]) rbox(g, .04, h - .08, .07, .01, I, x0 - .012, y0 + h / 2, z * w);
  const t = new THREE.Group(); t.position.set(x1 - .01, s.gy0, 0); t.userData.keep = true; s.gate(t); bake(t); g.add(t); return t;
}
export function finish(car, g, s, gate, M) {
  const tex = []; g.traverse(o => { if (o.userData.badge) tex.push(o); }); bake(g); const wheels = [], proto = s.make ? s.make() : wheel(s.r, s.ww, s.old, M);
  for (const [x, front] of [[s.fx, 1], [s.rx, 0]]) for (const q of [1, -1]) { const st = new THREE.Group(), w = proto.clone(); st.position.set(x, s.r, q * s.track); st.add(w); car.add(st); const spin = w.children[0]; spin.rotation.z = x * 7 + q; wheels.push({ spin, steer: front ? st : null, side: q }); }
  Object.assign(car.userData, { wheels, tailgate: gate, lamps: M.lamp, tail: M.tail, radius: s.r, body: g, bed: s.bed, seat: s.seat, mats: M, badges: tex, roll: d => wheels.forEach(w => { w.spin.rotation.z = -d / s.r; }), steer: a => wheels.forEach(w => w.steer && (w.steer.rotation.y = a)) });
  return car;
}
