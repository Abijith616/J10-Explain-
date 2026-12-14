// Classic Land Rover Defender 110 station wagon, expedition spec.
// Built procedurally from the reference sheets: sage paint, black roof, external
// roll cage, bull bar + winch, snorkel, roof rack, spot lamps, ladder, spare wheel.
// Front faces -z. Geometry is merged per material and shared by every instance.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DEF_BODY = '#93b07e', DEF_ROOF = '#2b2f33';
const WB = 1.5;            // half wheelbase
const TYRE_R = 0.46;
const HW = 0.93;           // half width of the lower body
const SILL = 0.62, BELT = 1.36, GUTTER = 2.0;
const NOSE = -2.2, TAIL = 2.38;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
export const MAT = {
  paint: std(DEF_BODY, { roughness: 0.42 }),
  trim: std('#b9d1a6', { roughness: 0.4 }),
  roof: std(DEF_ROOF, { roughness: 0.5 }),
  black: std('#303438', { roughness: 0.6 }),
  tube: std('#3b4045', { roughness: 0.42 }),
  dark: std('#15171a', { roughness: 0.9 }),
  rubber: std('#232528', { roughness: 0.92 }),
  steel: std('#a3a8ad', { roughness: 0.35, metalness: 0.25 }),
  lens: std('#aebbc3', { roughness: 0.15, emissive: '#fff4cf', emissiveIntensity: 0.1 }),
  bulb: std('#ffffff', { roughness: 0.2, emissive: '#fff3c4', emissiveIntensity: 0.75 }),
  amber: std('#f0981f', { roughness: 0.3, emissive: '#a85500', emissiveIntensity: 0.35 }),
  red: std('#d62f26', { roughness: 0.3, emissive: '#a01510', emissiveIntensity: 0.45 }),
  plate: std('#f3f1e6', { roughness: 0.6 }),
  glass: std('#5d7580', { roughness: 0.08, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
};

// ---------------------------------------------------------------- geometry kit
class Kit {
  constructor() { this.parts = {}; }
  add(mat, geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], crease = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (crease) g = toCreasedNormals(g, crease);
    g.deleteAttribute('uv');
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    (this.parts[mat] ||= []).push(g);
    return this;
  }
  rbox(mat, w, h, d, x, y, z, rad = 0.02, r = [0, 0, 0]) {
    const R = Math.min(rad, w / 2.01, h / 2.01, d / 2.01);
    return this.add(mat, new RoundedBoxGeometry(w, h, d, 2, R), { p: [x, y, z], r });
  }
  box(mat, w, h, d, x, y, z, r = [0, 0, 0]) { return this.add(mat, new THREE.BoxGeometry(w, h, d), { p: [x, y, z], r }); }
  // cylinder along an axis
  cyl(mat, r0, r1, len, x, y, z, axis = 'z', seg = 18) {
    const r = axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : [0, 0, 0];
    return this.add(mat, new THREE.CylinderGeometry(r0, r1, len, seg), { p: [x, y, z], r });
  }
  // tube through points with rounded corners
  tube(mat, rad, pts, { bend = 0.1, closed = false, seg = 8 } = {}) {
    const P = roundPath(pts.map(p => new THREE.Vector3(...p)), bend, closed);
    return this.add(mat, new THREE.TubeGeometry(new PolyCurve(P, closed), closed ? P.length : P.length - 1, rad, seg, closed));
  }
  build(parent) {
    for (const [k, list] of Object.entries(this.parts)) {
      this.merged ||= {};
      this.merged[k] ||= mergeGeometries(list);
      const m = new THREE.Mesh(this.merged[k], MAT[k]);
      m.castShadow = k !== 'glass'; m.receiveShadow = k !== 'glass';
      parent.add(m);
    }
  }
}
function roundPath(pts, bend, closed) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) { out.push(pts[i].clone()); continue; }
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const d = Math.min(bend, a.distanceTo(b) * 0.48, c.distanceTo(b) * 0.48);
    const s = b.clone().add(a.clone().sub(b).setLength(d)), e = b.clone().add(c.clone().sub(b).setLength(d));
    out.push(...new THREE.QuadraticBezierCurve3(s, b, e).getPoints(4));
  }
  return out;
}
class PolyCurve extends THREE.Curve {
  constructor(P, closed) { super(); this.P = P; this.c = closed; this.n = closed ? P.length : P.length - 1; }
  at(i) { const L = this.P.length; return this.c ? this.P[((i % L) + L) % L] : this.P[Math.max(0, Math.min(L - 1, i))]; }
  getPointAt(u, t = new THREE.Vector3()) { return t.copy(this.at(Math.round(u * this.n))); }
  getTangentAt(u, t = new THREE.Vector3()) { const i = Math.round(u * this.n); return t.copy(this.at(i + 1)).sub(this.at(i - 1)).normalize(); }
}
const poly = pts => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
// rounded polygon as a 2D path (used for window openings)
function rpoly(pts, r, Cls = THREE.Shape) {
  const P = roundPath(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), r, true);
  return new Cls(P.map(p => new THREE.Vector2(p.x, p.y)));
}
// extrude centred on the depth axis, bevel kept inside the outline
function slab(shape, depth, bevel = 0, seg = 3) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: seg, curveSegments: 6,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return g;
}
// squared-off wheel arch, front to rear
function arch(zc, a, h, base = SILL) {
  const out = [];
  for (let i = 0; i <= 16; i++) {
    const t = Math.PI * (1 - i / 16), c = Math.cos(t), s = Math.max(0, Math.sin(t));
    out.push([zc + a * Math.sign(c) * Math.pow(Math.abs(c), 0.72), base + h * Math.pow(s, 0.72)]);
  }
  return out;
}
// shapes drawn in (z, y) are extruded along x with this rotation: shape x -> z, depth -> -x
const SIDE = [0, -Math.PI / 2, 0];

// ---------------------------------------------------------------- wheel
function buildWheel() {
  const k = new Kit(), w = 0.15;                       // half width; outer face is +x
  const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); return g; };
  k.add('rubber', lathe([[0.2, -w * 0.8], [0.27, -w * 0.95], [0.36, -w], [0.43, -w * 0.94], [0.447, -w * 0.8],
    [0.447, w * 0.8], [0.43, w * 0.94], [0.36, w], [0.29, w * 0.97], [0.265, w * 0.84], [0.26, w * 0.5]], 36));
  // chunky all-terrain tread: two centre rows + shoulder lugs
  const N = 26;
  for (let i = 0; i < N; i++) {
    for (const [x, off, tw, tl] of [[-0.036, 0, 0.066, 0.086], [0.036, 0.5, 0.066, 0.086], [-0.11, 0.35, 0.068, 0.08], [0.11, 0.85, 0.068, 0.08]]) {
      const a = ((i + off) / N) * Math.PI * 2, r = TYRE_R - 0.016;
      k.add('rubber', new THREE.BoxGeometry(tw, 0.032, tl), { p: [x, Math.cos(a) * r, Math.sin(a) * r], r: [a, 0, 0] });
    }
  }
  // steel rim with a dished centre
  k.add('steel', lathe([[0.262, 0.07], [0.27, 0.126], [0.262, 0.143], [0.245, 0.138], [0.232, 0.1], [0.225, 0.05]], 32));
  k.add('tube', lathe([[0.228, 0.05], [0.205, 0.04], [0.19, 0.06], [0.12, 0.085], [0.075, 0.085]], 28));
  k.cyl('steel', 0.078, 0.078, 0.03, 0.085, 0, 0, 'x', 16);
  k.cyl('black', 0.042, 0.048, 0.07, 0.125, 0, 0, 'x', 12);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.cyl('steel', 0.016, 0.016, 0.03, 0.09, Math.cos(a) * 0.125, Math.sin(a) * 0.125, 'x', 6);
  }
  k.cyl('dark', 0.25, 0.25, 0.1, -0.06, 0, 0, 'x', 20);
  return k;
}

// round lamp facing -z
function lamp(k, x, y, z, r, depth = 0.1) {
  k.cyl('black', r, r * 0.72, depth, x, y, z + depth / 2, 'z', 22);
  k.add('steel', new THREE.TorusGeometry(r * 0.93, r * 0.1, 6, 24), { p: [x, y, z] });
  k.add('lens', new THREE.SphereGeometry(r * 0.9, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), { p: [x, y, z], r: [-Math.PI / 2, 0, 0], s: [1, 0.22, 1] });
  k.add('steel', new THREE.TorusGeometry(r * 0.52, r * 0.035, 5, 22), { p: [x, y, z - r * 0.18] });   // reflector ring
  k.add('bulb', new THREE.SphereGeometry(r * 0.34, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), { p: [x, y, z - r * 0.16], r: [-Math.PI / 2, 0, 0], s: [1, 0.3, 1] });
}

// ---------------------------------------------------------------- body
function buildBody() {
  const k = new Kit();
  // --- lower body: one profile with real wheel-arch cut-outs
  const A = 0.585, AH = 0.47;
  k.add('paint', slab(poly([
    [NOSE, SILL], ...arch(-WB, A, AH), ...arch(WB, A, AH), [TAIL, SILL], [TAIL, BELT], [-1.08, BELT], [-1.13, 1.29], [NOSE + 0.02, 1.2],
  ]), HW * 2, 0.045), { r: SIDE, crease: 0.55 });
  // bonnet: raised centre panel sloping to the nose
  k.add('paint', slab(poly([[NOSE - 0.015, 1.12], [NOSE + 0.02, 1.235], [NOSE + 0.12, 1.28], [-1.1, 1.385], [-1.1, 1.2]]), 1.2, 0.03), { r: SIDE, crease: 0.55 });
  // underside, wheel wells, chassis, axles
  k.box('dark', 1.16, 0.5, 4.3, 0, 0.82, 0.08);
  k.box('dark', 1.7, 0.1, 1.7, 0, 0.6, 0);
  for (const zc of [-WB, WB]) {
    const liner = poly([...arch(zc, A + 0.004, AH + 0.004), ...arch(zc, A - 0.012, AH - 0.012).reverse()]);
    k.add('dark', slab(liner, HW * 2 - 0.03), { r: SIDE });
  }
  for (const s of [-1, 1]) k.box('black', 0.1, 0.13, 4.5, s * 0.42, 0.53, 0.05);
  for (const z of [-WB, WB]) { k.cyl('black', 0.05, 0.05, 1.5, 0, TYRE_R, z, 'x', 10); k.add('black', new THREE.SphereGeometry(0.13, 12, 8), { p: [0.18, TYRE_R, z] }); }

  // --- sides
  for (const s of [-1, 1]) {
    const X = s * HW;
    for (const zc of [-WB, WB]) {                                             // flared arches
      const ring = poly([...arch(zc, A + 0.085, AH + 0.085, SILL - 0.02), ...arch(zc, A - 0.015, AH - 0.015, SILL - 0.02).reverse()]);
      k.add('black', slab(ring, 0.13, 0.025, 2), { r: SIDE, p: [s * (HW + 0.02), 0, 0], crease: 0.5 });
      k.rbox('dark', 0.3, 0.36, 0.03, s * 0.8, 0.44, zc + 0.64, 0.012, [0.06, 0, 0]); // mud flaps
    }
    k.rbox('black', 0.1, 0.1, 2 * WB - 2 * A - 0.1, s * (HW - 0.02), SILL - 0.03, 0, 0.03);  // sill
    // shut lines (dark gap + bright edge, as on the reference)
    const line = (z0, y0, z1, y1) => {
      const L = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0);
      k.box('dark', 0.008, 0.016, L, X, (y0 + y1) / 2, (z0 + z1) / 2, [-a, 0, 0]);
      k.box('trim', 0.012, 0.007, L, X, (y0 + y1) / 2 + Math.cos(a) * 0.013, (z0 + z1) / 2 - Math.sin(a) * 0.013, [-a, 0, 0]);
    };
    line(-0.76, 0.67, -0.76, BELT - 0.04); line(0.22, 0.67, 0.22, BELT - 0.04);
    line(1.1, 1.17, 1.1, BELT - 0.04); line(0.78, 0.67, 1.1, 1.17);
    line(-0.76, 0.67, 0.78, 0.67);
    k.rbox('trim', 0.012, 0.014, 3.4, X, BELT - 0.075, 0.64, 0.005);           // waist crease
    for (const z of [-0.06, 0.92]) {                                           // handles
      k.rbox('trim', 0.012, 0.085, 0.13, X, 1.14, z, 0.005);
      k.rbox('black', 0.035, 0.026, 0.17, X + s * 0.018, 1.14, z, 0.01);
    }
    for (const z of [-0.72, 0.26]) for (const y of [0.78, 1.27]) k.rbox('trim', 0.022, 0.085, 0.085, X, y, z, 0.008); // hinges
    k.rbox('trim', 0.02, 0.045, 0.1, X, 1.17, -1.72, 0.008);                   // wing badge / repeater
    k.rbox('amber', 0.03, 0.05, 0.07, X, 1.1, -0.9, 0.01);
    if (s > 0) { k.rbox('black', 0.016, 0.16, 0.1, X, 1.18, 2.24, 0.006); k.rbox('amber', 0.022, 0.07, 0.06, X, 1.14, 2.24, 0.008); }

    // glasshouse side with three real openings, leaning in slightly
    const H = GUTTER - BELT + 0.03;
    const side = rpoly([[-1.06, 0], [TAIL - 0.02, 0], [TAIL - 0.05, H], [-0.86, H]], 0.03);
    const wins = [
      [[-0.72, 0.12], [0.14, 0.12], [0.14, H - 0.1], [-0.58, H - 0.1]],
      [[0.31, 0.12], [1.02, 0.12], [1.02, H - 0.1], [0.31, H - 0.1]],
      [[1.2, 0.12], [2.22, 0.12], [2.2, H - 0.1], [1.2, H - 0.1]],
    ];
    for (const w of wins) side.holes.push(rpoly(w, 0.05, THREE.Path));
    // order matters: lean is applied about z after the panel faces x
    const lean = g => { g.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2)); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(s * 0.075)); return g; };
    const put = (mat, g, dx) => k.add(mat, lean(g), { p: [s * (0.875 + dx), BELT - 0.02, 0], crease: 0.5 });
    put('paint', slab(side, 0.05, 0.008, 1), 0);
    for (const w of wins) {
      put('glass', slab(rpoly(w, 0.05), 0.008), -0.008);
      const c = w.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
      const grow = (p, d) => [p[0] + Math.sign(p[0] - c[0]) * d, p[1] + Math.sign(p[1] - c[1]) * d];
      const fr = rpoly(w.map(p => grow(p, 0.022)), 0.06); fr.holes.push(rpoly(w, 0.05, THREE.Path));
      put('trim', slab(fr, 0.012), 0.026);                                     // bright window surround
    }
    // door mirror
    k.tube('black', 0.014, [[s * 0.9, 1.4, -0.74], [s * 1.02, 1.42, -0.78], [s * 1.04, 1.52, -0.78]], { bend: 0.04, seg: 6 });
    k.rbox('black', 0.13, 0.24, 0.06, s * 1.05, 1.62, -0.78, 0.025);
    k.rbox('steel', 0.1, 0.2, 0.01, s * 1.05, 1.62, -0.745, 0.004);
  }

  // --- windscreen: framed panel raked back
  {
    const tilt = Math.atan2(0.17, GUTTER - BELT), Hs = Math.hypot(0.17, GUTTER - BELT);
    const fr = rpoly([[-0.86, 0], [0.86, 0], [0.82, Hs], [-0.82, Hs]], 0.03);
    const win = [[-0.75, 0.2], [0.75, 0.2], [0.72, Hs - 0.07], [-0.72, Hs - 0.07]];
    fr.holes.push(rpoly(win, 0.06, THREE.Path));
    const o = { p: [0, BELT - 0.01, -1.07], r: [tilt, 0, 0] };
    k.add('paint', slab(fr, 0.05, 0.01, 1), { ...o, crease: 0.5 });
    k.add('glass', slab(rpoly(win, 0.06), 0.008), o);
    const on = (mat, w, h, d, x, y, dz, rz = 0) => {                            // fixtures on the raked panel
      const v = new THREE.Vector3(x, y, dz).applyEuler(new THREE.Euler(tilt, 0, 0));
      k.rbox(mat, w, h, d, v.x, v.y + BELT - 0.01, v.z - 1.07, 0.008, [tilt, 0, rz]);
    };
    for (const s of [-1, 1]) {
      on('trim', 0.66, 0.085, 0.02, s * 0.37, 0.12, -0.028);                    // vent flaps
      on('paint', 0.63, 0.06, 0.02, s * 0.37, 0.12, -0.033);
      on('black', 0.46, 0.016, 0.015, s * 0.34 - 0.06, 0.27, -0.035, 0.12);     // wipers
    }
  }

  // --- rear: side windows, tailgate door with window
  {
    const H = GUTTER - BELT, zr = TAIL - 0.035;
    const fr = rpoly([[-0.87, 0], [0.87, 0], [0.82, H], [-0.82, H]], 0.03);
    const wins = [[[-0.42, 0.06], [0.46, 0.06], [0.46, H - 0.09], [-0.42, H - 0.09]],
      [[-0.77, 0.06], [-0.6, 0.06], [-0.6, H - 0.13], [-0.75, H - 0.13]], [[0.62, 0.06], [0.77, 0.06], [0.75, H - 0.13], [0.62, H - 0.13]]];
    for (const w of wins) fr.holes.push(rpoly(w, 0.05, THREE.Path));
    k.add('paint', slab(fr, 0.05, 0.008, 1), { p: [0, BELT - 0.01, zr], crease: 0.5 });
    for (const w of wins) k.add('glass', slab(rpoly(w, 0.05), 0.008), { p: [0, BELT - 0.01, zr] });
    const dr = rpoly([[-0.5, 0.7], [0.54, 0.7], [0.54, GUTTER - 0.04], [-0.5, GUTTER - 0.04]], 0.05);
    dr.holes.push(rpoly([[-0.482, 0.718], [0.522, 0.718], [0.522, GUTTER - 0.058], [-0.482, GUTTER - 0.058]], 0.045, THREE.Path));
    k.add('dark', slab(dr, 0.014), { p: [0, 0, TAIL + 0.001] });
    const dr2 = rpoly([[-0.48, 0.72], [0.52, 0.72], [0.52, GUTTER - 0.06], [-0.48, GUTTER - 0.06]], 0.045);
    dr2.holes.push(rpoly([[-0.465, 0.735], [0.505, 0.735], [0.505, GUTTER - 0.075], [-0.465, GUTTER - 0.075]], 0.04, THREE.Path));
    k.add('trim', slab(dr2, 0.018), { p: [0, 0, TAIL + 0.001] });
    for (const s of [-1, 1]) {                                                   // lamps
      for (const [mat, x, y] of [['amber', 0.8, 1.2], ['red', 0.82, 0.84], ['amber', 0.69, 0.84]]) {
        k.cyl('black', 0.062, 0.062, 0.03, s * x, y, TAIL + 0.01, 'z', 18);
        k.add(mat, new THREE.SphereGeometry(0.05, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), { p: [s * x, y, TAIL + 0.025], r: [Math.PI / 2, 0, 0], s: [1, 0.5, 1] });
      }
      k.rbox('red', 0.11, 0.035, 0.015, s * 0.8, 0.74, TAIL + 0.006, 0.005);
    }
    k.rbox('black', 1.8, 0.14, 0.09, 0, 0.6, TAIL + 0.01, 0.02);                 // rear crossmember
    for (const s of [-1, 1]) for (const x of [0.3, 0.42, 0.62, 0.74]) k.cyl('dark', 0.014, 0.014, 0.01, s * x, 0.6, TAIL + 0.058, 'z', 8);
    k.tube('tube', 0.028, [[-0.9, 0.62, 2.36], [-0.82, 0.52, 2.5], [-0.3, 0.45, 2.6], [0.3, 0.45, 2.6], [0.82, 0.52, 2.5], [0.9, 0.62, 2.36]], { bend: 0.1 });
    k.cyl('steel', 0.04, 0.04, 0.34, -0.66, 0.44, 2.42, 'z', 12);                // exhaust
    k.cyl('dark', 0.032, 0.032, 0.01, -0.66, 0.44, 2.592, 'z', 12);
    k.rbox('black', 0.46, 0.13, 0.02, -0.715, 1.02, TAIL + 0.012, 0.006);         // plate holder
    k.rbox('plate', 0.42, 0.1, 0.02, -0.715, 1.02, TAIL + 0.02, 0.004);
    // ladder
    const lx = [-0.5, -0.33];
    for (const x of lx) k.tube('tube', 0.017, [[x, 2.12, 2.1], [x, 2.16, 2.46], [x, 1.35, 2.5], [x, 1.16, 2.55], [x, 0.58, 2.55], [x, 0.56, 2.42]], { bend: 0.08, seg: 6 });
    for (const y of [0.72, 1.02, 1.34, 1.62, 1.9]) k.cyl('tube', 0.014, 0.014, 0.17, -0.415, y, y < 1.2 ? 2.55 : 2.49, 'x', 6);
  }

  // --- roof: black, domed, with a gutter and pressed ribs
  {
    const rf = rpoly([[-0.85, 0], [0.85, 0], [0.8, 0.12], [0.6, 0.165], [-0.6, 0.165], [-0.8, 0.12]], 0.09);
    const g = slab(rf, 3.34, 0.05, 3);
    const p = g.attributes.position;                                              // lower the leading edge
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.05 && p.getZ(i) < -1.4) p.setY(i, 0.05 + (p.getY(i) - 0.05) * 0.5);
    k.add('roof', g, { p: [0, GUTTER - 0.01, 0.735], crease: 0.6 });
    k.rbox('black', 1.76, 0.035, 3.36, 0, GUTTER, 0.735, 0.015);
    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) k.rbox('roof', 0.04, 0.02, 2.6, x, GUTTER + 0.157, 0.95, 0.008);
  }

  // --- nose
  k.rbox('paint', 1.02, 0.5, 0.06, 0, 0.96, NOSE - 0.01, 0.02);                   // grille surround
  k.rbox('dark', 0.86, 0.36, 0.06, 0, 0.98, NOSE - 0.02, 0.02);
  for (let i = 0; i < 7; i++) k.rbox('tube', 0.84, 0.02, 0.03, 0, 0.83 + i * 0.05, NOSE - 0.052, 0.006, [0.35, 0, 0]);
  for (const s of [-1, 1]) {
    k.rbox('black', 0.36, 0.46, 0.05, s * 0.71, 0.96, NOSE - 0.008, 0.03);        // lamp panel
    lamp(k, s * 0.7, 0.98, NOSE - 0.05, 0.12, 0.05);
    for (const y of [1.13, 0.8]) {
      k.cyl('black', 0.042, 0.042, 0.03, s * 0.84, y, NOSE - 0.035, 'z', 14);
      k.add('amber', new THREE.SphereGeometry(0.036, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), { p: [s * 0.84, y, NOSE - 0.048], r: [-Math.PI / 2, 0, 0], s: [1, 0.5, 1] });
    }
  }
  // winch bumper: swept ends, stepped centre
  {
    const b = poly([[-0.98, -2.16], [-0.98, -2.28], [-0.5, -2.46], [0.5, -2.46], [0.98, -2.28], [0.98, -2.16]]);
    const g = slab(b, 0.15, 0.015, 1); g.rotateX(Math.PI / 2);                    // shape y -> z
    k.add('black', g, { p: [0, 0.64, 0], crease: 0.4 });
    k.rbox('black', 0.62, 0.11, 0.24, 0, 0.74, -2.36, 0.03);
    k.rbox('dark', 0.34, 0.09, 0.03, 0, 0.64, -2.47, 0.01);
    k.cyl('steel', 0.02, 0.02, 0.3, 0, 0.665, -2.49, 'x', 8);
    k.add('steel', new THREE.TorusGeometry(0.042, 0.014, 6, 14, Math.PI * 1.5), { p: [0, 0.585, -2.5], r: [0, 0, 2.4] });
    for (const s of [-1, 1]) k.add('steel', new THREE.TorusGeometry(0.035, 0.012, 6, 12), { p: [s * 0.6, 0.62, -2.44] });
  }
  // bull bar
  {
    const z = -2.42, r = 0.027;
    k.tube('tube', r, [[-0.4, 0.7, z], [-0.4, 1.3, z + 0.03], [0.4, 1.3, z + 0.03], [0.4, 0.7, z]], { bend: 0.14 });
    for (const s of [-1, 1]) {
      k.tube('tube', r, [[s * 0.4, 1.2, z + 0.02], [s * 0.94, 1.18, z + 0.1], [s * 0.96, 0.7, z + 0.16]], { bend: 0.13 });
      k.tube('tube', r, [[s * 0.4, 0.8, z], [s * 0.955, 0.8, z + 0.15], [s * 0.94, 0.8, NOSE + 0.04]], { bend: 0.08 });
    }
    k.cyl('tube', r * 0.9, r * 0.9, 0.8, 0, 0.86, z + 0.01, 'x', 8);
    for (const s of [-1, 1]) { lamp(k, s * 0.17, 1.0, z - 0.08, 0.115, 0.1); k.cyl('black', 0.015, 0.015, 0.1, s * 0.17, 0.9, z - 0.02, 'y', 6); }
  }

  // --- external roll cage
  {
    const r = 0.027, T = GUTTER + 0.05;
    for (const s of [-1, 1]) {
      k.tube('tube', r, [[s * 0.93, 1.28, -1.04], [s * 0.93, 1.42, -1.13], [s * 0.87, T, -0.95], [s * 0.9, T + 0.03, 0.2], [s * 0.9, T + 0.03, TAIL - 0.02], [s * 0.94, 1.42, TAIL - 0.03], [s * 0.94, 1.26, TAIL - 0.05]], { bend: 0.1 });
      k.tube('tube', r, [[s * 0.955, 1.26, 1.1], [s * 0.955, 1.42, 1.1], [s * 0.9, T + 0.04, 1.1], [s * 0.6, T + 0.17, 1.1], [0, T + 0.17, 1.1]], { bend: 0.12 });
      k.tube('tube', r, [[s * 0.9, T + 0.02, 0.12], [s * 0.62, T + 0.16, 0.16], [0, T + 0.16, 0.16]], { bend: 0.12 });
      k.tube('tube', r * 0.9, [[s * 0.87, T, -0.93], [s * 0.62, T + 0.14, 0.14]], {});
      k.cyl('tube', r * 0.9, r * 0.9, 1.28, s * 0.95, 1.42, 1.74, 'z', 8);
    }
    k.cyl('tube', r, r, 1.74, 0, T, -0.95, 'x', 8);
    k.cyl('tube', r * 0.9, r * 0.9, 1.84, 0, 1.45, -1.13, 'x', 8);
    k.cyl('tube', r, r, 1.8, 0, T + 0.03, TAIL - 0.02, 'x', 8);
    for (const x of [-0.6, -0.21, 0.21, 0.6]) { k.cyl('black', 0.014, 0.014, 0.12, x, T + 0.05, -0.93, 'y', 6); lamp(k, x, T + 0.17, -1.0, 0.115, 0.12); k.add('black', new THREE.SphereGeometry(0.1, 16, 8), { p: [x, T + 0.17, -0.9] }); }
  }

  // --- roof rack
  {
    const y0 = GUTTER + 0.24, y1 = y0 + 0.2, z0 = 0.1, z1 = 2.22, xo = 0.76, xi = 0.64;
    const loop = (x, y, a, b) => [[-x, y, a], [x, y, a], [x, y, b], [-x, y, b]];
    k.tube('tube', 0.021, loop(xo, y1, z0, z1), { bend: 0.16, closed: true });
    k.tube('tube', 0.017, loop(xi, y0, z0 + 0.12, z1 - 0.12), { bend: 0.08, closed: true });
    k.box('black', xi * 2, 0.012, z1 - z0 - 0.24, 0, y0, (z0 + z1) / 2);
    for (let i = 0; i < 9; i++) k.rbox('tube', xi * 2, 0.018, 0.03, 0, y0 + 0.012, z0 + 0.22 + i * 0.21, 0.006);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const z = z0 + 0.22 + i * (z1 - z0 - 0.44) / 5;
      k.tube('tube', 0.014, [[s * xo, y1, z], [s * (xo - 0.01), y0 + 0.01, z], [s * xi, y0, z]], { bend: 0.08, seg: 6 });
    }
    for (const x of [-0.4, 0, 0.4]) for (const [a, b] of [[z0, z0 + 0.12], [z1, z1 - 0.12]])
      k.tube('tube', 0.014, [[x, y1, a], [x, y0 + 0.01, a], [x, y0, b]], { bend: 0.08, seg: 6 });
    for (const s of [-1, 1]) for (const z of [0.4, 1.1, 1.9]) k.rbox('black', 0.04, 0.12, 0.05, s * 0.58, y0 - 0.05, z, 0.01);
  }

  // --- snorkel up the left A pillar
  k.tube('black', 0.05, [[-0.86, 1.19, -1.62], [-0.9, 1.3, -1.5], [-0.97, 1.31, -1.14], [-0.99, 1.5, -1.07], [-0.96, 2.12, -0.9], [-0.96, 2.36, -0.9]], { bend: 0.12, seg: 12 });
  k.cyl('black', 0.05, 0.066, 0.08, -0.96, 2.38, -0.9, 'y', 14);
  k.cyl('black', 0.034, 0.07, 0.08, -0.96, 2.46, -0.9, 'y', 14);
  for (const [y, z] of [[1.66, -1.026], [1.96, -0.944]]) k.add('tube', new THREE.TorusGeometry(0.054, 0.01, 6, 16), { p: [-0.984 + (y - 1.5) * 0.04, y, z], r: [Math.PI / 2 - 0.26, 0, 0] });

  // --- cabin
  for (const s of [-1, 1]) for (const z of [-0.18, 0.72]) {
    k.rbox('dark', 0.5, 0.12, 0.48, s * 0.4, BELT + 0.02, z, 0.04);
    k.rbox('black', 0.48, 0.44, 0.13, s * 0.4, BELT + 0.2, z + 0.26, 0.05, [0.14, 0, 0]);
    k.rbox('black', 0.24, 0.14, 0.09, s * 0.4, BELT + 0.47, z + 0.31, 0.04);
  }
  k.rbox('dark', 1.6, 0.14, 0.24, 0, BELT + 0.05, -0.88, 0.04);
  k.add('black', new THREE.TorusGeometry(0.17, 0.015, 6, 22), { p: [0.4, BELT + 0.17, -0.64], r: [-0.45, 0, 0] });
  return k;
}

// number plate text, one shared texture
let plateMesh = null;
function plate() {
  if (typeof document === 'undefined') return null;
  if (!plateMesh) {
    const c = document.createElement('canvas'); c.width = 420; c.height = 100;
    const x = c.getContext('2d');
    x.fillStyle = '#f3f1e6'; x.fillRect(0, 0, 420, 100);
    x.fillStyle = '#16181c'; x.font = '800 74px "Montserrat","Liberation Sans",Arial,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DEF 110', 210, 54);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.095), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  }
  return plateMesh.clone();
}

let bodyKit = null, wheelKit = null;
function addWheel(parent, x, y, z, side) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const face = new THREE.Group(); spin.add(face);
  if (side < 0) face.rotation.y = Math.PI;      // outer face points away from the car
  wheelKit.build(face);
  g.userData = { spin, r: TYRE_R };
  return g;
}

export function makeDefender() {
  bodyKit ||= buildBody(); wheelKit ||= buildWheel();
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  bodyKit.build(b);
  const spare = addWheel(b, 0.2, 1.1, TAIL + 0.19, 1);
  spare.rotation.y = -Math.PI / 2;               // outer face towards the rear
  const pl = plate(); if (pl) { pl.position.set(-0.715, 1.02, TAIL + 0.032); b.add(pl); }
  const wheels = [[-1, -WB], [1, -WB], [-1, WB], [1, WB]].map(([s, z]) => addWheel(g, s * 0.82, TYRE_R, z, s));
  g.userData = { body: b, wheels };
  g.rotation.order = 'YXZ';
  return g;
}
