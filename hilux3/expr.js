// Faces that can feel something. The painted-on eyes and mouth (a flat layer at z = .160 on the head) are taken off
// and replaced by brows, eyes and a mouth that are redrawn every frame from a few numbers.
import * as THREE from 'three';
const Y0 = .3432, Z = .1632, DARK = new THREE.MeshBasicMaterial({ color: '#2b2a30', side: THREE.DoubleSide }), RED = new THREE.MeshBasicMaterial({ color: '#c9524a', side: THREE.DoubleSide }), WHITE = new THREE.MeshBasicMaterial({ color: '#f7f3ea', side: THREE.DoubleSide }), TEAR = new THREE.MeshBasicMaterial({ color: '#8fd3f2', side: THREE.DoubleSide });
// b brow tilt (+ sad, - cross) · r brow height · a one brow up · e eye opening · m mouth curve (+ smile) · o mouth open · w mouth width · x mouth to one side · tear
export const MOOD = {
  calm: { b: .05, r: .2, a: 0, e: 1, m: .25, o: 0, w: 1, x: 0, tear: 0 }, happy: { b: .12, r: .7, a: 0, e: .95, m: 1, o: 0, w: 1.15, x: 0, tear: 0 }, joy: { b: .15, r: 1, a: 0, e: .8, m: 1, o: 1, w: 1.25, x: 0, tear: 0 },
  think: { b: -.12, r: .2, a: 1, e: .75, m: -.25, o: 0, w: .7, x: .016, tear: 0 }, smug: { b: -.12, r: .3, a: .7, e: .6, m: .8, o: 0, w: .95, x: .012, tear: 0 }, shock: { b: .15, r: 1.1, a: 0, e: 1.35, m: 0, o: 1.15, w: .6, x: 0, tear: 0 },
  sad: { b: .5, r: .3, a: 0, e: .75, m: -1, o: 0, w: 1, x: 0, tear: 0 }, cry: { b: .55, r: .4, a: 0, e: .7, m: -1, o: .25, w: 1, x: 0, tear: 1 }, worry: { b: .45, r: .9, a: 0, e: 1.15, m: -.7, o: 0, w: .8, x: 0, tear: 0 },
  scared: { b: .5, r: 1.1, a: 0, e: 1.35, m: -.6, o: .6, w: 1.05, x: 0, tear: 0 }, bored: { b: .05, r: -.1, a: 0, e: .42, m: -.35, o: 0, w: .8, x: .006, tear: 0 }, ask: { b: .08, r: 1, a: .5, e: 1.1, m: .9, o: .55, w: 1, x: 0, tear: 0 },
};
const quad = n => { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); return g; };
export function addFace(c) {
  c.traverse(o => { if (o.name !== 'head-mesh') return; const g = o.geometry = o.geometry.clone(), p = g.attributes.position, ix = g.index, keep = []; for (let i = 0; i < ix.count; i += 3) { const v = [0, 1, 2].map(k => ix.getX(i + k)); if (v.every(k => { const z = p.getZ(k), y = p.getY(k); return z > .1583 && z < .1617 && y > .39 && y < .512 && Math.abs(p.getX(k)) < .115; })) continue; keep.push(...v); } g.setIndex(keep); });
  const F = new THREE.Group(); F.position.set(0, -Y0, .0024); c.userData.bones.head.add(F); const add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.frustumCulled = false; F.add(q); return q; };
  const eye = new THREE.CircleGeometry(.0235, 10).scale(.92, 1.12, 1), eyes = [-1, 1].map(() => add(eye, DARK)), glint = [-1, 1].map(() => add(new THREE.CircleGeometry(.0068, 6), WHITE)), brows = [-1, 1].map(() => add(new THREE.PlaneGeometry(.056, .0125), DARK));
  const mouth = add(quad(13), DARK), tongue = add(quad(9), RED), teeth = add(quad(9), WHITE), tears = [-1, 1].map(() => add(new THREE.CircleGeometry(.0085, 7).scale(.8, 1.3, 1), TEAR));
  c.userData.face = { eyes, glint, brows, mouth, tongue, teeth, tears }; c.userData.mood = { ...MOOD.calm };
}
export const setMood = (c, a, b = a, k = 0) => { const A = MOOD[a], B = MOOD[b], o = {}; k = Math.min(1, Math.max(0, k)); for (const q in A) o[q] = A[q] + (B[q] - A[q]) * k; c.userData.mood = o; };
export function drawFace(c, t, seed = 0) {
  const f = c.userData.face, s = c.userData.mood; if (!f) return; const ph = (t + seed * .77) % 2.6, bl = ph < .13 ? Math.abs(ph - .065) / .065 : 1, open = Math.max(.1, s.e * bl), ey = .4655;
  [-1, 1].forEach((q, i) => {
    f.eyes[i].position.set(q * .062, ey, Z); f.eyes[i].scale.set(1 + .12 * (s.e - 1), open, 1); f.glint[i].position.set(q * .062 + .007, ey + .0095 * open, Z + .0006); f.glint[i].visible = open > .4;
    const up = .0065 * s.r + (q > 0 ? .009 * s.a : -.004 * s.a); f.brows[i].position.set(q * .063, .5005 + up, Z + .0062); f.brows[i].rotation.z = -q * (s.b * .95) + (q > 0 ? .16 * s.a : 0);
    const a = (t * .8 + i * .45) % 1; f.tears[i].visible = s.tear > .3; f.tears[i].position.set(q * .068, ey - .026 - .045 * a, Z + .001); f.tears[i].scale.setScalar(s.tear * Math.min(1, a * 5) * (1 - a * .4));
  });
  const W = .044 * s.w, k = .021 * s.m, th = .0105, op = .043 * s.o, yc = .4165 + .006 * s.o, fill = (m, n, w, top, bot, z) => { const p = m.geometry.attributes.position; for (let i = 0; i < n; i++) { const u = -1 + 2 * i / (n - 1), x = u * w + s.x; p.setXYZ(i * 2, x, top(u), z); p.setXYZ(i * 2 + 1, x, bot(u), z); } p.needsUpdate = true; };
  const cu = u => yc + k * (u * u - .45), r = u => Math.sqrt(Math.max(0, 1 - u ** 6)); const top = u => cu(u) + th * .5 * r(u) + (s.m < .3 ? op * .28 * (1 - u * u) : 0), bot = u => cu(u) - th * .5 * r(u) - op * (s.m < .3 ? .72 : 1) * (1 - u * u); fill(f.mouth, 13, W, top, bot, Z);
  f.tongue.visible = s.o > .3; if (f.tongue.visible) fill(f.tongue, 9, W * .55, u => bot(u * .55) + .004 + op * .34 * (1 - u * u), u => bot(u * .55) + .004, Z + .0005); f.teeth.visible = s.o > .3 && s.m > .5; if (f.teeth.visible) fill(f.teeth, 9, W * .74, u => top(u * .74) - .005, u => top(u * .74) - .005 - op * .24, Z + .0005);
}
