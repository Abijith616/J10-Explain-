// Episode 06: props, the horse and the sets. Metres, y up. No text anywhere: signs and dials are blank or pictograms.
import * as THREE from 'three';
import { V, lerp, clamp, hash, rng, M, mesh, box, bake, Stage, hill, smooth } from './kit.js';

export const cyl = (g, r, h, c, x, y, z, ax = 'y', n = 12, r2 = r) => { const q = new THREE.CylinderGeometry(r2, r, h, n); if (ax === 'z') q.rotateX(Math.PI / 2); if (ax === 'x') q.rotateZ(Math.PI / 2); return mesh(g, q, c, x, y, z); };
const ext = (pts, w) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2); };
const group = f => { const g = new THREE.Group(); f(g); return bake(g); };
const keep = g => { g.userData.keep = true; return g; };

// ------------------------------------------------------------ the horse: faces +x, about 1.6 m at the shoulder
export function makeHorse() {
  const H = '#8d5b36', D = '#3a2618', W = '#efe6d6', g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  const trunk = keep(new THREE.Group()); b.add(trunk);
  const ring = [[.92, .16, .20, 1.30], [.72, .26, .33, 1.24], [.35, .30, .36, 1.18], [-.1, .30, .35, 1.17], [-.5, .30, .34, 1.22], [-.80, .24, .28, 1.24], [-.95, .10, .13, 1.24]], n = 8, l = [];
  const P = (i, k) => { const [x, w, h, y] = ring[i], a = (k + .5) / n * Math.PI * 2; return V(x, y + Math.sin(a) * h, Math.cos(a) * w); };
  for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < n; k++) { const [a, b2, c, d] = [P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)]; for (const p of [a, b2, c, a, c, d]) l.push(...p.toArray()); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); mesh(trunk, q, M(H, { side: THREE.DoubleSide })); bake(trunk);
  const neck = keep(new THREE.Group()); neck.position.set(.78, 1.36, 0); b.add(neck);
  mesh(neck, ext([[-.16, -.22], [.16, -.26], [.62, .52], [.46, .74], [.24, .62], [-.12, .16]], .24), H); mesh(neck, ext([[-.22, .12], [-.12, .16], [.24, .62], [.44, .78], [.36, .84], [.1, .66], [-.2, .3]], .09), D);
  const head = keep(new THREE.Group()); head.position.set(.50, .62, 0); neck.add(head);
  mesh(head, ext([[-.12, .12], [.10, .14], [.56, -.24], [.60, -.38], [.48, -.44], [.10, -.22], [-.10, -.16]], .22), H); mesh(head, ext([[.10, .145], [.56, -.235], [.60, -.36], [.52, -.2], [.12, .10]], .08), W); mesh(head, ext([[.46, -.17], [.57, -.24], [.61, -.38], [.48, -.45], [.38, -.38]], .225), '#6d4327');
  for (const s of [1, -1]) { const e = mesh(head, new THREE.ConeGeometry(.05, .17, 4), H, -.04, .2, s * .075); e.rotation.z = .25; box(head, .055, .055, .02, '#15100d', .16, .0, s * .112); box(head, .03, .03, .02, '#3a2618', .52, -.3, s * .115); }
  box(head, .14, .09, .07, D, .05, .17, 0).rotation.z = -.6; bake(head); bake(neck);
  const tail = keep(new THREE.Group()); tail.position.set(-.92, 1.36, 0); b.add(tail); mesh(tail, ext([[.02, .03], [-.12, -.05], [-.2, -.5], [-.12, -.85], [-.02, -.5]], .11), D); bake(tail);
  const legs = [[.62, .17, 0], [.62, -.17, 1], [-.68, .17, 2], [-.68, -.17, 3]].map(([x, z, i]) => {
    const up = keep(new THREE.Group()); up.position.set(x, 1.02, z); b.add(up); mesh(up, new THREE.CylinderGeometry(i > 1 ? .15 : .115, .07, .56, 6), H, 0, -.24, 0);
    const lo = keep(new THREE.Group()); lo.position.set(0, -.5, 0); up.add(lo); mesh(lo, new THREE.CylinderGeometry(.062, .05, .42, 6), i === 1 ? W : H, 0, -.2, 0); mesh(lo, new THREE.CylinderGeometry(.06, .085, .1, 6), '#2a211b', .015, -.46, 0); bake(lo); bake(up); return { up, lo, i };
  });
  // harness: collar, back strap
  const har = keep(new THREE.Group()); b.add(har); const c = mesh(har, new THREE.TorusGeometry(.35, .055, 6, 14).scale(1, 1.18, .82).rotateY(Math.PI / 2), '#5a2f1a', .74, 1.24, 0); c.rotation.z = -.25; mesh(har, new THREE.TorusGeometry(.375, .02, 4, 14).rotateY(Math.PI / 2), '#2b1a10', .0, 1.17, 0).scale.set(1, .98, .86); bake(har);
  const PH = [0, .5, .75, .25];
  g.userData = { har, hook: s => V(.62, 1.12, s * .31), bit: s => head.localToWorld(V(.42, -.28, s * .12)),
    walk(ph, k = 1) { for (const { up, lo, i } of legs) { const a = ((ph + PH[i]) % 1 + 1) % 1, st = a < .62; const sw = st ? lerp(.42, -.42, a / .62) : lerp(-.42, .42, smooth(0, 1, (a - .62) / .38)); up.rotation.z = sw * k; lo.rotation.z = -(st ? .04 : Math.sin((a - .62) / .38 * Math.PI) * 1.0) * k; } b.position.y = .018 * k * Math.cos(ph * Math.PI * 4); neck.rotation.z = .05 * k * Math.sin(ph * Math.PI * 4); head.rotation.z = -.05 * k * Math.sin(ph * Math.PI * 4); },
    graze(k, t) { neck.rotation.z = lerp(0, -1.62, k); head.rotation.z = lerp(0, .32, k) + .05 * k * Math.sin(t * 9); }, look(y) { neck.rotation.y = y; }, tail: a => { tail.rotation.x = a; tail.rotation.z = -.12 - Math.abs(a) * .2; } };
  return g;
}

// ------------------------------------------------------------ props
export const PROP = {
  tyre: () => group(g => { mesh(g, new THREE.TorusGeometry(.33, .14, 7, 16).rotateX(Math.PI / 2), '#26292d', 0, .14, 0); cyl(g, .2, .16, '#aeb6bd', 0, .14, 0, 'y', 12); }),
  tanker: () => group(g => { const R = '#b5583a'; box(g, 2.1, 2.1, 2.3, R, 4.6, 1.65, 0); box(g, .06, .85, 1.9, '#3f4a50', 5.66, 2.05, 0); for (const q of [-1, 1]) { box(g, 1.1, .8, .04, '#3f4a50', 4.7, 2.05, q * 1.16); cyl(g, .2, .06, '#e9e4d4', 5.68, 1.0, q * .8, 'x', 10); } box(g, .2, .3, 2.4, '#59636b', 5.7, .6, 0); box(g, 10.4, .25, 1.2, '#3a3f45', -.2, .85, 0); cyl(g, 1.15, 8, '#d9d3c4', -.9, 2.15, 0, 'x', 18); for (const x of [-4.7, -2.2, .4, 2.9]) cyl(g, 1.19, .16, '#a8a294', x, 2.15, 0, 'x', 18); for (const x of [-3.6, -1.2, 1.4]) cyl(g, .3, .16, '#59636b', x, 3.35, 0, 'y', 12); for (const x of [4.5, -2.2, -3.3]) for (const q of [-1, 1]) { cyl(g, .5, .32, '#26292d', x, .44, q * .98, 'z', 14); cyl(g, .22, .34, '#7a4327', x, .44, q * .98, 'z', 10); } const G = ['#6d8a4c', '#5d7b45', '#83994f']; for (let i = 0; i < 8; i++) box(g, .3 + hash(i) * .5, .5 + hash(i + 3) * 1.4, .1, G[i % 3], -4.4 + hash(i + 7) * 7, 1.6 + hash(i + 9) * 1.3, 1.17); for (let i = 0; i < 9; i++) mesh(g, new THREE.IcosahedronGeometry(.28 + hash(i) * .3, 0), G[i % 3], -4.8 + hash(i + 2) * 10.5, .2 + (i % 4 === 0 ? 3 : 0), 1.0 + hash(i + 5) * .8); for (let i = 0; i < 8; i++) box(g, .5 + hash(i + 40), .3 + hash(i + 41) * .4, .05, '#7a4327', -4 + hash(i + 42) * 6.5, 1.5 + hash(i + 43), 1.165); }),
  weed: () => group(g => { for (let i = 0; i < 9; i++) { const m = mesh(g, new THREE.TorusGeometry(.42 + hash(i) * .1, .022, 4, 9), i % 2 ? '#a8895a' : '#8f7248', 0, 0, 0); m.rotation.set(hash(i) * 3, hash(i + 1) * 3, i); } }),
  armour: () => group(g => { const K = '#6b7076', Q = '#4b5056'; for (const q of [-1, 1]) { box(g, 3.9, .62, .08, K, -.05, .95, q * .95); box(g, 2.5, .5, .06, Q, -.8, 1.58, q * .87); for (let i = 0; i < 7; i++) { const m = mesh(g, new THREE.ConeGeometry(.09, .5, 5), '#b7bec4', -1.7 + i * .55, 1.0, q * 1.2); m.rotation.x = q * Math.PI / 2; } } box(g, .1, .62, 1.9, K, 2.24, .8, 0); for (let i = 0; i < 5; i++) { const m = mesh(g, new THREE.ConeGeometry(.1, .7, 5), '#b7bec4', 2.6, .8, -.76 + i * .38); m.rotation.z = -Math.PI / 2; } box(g, .06, .36, 1.5, Q, .66, 1.5, 0); box(g, 1.9, .1, 1.7, K, -.9, 2.05, 0); box(g, 1.1, .3, 1.1, Q, -.95, 2.22, 0); }),
  crate: () => group(g => { box(g, .5, .32, .38, '#b98a52', 0, .16, 0); for (const y of [.05, .27]) for (const z of [.2, -.2]) box(g, .54, .07, .02, '#94683a', 0, y, z); [['#d8b23c', -.14], ['#c96a2e', .02], ['#6f9a44', .16]].forEach(([c, x]) => { for (const z of [-.1, .08]) mesh(g, new THREE.IcosahedronGeometry(.085, 0), c, x, .36, z); }); }),
  cans: () => group(g => { box(g, .46, .28, .36, '#a9743d', 0, .14, 0); for (let i = 0; i < 6; i++) { cyl(g, .06, .16, ['#e8e2d2', '#4f8a72', '#d9a441'][i % 3], -.14 + (i % 3) * .14, .33, i < 3 ? -.08 : .08, 'y', 9); } }),
  barrel: () => group(g => { cyl(g, .23, .62, '#3d7fb5', 0, .31, 0, 'y', 14); for (const y of [.2, .42]) cyl(g, .243, .035, '#2f6796', 0, y, 0, 'y', 14); cyl(g, .05, .04, '#e9edf0', .1, .64, 0); }),
  toolbox: () => group(g => { box(g, .52, .22, .26, '#e0a92e', 0, .11, 0); mesh(g, ext([[-.26, .22], [.26, .22], [.2, .31], [-.2, .31]], .26), '#c98f1f'); box(g, .26, .025, .03, '#33383d', 0, .39, 0); for (const x of [-.12, .12]) box(g, .025, .08, .03, '#33383d', x, .35, 0); for (const x of [-.15, .15]) box(g, .05, .06, .02, '#cfd6dc', x, .2, .135); }),
  spanner: () => group(g => { box(g, .34, .035, .055, '#c4cbd1', 0, 0, 0); const t = mesh(g, new THREE.TorusGeometry(.055, .02, 5, 10, 4.4), '#c4cbd1', .2, 0, 0); t.rotation.set(Math.PI / 2, 0, .9); mesh(g, new THREE.TorusGeometry(.045, .018, 5, 10), '#c4cbd1', -.2, 0, 0).rotation.x = Math.PI / 2; }),
  weight: () => group(g => { mesh(g, new THREE.CylinderGeometry(.34, .58, .72, 4).rotateY(Math.PI / 4), '#3a3f45', 0, .36, 0); mesh(g, new THREE.TorusGeometry(.15, .042, 6, 14), '#565d64', 0, .84, 0); box(g, .5, .05, .5, '#4b5158', 0, .73, 0); }),
  oil: () => group(g => { mesh(g, ext([[-.19, 0], [.19, 0], [.19, .42], [.06, .56], [-.08, .56], [-.19, .46]], .2), '#e0a92e'); cyl(g, .05, .08, '#33383d', -.1, .59, 0); box(g, .24, .2, .21, '#f1ead8', 0, .22, 0); mesh(g, new THREE.ConeGeometry(.055, .1, 8), '#3a2a18', 0, .27, .11).rotation.x = 0; mesh(g, new THREE.SphereGeometry(.055, 8, 6), '#3a2a18', 0, .20, .1); }),
  filter: () => group(g => { cyl(g, .17, .34, '#f1ead8', 0, .17, 0, 'y', 20); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; box(g, .02, .32, .03, '#d9cba6', Math.cos(a) * .172, .17, Math.sin(a) * .172).rotation.y = -a; } for (const y of [0, .34]) cyl(g, .19, .04, '#d8552e', 0, y, 0, 'y', 20); }),
  battery: () => group(g => { box(g, .36, .24, .2, '#2b3036', 0, .12, 0); box(g, .37, .05, .21, '#4a525a', 0, .25, 0); cyl(g, .025, .06, '#d8453a', .12, .3, 0); cyl(g, .025, .06, '#8b9299', -.12, .3, 0); }),
  jerry: () => group(g => { mesh(g, ext([[-.17, -.24], [.17, -.24], [.17, .16], [.08, .24], [-.17, .24]], .16), '#5c6b3e'); for (const q of [-1, 1]) { const m = box(g, .36, .03, .17, '#4b5832', 0, 0, 0); m.rotation.z = q * .85; } box(g, .18, .03, .05, '#4b5832', -.06, .29, 0); cyl(g, .035, .09, '#33383d', .14, .25, 0).rotation.z = -.6; }),
  panel: () => group(g => { const p = new THREE.Group(); p.position.set(0, .82, 0); p.rotation.x = -.62; g.add(p); box(p, 1.7, .05, 1.05, '#dfe5e9', 0, 0, 0); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) box(p, .255, .02, .31, M('#23467e', { roughness: .25 }), -.695 + i * .278, .03, -.34 + j * .34); for (const x of [-.7, .7]) { box(g, .05, .5, .05, '#8b9299', x, .25, .3); box(g, .05, 1.1, .05, '#8b9299', x, .55, -.35); } }),
  tv: () => group(g => { box(g, .95, .8, .55, '#6b4a30', 0, .4, 0); box(g, .7, .56, .02, '#cfe3e8', -.07, .42, .28); for (const y of [.55, .4]) cyl(g, .035, .04, '#d9cba6', .39, y, .28, 'z', 8); for (const q of [-1, 1]) { const m = cyl(g, .012, .55, '#8b9299', q * .13, 1.03, -.05, 'y', 5); m.rotation.z = -q * .5; } box(g, .72, .04, .04, '#3a2618', -.07, .72, .29); box(g, .72, .04, .04, '#3a2618', -.07, .12, .29); }),
  bucket: () => group(g => { cyl(g, .13, .26, '#d8dde1', 0, .13, 0, 'y', 12, .17); cyl(g, .15, .02, '#bfe0ee', 0, .25, 0); }),
  sofa: () => group(g => { box(g, 1.7, .4, .8, '#7b6a8d', 0, .25, 0); box(g, 1.7, .55, .25, '#6c5c7d', 0, .65, -.3); for (const q of [-1, 1]) box(g, .25, .62, .8, '#6c5c7d', q * .85, .36, 0); }),
  blanket: () => group(g => { mesh(g, new THREE.CylinderGeometry(.3, .34, 1.15, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0), '#4f7d8c', 0, 0, 0); }),
};
// square old 4x4 for the line-up. faces +x
export function makeBoxy(c = '#8a9a72') {
  const g = new THREE.Group(), b = keep(new THREE.Group()); g.add(b); const G = '#3e5560', K = '#2d3135';
  mesh(b, ext([[-2.05, .5], [2.0, .5], [2.0, 1.12], [.75, 1.2], [.6, 1.2], [-2.05, 1.2]], 1.7), c); mesh(b, ext([[.62, 1.2], [.42, 1.88], [-2.05, 1.88], [-2.05, 1.2]], 1.58), c); box(b, 2.6, .08, 1.66, '#e9e4d4', -.83, 1.92, 0);
  for (const q of [1, -1]) { for (const [x, w] of [[.05, .72], [-.78, .74], [-1.6, .72]]) box(b, w, .46, .02, G, x, 1.55, q * .795); for (const x of [1.25, -1.3]) cyl(b, .46, .03, K, x, .5, q * .845, 'z', 12); cyl(b, .11, .04, '#f3efd9', 2.01, .92, q * .6, 'x', 12); box(b, .5, .05, .2, K, .2, .42, q * .84); box(b, .05, .12, .1, '#d8453a', -2.06, .95, q * .75); }
  const w = box(b, .03, .54, 1.4, G, .535, 1.54, 0); w.rotation.z = .29; box(b, .04, .34, .8, K, 2.0, .86, 0); box(b, .16, .14, 1.75, K, 2.08, .55, 0); box(b, .16, .14, 1.75, K, -2.12, .55, 0); cyl(b, .4, .22, K, -2.2, 1.15, .1, 'x', 14); bake(b);
  const wheels = []; for (const x of [1.25, -1.3]) for (const q of [1, -1]) { const k = keep(new THREE.Group()); k.position.set(x, .4, q * .76); cyl(k, .4, .24, '#26292d', 0, 0, 0, 'z', 14); cyl(k, .22, .26, '#e9e4d4', 0, 0, 0, 'z', 10); bake(k); g.add(k); wheels.push(k); }
  g.userData = { body: b, wheels }; return g;
}

// ------------------------------------------------------------ the giant fuel gauge, faces +z. set(k): 0 empty .. 1 full
export function makeGauge() {
  const g = new THREE.Group(), f = keep(new THREE.Group()); g.add(f);
  cyl(f, 2.75, .5, '#59636b', 0, 0, -.1, 'z', 36); cyl(f, 2.5, .1, M('#f3ecd8', { emissive: '#f3ecd8', emissiveIntensity: .12 }), 0, 0, .15, 'z', 36);
  const at = k => lerp(2.35, -2.35, k) * .5 + Math.PI / 2;
  for (let i = 0; i <= 8; i++) { const a = at(i / 8), big = i % 4 === 0, m = box(f, big ? .5 : .3, big ? .15 : .09, .05, i < 2 ? '#d2321f' : '#2c3136', Math.cos(a) * 2.02, Math.sin(a) * 2.02 - .3, .22); m.rotation.z = a; }
  for (let i = 0; i < 9; i++) { const a = at(i / 8 * .16), m = box(f, .12, .12, .05, '#d2321f', Math.cos(a) * 1.62, Math.sin(a) * 1.62 - .3, .22); m.rotation.z = a; }
  // pump pictogram
  box(f, .52, .72, .05, '#2c3136', -.06, -1.42, .22); box(f, .34, .24, .06, '#f3ecd8', -.06, -1.24, .23); box(f, .7, .1, .05, '#2c3136', -.06, -1.82, .22); box(f, .06, .5, .05, '#2c3136', .34, -1.4, .22); box(f, .14, .06, .05, '#2c3136', .28, -1.63, .22); box(f, .18, .08, .05, '#2c3136', .28, -1.12, .22);
  bake(f); const n = new THREE.Group(); n.position.set(0, -.3, .3); g.add(n); mesh(n, ext([[-.35, -.09], [-.35, .09], [1.75, .025], [1.75, -.025]], .06), '#d2321f'); cyl(n, .22, .14, '#2c3136', 0, 0, .02, 'z', 14);
  g.userData.set = k => { n.rotation.z = at(k); }; g.userData.set(0); return g;
}

// ------------------------------------------------------------ ruins
const WALLS = ['#a59a8a', '#b3a48e', '#948e86', '#a8917c', '#8f9490', '#b8ad9c'];
function ruin(S, x, z, w, d, h, r, green = .5) {
  const c = WALLS[Math.floor(r() * WALLS.length)], G = ['#6d8a4c', '#5d7b45', '#83994f'], n = 4, W2 = w / n;
  S.box(w, h, d, c, x, h / 2 - .1, z); for (let i = 0; i < n; i++) { const e = r() * Math.min(7, h * .35); S.box(W2 * .98, e, d * (.5 + r() * .5), c, x - w / 2 + (i + .5) * W2, h + e / 2 - .1, z - d * .1); if (r() > .5) S.box(.12, 1 + r() * 2, .12, '#6d4a36', x - w / 2 + (i + r()) * W2, h + e + .8, z); }
  for (let y = 2.1; y < h - 1; y += 3) { S.box(w + .15, .18, d + .15, '#857b6f', x, y - 1.35, z); for (let i = 0; i < n; i++) { if (r() < .12) continue; const dark = r() < .8 ? '#3d4246' : '#7f9aa3'; S.box(W2 * .56, 1.55, .12, dark, x - w / 2 + (i + .5) * W2, y + .1, z + d / 2 + .02); if (r() < .28) { const b = new THREE.BoxGeometry(W2 * .7, .16, .06); b.rotateZ((r() - .5) * .9); S.geo('#7a5a3e', b, x - w / 2 + (i + .5) * W2, y + .1, z + d / 2 + .12); } } for (const q of [-1, 1]) for (let i = 0; i < 2; i++) S.box(.12, 1.55, d * .24, '#3d4246', x + q * (w / 2 + .02), y + .1, z + (i - .5) * d * .45); }
  if (r() < green) for (let i = 0; i < 9; i++) { const L = 1 + r() * h * .4; S.box(.5 + r() * .9, L, .22, G[i % 3], x + (r() - .5) * w, r() < .5 ? h - L / 2 : L / 2, z + d / 2 + .12); }
}
function rubble(S, x, z, R, n, r, y = 0, cs = ['#a59a8a', '#8f8579', '#b8ad9c', '#7c766f']) { for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * R, s = .15 + r() * .65; const b = new THREE.BoxGeometry(s * (1 + r()), s * .6, s); b.rotateX(r() * .7); b.rotateZ(r() * .7); S.geo(cs[i % cs.length], b, x + Math.cos(a) * q, y + s * .18, z + Math.sin(a) * q, r() * 3); } }
export function tuft(S, x, z, s, r, c = ['#7d9150', '#94a35a', '#67803f'], y = 0) { for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(.07 * s, (.35 + r() * .4) * s, 4); g.rotateZ((r() - .5) * .9); S.geo(c[i % c.length], g, x + (r() - .5) * .45 * s, y + .15 * s, z + (r() - .5) * .45 * s); } }
function bush(S, x, z, s, r, y = 0) { for (let i = 0; i < 3; i++) S.geo(['#6d8a4c', '#5d7b45', '#83994f'][i], new THREE.IcosahedronGeometry((.4 + r() * .35) * s, 0), x + (r() - .5) * s, y + .25 * s, z + (r() - .5) * s, r() * 3); }
function deadTree(S, x, z, s, r, y = 0) { const c = '#6a5546'; S.geo(c, new THREE.CylinderGeometry(.09 * s, .2 * s, 3 * s, 6), x, y + 1.5 * s, z); for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(.03 * s, .08 * s, 1.6 * s, 5); g.translate(0, .8 * s, 0); g.rotateZ(.5 + r() * .6); g.rotateY(i * 1.05 + r()); S.geo(c, g, x, y + (1.5 + r() * 1.4) * s, z); } }
function liveTree(S, x, z, s, r, y = 0) { S.geo('#6a5546', new THREE.CylinderGeometry(.12 * s, .2 * s, 1.8 * s, 6), x, y + .9 * s, z); for (let i = 0; i < 3; i++) S.geo(['#718f4d', '#5f7f45', '#889c55'][i], new THREE.IcosahedronGeometry((1.0 + r() * .4) * s, 0), x + (r() - .5) * s, y + (2.2 + i * .5) * s, z + (r() - .5) * s, r() * 3); }
function wreck(S, x, z, ry, c, r) { const L = (w, h, d, col, a, b, e, rz) => S.lbox(x, z, ry, w, h, d, col, a, b, e, rz); L(3.9, .55, 1.6, c, 0, .55, 0); L(1.9, .5, 1.4, '#3f4447', -.2, 1.02, 0); L(1.7, .08, 1.42, c, -.2, 1.3, 0); for (const a of [-1.2, 1.2]) L(.5, .5, 1.66, '#2b2d30', a, .28, 0); L(.6, .1, .8, '#7a4327', 1.4, .85, .1); tuft(S, x + Math.cos(ry) * 2.1, z - Math.sin(ry) * 2.1, 1.1, r); }
function pole(S, x, z, lean, r) { const g = new THREE.CylinderGeometry(.09, .13, 7.5, 6); g.translate(0, 3.7, 0); g.rotateZ(lean); S.geo('#6d5644', g, x, 0, z); const a = new THREE.BoxGeometry(.12, .12, 2.2); a.translate(0, 6.8, 0); a.rotateZ(lean); S.geo('#6d5644', a, x, 0, z); }

export function buildSets(scene) {
  const ST = {}, X = {}, GR = '#a99c7c', ROAD = '#5e5c5b';
  { // ---- city: dead fuel station with the gauge on its roof; forecourt at the origin, street in front (+z)
    const S = ST.city = new Stage(scene), r = rng(21);
    S.box(700, .1, 700, GR, 0, -.12, 0); S.box(34, .1, 19, '#77736e', 0, -.06, -3.2); S.box(500, .1, 9, ROAD, 0, -.055, 12); for (let i = -40; i < 40; i++) if (r() > .3) S.box(2.4, .012, .16, '#cfc7b0', i * 5.4, .004, 12); for (const z of [6.9, 17.1]) S.box(500, .16, 1.3, '#928b80', 0, -.02, z);
    for (let i = 0; i < 46; i++) { const b = new THREE.BoxGeometry(.6 + r() * 3, .01, .05 + r() * .05); S.geo('#57534e', b, (r() - .5) * 32, .0, -11 + r() * 17, r() * 3); }
    // station: canopy, pumps, kiosk
    const Z = -8.2; S.box(13, .75, 6, '#e8e0cf', 0, 4.75, Z); S.box(13.1, .26, 6.1, '#4f8a86', 0, 4.8, Z); for (const x of [-4.4, 4.4]) { S.box(.45, 4.5, .45, '#cfc7b6', x, 2.2, Z); S.box(1.5, .2, 2.6, '#a49d92', x, .06, Z); }
    for (const x of [-4.4, 4.4]) { S.box(.7, 1.5, .5, '#4f8a86', x, .9, Z + 1.0); S.box(.52, .4, .04, '#2f3437', x, 1.3, Z + 1.27); S.box(.72, .16, .52, '#e8e0cf', x, 1.72, Z + 1.0); }
    S.box(11, 3.3, 3.4, '#c8bda8', 0, 1.6, Z - 5.2); S.box(11.4, .3, 3.8, '#4f8a86', 0, 3.4, Z - 5.2); for (const x of [-3.7, -1.3, 1.3, 3.7]) S.box(1.9, 1.8, .1, x === 1.3 ? '#8fa8ad' : '#363b3e', x, 1.5, Z - 3.48); for (const [x, a] of [[-3.7, .5], [-1.3, -.4], [3.7, .3]]) { const b = new THREE.BoxGeometry(2.2, .2, .06); b.rotateZ(a); S.geo('#7a5a3e', b, x, 1.6, Z - 3.4); }
    for (const x of [-1.5, 1.5]) S.box(.35, 2.6, .35, '#59636b', x, 5.9, Z);
    // ruins behind, closing the street on both sides
    for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 1) { ruin(S, i * 14, -46, 12, 9, 21, r); continue; } ruin(S, i * 14 + r() * 2, -27 - r() * 6, 10 + r() * 3, 9, 9 + r() * 15, r); }
    for (let i = -7; i <= 7; i++) ruin(S, i * 15 + r() * 4, -62 - r() * 16, 11 + r() * 4, 10, 22 + r() * 26, r, .3); for (let i = -9; i <= 9; i++) ruin(S, i * 17, -105 - r() * 20, 13, 10, 34 + r() * 32, r, .1);
    for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { ruin(S, q * (27 + i * 16), -14 - r() * 3, 12, 10, 8 + r() * 14, r); ruin(S, q * (10 + i * 17), 32 + r() * 3, 13, 10, 9 + r() * 12, r); }
    for (const [x, z, a, c] of [[-13.5, 9.8, .5, '#7a5a48'], [16, 13.6, 2.7, '#6f7a70'], [-24, 13, .1, '#8a7a5a'], [30, 10.5, 3.3, '#6a6460'], [-38, 12, 1.2, '#7a5a48']]) wreck(S, x, z, a, c, r);
    rubble(S, -14, -9, 3.5, 40, r); rubble(S, 15.5, -8, 4, 46, r); rubble(S, 0, -21, 9, 40, r); rubble(S, 9, 20, 4, 24, r);
    for (let i = 0; i < 90; i++) { const x = (r() - .5) * 46, z = r() < .55 ? 6.2 + r() * 1.2 : -13 + r() * 18; if (Math.abs(x) < 11 && z > -6 && z < 5.5) continue; tuft(S, x, z, .8 + r() * .9, r); } for (let i = 0; i < 26; i++) bush(S, (r() < .5 ? -1 : 1) * (13 + r() * 16), -11 + r() * 15, .8 + r(), r); for (const [x, z, s] of [[-12, -4, 1.3], [13.4, -2.6, 1.15], [-18.5, 3.5, 1.4], [20, 2, 1.3]]) (s > 1.25 ? liveTree : deadTree)(S, x, z, s, r);
    S.flush();
    X.gauge = makeGauge(); X.gauge.position.set(0, 8.4, Z + .4); S.g.add(X.gauge);
    X.glow = new THREE.MeshStandardMaterial({ color: '#8d8a80', emissive: '#fff0c4', emissiveIntensity: 0 }); for (const x of [-4.2, -1.4, 1.4, 4.2]) for (const z of [-1.4, 1.4]) mesh(S.g, new THREE.BoxGeometry(1.5, .06, .5), X.glow, x, 4.35, Z + z).castShadow = false; for (const x of [-3, 3]) mesh(S.g, new THREE.BoxGeometry(5.4, .2, .06), X.glow, x, 4.8, Z + 3.09).castShadow = false;
  }
  const country = (S, r, y0, skip) => { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; hill(S, Math.cos(a) * (170 + r() * 50), Math.sin(a) * (150 + r() * 50), 55 + r() * 24, 15 + r() * 22, 48, ['#97995f', '#858f58', '#a8a16b', '#7c8a56'][i % 4]); } for (let i = 0; i < 16; i++) ruin(S, -100 + i * 13 + r() * 5, -86 - r() * 10, 8, 8, 12 + r() * 20, r, 0); };
  { // ---- country road along x
    const S = ST.road = new Stage(scene), r = rng(33);
    S.box(900, .1, 900, '#a7a265', 0, -.14, 0); for (let i = 0; i < 12; i++) S.box(30 + r() * 40, .02, 12 + r() * 14, ['#b5ab6c', '#98995d', '#beb279'][i % 3], (r() - .5) * 220, -.08 + i * .0015, (i % 2 ? 1 : -1) * (22 + r() * 60)); S.box(600, .1, 7, ROAD, 0, -.05, 0); for (const q of [-1, 1]) S.box(600, .06, 1.3, '#9c9071', 0, -.03, q * 4.1);
    for (let i = -55; i < 55; i++) if (r() > .25) S.box(2.4, .012, .14, '#cfc7b0', i * 5.4, .004, 0); for (let i = 0; i < 260; i++) S.geo(r() > .4 ? '#54514f' : '#6b6764', new THREE.BoxGeometry(.5 + r() * 2.6, .01, .05 + r() * .5 * (r() > .7 ? 2 : .2)), (r() - .5) * 260, .001, (r() - .5) * 6.4, r() * 3);
    for (let i = 0; i < 620; i++) { const x = (r() - .5) * 240, q = r() < .5 ? -1 : 1; tuft(S, x, q * (3.4 + r() ** 1.6 * 16), .7 + r() * .9, r, ['#8f9a52', '#a8a860', '#7a8a48']); } for (let i = 0; i < 520; i++) { const x = (r() - .5) * 130, z = 5.6 + r() * 6.8; tuft(S, x, z, .9 + r() * .8, r, ['#8f9a52', '#a8a860', '#b9ae66']); if (i % 4 === 0) for (let k = 0; k < 3; k++) S.box(.1, .1, .1, ['#f2e9d0', '#e7b64a', '#c9704a'][i % 3], x + r() * .7, .35 + r() * .3, z + r() * .5); } for (let i = 0; i < 70; i++) bush(S, (r() - .5) * 230, -8 - r() * 28, .7 + r() * 1.2, r); for (let i = 0; i < 40; i++) (r() > .45 ? liveTree : deadTree)(S, (r() - .5) * 240, -11 - r() * 40, 1 + r() * .7, r); for (let i = 0; i < 16; i++) liveTree(S, (r() - .5) * 240, 20 + r() * 40, 1 + r() * .7, r);
    for (let i = -8; i < 9; i++) pole(S, i * 17 + 4, -7.4, (r() - .5) * .32, r); for (let i = -46; i < 46; i++) if (r() > .22) { S.box(.12, 1.0, .12, '#7d6650', i * 2.6, .45, -9.4); if (r() > .3) { const b = new THREE.BoxGeometry(2.6, .1, .06); b.rotateZ((r() - .5) * .22); S.geo('#8d755c', b, i * 2.6 + 1.3, .72, -9.4); } }
    country(S, r); S.flush();
  }
  { // ---- broken ground: a heightfield with slabs of old road on it
    const S = ST.rough = new Stage(scene), r = rng(44);
    X.H = (x, z) => .32 * Math.sin(x * .62 + .4) + .17 * Math.sin(x * 1.45 + z * .75) + .2 * Math.sin(z * .55 + x * .25) + .055 * x * smooth(-14, 14, x) + .12 * Math.sin(x * 2.1 - z * 1.3) + smooth(4, 16, Math.abs(z)) * 1.6 * (z < 0 ? 1 : -.4);
    const nx = 90, nz = 60, l = [], P = (i, j) => { const x = -40 + i * .9, z = -32 + j * .9; return V(x, X.H(x, z), z); }; const by = {}; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = ['#a58f69', '#9b865f', '#ad9873'][Math.floor(hash(i * 71 + j) * 3)]; const [a, b, d, e] = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; (by[c] ||= []).push(...a, ...b, ...d, ...a, ...d, ...e); }
    for (const [c, v] of Object.entries(by)) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); S.geo(c, q); }
    const nrm = (x, z) => V(X.H(x - .3, z) - X.H(x + .3, z), .6, X.H(x, z - .3) - X.H(x, z + .3)).normalize(), q0 = new THREE.Quaternion();
    for (let i = 0; i < 70; i++) { const x = -34 + r() * 66, z = -3.4 + r() * 6.8, w = 1 + r() * 1.7, g = new THREE.BoxGeometry(w, .13, .8 + r() * 1.4); g.applyQuaternion(q0.setFromUnitVectors(V(0, 1, 0), nrm(x, z).add(V((r() - .5) * .22, 0, (r() - .5) * .22)).normalize())); S.geo(r() > .3 ? '#63605e' : '#706c68', g, x, X.H(x, z) - .035, z, 0); }
    for (let i = 0; i < 120; i++) { const x = -36 + r() * 72, z = (r() < .5 ? -1 : 1) * (3.8 + r() * 13), s = .15 + r() * .5; if (i % 3) S.geo(['#8f8579', '#a0937f'][i % 2], new THREE.IcosahedronGeometry(s, 0), x, X.H(x, z) + s * .3, z, r() * 3); else tuft(S, x, z, 1 + r(), r, undefined, X.H(x, z)); } for (let i = 0; i < 14; i++) { const x = -32 + r() * 62, z = -9 - r() * 14; (i % 2 ? deadTree : bush)(S, x, z, 1 + r(), r, X.H(x, z)); }
    S.box(900, .1, 900, '#a3916c', 0, -4, 0); country(S, r); S.flush();
  }
  { // ---- memory 1: the sea
    const S = ST.sea = new Stage(scene), r = rng(55); const sand = new THREE.BoxGeometry(60, .4, 40); sand.rotateZ(-.075); S.geo('#d9c79a', sand, -14, .35, 0); const slip = new THREE.BoxGeometry(26, .3, 5); slip.rotateZ(-.075); S.geo('#a7a49c', slip, 0, -.42, 0); for (let i = 0; i < 9; i++) { const b = new THREE.BoxGeometry(.08, .05, 5); b.rotateZ(-.075); S.geo('#8c8982', b, -11 + i * 2.8, .55 - i * .21, 0); }
    S.box(160, 8, 400, '#cdbd92', -114, -1.1, 0); S.box(3, 2.2, 400, '#b7b0a2', -36, 2.9, 0); for (let i = 0; i < 26; i++) hill(S, -110 - r() * 40, -190 + i * 15, 40, 12 + r() * 14, 26, ['#9aa873', '#8c9c6a'][i % 2]); for (let i = 0; i < 9; i++) S.box(7, 8, 7, ['#f1e4c8', '#dfe6e8', '#f0d3bd'][i % 3], -46, 5, -48 + i * 12); for (let i = 0; i < 9; i++) { const g = new THREE.CylinderGeometry(.1, 5.4, 3, 4); g.rotateY(Math.PI / 4); S.geo('#a9543f', g, -46, 10.2, -48 + i * 12); } for (let i = 0; i < 12; i++) S.geo('#8d8880', new THREE.IcosahedronGeometry(.6 + r() * 1.1, 0), -6 + r() * 20, -.6, (r() < .5 ? -1 : 1) * (6 + r() * 9), r() * 3); for (const z of [-3.2, 3.2]) for (let i = 0; i < 6; i++) S.geo('#7a6350', new THREE.CylinderGeometry(.12, .14, 2, 6), -8 + i * 3.4, .7 - i * .25, z);
    S.flush(); X.sea = new THREE.Mesh(new THREE.PlaneGeometry(130, 170, 74, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f86a0', roughness: .35, flatShading: true, transparent: true, opacity: .88 })); X.sea.receiveShadow = true; S.g.add(X.sea);
    X.wave = (x, z, t) => .16 * Math.sin(x * .55 + t * 2.0) + .12 * Math.sin(x * .9 + z * .5 + t * 2.7) + .07 * Math.sin(z * 1.3 - t * 2.2);
    X.setSea = (y, t) => { const p = X.sea.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, X.wave(x + 40, z, t) + .12 * (hash(i) - .5)); } p.needsUpdate = true; X.sea.geometry.computeVertexNormals(); X.sea.position.set(40, y, 0); };
  }
  { // ---- memory 2: an empty estate with the tower that comes down
    const S = ST.estate = new Stage(scene), r = rng(66); S.box(700, .1, 700, '#9aa08a', 0, -.12, 0); S.box(60, .1, 40, '#8b8a88', 0, -.06, 6); for (let i = 0; i < 9; i++) S.box(.1, .01, 5, '#d8d4c8', -20 + i * 5, 0, 9);
    for (let i = 0; i < 13; i++) { const h = 14 + r() * 14, x = -72 + i * 12, z = -42 - r() * 14; S.box(9, h, 8, ['#c9c4b8', '#b8b6b0', '#cfc3ae'][i % 3], x, h / 2, z); for (let y = 2; y < h - 1; y += 2.6) for (const q of [-2.8, 0, 2.8]) S.box(1.5, 1.3, .1, '#5f7480', x + q, y, z + 4.03); } for (let i = 0; i < 16; i++) { const x = -70 + i * 9; liveTree(S, x + r() * 4, -26 - r() * 5, 1.2, r); }
    for (let i = -20; i < 20; i++) { if (Math.abs(i) < 4) continue; S.box(.06, 1.8, .06, '#70757a', i * 2, .9, -15); } S.flush();
    // the tower: ten storeys that can fall one by one
    X.tower = new THREE.Group(); S.g.add(X.tower); X.floors = []; const F = 2.7; X.FH = F; X.NF = 10;
    for (let i = 0; i < X.NF; i++) { const f = new THREE.Group(); box(f, 8.6, F - .25, 7, i % 2 ? '#c3b8a6' : '#cbc1b0', 0, F / 2 - .1, 0); box(f, 8.9, .25, 7.3, '#a59a8a', 0, F - .12, 0); for (const x of [-3, -1, 1, 3]) box(f, 1.35, 1.35, .1, '#4c5b63', x, 1.3, 3.53); for (const z of [-2.2, 0, 2.2]) box(f, .1, 1.35, 1.4, '#4c5b63', 4.33, 1.3, z); bake(f); X.tower.add(f); X.floors.push(f); }
    X.heap = new Stage(scene); const q = rng(77); rubble(X.heap, 0, 0, 7.5, 260, q, .1, ['#b9ae9d', '#a59a8a', '#cbc1b0', '#8d847a']); for (let i = 0; i < 150; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * 5, s = .7 + q() * 1.5, g = new THREE.BoxGeometry(s * 1.6, s * .35, s); g.rotateX((q() - .5) * 1.2); g.rotateZ((q() - .5) * 1.2); X.heap.geo(['#b9ae9d', '#a59a8a', '#cbc1b0', '#4c5b63'][i % 4], g, Math.cos(a) * d, Math.max(0, 1.75 * (1 - d / 5.4)) - .12, Math.sin(a) * d, q() * 3); } X.heap.geo('#a59a8a', new THREE.ConeGeometry(5.6, 1.9, 11), 0, .75, 0); X.heap.flush(); S.g.add(X.heap.g);
  }
  { // ---- the local garage: only a front wall, and nothing behind it
    const S = ST.garage = new Stage(scene), r = rng(88); S.box(700, .1, 700, '#a99c7c', 0, -.12, 0); S.box(24, .1, 16, '#77736e', 0, -.06, 4); S.box(500, .1, 8, '#5e5c5b', 0, -.055, 17); for (let i = -30; i < 30; i++) if (r() > .3) S.box(2.4, .012, .16, '#cfc7b0', i * 5.4, .004, 17);
    for (let i = -8; i <= 8; i++) ruin(S, i * 15 + r() * 4, -62 - r() * 16, 11, 10, 14 + r() * 22, r, .3); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) ruin(S, q * (24 + i * 15), -20 - r() * 10, 11, 9, 7 + r() * 10, r);
    rubble(S, 0, -9, 7, 70, r); rubble(S, -11, -3, 3, 26, r); for (let i = 0; i < 110; i++) tuft(S, (r() - .5) * 60, r() < .6 ? -5 - r() * 22 : 12.4 + r(), .9 + r(), r); for (let i = 0; i < 20; i++) bush(S, (r() - .5) * 60, -9 - r() * 24, .9 + r(), r); deadTree(S, 7, -13, 1.4, r); liveTree(S, -9, -16, 1.6, r); liveTree(S, 15, -12, 1.4, r);
    for (const [x, y] of [[8.2, .14], [8.2, .4], [8.3, .66]]) S.geo('#26292d', new THREE.TorusGeometry(.33, .13, 6, 14).rotateX(Math.PI / 2), x, y, 1.6); S.flush();
    X.front = new THREE.Group(); S.g.add(X.front); const f = new THREE.Group(); X.front.add(f); box(f, 11, 4.6, .3, '#c9a56a', 0, 2.3, 0); box(f, 11.4, .35, .5, '#8a5a3a', 0, 4.7, 0); box(f, 11.1, .7, .36, '#8a5a3a', 0, .35, 0); box(f, 4.6, 3.3, .1, '#6f7a80', -2.3, 1.65, .17); for (let i = 0; i < 9; i++) box(f, 4.6, .06, .06, '#59636b', -2.3, .3 + i * .37, .24); box(f, 1.3, 2.5, .12, '#3f6f78', 2.6, 1.25, .18); cyl(f, .06, .1, '#e9e4d4', 3.05, 1.2, .28, 'z', 8); box(f, 1.3, 1.1, .1, '#8fa8ad', 4.4, 1.9, .18); box(f, 1.5, .1, .16, '#e9e4d4', 4.4, 1.32, .2); for (const x of [-4.6, 0, 4.6]) box(f, .16, 4.4, .16, '#7a5a3e', x, 2.2, -.25); for (const y of [1, 3.4]) box(f, 10.6, .16, .16, '#7a5a3e', 0, y, -.25); bake(f);
    X.sign = new THREE.Group(); X.front.add(X.sign); X.sign.position.set(2.6, 3.95, .3); const sg = new THREE.Group(); X.sign.add(sg); box(sg, 2.6, .95, .12, '#e9e4d4', 0, -.3, 0); box(sg, 1.1, .16, .06, '#c9502e', 0, -.3, .08).rotation.z = .5; for (const q of [-1, 1]) { const m = mesh(sg, new THREE.TorusGeometry(.19, .075, 6, 12, 4.6), '#c9502e', q * .55, -.3 + q * .3, .08); m.rotation.z = q > 0 ? 1.3 : 4.4; } bake(sg);
  }
  { // ---- under the station: the ground cut open, with the storage tank inside
    const S = ST.tank = new Stage(scene), r = rng(99); S.box(400, 1, 200, '#a99c7c', 0, -.5, -100); S.box(22, .06, 16, '#77736e', 0, .02, -8.2); S.box(400, .5, .4, '#7d8a4e', 0, -.24, .0); S.box(400, 3, 1, '#8a6a4a', 0, -2, -.55); S.box(400, 30, 1, '#6f5138', 0, -18.4, -.6); for (let i = 0; i < 150; i++) S.geo(['#9a7a58', '#5a412e', '#8f8579'][i % 3], new THREE.IcosahedronGeometry(.12 + r() * .34, 0), (r() - .5) * 40, -1 - r() * 15, 0, r() * 3);
    for (let i = 0; i < 60; i++) tuft(S, (r() - .5) * 40, -.3 - r() * 1.5, .8 + r() * .8, r); for (let i = -6; i <= 6; i++) ruin(S, i * 15, -52 - r() * 20, 11, 9, 14 + r() * 24, r, .4); for (let i = 0; i < 9; i++) (i % 2 ? deadTree : liveTree)(S, -34 + i * 9, -20 - r() * 12, 1.3, r);
    for (const x of [-4.4, 4.4]) S.box(.45, 4.5, .45, '#cfc7b6', x, 2.2, -8); S.box(13, .75, 6, '#e8e0cf', 0, 4.75, -8); S.box(13.1, .26, 6.1, '#4f8a86', 0, 4.8, -8); for (const x of [-3.2, 3.2]) { S.box(.9, 1.7, .6, '#4f8a86', x, .95, -3); S.box(.66, .5, .04, '#2f3437', x, 1.4, -2.68); S.box(.92, .18, .62, '#e8e0cf', x, 1.85, -3); }
    const half = (rad, L, z) => { const g = new THREE.CylinderGeometry(rad, rad, L, 26); g.rotateZ(Math.PI / 2); g.scale(1, 1, .16); return g; }; S.geo('#39424a', half(2.5, 9.6), 0, -4.4, .1); S.geo('#171c20', half(2.24, 9.1), 0, -4.4, .28); for (const x of [-3.2, 3.2]) S.box(.3, 2.6, .2, '#8b9299', x, -1.2, .1); S.flush();
    X.fuel = new THREE.MeshStandardMaterial({ color: '#e8a92e', emissive: '#e8a92e', emissiveIntensity: .35, flatShading: true }); X.fuelMesh = new THREE.Mesh(new THREE.BufferGeometry(), X.fuel); S.g.add(X.fuelMesh);
    X.setFuel = (level, t) => { const n = 40, R = 2.1, v = [], z = .72, top = x => level + .05 * Math.sin(x * 2 + t * 3); for (let i = 0; i < n; i++) { const x0 = -4.4 + 8.8 * i / n, x1 = -4.4 + 8.8 * (i + 1) / n, a = -R, b0 = top(x0), b1 = top(x1); v.push(x0, a, z, x1, a, z, x1, b1, z, x0, a, z, x1, b1, z, x0, b0, z); } const g = X.fuelMesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); X.fuelMesh.position.set(0, -4.4, 0); };
  }
  return { ST, X };
}
