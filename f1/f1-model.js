// Unbranded 2026-style Formula 1 car, built procedurally from the reference sheets
// in the project's F1/ folder. 2026 cues: narrower, simpler front wing with a
// full-width mainplane and two flaps that sweep up into small rounded endplates;
// nose tip sitting on the mainplane; slimmer sidepods; flatter floor with a short
// diffuser; three-element rear wing with rounded endplates and no beam wing.
// Front faces -z, ground at y = 0, units are metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const F1_PAINT = '#ff8000', F1_CARBON = '#1c1f23';
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
const MAT = {
  paint: std(F1_PAINT, { roughness: 0.34 }),
  white: std('#efeee9', { roughness: 0.35 }),
  carbon: std(F1_CARBON, { roughness: 0.68, metalness: 0.05 }),
  dark: std('#0c0d0f', { roughness: 0.85 }),
  rubber: std('#222427', { roughness: 0.9 }),
  rim: std('#2c3035', { roughness: 0.35, metalness: 0.5 }),
  steel: std('#b5bac0', { roughness: 0.3, metalness: 0.6 }),
  visor: std('#1e2a33', { roughness: 0.1, metalness: 0.3 }),
  red: std('#ff2a1f', { roughness: 0.3, emissive: '#ff1a10', emissiveIntensity: 0.9 }),
};

// ------------------------------------------------------------------ kit
class Kit {
  constructor() { this.parts = {}; }
  add(mat, geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    (this.parts[mat] ||= []).push(g);
    return this;
  }
  // also adds the mirror image (x -> -x)
  addSym(mat, geo, o = {}) {
    this.add(mat, geo, o);
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    const { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = o;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
    flipWinding(g);
    g.computeVertexNormals();
    return this.add(mat, g);
  }
  rbox(mat, w, h, d, x, y, z, rad = 0.01, r = [0, 0, 0], sym = false) {
    const R = Math.min(rad, w / 2.01, h / 2.01, d / 2.01);
    const g = new RoundedBoxGeometry(w, h, d, 2, R);
    return sym ? this.addSym(mat, g, { p: [x, y, z], r }) : this.add(mat, g, { p: [x, y, z], r });
  }
  tube(mat, rad, pts, sym = false, seg = 6) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
    const g = new THREE.TubeGeometry(c, Math.max(8, pts.length * 8), rad, seg, false);
    return sym ? this.addSym(mat, g) : this.add(mat, g);
  }
  rod(mat, rad, a, b, sym = false) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(rad, rad, L, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate(...A.clone().add(B).multiplyScalar(0.5).toArray());
    return sym ? this.addSym(mat, g) : this.add(mat, g);
  }
  build(parent) {
    this.merged ||= {};
    for (const [k, list] of Object.entries(this.parts)) {
      this.merged[k] ||= mergeGeometries(list);
      const m = new THREE.Mesh(this.merged[k], MAT[k]);
      m.castShadow = true; m.receiveShadow = true;
      parent.add(m);
    }
  }
}
function flipWinding(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    for (let c = 0; c < 3; c++) { const t = p.getComponent(i + 1, c); p.setComponent(i + 1, c, p.getComponent(i + 2, c)); p.setComponent(i + 2, c, t); }
  }
  p.needsUpdate = true;
}

// rings (arrays of Vector3, equal length, closed loops) -> smooth skin + flat end caps
function skin(rings, { capStart = true, capEnd = true } = {}) {
  const n = rings[0].length, pos = [], idx = [];
  for (const r of rings) for (const v of r) pos.push(v.x, v.y, v.z);
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = i * n + k, b = i * n + (k + 1) % n, c = (i + 1) * n + k, d = (i + 1) * n + (k + 1) % n;
    idx.push(a, b, c, b, d, c);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setIndex(idx); body.computeVertexNormals();
  const out = [body.toNonIndexed()];
  const cap = (r, flip) => {
    const c = r.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / n), P = [];
    for (let k = 0; k < n; k++) {
      const a = r[k], b = r[(k + 1) % n];
      if (flip) P.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z); else P.push(c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    out.push(g);
  };
  if (capStart) cap(rings[0], false);
  if (capEnd) cap(rings[rings.length - 1], true);
  return mergeGeometries(out);
}

// Catmull-Rom through a list of keyframes {t, ...numbers}
function spline(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const u = Math.min(1, Math.max(0, (t - k1.t) / (k2.t - k1.t))), u2 = u * u, u3 = u2 * u;
  const o = {};
  for (const key of Object.keys(k1)) {
    const p0 = k0[key], p1 = k1[key], p2 = k2[key], p3 = k3[key];
    o[key] = 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  }
  return o;
}

// Lofted body along z. Each key: {t: z, cx, cy, w (half width), ht (top), hb (bottom), n (squareness)}
function loft(keys, steps = 48, seg = 28, opts) {
  const z0 = keys[0].t, z1 = keys[keys.length - 1].t, rings = [];
  for (let i = 0; i <= steps; i++) {
    const s = spline(keys, z0 + (z1 - z0) * i / steps), z = z0 + (z1 - z0) * i / steps, ring = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), e = 2 / s.n;
      ring.push(new THREE.Vector3(s.cx + s.w * Math.sign(c) * Math.abs(c) ** e,
        s.cy + (sn > 0 ? s.ht : s.hb) * Math.sign(sn) * Math.abs(sn) ** e, z));
    }
    rings.push(ring);
  }
  return skin(rings, opts);
}

// Airfoil swept along x. fn(x) -> {z (leading edge), y, c (chord), p (pitch, + = trailing edge up), t (thickness)}
const FOIL = (() => {
  const up = [], lo = [], N = 10;
  for (let i = 0; i <= N; i++) {
    const u = (1 - Math.cos((i / N) * Math.PI)) / 2;
    const yt = 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    up.push([u, yt]); lo.push([u, -yt]);
  }
  return [...up, ...lo.slice(1, -1).reverse()];
})();
function wing(x0, x1, fn, steps = 20) {
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 + (x1 - x0) * i / steps, s = fn(x), cp = Math.cos(s.p), sp = Math.sin(s.p), ring = [];
    for (const [u, v] of FOIL) {
      const a = u * s.c, b = v * s.t * s.c;
      ring.push(new THREE.Vector3(x, s.y + a * sp + b * cp, s.z + a * cp - b * sp));
    }
    rings.push(ring);
  }
  return skin(rings);
}

// flat plate from a (z, y) outline, extruded along x and centred on x = 0
function sidePlate(pts, thick) {
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 8 });
  if (g.index) g = g.toNonIndexed();
  g.translate(0, 0, -thick / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); p.setX(i, Z); p.setZ(i, X); }
  flipWinding(g);                       // the x/z swap mirrors the mesh
  g.deleteAttribute('normal'); g.computeVertexNormals();
  return g;
}
// rounded outline helper (z, y) points with corner radius
function rounded(pts, r = 0.03) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = new THREE.Vector2(...pts[(i - 1 + n) % n]), b = new THREE.Vector2(...pts[i]), c = new THREE.Vector2(...pts[(i + 1) % n]);
    const d = Math.min(r, a.distanceTo(b) * 0.45, c.distanceTo(b) * 0.45);
    const s = b.clone().add(a.clone().sub(b).setLength(d)), e = b.clone().add(c.clone().sub(b).setLength(d));
    for (let j = 0; j <= 4; j++) { const t = j / 4; out.push([(1 - t) ** 2 * s.x + 2 * (1 - t) * t * b.x + t * t * e.x, (1 - t) ** 2 * s.y + 2 * (1 - t) * t * b.y + t * t * e.y]); }
  }
  return out;
}

// ------------------------------------------------------------------ dimensions
const FA = -1.72, RA = 1.62;          // axle z (wheelbase 3.34)
const TR = 0.36;                      // tyre radius
const FX = 0.79, RX = 0.77;           // wheel centre x (track / 2)
const FW = 0.30, RW = 0.38;           // tyre widths

// ------------------------------------------------------------------ body
function buildBody() {
  const k = new Kit();
  // Two-tone helper: a carbon skin over the lower half of a loft (papaya above, black below)
  const lower = (keys, inf = 0.005) => keys.map(q => ({ ...q, w: q.w + inf, ht: 0.012, hb: q.hb + inf }));

  // --- nose + monocoque + engine cover, one smooth loft
  const MAIN = [
    { t: -2.66, cx: 0, cy: 0.17, w: 0.04, ht: 0.03, hb: 0.03, n: 2.4 },
    { t: -2.4, cx: 0, cy: 0.22, w: 0.07, ht: 0.055, hb: 0.05, n: 2.8 },
    { t: -1.95, cx: 0, cy: 0.33, w: 0.105, ht: 0.085, hb: 0.08, n: 3.0 },
    { t: -1.45, cx: 0, cy: 0.43, w: 0.16, ht: 0.115, hb: 0.13, n: 3.4 },
    { t: -0.95, cx: 0, cy: 0.48, w: 0.24, ht: 0.15, hb: 0.21, n: 3.8 },
    { t: -0.5, cx: 0, cy: 0.47, w: 0.29, ht: 0.18, hb: 0.26, n: 3.8 },
    { t: -0.1, cx: 0, cy: 0.5, w: 0.26, ht: 0.23, hb: 0.29, n: 3.2 },
    { t: 0.15, cx: 0, cy: 0.57, w: 0.19, ht: 0.4, hb: 0.36, n: 3.0 },
    { t: 0.55, cx: 0, cy: 0.52, w: 0.19, ht: 0.3, hb: 0.31, n: 3.0 },
    { t: 1.05, cx: 0, cy: 0.45, w: 0.15, ht: 0.2, hb: 0.25, n: 2.8 },
    { t: 1.55, cx: 0, cy: 0.39, w: 0.1, ht: 0.12, hb: 0.2, n: 2.6 },
    { t: 2.0, cx: 0, cy: 0.36, w: 0.05, ht: 0.07, hb: 0.1, n: 2.4 },
    { t: 2.2, cx: 0, cy: 0.35, w: 0.03, ht: 0.04, hb: 0.05, n: 2.2 },
  ];
  k.add('paint', loft(MAIN, 64, 32));
  k.add('carbon', loft(lower(MAIN.slice(0, 7)), 40, 32));          // carbon underside of nose + tub

  // --- sidepods: high letterbox inlet, flat top, deep black undercut, tight coke bottle
  const POD = [
    { t: -0.62, cx: 0.43, cy: 0.51, w: 0.13, ht: 0.08, hb: 0.09, n: 3.6 },
    { t: -0.35, cx: 0.47, cy: 0.49, w: 0.18, ht: 0.1, hb: 0.14, n: 4.0 },
    { t: 0.15, cx: 0.46, cy: 0.43, w: 0.18, ht: 0.11, hb: 0.17, n: 3.6 },
    { t: 0.7, cx: 0.37, cy: 0.35, w: 0.14, ht: 0.09, hb: 0.15, n: 3.0 },
    { t: 1.2, cx: 0.25, cy: 0.3, w: 0.08, ht: 0.07, hb: 0.12, n: 2.6 },
    { t: 1.55, cx: 0.16, cy: 0.27, w: 0.04, ht: 0.04, hb: 0.08, n: 2.2 },
  ];
  k.addSym('paint', loft(POD, 40, 24, { capStart: false }));
  k.addSym('carbon', loft(lower(POD.slice(0, 5)), 32, 24, { capStart: false }));
  k.addSym('dark', loft([                                            // letterbox inlet mouth
    { t: -0.63, cx: 0.43, cy: 0.525, w: 0.115, ht: 0.05, hb: 0.055, n: 4 },
    { t: -0.57, cx: 0.43, cy: 0.525, w: 0.115, ht: 0.05, hb: 0.055, n: 4 },
  ], 2, 24));
  // floor fences under the sidepod inlet
  for (const [x, h] of [[0.34, 0.2], [0.44, 0.17], [0.54, 0.14]])
    k.add('carbon', sidePlate(rounded([[-1.0, 0.085], [-0.4, 0.085], [-0.45, 0.085 + h], [-0.85, 0.085 + h * 0.6]], 0.03), 0.01), { p: [x, 0, 0] })
     .add('carbon', sidePlate(rounded([[-1.0, 0.085], [-0.4, 0.085], [-0.45, 0.085 + h], [-0.85, 0.085 + h * 0.6]], 0.03), 0.01), { p: [-x, 0, 0] });

  // --- cockpit opening, helmet, steering wheel
  k.add('dark', loft([
    { t: -0.85, cx: 0, cy: 0.625, w: 0.12, ht: 0.03, hb: 0.03, n: 2.4 },
    { t: -0.6, cx: 0, cy: 0.645, w: 0.2, ht: 0.03, hb: 0.03, n: 3 },
    { t: -0.2, cx: 0, cy: 0.665, w: 0.21, ht: 0.03, hb: 0.03, n: 3 },
    { t: 0.0, cx: 0, cy: 0.695, w: 0.17, ht: 0.03, hb: 0.03, n: 2.6 },
  ], 16, 24));
  k.add('white', new THREE.SphereGeometry(0.125, 24, 16), { p: [0, 0.79, -0.2], s: [0.92, 0.95, 1.08] });
  k.add('visor', new THREE.SphereGeometry(0.127, 24, 12, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.22), { p: [0, 0.79, -0.2], s: [0.92, 0.95, 1.08] });
  k.rbox('carbon', 0.3, 0.04, 0.12, 0, 0.67, -0.6, 0.01, [-0.25, 0, 0]);

  // --- airbox: big black intake above the driver's head, carbon surround, camera pod on top
  k.add('carbon', loft([
    { t: 0.02, cx: 0, cy: 0.885, w: 0.12, ht: 0.085, hb: 0.07, n: 2.6 },
    { t: 0.12, cx: 0, cy: 0.885, w: 0.12, ht: 0.085, hb: 0.07, n: 2.6 },
    { t: 0.35, cx: 0, cy: 0.84, w: 0.1, ht: 0.07, hb: 0.08, n: 2.6 },
  ], 6, 24));
  k.add('dark', loft([
    { t: 0.015, cx: 0, cy: 0.89, w: 0.095, ht: 0.065, hb: 0.05, n: 2.4 },
    { t: 0.03, cx: 0, cy: 0.89, w: 0.095, ht: 0.065, hb: 0.05, n: 2.4 },
  ], 2, 24));
  k.rod('carbon', 0.012, [0, 0.96, 0.1], [0, 1.0, 0.1]);
  k.rbox('carbon', 0.2, 0.03, 0.05, 0, 1.01, 0.1, 0.012);

  // --- halo
  k.tube('carbon', 0.024, [[-0.17, 0.66, 0.04], [-0.2, 0.8, -0.04], [-0.23, 0.885, -0.2], [-0.21, 0.91, -0.4],
    [-0.12, 0.925, -0.55], [0, 0.93, -0.6], [0.12, 0.925, -0.55], [0.21, 0.91, -0.4], [0.23, 0.885, -0.2], [0.2, 0.8, -0.04], [0.17, 0.66, 0.04]], false, 8);
  k.tube('carbon', 0.026, [[0, 0.93, -0.6], [0, 0.82, -0.7], [0, 0.6, -0.8]], false, 8);
  k.rbox('carbon', 0.07, 0.05, 0.08, 0.17, 0.66, 0.04, 0.02, [0, 0, 0], true);

  // --- mirrors on long stalks, nose antenna
  k.rod('carbon', 0.008, [0.25, 0.6, -0.72], [0.44, 0.67, -0.74], true);
  k.rbox('carbon', 0.17, 0.055, 0.06, 0.5, 0.68, -0.74, 0.02, [0, 0, 0], true);
  k.rbox('dark', 0.14, 0.035, 0.01, 0.5, 0.68, -0.775, 0.005, [0, 0, 0], true);
  k.rod('carbon', 0.004, [0.05, 0.58, -1.2], [0.05, 0.78, -1.22]);

  // --- floor
  const fl = new THREE.Shape(rounded([[-1.3, 0.12], [-0.9, 0.62], [-0.3, 0.7], [1.0, 0.7], [1.2, 0.52], [1.6, 0.48], [2.15, 0.48],
    [2.15, -0.48], [1.6, -0.48], [1.2, -0.52], [1.0, -0.7], [-0.3, -0.7], [-0.9, -0.62], [-1.3, -0.12]].map(([z, x]) => [x, z]), 0.08)
    .map(([x, z]) => new THREE.Vector2(x, z)));
  const floor = new THREE.ExtrudeGeometry(fl, { depth: 0.025, bevelEnabled: false, curveSegments: 4 });
  floor.rotateX(Math.PI / 2); floor.translate(0, 0.085, 0);
  k.add('carbon', floor);
  k.add('carbon', sidePlate(rounded([[-0.3, 0.06], [0.9, 0.06], [0.9, 0.16], [0.1, 0.12]], 0.02), 0.012), { p: [0.69, 0, 0] });
  k.add('carbon', sidePlate(rounded([[-0.3, 0.06], [0.9, 0.06], [0.9, 0.16], [0.1, 0.12]], 0.02), 0.012), { p: [-0.69, 0, 0] });
  k.rbox('carbon', 0.012, 0.2, 0.25, 0.6, 0.18, 1.1, 0.006, [0, 0.25, 0], true);
  k.rbox('carbon', 0.92, 0.02, 0.62, 0, 0.18, 1.86, 0.008, [-0.3, 0, 0]);
  for (const x of [0.15, 0.32, 0.46]) k.rbox('carbon', 0.012, 0.14, 0.6, x, 0.22, 1.86, 0.005, [-0.3, 0, 0], true);

  // --- front wing: carbon mainplane + lower flap, papaya top flap, papaya-tipped endplates, outboard blade
  const SPAN = 0.86;
  k.addSym('carbon', wing(0.0, SPAN, x => {
    const u = x / SPAN; return { z: -2.76 + 0.08 * u * u, y: 0.085 + 0.03 * u ** 3, c: 0.25 - 0.05 * u, p: 0.1 + 0.1 * u, t: 0.11 };
  }));
  k.addSym('carbon', wing(0.08, SPAN - 0.01, x => {
    const u = (x - 0.08) / (SPAN - 0.08); return { z: -2.56 + 0.06 * u, y: 0.135 + 0.08 * u ** 2.2, c: 0.16, p: 0.42 + 0.2 * u, t: 0.1 };
  }));
  k.addSym('paint', wing(0.1, SPAN - 0.01, x => {
    const u = (x - 0.1) / (SPAN - 0.1); return { z: -2.46 + 0.05 * u, y: 0.2 + 0.13 * u ** 2.2, c: 0.13, p: 0.75 + 0.12 * u, t: 0.1 };
  }));
  const epLo = sidePlate(rounded([[-2.78, 0.05], [-2.3, 0.05], [-2.25, 0.18], [-2.72, 0.17]], 0.04), 0.014);
  const epHi = sidePlate(rounded([[-2.72, 0.165], [-2.25, 0.175], [-2.32, 0.39], [-2.54, 0.37]], 0.06), 0.014);
  for (const sx of [1, -1]) {
    k.add('carbon', epLo, { p: [sx * SPAN, 0, 0] }); k.add('paint', epHi, { p: [sx * SPAN, 0, 0] });
    k.rbox('carbon', 0.11, 0.012, 0.36, sx * (SPAN + 0.055), 0.07, -2.58, 0.005, [0, sx * 0.12, sx * -0.06]);   // outboard footplate blade
  }
  k.rbox('carbon', 0.012, 0.08, 0.16, 0.05, 0.13, -2.6, 0.004, [0, 0, 0], true);

  // --- rear wing: carbon mainplane, papaya flap + endplates, twin pylons, no beam wing
  const RS = 0.5;
  k.addSym('carbon', wing(0, RS, x => { const u = x / RS; return { z: 2.28, y: 0.79 - 0.02 * u ** 4, c: 0.27, p: -0.05, t: 0.12 }; }));
  k.addSym('paint', wing(0, RS - 0.01, x => { const u = x / RS; return { z: 2.5, y: 0.84 - 0.015 * u ** 4, c: 0.13, p: 0.55, t: 0.1 }; }));
  k.addSym('carbon', wing(0, RS - 0.01, x => ({ z: 2.6, y: 0.91, c: 0.08, p: 0.9, t: 0.1 })));
  const rep = sidePlate(rounded([[2.18, 0.45], [2.75, 0.45], [2.78, 0.76], [2.7, 0.96], [2.42, 0.97], [2.2, 0.84]], 0.08), 0.016);
  k.add('paint', rep, { p: [RS, 0, 0] }); k.add('paint', rep, { p: [-RS, 0, 0] });
  const pyl = sidePlate(rounded([[2.0, 0.4], [2.18, 0.4], [2.42, 0.8], [2.3, 0.82]], 0.03), 0.018);
  k.add('carbon', pyl, { p: [0.07, 0, 0] }); k.add('carbon', pyl, { p: [-0.07, 0, 0] });
  k.rbox('carbon', 0.14, 0.12, 0.45, 0, 0.33, 2.2, 0.03);
  k.rbox('red', 0.1, 0.05, 0.02, 0, 0.3, 2.43, 0.01);
  k.add('dark', new THREE.CylinderGeometry(0.045, 0.05, 0.12, 14, 1, true), { p: [0, 0.43, 2.18], r: [Math.PI / 2 - 0.15, 0, 0] });
  k.add('steel', new THREE.TorusGeometry(0.047, 0.008, 6, 16), { p: [0, 0.44, 2.24], r: [-0.15, 0, 0] });

  // --- suspension: inboard pick-ups kept inside the chassis / gearbox
  const FH = [FX - FW / 2 - 0.05, TR, FA], RH = [RX - RW / 2 - 0.06, TR, RA];
  for (const [a, b] of [[[0.04, 0.44, FA - 0.25], [FH[0], 0.46, FA]], [[0.04, 0.44, FA + 0.25], [FH[0], 0.46, FA]],
    [[0.04, 0.31, FA - 0.3], [FH[0], 0.24, FA]], [[0.04, 0.31, FA + 0.3], [FH[0], 0.24, FA]], [[0.04, 0.44, FA + 0.15], [FH[0] - 0.02, 0.26, FA]],
    [[0.04, 0.38, FA - 0.06], [FH[0], 0.34, FA - 0.04]]]) k.rod('carbon', 0.016, a, b, true);
  for (const [a, b] of [[[0.03, 0.42, RA - 0.3], [RH[0], 0.5, RA]], [[0.03, 0.42, RA + 0.12], [RH[0], 0.5, RA]],
    [[0.03, 0.26, RA - 0.3], [RH[0], 0.22, RA]], [[0.03, 0.26, RA + 0.12], [RH[0], 0.22, RA]], [[0.03, 0.3, RA - 0.05], [RH[0], 0.48, RA]]]) k.rod('carbon', 0.016, a, b, true);
  k.rbox('carbon', 0.12, 0.28, 0.26, FH[0], TR, FA, 0.05, [0, 0, 0], true);
  k.rbox('carbon', 0.14, 0.3, 0.3, RH[0], TR, RA, 0.05, [0, 0, 0], true);
  return k;
}

// ------------------------------------------------------------------ wheels
function buildWheel(width) {
  const k = new Kit(), w = width / 2;
  const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); return g; };
  // slick tyre with rounded shoulders (low-profile 18-inch)
  k.add('rubber', lathe([[0.24, -w * 0.92], [0.29, -w], [0.33, -w * 0.98], [0.352, -w * 0.88], [0.36, -w * 0.65],
    [0.36, w * 0.65], [0.352, w * 0.88], [0.33, w * 0.98], [0.29, w], [0.24, w * 0.92]], 48));
  // white sidewall band (outer face)
  k.add('white', new THREE.TorusGeometry(0.31, 0.006, 4, 48), { p: [w * 0.995, 0, 0], r: [0, Math.PI / 2, 0] });
  // dark rim, recessed face, centre-lock nut
  k.add('rim', lathe([[0.235, w * 0.9], [0.235, -w * 0.9], [0.2, -w * 0.7], [0.2, w * 0.6]], 36));
  k.add('rim', new THREE.CylinderGeometry(0.21, 0.21, 0.02, 36), { p: [w * 0.7, 0, 0], r: [0, 0, Math.PI / 2] });
  k.add('paint', new THREE.TorusGeometry(0.19, 0.008, 4, 48), { p: [w * 0.72, 0, 0], r: [0, Math.PI / 2, 0] });
  k.add('paint', new THREE.CylinderGeometry(0.045, 0.05, 0.05, 6), { p: [w * 0.74, 0, 0], r: [0, 0, Math.PI / 2] });
  return k;
}

let bodyKit = null, frontKit = null, rearKit = null;
function addWheel(parent, kit, x, z, side) {
  const g = new THREE.Group(); g.position.set(x, TR, z); parent.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const face = new THREE.Group(); face.scale.x = side; spin.add(face);
  kit.build(face);
  g.userData = { spin, r: TR };
  return g;
}

// Returns a Group. userData.wheels: [{spin, r}], userData.front: front wheel groups (for steering).
export function makeF1() {
  bodyKit ||= buildBody(); frontKit ||= buildWheel(FW); rearKit ||= buildWheel(RW);
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  bodyKit.build(b);
  const fl = addWheel(g, frontKit, -FX, FA, -1), fr = addWheel(g, frontKit, FX, FA, 1);
  const rl = addWheel(g, rearKit, -RX, RA, -1), rr = addWheel(g, rearKit, RX, RA, 1);
  g.userData = { body: b, wheels: [fl, fr, rl, rr].map(w => w.userData), front: [fl, fr] };
  return g;
}
