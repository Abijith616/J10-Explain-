// Unbranded modern Formula 1 car (red), built procedurally from the reference
// renders in the project's F1/ folder (front, side, rear, top, clay views).
// Key cues: broad flat-topped nose, multi-element front wing with tall red
// sail endplates, flat carbon wishbones, wide bulging sidepods with a scoop
// inlet and deep undercut, big floor boards, tall airbox with camera pod,
// smooth engine cover, swan-neck rear wing, red wheel covers + yellow bands.
// No logos, numbers or sponsor marks. Front faces -z, ground y = 0, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const F1_PAINT = '#c00d06', F1_CARBON = '#17181b';
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, flatShading: true, ...o });
const MAT = {
  paint: phys(F1_PAINT, { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
  carbon: phys(F1_CARBON, { roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.35 }),
  dark: phys('#070708', { roughness: 0.85 }),
  rubber: phys('#1f2023', { roughness: 0.88, envMapIntensity: 0.4 }),
  rim: phys('#2a2c30', { roughness: 0.35, metalness: 0.6 }),
  steel: phys('#b9bec4', { roughness: 0.25, metalness: 0.9 }),
  white: phys('#f1f1ee', { roughness: 0.3, clearcoat: 0.8 }),
  yellow: phys('#f3c300', { roughness: 0.45, side: THREE.DoubleSide }),
  visor: phys('#141c24', { roughness: 0.05, metalness: 0.4, clearcoat: 1 }),
  red: phys('#ff2a1f', { roughness: 0.3, emissive: '#ff1a10', emissiveIntensity: 1.2 }),
};

export const F1_MAT = MAT;
export const COCKPIT = { z: -0.47, y: 0.83 };   // driver's head position (car frame)
const HZ = COCKPIT.z, HY = COCKPIT.y;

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
    const g = new THREE.TubeGeometry(c, Math.max(6, pts.length * 3), rad, seg, false);
    return sym ? this.addSym(mat, g) : this.add(mat, g);
  }
  rod(mat, rad, a, b, sym = false) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(rad, rad, L, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate(...A.clone().add(B).multiplyScalar(0.5).toArray());
    return sym ? this.addSym(mat, g) : this.add(mat, g);
  }
  strut(mat, a, b, w = 0.05, t = 0.018, sym = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new RoundedBoxGeometry(w, t, L, 2, Math.min(t / 2.01, 0.008));
    const m = new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 1, 0));
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(m)));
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

// Lofted body along z. Each key: {t: z, cx, cy, w (half width), ht (top), hb (bottom), nt, nb (squareness top / bottom)}
function loft(keys, steps = 48, seg = 32, opts) {
  const z0 = keys[0].t, z1 = keys[keys.length - 1].t, rings = [], base = (z1 - z0) / steps, zs = [z0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i].t, b = keys[i + 1].t, m = Math.max(1, Math.ceil((b - a) / base - 0.01));
    for (let j = 1; j <= m; j++) zs.push(a + (b - a) * j / m);
  }
  for (const z of zs) {
    const s = spline(keys, z), ring = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), e = 2 / (sn >= 0 ? s.nt : s.nb);
      ring.push(new THREE.Vector3(s.cx + s.w * Math.sign(c) * Math.abs(c) ** e,
        s.cy + (sn >= 0 ? s.ht : s.hb) * Math.sign(sn) * Math.abs(sn) ** e, z));
    }
    rings.push(ring);
  }
  return skin(rings, opts);
}

// Airfoil swept along x. fn(x) -> {z (leading edge), y, c (chord), p (pitch, + = trailing edge up), t (thickness)}
const FOIL = (() => {
  const up = [], lo = [], N = 5;
  for (let i = 0; i <= N; i++) {
    const u = (1 - Math.cos((i / N) * Math.PI)) / 2;
    const yt = 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    up.push([u, yt]); lo.push([u, -yt]);
  }
  return [...up, ...lo.slice(1, -1).reverse()];
})();
function wing(x0, x1, fn, steps = 8) {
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
const FA = -1.8, RA = 1.7;            // axle z (wheelbase 3.5)
const TR = 0.36;                      // tyre radius
const FX = 0.8, RX = 0.78;            // wheel centre x
const FW = 0.32, RW = 0.4;            // tyre widths
const K = (t, cx, cy, w, ht, hb, nt, nb) => ({ t, cx, cy, w, ht, hb, nt, nb });
// carbon skin over the lower half of a loft
const lower = (keys, inf = 0.006) => keys.map(q => ({ ...q, w: q.w + inf, ht: 0.015, hb: q.hb + inf, nt: 2 }));

function buildBody() {
  const k = new Kit();

  // --- broad flat-topped nose -> monocoque -> engine cover
  const MAIN = [
    K(-3.0, 0, 0.19, 0.012, 0.007, 0.007, 2.2, 2.2),
    K(-2.985, 0, 0.192, 0.075, 0.03, 0.03, 2.6, 2.3),
    K(-2.95, 0, 0.2, 0.12, 0.045, 0.045, 3.2, 2.4),
    K(-2.75, 0, 0.225, 0.15, 0.06, 0.06, 4, 2.6),
    K(-2.3, 0, 0.3, 0.155, 0.08, 0.08, 4.4, 2.8),
    K(-1.8, 0, 0.4, 0.16, 0.1, 0.11, 4.4, 3.0),
    K(-1.3, 0, 0.48, 0.19, 0.12, 0.15, 4.2, 3.2),
    K(-0.95, 0, 0.53, 0.25, 0.15, 0.22, 4.0, 3.4),
    K(-0.6, 0, 0.52, 0.29, 0.17, 0.27, 3.8, 3.6),
    K(-0.25, 0, 0.53, 0.28, 0.2, 0.3, 3.4, 3.6),
    K(0.05, 0, 0.56, 0.22, 0.3, 0.33, 3.0, 3.4),
    K(0.4, 0, 0.55, 0.2, 0.3, 0.32, 3.0, 3.2),
    K(0.85, 0, 0.51, 0.19, 0.25, 0.29, 3.0, 3.0),
    K(1.3, 0, 0.46, 0.15, 0.18, 0.26, 2.8, 2.8),
    K(1.7, 0, 0.42, 0.1, 0.12, 0.22, 2.6, 2.6),
    K(2.1, 0, 0.38, 0.05, 0.07, 0.12, 2.4, 2.4),
    K(2.3, 0, 0.37, 0.03, 0.04, 0.06, 2.2, 2.2),
  ];
  k.add('paint', loft(MAIN, 22, 14));
  k.add('carbon', loft(lower(MAIN.slice(0, 9)), 16, 14));
  k.add('paint', loft([
    K(-0.72, 0, 0.56, 0.42, 0.09, 0.1, 4.5, 3),
    K(-0.3, 0, 0.55, 0.6, 0.14, 0.12, 4.5, 3),
    K(0.3, 0, 0.5, 0.66, 0.17, 0.14, 4.2, 3),
    K(0.85, 0, 0.42, 0.56, 0.16, 0.14, 4.0, 3),
    K(1.3, 0, 0.34, 0.4, 0.12, 0.12, 3.6, 3),
    K(1.7, 0, 0.28, 0.2, 0.08, 0.1, 3.0, 3),
    K(1.85, 0, 0.27, 0.06, 0.03, 0.04, 2.4, 2.4),
  ], 14, 14));

  // --- airbox pod above the driver's head: dark inlet, camera pod on a post, side ears
  k.add('paint', loft([
    K(-0.14, 0, 0.92, 0.13, 0.1, 0.1, 2.8, 2.8),
    K(0.05, 0, 0.92, 0.13, 0.1, 0.12, 2.8, 2.8),
    K(0.4, 0, 0.84, 0.11, 0.08, 0.12, 2.8, 2.8),
    K(0.8, 0, 0.76, 0.08, 0.05, 0.1, 2.6, 2.6),
  ], 6, 14, { capStart: false }));
  k.add('dark', loft([K(-0.15, 0, 0.92, 0.118, 0.09, 0.09, 2.8, 2.8), K(-0.06, 0, 0.92, 0.1, 0.075, 0.075, 2.8, 2.8)], 1, 18));
  k.add('paint', loft([K(-0.17, 0, 0.92, 0.135, 0.105, 0.105, 2.8, 2.8), K(-0.13, 0, 0.92, 0.135, 0.105, 0.105, 2.8, 2.8)], 1, 18));
  k.add('carbon', sidePlate(rounded([[-0.02, 1.0], [0.22, 1.0], [0.24, 1.08], [0.08, 1.08]], 0.02), 0.03));
  k.add('carbon', loft([K(-0.04, 0, 1.095, 0.02, 0.015, 0.015, 2, 2), K(0.0, 0, 1.095, 0.17, 0.016, 0.016, 2.6, 2.6),
    K(0.12, 0, 1.095, 0.17, 0.016, 0.016, 2.6, 2.6), K(0.16, 0, 1.095, 0.02, 0.01, 0.01, 2, 2)], 4, 10));
  k.rbox('carbon', 0.12, 0.018, 0.12, 0.17, 0.93, 0.0, 0.008, [0, 0, -0.15], true);

  // --- sidepods: scoop inlet, deep undercut, wide shoulder, downwash ramp to the floor
  const POD = [
    K(-0.8, 0.45, 0.56, 0.12, 0.055, 0.05, 4, 4),
    K(-0.62, 0.5, 0.55, 0.2, 0.1, 0.12, 4, 2.6),
    K(-0.2, 0.53, 0.5, 0.24, 0.17, 0.17, 3.4, 2.6),
    K(0.3, 0.5, 0.44, 0.25, 0.21, 0.2, 3.0, 2.6),
    K(0.8, 0.44, 0.36, 0.22, 0.2, 0.22, 2.8, 2.6),
    K(1.2, 0.35, 0.28, 0.18, 0.15, 0.19, 2.6, 2.4),
    K(1.55, 0.25, 0.22, 0.1, 0.1, 0.13, 2.4, 2.4),
    K(1.78, 0.17, 0.2, 0.04, 0.05, 0.09, 2.2, 2.2),
  ];
  k.addSym('paint', loft(POD, 12, 14, { capStart: false }));
  k.addSym('carbon', loft(lower(POD.slice(0, 7)), 10, 14, { capStart: false }));
  k.addSym('dark', loft([K(-0.805, 0.45, 0.56, 0.105, 0.042, 0.038, 4, 4), K(-0.74, 0.47, 0.555, 0.11, 0.04, 0.04, 4, 4)], 1, 18));
  // upper inlet lip (protruding scoop)
  k.addSym('paint', loft([K(-0.86, 0.45, 0.62, 0.11, 0.012, 0.01, 3, 3), K(-0.76, 0.46, 0.62, 0.13, 0.014, 0.012, 3, 3)], 2, 14));

  // --- cockpit, driver
  k.add('dark', loft([
    K(-1.0, 0, 0.665, 0.12, 0.03, 0.03, 2.4, 2.4), K(-0.85, 0, 0.68, 0.2, 0.03, 0.03, 3, 3),
    K(-0.45, 0, 0.7, 0.22, 0.03, 0.03, 3, 3), K(-0.2, 0, 0.73, 0.17, 0.03, 0.03, 2.6, 2.6),
  ], 8, 16));
  k.rbox('carbon', 0.07, 0.09, 0.34, 0.15, 0.75, HZ + 0.02, 0.025, [0, 0, 0], true);     // headrest side pads
  k.rbox('carbon', 0.26, 0.11, 0.07, 0, 0.77, HZ + 0.17, 0.025);                          // rear headrest
  k.rbox('carbon', 0.28, 0.05, 0.1, 0, 0.72, -0.86, 0.015, [-0.3, 0, 0]);

  // --- halo (body colour)
  k.tube('paint', 0.026, [[-0.19, 0.7, -0.12], [-0.21, 0.83, -0.2], [-0.24, 0.915, -0.4], [-0.22, 0.94, -0.62],
    [-0.12, 0.955, -0.8], [0, 0.96, -0.85], [0.12, 0.955, -0.8], [0.22, 0.94, -0.62], [0.24, 0.915, -0.4], [0.21, 0.83, -0.2], [0.19, 0.7, -0.12]], false, 10);
  k.tube('paint', 0.03, [[0, 0.96, -0.85], [0, 0.86, -0.96], [0, 0.66, -1.04]], false, 10);

  // --- mirrors (red housings on carbon stalks), nose antennae
  for (const s of [1, -1]) {
    k.rod('carbon', 0.009, [s * 0.28, 0.66, -0.86], [s * 0.47, 0.74, -0.86]);
    k.rod('carbon', 0.007, [s * 0.47, 0.58, -0.8], [s * 0.5, 0.72, -0.84]);
  }
  k.rbox('paint', 0.19, 0.065, 0.07, 0.52, 0.765, -0.86, 0.025, [0, 0, 0], true);
  k.rbox('dark', 0.16, 0.045, 0.01, 0.52, 0.765, -0.9, 0.006, [0, 0, 0], true);
  k.rod('carbon', 0.004, [0.06, 0.55, -1.45], [0.06, 0.82, -1.47]);
  k.rod('carbon', 0.004, [-0.08, 0.53, -1.6], [-0.08, 0.68, -1.62]);
  k.rbox('carbon', 0.006, 0.006, 0.06, -0.08, 0.68, -1.6, 0.002);

  // --- floor: wide flat plank, edge wings, big floor boards, diffuser
  const fl = new THREE.Shape(rounded([[-1.3, 0.16], [-0.75, 0.6], [-0.45, 0.84], [1.3, 0.84], [1.42, 0.55], [2.25, 0.52],
    [2.25, -0.52], [1.42, -0.55], [1.3, -0.84], [-0.45, -0.84], [-0.75, -0.6], [-1.3, -0.16]].map(([z, x]) => [x, z]), 0.06)
    .map(([x, z]) => new THREE.Vector2(x, z)));
  const floor = new THREE.ExtrudeGeometry(fl, { depth: 0.02, bevelEnabled: false, curveSegments: 4 });
  floor.rotateX(Math.PI / 2); floor.translate(0, 0.07, 0);
  k.add('carbon', floor);
  for (const s of [1, -1]) {
    // upturned floor edge
    k.rbox('carbon', 0.012, 0.06, 1.7, s * 0.84, 0.09, 0.42, 0.005, [0, 0, s * -0.35]);
    // large floor boards ahead of the sidepods, toed out at the front
    const board = sidePlate(rounded([[-1.2, 0.055], [-0.42, 0.055], [-0.4, 0.24], [-0.55, 0.36], [-1.15, 0.4]], 0.04), 0.012);
    k.add('carbon', board.clone().translate(0, 0, 0.8).rotateY(s * 0.14).translate(0, 0, -0.8), { p: [s * 0.8, 0, 0] });
    const inner = sidePlate(rounded([[-1.05, 0.06], [-0.55, 0.06], [-0.55, 0.22], [-1.0, 0.27]], 0.03), 0.01);
    k.add('carbon', inner.clone().translate(0, 0, 0.8).rotateY(s * 0.1).translate(0, 0, -0.8), { p: [s * 0.66, 0, 0] });
  }
  k.rbox('carbon', 0.98, 0.02, 0.7, 0, 0.17, 2.0, 0.008, [-0.32, 0, 0]);
  for (const x of [0.16, 0.32, 0.48]) k.rbox('carbon', 0.012, 0.16, 0.68, x, 0.2, 2.0, 0.005, [-0.32, 0, 0], true);

  // --- front wing: carbon mainplane + 3 flaps (top flap red), red sail endplates, footplates
  const S = 0.92;
  k.addSym('carbon', wing(0, S, x => { const u = x / S; return { z: -2.99 + 0.14 * u ** 1.5, y: 0.075 + 0.03 * u * u, c: 0.29 - 0.07 * u, p: 0.1 + 0.12 * u, t: 0.1 }; }, 8));
  k.addSym('carbon', wing(0.15, S - 0.03, x => { const u = (x - 0.15) / (S - 0.18); return { z: -2.74 + 0.1 * u, y: 0.12 + 0.07 * u * u, c: 0.17, p: 0.45 + 0.25 * u, t: 0.09 }; }, 8));
  k.addSym('carbon', wing(0.16, S - 0.03, x => { const u = (x - 0.16) / (S - 0.19); return { z: -2.62 + 0.09 * u, y: 0.18 + 0.12 * u * u, c: 0.14, p: 0.8 + 0.2 * u, t: 0.09 }; }, 8));
  k.addSym('paint', wing(0.17, S - 0.03, x => { const u = (x - 0.17) / (S - 0.2); return { z: -2.52 + 0.08 * u, y: 0.25 + 0.16 * u * u, c: 0.11, p: 1.05 + 0.15 * u, t: 0.09 }; }, 8));
  const sail = sidePlate([[-3.0, 0.04], [-2.32, 0.04], [-2.27, 0.12], [-2.31, 0.47], [-2.46, 0.46], [-2.97, 0.13]], 0.022);
  for (const s of [1, -1]) {
    k.add('paint', sail, { p: [s * S, 0, 0] });
    k.rbox('carbon', 0.1, 0.01, 0.5, s * (S + 0.05), 0.045, -2.62, 0.004, [0, s * 0.1, 0]);
  }

  // --- rear wing: carbon mainplane, red flap, red/carbon endplates, swan-neck pylons, DRS pod
  const RS = 0.6;
  k.addSym('carbon', wing(0, RS, x => { const u = x / RS; return { z: 2.0, y: 0.8 - 0.02 * u ** 4, c: 0.3, p: -0.08, t: 0.11 }; }, 8));
  k.addSym('paint', wing(0, RS - 0.01, x => { const u = x / RS; return { z: 2.26, y: 0.87 - 0.015 * u ** 4, c: 0.18, p: 0.5, t: 0.09 }; }, 8));
  const epUp = sidePlate(rounded([[1.93, 0.64], [2.47, 0.62], [2.47, 0.9], [2.4, 0.98], [1.97, 0.98], [1.93, 0.9]], 0.04), 0.016);
  const cut = []; for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 - (i / 6) * Math.PI / 2; cut.push([1.93 + 0.3 * Math.cos(a), 0.3 + 0.3 * Math.sin(a)]); }
  const epLo = sidePlate([[2.47, 0.3], [2.47, 0.645], [1.93, 0.655], ...cut.slice(0, -1), [2.23, 0.3]], 0.016);
  for (const s of [1, -1]) {
    k.add('paint', epUp, { p: [s * RS, 0, 0] }); k.add('carbon', epLo, { p: [s * RS, 0, 0] });
    k.tube('carbon', 0.016, [[s * 0.06, 0.5, 1.72], [s * 0.06, 0.78, 1.82], [s * 0.06, 0.97, 1.98], [s * 0.06, 0.99, 2.12], [s * 0.06, 0.93, 2.16]], false, 8);
  }
  k.rbox('carbon', 0.1, 0.05, 0.16, 0, 0.98, 2.22, 0.02);
  // crash structure, rain light, exhaust
  k.rbox('carbon', 0.15, 0.13, 0.5, 0, 0.32, 2.2, 0.03);
  k.rbox('red', 0.11, 0.05, 0.02, 0, 0.3, 2.455, 0.01);
  k.add('steel', new THREE.CylinderGeometry(0.05, 0.055, 0.18, 18, 1, true), { p: [0, 0.46, 2.15], r: [Math.PI / 2 - 0.12, 0, 0] });
  k.add('dark', new THREE.CircleGeometry(0.048, 18), { p: [0, 0.47, 2.235], r: [-0.12, 0, 0] });

  // --- suspension: flat carbon wishbones, push / pull rods, track rods
  const fo = FX - FW / 2 - 0.05, ro = RX - RW / 2 - 0.06;
  for (const [a, b] of [[[0.13, 0.47, FA - 0.38], [fo, 0.5, FA]], [[0.13, 0.47, FA + 0.32], [fo, 0.5, FA]],
    [[0.14, 0.3, FA - 0.42], [fo, 0.24, FA]], [[0.14, 0.3, FA + 0.36], [fo, 0.24, FA]]]) k.strut('carbon', a, b, 0.055, 0.02);
  k.strut('carbon', [0.12, 0.5, FA + 0.2], [fo - 0.02, 0.27, FA], 0.035, 0.02);
  k.strut('carbon', [0.13, 0.39, FA - 0.12], [fo, 0.36, FA - 0.1], 0.03, 0.016);
  for (const [a, b] of [[[0.1, 0.46, RA - 0.45], [ro, 0.5, RA]], [[0.1, 0.46, RA + 0.12], [ro, 0.5, RA]],
    [[0.1, 0.24, RA - 0.45], [ro, 0.22, RA]], [[0.1, 0.24, RA + 0.12], [ro, 0.22, RA]]]) k.strut('carbon', a, b, 0.055, 0.02);
  k.strut('carbon', [0.1, 0.3, RA - 0.1], [ro, 0.48, RA], 0.035, 0.02);
  k.rbox('carbon', 0.12, 0.3, 0.3, fo, TR, FA, 0.05, [0, 0, 0], true);
  k.rbox('carbon', 0.14, 0.32, 0.34, ro, TR, RA, 0.05, [0, 0, 0], true);
  return k;
}

// ------------------------------------------------------------------ wheels
function buildWheel(width) {
  const k = new Kit(), w = width / 2;
  const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); return g; };
  // slick tyre, 18-inch, rounded shoulders
  k.add('rubber', lathe([[0.235, -w * 0.9], [0.27, -w * 0.99], [0.31, -w], [0.345, -w * 0.93], [0.358, -w * 0.78], [0.36, -w * 0.5],
    [0.36, w * 0.5], [0.358, w * 0.78], [0.345, w * 0.93], [0.31, w], [0.27, w * 0.99], [0.235, w * 0.9]], 22));
  // yellow sidewall band (both faces)
  for (const sx of [1, -1]) k.add('yellow', lathe([[0.3, sx * w * 1.002], [0.322, sx * w * 0.985]], 22));
  // body-colour wheel cover, yellow ring, dark centre with hub nut
  k.add('rim', lathe([[0.236, w * 0.9], [0.236, -w * 0.9]], 22));
  k.add('paint', new THREE.CylinderGeometry(0.232, 0.232, 0.02, 22), { p: [w * 0.72, 0, 0], r: [0, 0, Math.PI / 2] });
  k.add('yellow', lathe([[0.12, w * 0.735], [0.15, w * 0.735]], 22));
  k.add('dark', new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16), { p: [w * 0.735, 0, 0], r: [0, 0, Math.PI / 2] });
  k.add('steel', new THREE.CylinderGeometry(0.04, 0.045, 0.05, 6), { p: [w * 0.76, 0, 0], r: [0, 0, Math.PI / 2] });
  return k;
}

// racing helmet + shoulders (optional: the episode uses a casual driver instead)
function buildHelmet() {
  const k = new Kit();
  k.add('white', new THREE.SphereGeometry(0.125, 14, 10), { p: [0, HY, HZ], s: [0.92, 0.95, 1.08] });
  // visor: centred on -z (forward). SphereGeometry phi = 1.5*PI points along -z
  k.add('visor', new THREE.SphereGeometry(0.128, 14, 4, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.38, Math.PI * 0.2), { p: [0, HY, HZ], s: [0.92, 0.95, 1.08] });
  k.add('paint', new THREE.SphereGeometry(0.1265, 14, 2, 0, Math.PI * 2, Math.PI * 0.12, Math.PI * 0.08), { p: [0, HY, HZ], s: [0.92, 0.95, 1.08] });   // red crown stripe
  k.rbox('dark', 0.34, 0.08, 0.18, 0, 0.7, HZ + 0.06, 0.03);                              // shoulders / HANS
  return k;
}

let bodyKit = null, frontKit = null, rearKit = null, helmetKit = null;
function addWheel(parent, kit, x, z, side) {
  const g = new THREE.Group(); g.position.set(x, TR, z); parent.add(g);
  const spin = new THREE.Group(); g.add(spin);
  const face = new THREE.Group(); face.scale.x = side; spin.add(face);
  kit.build(face);
  g.userData = { spin, r: TR };
  return g;
}

// Returns a Group. userData.wheels: [{spin, r}], userData.front: front wheel groups (for steering).
export function makeF1({ helmet = true } = {}) {
  bodyKit ||= buildBody(); frontKit ||= buildWheel(FW); rearKit ||= buildWheel(RW);
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  bodyKit.build(b);
  if (helmet) (helmetKit ||= buildHelmet()).build(b);
  const fl = addWheel(g, frontKit, -FX, FA, -1), fr = addWheel(g, frontKit, FX, FA, 1);
  const rl = addWheel(g, rearKit, -RX, RA, -1), rr = addWheel(g, rearKit, RX, RA, 1);
  g.userData = { body: b, wheels: [fl, fr, rl, rr].map(w => w.userData), front: [fl, fr], wheelGroups: [fl, fr, rl, rr] };
  return g;
}
