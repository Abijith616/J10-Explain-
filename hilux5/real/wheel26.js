// Satin black 18-inch wheel: six forked spokes cut from one dished disc, and an all-terrain tyre
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, lerp, mesh, bake } from './kit.js';
import { round } from './solid.js';
import { cyl } from './parts.js';
import { weather } from './look.js';
const lathe = (g, pts, m, n = 96) => mesh(g, toCreasedNormals(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n).rotateX(Math.PI / 2), .5), m);
function wallTex() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#666'; x.fillRect(0, 0, 4096, 256);
  for (const [y, h, a] of [[18, 5, '#999'], [34, 3, '#888'], [232, 6, '#999']]) { x.fillStyle = a; x.fillRect(0, y, 4096, h); } for (let i = 0; i < 128; i++) { x.fillStyle = i % 2 ? '#777' : '#5a5a5a'; x.fillRect(i * 32, 0, 18, 14); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 2; i++) { x.fillStyle = '#fff'; x.font = '900 118px Georgia, serif'; x.letterSpacing = '12px'; x.fillText('GRANDTREK', 1024 + i * 2048, 128); x.font = '700 62px Arial'; x.letterSpacing = '6px'; x.fillText('265/60R18', i * 2048 + 260, 128); x.fillText('A/T', 1790 + i * 2048, 128); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export function wheel26(r, w, M) {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s); const R = .243, h = w / 2, T = M.tyre;
  lathe(s, [[r * .965, -h * .78], [r * .974, -h * .5], [r * .976, 0], [r * .974, h * .5], [r * .965, h * .78]], T);
  const tx = wallTex(), wm = T.clone(); wm.bumpMap = tx; wm.bumpScale = 9; wm.roughness = .8; wm.color.set('#242528'); weather(wm, { dust: .03, top: 9 });
  for (const q of [1, -1]) {
    const A = r * .945, B = R * 1.045, P = [], U = [], I = [], n = 128, m = 12; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const f = j / m, a = i / n * Math.PI * 2, rr = lerp(B, A, f); P.push(Math.cos(a) * rr, Math.sin(a) * rr, q * h * (.86 + .17 * Math.sin(Math.PI * (.10 + f * .80)))); U.push(q > 0 ? 1 - i / n : i / n, f); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; q > 0 ? I.push(a, c, b, b, c, c + 1) : I.push(a, b, c, b, c + 1, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const o = mesh(s, G, wm); o.userData.keep = true;
    lathe(s, [[r * .965, q * h * .78], [r * .955, q * h * .90], [r * .945, q * h * .925]], T);
  }
  // five rows of zig-zag blocks
  const nT = 74; for (let i = 0; i < nT; i++) for (const [z, ww, ph, tw] of [[-.80, .34, 0, .12], [-.40, .30, .45, -.35], [0, .30, .1, .35], [.40, .30, .55, -.35], [.80, .34, 0, .12]]) { const a = (i + ph) / nT * Math.PI * 2, e = Math.abs(z) > .7 ? .968 : .982, b = mesh(s, new THREE.BoxGeometry(r * Math.PI * 2 / nT * .84, r * .030, ww * h), T, Math.cos(a) * r * e, Math.sin(a) * r * e, z * h); b.rotation.set(0, 0, a + Math.PI / 2); b.rotateY(tw); if (Math.abs(z) > .7) b.rotateX(Math.sign(z) * .15); }
  // barrel
  lathe(s, [[R * 1.05, h * .84], [R * 1.045, h * .93], [R * 1.00, h * .95], [R * .975, h * .88], [R * .955, h * .70]], M.rim); lathe(s, [[R * .955, h * .70], [R * .92, h * .2], [R * .90, -h * .3], [R * 1.05, -h * .9]], M.barrel);
  for (const q of [1, -1]) {
    const pol = (a, b) => [Math.sin(b * Math.PI / 180) * a * R, Math.cos(b * Math.PI / 180) * a * R], sh = new THREE.Shape(); sh.absarc(0, 0, R * .985, 0, Math.PI * 2);
    for (let i = 0; i < 6; i++) { const o = i * 60 + 30, hole = (l, k) => sh.holes.push(new THREE.Path(round(l.map(([a, b]) => pol(a, b + o)), k, 3).map(p => new THREE.Vector2(...p)))); hole([[.355, -11], [.355, 11], [.60, 18.5], [.85, 13.5], [.85, -13.5], [.60, -18.5]], .010); hole([[.60, 30], [.855, 19.5], [.855, 40.5]], .007); }
    const e = new THREE.ExtrudeGeometry(sh, { depth: .030, bevelEnabled: true, bevelSize: .0045, bevelThickness: .0045, bevelSegments: 3, curveSegments: 60 }).toNonIndexed(), A = e.attributes.position; e.deleteAttribute('normal'); e.deleteAttribute('uv');
    for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), k = Math.hypot(x, y) / R, z = A.getZ(i) - .030 - .030 * Math.max(0, 1 - ((k - .30) / .7) ** 2) * (k > .30 ? 1 : 1) + .012 * Math.max(0, k - .8); A.setZ(i, (z + h * .86)); if (q < 0) { A.setZ(i, -A.getZ(i)); } }
    if (q < 0) for (let i = 0; i < A.count; i += 3) { const a = [A.getX(i), A.getY(i), A.getZ(i)]; A.setXYZ(i, A.getX(i + 1), A.getY(i + 1), A.getZ(i + 1)); A.setXYZ(i + 1, ...a); }
    mesh(s, toCreasedNormals(e, .55), M.rim);
    const z = k => q * (h * .86 - .030 + k); cyl(s, .047, .030, M.rim, 0, 0, z(.012), 'z', 40); cyl(s, .041, .008, M.steel, 0, 0, z(.026), 'z', 40); cyl(s, .036, .012, M.rim, 0, 0, z(.027), 'z', 40);
    for (const [a, b] of [[.022, .0155], [.0085, .0150], [.0145, .0065]]) { const t = mesh(s, new THREE.TorusGeometry(1, .09, 8, 32).scale(a, b, .012), M.steel, 0, b === .0065 ? .006 : 0, z(.034)); t.castShadow = false; }
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2, x = Math.sin(a) * .0695, y = Math.cos(a) * .0695; cyl(s, .0125, .010, M.black, x, y, z(.002), 'z', 20); cyl(s, .0098, .024, M.steel, x, y, z(.010), 'z', 6); }
  }
  cyl(s, .165, .024, M.steel, 0, 0, h * .05, 'z', 64); cyl(s, .085, .06, M.frame, 0, 0, h * .1, 'z', 32); cyl(s, R * .9, .01, M.black, 0, 0, -h * .2, 'z', 40);
  bake(s); g.userData = { spin: s, r }; return g;
}
