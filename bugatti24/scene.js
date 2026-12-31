// "What happens if you drive a Bugatti at full speed for 24 hours straight?" Low-poly, mostly wide shots, no captions.
// Deterministic: renderFrame(i) depends only on i. The road runs along x; on the move the car stays near the origin and the land scrolls.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, M, mesh, box, bake } from './kit.js';
import { GLASS } from './cars.js';
import { makeW16, W16_SIZE } from './w16.js';
import { buildChiron } from './chiron.js';
import { loadChars, makeChar, pose } from './people.js';
import { addFace, setMood, drawFace } from './expr.js';
import { L, makeLand, makeGate, makeGlobe, ll, makeCow, makeToilet, makeTanker, makePitch, makeSky } from './world.js';

const W = 720, H = 1280, PR = +(new URLSearchParams(location.search).get('pr') || 1.5);
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.04;
const scene = new THREE.Scene(), HAZE = new THREE.Color('#dcedf4'); scene.background = new THREE.Color(); scene.fog = new THREE.Fog('#dcedf4', 110, 620);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.12, 2500);
const hemi = new THREE.HemisphereLight('#eef6ff', '#a8ad8c', 1.75), sun = new THREE.DirectionalLight('#fff0d6', 2.5); scene.add(hemi);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; scene.add(sun, sun.target);
const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
const dome = (() => {
  const g = new THREE.SphereGeometry(1500, 24, 20), p = g.attributes.position, c = [], a = new THREE.Color('#7cc3ea');
  for (let i = 0; i < p.count; i++) { const q = HAZE.clone().lerp(a, smooth(0, 0.55, p.getY(i) / 1500)); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, domeMat); m.renderOrder = -1; scene.add(m); return m;
})();
// time of day: 0 day, 1 dusk, 2 night
const TOD = [['#ffffff', '#fff0d6', 2.5, 1.75], ['#ffab86', '#ffb070', 2.0, 1.35], ['#16234a', '#9db8ff', 0.6, 0.55]].map(([a, b, c, d]) => [new THREE.Color(a), new THREE.Color(b), c, d]);
function sky(t) { const i = Math.min(1, Math.floor(t)), k = t - i, A = TOD[i], B = TOD[i + 1]; domeMat.color.copy(A[0]).lerp(B[0], k); scene.fog.color.copy(HAZE).multiply(domeMat.color); scene.background.copy(scene.fog.color); sun.color.copy(A[1]).lerp(B[1], k); sun.intensity = lerp(A[2], B[2], k); hemi.intensity = lerp(A[3], B[3], k); }

// ============================================================ sets and actors
const add = o => { scene.add(o); return o; };
const land = makeLand(scene), gate = makeGate(scene), globe = makeGlobe(scene), pitch = makePitch(scene), clouds = makeSky(scene);
const car = add(buildChiron()), cow = add(makeCow()), loo = add(makeToilet()), tanker = add(makeTanker());
const HERO = new URLSearchParams(location.search).get('hero') || 'male-f';
await loadChars([HERO, 'male-b', 'male-d', 'male-e', 'female-a', 'female-c']);
const you = add(makeChar(HERO, { height: 1.75 })); addFace(you);

// the car's own materials, so parts can glow or turn to glass without touching anything else
const own = new Map(), mine = m => { if (!own.has(m)) own.set(m, m.clone()); return own.get(m); };
const LAMPS = car.userData.lamps, TAIL = car.userData.tail;
const clearGlass = GLASS.clone(); clearGlass.opacity = 0.14;
car.traverse(o => { if (o.isMesh) { if (o.material === GLASS) o.material = clearGlass; o.userData.m = o.material; } });
const heatTyre = [], heatBrake = [], heatEngine = [];
for (const w of car.userData.wheels) w.traverse(o => { if (o.isMesh && o.material.color.getHexString() === '26282c') { o.material = o.userData.m = mine(o.material); if (!heatTyre.includes(o.material)) heatTyre.push(o.material); } });
for (const b of car.userData.brakes) b.traverse(o => { if (o.isMesh) { o.material = o.userData.m = mine(o.material); if (!heatBrake.includes(o.material)) heatBrake.push(o.material); } });
const shell = []; car.children.forEach(c => { if (!car.userData.wheels.includes(c) && !car.userData.brakes.includes(c)) c.traverse(o => o.isMesh && shell.push(o)); });
const inner = new THREE.Group(); car.add(inner);
const eng = makeW16(); eng.scale.setScalar(W16_SIZE); eng.position.set(-1.2, 0.2, 0); inner.add(eng);
eng.traverse(o => { if (o.isMesh) { o.material = mine(o.material); if (!heatEngine.includes(o.material)) heatEngine.push(o.material); } });
const tank = new THREE.Group(); tank.position.set(-0.52, 0.2, 0); inner.add(tank); let fuel;
{ const s = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }), e = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }), X = 0.62, Y = 0.72, Z = 1.36;
  box(tank, X, Y, Z, s, 0, Y / 2, 0); for (const a of [0, 1]) for (const q of [-1, 1]) { box(tank, X, 0.02, 0.02, e, 0, a * Y, q * Z / 2); box(tank, 0.02, 0.02, Z, e, q * X / 2, a * Y, 0); box(tank, 0.02, Y, 0.02, e, (a ? 1 : -1) * X / 2, Y / 2, q * Z / 2); }
  fuel = box(tank, X * 0.95, Y * 0.97, Z * 0.97, new THREE.MeshStandardMaterial({ color: '#ffb321', emissive: '#ff9a10', emissiveIntensity: 0.55, transparent: true, opacity: 0.88, flatShading: true }), 0, Y / 2, 0);
  tank.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); }
const setFuel = k => { fuel.visible = k > 0.004; fuel.scale.y = Math.max(0.004, k); fuel.position.y = 0.01 + 0.35 * k; };
const ghost = new THREE.MeshStandardMaterial({ color: '#bfe3f5', emissive: '#6fb4d8', emissiveIntensity: 0.18, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, flatShading: true });
function xray(on, op = 0.1) { inner.visible = on; ghost.opacity = op; for (const o of shell) { o.material = on ? ghost : o.userData.m; o.castShadow = !on; } }
const RED = new THREE.Color('#ff3d00');
const COAL = new THREE.Color('#2a0600'), heat = (l, k) => { for (const m of l) { m.userData.c ||= m.color.clone(); m.color.copy(m.userData.c).lerp(COAL, clamp(k)); m.emissive.copy(RED); m.emissiveIntensity = k; } };
// the driver: you, folded in behind the wheel
const me = (() => {
  const c = makeChar(HERO, { height: 1.05 }), u = c.userData; addFace(c); u.bones.head.scale.setScalar(0.64); for (const k of ['arm-left', 'arm-right', 'leg-left', 'leg-right']) u.bones[k].scale.setScalar(0.001);
  const g = new THREE.Group(); c.rotation.y = Math.PI / 2; g.add(c); pose(c, 'drive', 0.3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z); g.position.set(0.02, 0.80, -0.36); g.userData = { c }; car.add(g); return g;
})();
// headlight beams and their pool on the road
const beams = new THREE.Group(); car.add(beams);
{ const m = new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (const q of [-1, 1]) { const c = mesh(beams, new THREE.ConeGeometry(2.6, 17, 20, 1, true).rotateZ(Math.PI / 2), m, 10.4, 0.5, q * 0.9); c.castShadow = c.receiveShadow = false; c.scale.y = 0.45; }
  for (let i = 0; i < 4; i++) { const e = mesh(beams, new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(8 - i * 1.5, 1, 3.6 - i * 0.7), new THREE.MeshBasicMaterial({ color: '#dfeeff', transparent: true, opacity: 0.1, depthWrite: false }), 10.5, 0.02 + i * 0.004, 0); e.castShadow = e.receiveShadow = false; } }
// hose from the imaginary tanker
const hose = mesh(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-3.6, 2.0, -3.5), V(-3.3, 1.0, -2.6), V(-2.4, 0.75, -1.9), V(-1.65, 0.86, -1.0)]), 24, 0.09, 8), new THREE.MeshBasicMaterial({ color: '#c9f5ff', transparent: true, opacity: 0.85 })); hose.castShadow = false;
// brick wall
const BR = [], bricks = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.36, 0.86), M('#c0573c'), 14 * 11)); bricks.castShadow = bricks.receiveShadow = true; bricks.frustumCulled = false;
for (let y = 0; y < 11; y++) for (let i = 0; i < 14; i++) BR.push([0.2 + y * 0.385, (i - 6.5) * 0.9 + (y % 2 ? 0.22 : -0.22), y * 14 + i]);
{ const c = new THREE.Color(); BR.forEach(([, , n]) => bricks.setColorAt(n, c.setHSL(0.035 + 0.015 * hash(n), 0.52, 0.72 + 0.2 * hash(n + 50)))); bricks.material = new THREE.MeshStandardMaterial({ color: '#d98a6c', flatShading: true, roughness: 0.9 }); }
// end of the road: planks, field fence
const stop = add(new THREE.Group()); for (const z of [-3.6, 0, 3.6]) { box(stop, 0.16, 1.3, 0.16, '#f4f1ea', 0, 0.65, z - 1.4); box(stop, 0.16, 1.3, 0.16, '#f4f1ea', 0, 0.65, z + 1.4); for (let i = 0; i < 6; i++) for (const y of [0.6, 1.1]) box(stop, 0.08, 0.32, 0.58, i % 2 ? '#d8453a' : '#f4f1ea', -0.1, y, z - 1.45 + i * 0.58); }
box(stop, 1.6, 0.1, 13, '#7a5b41', 0.4, -0.06, 0); for (let i = 0; i < 40; i++) mesh(stop, new THREE.ConeGeometry(0.12, 0.5 + 0.3 * hash(i), 4), i % 2 ? '#6fb24f' : '#86bd66', 1 + hash(i + 3) * 9, 0.15, (hash(i + 90) - 0.5) * 26); bake(stop);
// players
const team = Array.from({ length: 10 }, (_, i) => { const c = add(makeChar(['male-b', 'female-a', 'male-d', 'female-c', 'male-e'][i % 5], { height: 2.6 })); c.userData.at = [[-38, -48], [-30, -34], [-20, -58], [-12, -30], [-4, -47], [6, -38], [14, -60], [24, -33], [33, -50], [47, -46]][i]; return c; });
const ball = mesh(scene, new THREE.IcosahedronGeometry(0.55, 1), '#ffffff');

// particles
const pool = Array.from({ length: 300 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })); scene.add(m); return m; });
let pi = 0;
function part(x, y, z, s, c, o = 1, sy = 1) { if (pi >= pool.length || s <= 0 || o <= 0.01) return; const m = pool[pi++]; m.visible = true; m.castShadow = false; m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.material.color.set(c); m.material.opacity = o; m.material.emissive.set(c); m.material.emissiveIntensity = 0.3; m.rotation.set(x * 2, y * 2, z); }
const trail = (x, z, t, rate, n, v, s, c, o = 0.6, y = 0.25, up = 0.8) => { for (let i = 0; i < n; i++) { const a = (t * rate + i / n) % 1; part(x - v * a, y + up * a, z + (hash(i) - 0.5) * (0.6 + 2.2 * a), s * (0.35 + a), c, o * (1 - a)); } };
const NS = 120, air = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), NS)); air.frustumCulled = false; const mx = new THREE.Matrix4(), mq = new THREE.Quaternion(), me1 = new THREE.Euler();
function streaks(t, v = 60, len = 5) { air.visible = true; for (let i = 0; i < NS; i++) { const z = -12 + hash(i) * 16.5, y = 0.3 + hash(i + 200) * 6, x = 40 - ((hash(i + 400) * 80 + t * v) % 80), k = Math.abs(z) < 1.4 && y < 1.6 ? 0 : 1; mx.compose(V(x, y, z), mq.identity(), V(len * k, 0.7 * k, 0.7 * k)); air.setMatrixAt(i, mx); } air.instanceMatrix.needsUpdate = true; }

// ============================================================ helpers
const setCam = (p, l, f = 50, sh = 0, t = 0) => { camera.position.copy(p); camera.position.y += sh * Math.sin(t * 51); camera.position.z += sh * Math.sin(t * 37 + 1); camera.fov = f; camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); camera.lookAt(l); };
const drive = (x, z = 0, dist = x, bob = 0, t = 0) => { car.visible = true; car.position.set(x, bob * Math.sin(t * 47), z); car.rotation.set(0, 0, bob * 0.25 * Math.sin(t * 33)); for (const w of car.userData.wheels) w.userData.spin.rotation.z = -dist / w.userData.r; };
const seat = (t, a, b = a, k = 0, head = [0, 0, 0]) => { me.visible = true; setMood(me.userData.c, a, b, k); pose(me.userData.c, 'drive', 0.3, { head }); drawFace(me.userData.c, t, 1); };
const person = (x, z, tx, tz, clip, t, tw, a = 'calm', b = a, k = 0) => { you.visible = true; you.position.set(x, 0, z); you.rotation.set(0, Math.atan2(tx - x, tz - z), 0); pose(you, clip, t, tw); setMood(you, a, b, k); drawFace(you, t); };
const lights = (k, beam = 0) => { LAMPS.emissiveIntensity = 0.9 + 2 * k; TAIL.emissiveIntensity = 0.55 + 1.2 * k; beams.visible = beam > 0.4; };
const brakeLight = k => { TAIL.emissiveIntensity = 0.55 + 2.2 * k; };
const all = [land.base.g, land.tread, gate.g, globe.g, pitch.g, clouds.g, car, cow, loo, tanker, you, hose, bricks, stop, ball, air, ...team];
function reset() {
  for (const o of all) o.visible = false; for (const p of pool) p.visible = false; pi = 0;
  me.visible = false; xray(false); setFuel(1); heat(heatTyre, 0); heat(heatBrake, 0); heat(heatEngine, 0); lights(0); car.scale.setScalar(1); car.quaternion.identity(); gate.g.position.set(0, 0, 0); eng.userData.spin(0); ghost.emissiveIntensity = 0.18;
}
const road = (d = 0, ends = false, woods = true) => { land.base.g.visible = true; land.set(d, ends, woods); };
const SPEED = 82;                                                       // on-screen metres a second; 440 km/h is 122, but at 30 frames a second that strobes
let Wd = {};

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  stand(lt, d, t) {                                                      // you, the car, the straight and an absurdly large clock
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(0, 0); drive(2.2, 0, 0); lights(0.15);
    person(4.6, 2.5, lt < 1.5 ? 30 : -9, 2.5, 'idle', t % 1.33, { head: [lt < 1.5 ? 0 : 0, 0, 0] }, 'calm');
    const turn = smooth(0.25, 0.75, lt), a = lerp(0.9, -2.05, turn); you.rotation.y = a; pose(you, 'idle', t % 1.33, { head: [-0.5 * smooth(0.6, 1.0, lt), 0, 0] }); drawFace(you, t);
    setCam(vlerp(V(33, 2.3, 8.5), V(27, 2.0, 7.2), inOut(lt / d)), V(-4, lerp(13.2, 13.8, lt / d), 0.4), 56);
    return { f: V(0, 0, 0), e: 34 };
  },
  launch(lt, d, t) {
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(0, 0);
    const go = lt - 1.25, x = 2.2 + (go > 0 ? 14 * go * go + 9 * go * go * go : 0), rev = go < 0 ? 1 : 0; drive(x, 0, go < 0 ? lt * 22 : x + 30, 0.012 * (rev + 0.4), t); if (go < 0.5) car.rotation.z = 0.02 * smooth(-0.05, 0.2, go); lights(0.3); seat(t, 'smug', 'joy', smooth(0, 0.3, go));
    for (const z of [-0.85, 0.85]) if (go < 0.9) trail(Math.min(x, 6) - 1.6, z, t, 1.6, 14, 5, 1.6, '#eef1f2', 0.75 * (1 - smooth(0.5, 0.9, go))); if (go > 0) trail(x - 3, 0, t, 1.4, 26, 26, 2.6, '#e9dfc6', 0.5, 0.3, 1.4);
    // from the front quarter, then the camera lets it go by and watches it vanish down the straight
    const k = smooth(0.15, 0.95, go); setCam(vlerp(V(14.5, 1.5, 6.4), V(15.5, 2.6, 8.2), k), vlerp(V(1.5, 2.8, 0), V(70, 3.5, -2), k), lerp(50, 56, k), go > 0 ? 0.03 * (1 - k) : 0, t);
    return { f: V(6, 0, 0), e: 34 };
  },
  cruise(lt, d, t) {                                                     // the sun goes down on it, and comes back up
    const u = lt / d, n = lt < 0.7 ? 0 : u; road(t * SPEED); sky(smooth(0.18, 0.42, u) + smooth(0.42, 0.62, u) - 2 * smooth(0.86, 1, u)); drive(0, 0, t * SPEED, 0.01, t); { const q = smooth(0.3, 0.5, u) * (1 - smooth(0.88, 0.97, u)); lights(q, q); } seat(t, 'joy'); streaks(t, 95, 6);
    trail(-2.4, 0, t, 1.7, 22, 15, 1.7, '#e9dfc6', 0.35, 0.2, 1.1);
    setCam(vlerp(V(11.5, 2.2, 10.5), V(15.5, 5.4, 12.5), inOut(u)), vlerp(V(0, 1.7, 0), V(-1.5, 2.3, -1), inOut(u)), 47, 0.015, t);
    return { f: V(0, 0, 0), e: 13, keep: 1 };
  },
  counter(lt, d, t) {                                                    // a whole day on the clock in three seconds
    const u = inOut(clamp((t - (Wd.insane - 0.15)) / (Wd.km - Wd.insane + 0.1))); road(0); sky(u < 0.5 ? 2 * smooth(0.15, 0.45, u) : 2 * (1 - smooth(0.6, 0.92, u))); gate.g.visible = true; gate.set(u * 24, u * 10560);
    const x = -40 + ((lt * 130) % 90); drive(x, 0, t * SPEED); lights(0.6, u > 0.35 && u < 0.7 ? 1 : 0); trail(x - 3, 0, t, 1.5, 18, 20, 2, '#e9dfc6', 0.4);
    setCam(vlerp(V(45, 6, 9), V(38, 10, 7), inOut(lt / d)), vlerp(V(0, 17.5, -0.8), V(0, 19.6, -0.9), inOut(lt / d)), 56);
    return { f: V(0, 0, 0), e: 34, keep: 1 };
  },
  globe(lt, d, t) {
    globe.g.visible = true; const k = inOut(clamp((lt - 0.15) / 1.75)), lon = globe.set(k); space(); const p = ll(lon, 0, 10.32), up = p.clone().normalize(), e = ll(lon + 90, 0, 1), m = new THREE.Matrix4().makeBasis(e, up, e.clone().cross(up)); drive(0, 0, t * 40); car.position.copy(p); car.quaternion.setFromRotationMatrix(m); car.scale.setScalar(0.42);
    const c = lerp(42, 58, inOut(lt / d)); setCam(ll(c, lerp(15, 19, lt / d), lerp(44, 48, lt / d)), V(0, 0, 0), 42);
    return { f: V(0, 0, 0), e: 14, dir: ll(c + 28, 30, 1), keep: 1 };
  },
  problem(lt, d, t) {                                                    // cough. cough.
    const a = Wd.problem - (t - lt), v = 1 - 0.55 * smooth(a - 0.35, d, lt), dist = 30 * SPEED + SPEED * lt * lerp(1, v, 0.5); road(dist); const j = [a - 0.3, a + 0.1, a + 0.45].reduce((s, q) => s + (lt > q ? Math.exp(-(lt - q) * 9) * Math.sin((lt - q) * 38) : 0), 0);
    drive(-j * 0.35, 0, dist, 0.01, t); car.rotation.z -= 0.03 * j; seat(t, 'joy', 'worry', smooth(a - 0.35, a, lt)); if (lt < a) streaks(t, 95, 6 * v);
    for (const q of [a - 0.3, a + 0.1, a + 0.45]) { const b = lt - q; if (b > 0 && b < 0.9) for (let i = 0; i < 9; i++) part(-2.5 - b * (2.2 + 2.6 * hash(i)), 0.5 + b * (1.6 + 1.8 * hash(i + 4)), (hash(i + 8) - 0.5) * (0.8 + b * 2), 0.5 + 1.5 * b, i % 3 ? '#33373c' : '#6a6f75', 0.92 * (1 - b / 0.9)); }
    setCam(vlerp(V(-9.6, 3.2, 10.2), V(-8.6, 2.6, 9.2), lt / d), V(-0.9, 1.5, -0.3), 47, 0.012, t);
    return { f: V(-1, 0, 0), e: 12 };
  },
  fuel(lt, d, t) {                                                       // the see-through car: the tank empties like a bath
    const e0 = Wd.fuel - 18.6, k = 1 - (clamp((lt - 0.1) / 2.1) * 0.4 + 0.6 * inOut((lt - 0.1) / 2.1)), dist = 40 * SPEED + SPEED * 0.5 * (lt - lt * lt / (2 * d + 1)); road(dist); drive(0, 0, dist, 0.004, t); xray(true, 0.13); setFuel(k); eng.userData.spin(t * 4 * k); fuel.rotation.z = 0.05 * Math.sin(t * 9) * k; seat(t, 'worry', 'shock', smooth(1.7, 2.1, lt), [0, 0, 0]);
    setCam(vlerp(V(-3.9, 2.35, 5.6), V(-3.0, 1.9, 4.6), inOut(lt / d)), V(-0.35, 0.72, 0), 42);
    return { f: V(0, 0, 0), e: 8 };
  },
  stranded(lt, d, t) {                                                   // nine minutes: the hand has hardly left the top
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(0.15, 66); drive(7, 0, 0); const up = smooth(0.35, 0.8, lt);
    person(9.2, 2.6, -9, 2.6, 'idle', t % 1.33, { head: [-0.55 * up, 0, 0], 'arm-left': [0, 0, 0.5 * smooth(1.2, 1.6, lt)], 'arm-right': [0, 0, -0.5 * smooth(1.2, 1.6, lt)] }, 'worry', 'sad', up); you.rotation.y = -Math.PI / 2 + 0.5 - 0.3 * up;
    for (let i = 0; i < 6; i++) { const a = (t * 0.6 + i / 6) % 1; part(5 - 0.5 * a, 0.9 + 2 * a, 0.2 * Math.sin(i * 4), 0.25 + 0.7 * a, '#c9ced2', 0.45 * (1 - a)); }
    setCam(vlerp(V(24, 2.1, 7.4), V(34, 3.4, 9.0), inOut(lt / d)), vlerp(V(0, 10.5, 0), V(-4, 14, 0), inOut(lt / d)), 56);
    return { f: V(0, 0, 0), e: 34 };
  },
  tanker(lt, d, t) {                                                     // unlimited fuel: a lorry made of wishful thinking
    const dist = 50 * SPEED + t * SPEED, k = backOut(clamp((lt - 0.4) / 0.5)), z = -4.6; road(dist); drive(0, 0, dist, 0.01, t); seat(t, 'joy'); streaks(t, 95, 6);
    tanker.visible = lt > 0.4; tanker.scale.setScalar(Math.max(0.01, k)); tanker.position.set(-0.4, 0, z); for (const w of tanker.userData.wheels) w.rotation.z = -dist / 0.55; hose.visible = lt > 0.85; hose.scale.setScalar(1); if (lt > 0.85) for (let i = 0; i < 5; i++) { const a = (t * 1.8 + i / 5) % 1, p = hose.geometry.parameters.path.getPoint(a); part(p.x, p.y, p.z, 0.3, '#ffb321', 0.95); }
    trail(-2.4, 0, t, 1.7, 14, 14, 1.4, '#e9dfc6', 0.3);
    setCam(vlerp(V(-14, 6.4, 11.5), V(-11.5, 7.8, 14), inOut(lt / d)), V(-0.9, 1.0, -2.1), 48, 0.012, t);
    return { f: V(0, 0, -2), e: 13 };
  },
  xray(lt, d, t) {                                                       // each part lights up as it is named
    const dist = 60 * SPEED + t * SPEED, T0 = t; road(dist); drive(0, 0, dist, 0.01, t); xray(true, 0.12); tank.visible = false; eng.userData.spin(t * 6); seat(t, 'calm', 'worry', lt / d); sky(0.35);
    heat(heatTyre, smooth(Wd.tires - 0.1, Wd.tires + 0.45, t)); heat(heatEngine, smooth(Wd.engine - 0.1, Wd.engine + 0.4, t)); heat(heatBrake, 1.3 * smooth(Wd.brakes - 0.05, Wd.brakes + 0.4, t)); streaks(t, 95, 5);
    setCam(vlerp(V(-6.2, 3.1, 8.6), V(-4.8, 2.6, 8.4), inOut(lt / d)), V(-0.1, 0.9, 0), 42);
    return { f: V(0, 0, 0), e: 9, keep: 1 };
  },
  heat(lt, d, t) {                                                       // all of it at once
    const dist = 70 * SPEED + t * SPEED; road(dist); drive(0, 0, dist, 0.022, t); sky(0.6); heat(heatTyre, 0.9 + 0.2 * Math.sin(t * 20)); heat(heatBrake, 1.4); seat(t, 'scared'); lights(0.2); streaks(t, 95, 6);
    for (const [x, z] of [[1.4, 0.95], [1.4, -0.95], [-1.3, 1], [-1.3, -1]]) trail(x - 0.3, z, t, 1.5, 13, 9, 1.5, '#6a6e73', 0.6, 0.35, 1.5); trail(-1.4, 0, t, 1.6, 20, 11, 1.9, '#4d5156', 0.7, 1.0, 1.7); for (let i = 0; i < 16; i++) { const a = (t * 2.2 + i / 16) % 1, s = i % 2 ? 1 : -1; part(1.1 - (i % 4 > 1 ? 2.7 : 0) - 8 * a, 0.15 + 0.6 * Math.sin(a * 3), s * (1 + 0.5 * a), 0.16 * (1 - a), '#ffb03a', 1); }
    setCam(vlerp(V(12.5, 3.0, 7.2), V(10.6, 2.4, 6.2), lt / d), V(-0.8, 1.5, 0), 47, 0.03, t);
    return { f: V(0, 0, 0), e: 12, keep: 1 };
  },
  wall(lt, d, t) {                                                       // indestructible, then
    const hit = Wd.indestructible - (t - lt) + 0.25, a = lt - hit, x = -0.3 + 24 * a - (a > 0 ? 6 * a * a : 0); road(0); drive(x, 0, x, 0.006, t); seat(t, 'smug', 'joy', smooth(0, 0.3, a)); lights(0.2); bricks.visible = true;
    BR.forEach(([y0, z0, n]) => {
      const r = Math.hypot(z0, (y0 - 0.7) * 0.9), near = Math.exp(-r * r / 5), dl = 0.02 + r * 0.055, b = Math.max(0, a - dl); let X = 2, Y = y0, Z = z0, R = 0;
      if (b > 0) { const vx = 5 + 21 * near * (0.6 + 0.5 * hash(n)), vy = 1 + 7.5 * near * (0.4 + hash(n + 9)) + 1.2 * hash(n + 5), vz = (z0 >= 0 ? 1 : -1) * (1.2 + 5 * near * hash(n + 3)); X += vx * b * (1 - 0.18 * b); Z += vz * b; Y = y0 + vy * b - 4.9 * b * b; R = b * (3 + 7 * hash(n + 7)); if (Y < 0.18) { Y = 0.18; } }
      mx.compose(V(X, Y, Z), mq.setFromEuler(me1.set(R, R * 0.7, R * 1.3)), V(1, 1, 1)); bricks.setMatrixAt(n, mx);
    }); bricks.instanceMatrix.needsUpdate = true;
    if (a > 0 && a < 1.6) for (let i = 0; i < 34; i++) { const u = a / 1.6; part(2 + a * (3 + 9 * hash(i)), 0.4 + 3.6 * hash(i + 20) + a, (hash(i + 40) - 0.5) * (6 + 7 * a), 1 + 3.4 * u, '#dcb9a2', 0.6 * (1 - u)); }
    const k = smooth(hit - 0.6, d, lt); setCam(vlerp(V(18.5, 2.6, 11.5), V(36, 3.2, 10.5), k), vlerp(V(-1, 2.3, 0), V(19, 2.0, 0), k), 50, a > 0 ? 0.12 * Math.exp(-a * 3) : 0, t);
    return { f: V(6, 0, 0), e: 20 };
  },
  runout(lt, d, t) {                                                     // from high up: where the road simply stops
    road(0, true); stop.visible = true; cow.visible = true; cow.position.set(7.5, 0, 0.5); const x = -165 + 58 * lt; drive(x, 0, x); seat(t, 'joy'); trail(x - 3, 0, t, 1.3, 30, 30, 3, '#e9dfc6', 0.5, 0.3, 1.6);
    setCam(vlerp(V(34, 25, 17), V(27, 34, 20), inOut(lt / d)), vlerp(V(-42, 0, -6), V(-24, 0, -5), inOut(lt / d)), 50);
    return { f: V(-20, 0, 0), e: 46 };
  },
  cow(lt, d, t) {                                                        // the cow is not impressed
    road(0, true); stop.visible = true; cow.visible = true; cow.position.set(3.4, 0, 0.3); cow.userData.head.rotation.set(0, 0.0, 0.06 * Math.sin(t * 7)); const T = 1.15, u = clamp(lt / T), x = -2.95 - 34 * (1 - u) ** 2; drive(x, 0, x); car.rotation.z = -0.03 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0) + (lt > T ? 0.02 * Math.exp(-(lt - T) * 6) * Math.sin((lt - T) * 22) : 0); brakeLight(1); lights(0.1);
    if (lt < T + 0.7) for (const z of [-0.9, 0.9]) trail(x - 1.2, z, t, 1.5, 16, 6, 1.7, '#eef1f2', 0.7 * (1 - smooth(T, T + 0.7, lt))); seat(t, 'scared', 'think', smooth(T + 0.3, T + 0.7, lt));
    const turn = smooth(T + 0.45, T + 0.95, lt); cow.rotation.y = 0; cow.userData.head.rotation.y = 1.0 * turn;
    setCam(vlerp(V(4.5, 3.6, 24), V(3.4, 3.0, 20.5), inOut(lt / d)), vlerp(V(-0.5, 1.3, 0), V(-0.2, 1.2, 0), inOut(lt / d)), 48);
    return { f: V(0, 0, 0), e: 16 };
  },
  sky(lt, d, t) {                                                        // so imagine the track as well
    clouds.g.visible = true; clouds.set(t * SPEED); sky(1); drive(0, 0, t * SPEED, 0.008, t); lights(0.5); seat(t, 'calm', 'worry', lt / d); streaks(t, 95, 6);
    setCam(vlerp(V(-17, 7.2, 9.5), V(-23, 11.5, 12), inOut(lt / d)), vlerp(V(4, 1.5, 0), V(12, 0.5, 0), inOut(lt / d)), 52);
    return { f: V(0, 0, 0), e: 16, keep: 1 };
  },
  couldyou(lt, d, t) {
    clouds.g.visible = true; clouds.set(t * SPEED); sky(1); drive(0, 0, t * SPEED, 0.004, t); seat(t, 'worry', 'scared', smooth(0.3, 0.7, lt), [0.02 * Math.sin(t * 23), 0.03 * Math.sin(t * 9), 0]); sweat(t);
    setCam(vlerp(V(2.8, 1.62, -0.62), V(2.35, 1.5, -0.55), inOut(lt / d)), V(0.05, 0.885, -0.36), 24, 0.003, t);
    return { f: V(0, 0, 0), e: 5, keep: 1, fill: 1 };
  },
  night(lt, d, t) {
    road(t * SPEED); sky(2); drive(0, 0, t * SPEED, 0.01, t); lights(1, 1); seat(t, 'bored'); streaks(t, 95, 5);
    setCam(vlerp(V(13.5, 3.4, 11.5), V(10.5, 2.6, 9.5), inOut(lt / d)), V(0.6, 1.8, 0), 48, 0.01, t);
    return { f: V(0, 0, 0), e: 13, keep: 1 };
  },
  blink(lt, d, t) {                                                      // eyelids
    road(t * SPEED); sky(1.8); drive(0, 0, t * SPEED, 0.004, t); const c = smooth(0.35, 1.25, lt); seat(t, 'bored', 'bored', 0, [0.18 * c, 0, 0.12 * c]); const m = me.userData.c.userData.mood; m.e = lerp(0.6, 0.02, c); m.r = lerp(0.3, -0.3, c); drawFace(me.userData.c, 1.0, 0);
    setCam(vlerp(V(2.65, 1.58, -0.6), V(2.1, 1.42, -0.52), inOut(lt / d)), V(0.05, 0.875, -0.36), 24, 0.003, t);
    return { f: V(0, 0, 0), e: 5, keep: 1, fill: 1 };
  },
  pitch(lt, d, t) {                                                      // 105 metres, in the second it takes to blink
    road(0, false, false); pitch.g.visible = true; const s = Wd.entire + 0.0 - (t - lt), x = -52.5 + 122.2 * (lt - s), on = x > -160 && x < 260; if (on) { drive(x, 0, x); lights(0.4); seat(t, 'calm'); }
    const g = smooth(s + 0.1, s + 0.5, lt);
    team.forEach((c, i) => { c.visible = true; const [px, pz] = c.userData.at, late = lt - (s + (px + 52.5) / 122.2), run = late < 0; const w = run ? lt * 1.2 : (s + (px + 52.5) / 122.2) * 1.2; const X = px + Math.sin(i * 2 + w) * 3, Z = pz + Math.cos(i * 1.7 + w) * 2; c.position.set(X, 0, Z); c.rotation.set(0, run ? i * 2 - w : lerp(0, 0.9, clamp(late * 3)), 0); pose(c, run ? 'sprint' : 'idle', run ? (t + i * 0.13) % 0.6 : t % 1.33, run ? {} : late < 1.2 ? { 'arm-left': [0, 0, 1.6 * smooth(0.1, 0.35, late)], 'arm-right': [0, 0, -1.6 * smooth(0.1, 0.35, late)] } : {}); });
    ball.visible = true; ball.position.set(-4 + 2 * Math.sin(lt * 2), 0.55, -40 + 3 * lt); if (lt > s + 0.5) { const b = lt - s - 0.5; ball.position.x += 26 * b; ball.position.y += 9 * b - 5 * b * b; ball.position.z += -4 * b; if (ball.position.y < 0.55) ball.position.y = 0.55; }
    // the dust it leaves hangs over the whole length
    if (lt > s) for (let i = 0; i < 70; i++) { const px = -70 + i * 2.4 + hash(i), a = lt - (s + (px + 54) / 122.2); if (a > 0 && px < x) part(px + 3 * a, 0.5 + 1.8 * a, (hash(i + 9) - 0.5) * (2 + 4 * a), 0.8 + 1.0 * a, '#f6ecd4', 0.34 * Math.exp(-a * 1.8)); }
    setCam(vlerp(V(-116, 74, 10), V(-108, 70, 6), inOut(lt / d)), vlerp(V(-10, 0, -25), V(-6, 0, -25), inOut(lt / d)), 52);
    return { f: V(0, 0, -30), e: 85 };
  },
  open(lt, d, t) {                                                       // awake
    road(t * SPEED); drive(0, 0, t * SPEED, 0.004, t); const k = smooth(0.12, 0.22, lt); seat(t, 'shock', 'shock', 0, [lerp(0.18, -0.06, k), 0.35 * Math.sin((lt - 0.5) * 8) * smooth(0.5, 0.6, lt) * (1 - smooth(1.2, 1.4, lt)), lerp(0.12, 0, k)]); const m = me.userData.c.userData.mood; m.e = lerp(0.02, 1.4, k); m.o = 1.1 * k; drawFace(me.userData.c, 1.0, 0); sweat(t);
    setCam(vlerp(V(2.1, 1.42, -0.52), V(2.7, 1.6, -0.62), backOut(clamp((lt - 0.1) / 0.3))), V(0.05, 0.885, -0.36), 24, 0.006 * k, t);
    return { f: V(0, 0, 0), e: 5, fill: 1 };
  },
  back(lt, d, t) {                                                       // the car is perfect. you have done one hour
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(1, 440); drive(3.2, 0, 0); lights(0.2); loo.visible = true; loo.position.set(-3.6, 0, -6.9); loo.rotation.y = -0.25; loo.userData.door.rotation.y = 0;
    const sw = Math.sin(t * 5) * 0.05; person(7.4, 2.3, 40, 8, 'idle', t % 1.33, { head: [0.1, 0.12 * Math.sin(t * 2), 0], torso: [0.1, 0, sw], 'leg-left': [0, 0, -0.16], 'leg-right': [0, 0, 0.16] }, 'worry', 'bored', 0.4); const g = Math.max(0, Math.sin(lt * 3 - 1)) ** 8; part(4.6 + 0.1, 0.9, 1.05, 0.22 * g, '#ffffff', g);
    setCam(vlerp(V(27, 2.6, 8.8), V(18.5, 1.9, 6.6), inOut(lt / d)), vlerp(V(-2, 12, -0.6), V(3.4, 2.9, 0.4), inOut(lt / d)), 54);
    return { f: V(2, 0, -2), e: 34 };
  },
  youare(lt, d, t) {
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(1, 440); drive(3.2, 0, 0); lights(0.2); const k = smooth(0.35, 0.6, lt), hop = lt > 0.75 ? 0.05 * Math.abs(Math.sin((lt - 0.75) * 15)) : 0;
    person(7.4, 2.3, 12, 3.6, 'idle', t % 1.33, { head: [0.05, 0, 0], 'leg-left': [0, 0, -0.22], 'leg-right': [0, 0, 0.22], torso: [0.12 * k, 0, 0.05 * Math.sin(t * 16) * k] }, 'think', 'scared', k); you.position.y = hop;
    setCam(vlerp(V(11.4, 1.75, 3.7), V(10.7, 1.6, 3.45), inOut(lt / d)), V(7.3, 1.12, 2.15), 42);
    return { f: V(5, 0, 1), e: 9 };
  },
  toilet(lt, d, t) {
    road(0); gate.g.visible = true; gate.g.position.x = -9; gate.set(1.01, 440); drive(3.2, 0, 0); lights(0.2); loo.visible = true; loo.position.set(-3.6, 0, -6.9); loo.rotation.y = -0.25; const door = loo.userData.door, u = clamp(lt / 1.25), A0 = V(7.4, 0, 2.3), M0 = V(7.4, 0, -2.6), B0 = V(-3.4, 0, -6.95);
    const p = u < 0.4 ? vlerp(A0, M0, u / 0.4) : vlerp(M0, B0, (u - 0.4) / 0.6), n = u < 0.4 ? M0 : B0; door.rotation.y = 1.9 * smooth(0.75, 0.98, lt) * (1 - smooth(1.27, 1.4, lt)); const sh = lt > 1.4 ? Math.exp(-(lt - 1.4) * 4) : 0; loo.rotation.z = 0.05 * sh * Math.sin((lt - 1.4) * 34);
    if (lt < 1.36) { person(p.x, p.z, n.x - (u >= 1 ? 1 : 0), n.z, 'sprint', (t * 1.25) % 0.6, { 'arm-left': [0, 0, 0.7], 'arm-right': [0, 0, -0.7] }, 'scared'); you.position.y = lt > 1.2 ? 0.12 : 0; trail(p.x, p.z, t, 2, 7, 0.5, 0.6, '#efe7d3', 0.6 * (1 - u), 0.15, 0.6); }
    setCam(vlerp(V(20, 3.2, 8.2), V(33, 3.8, 8.6), smooth(1.2, d - 0.15, lt)), vlerp(V(0.5, 3.0, -2.6), V(-4, 11.6, -0.9), smooth(1.2, d - 0.15, lt)), 56);
    return { f: V(4, 0, -5), e: 30 };
  },
};
function sweat(t) { for (let i = 0; i < 3; i++) { const a = (t * 0.7 + i / 3) % 1; part(0.19, 1.06 - 0.2 * a, -0.36 + [-0.13, 0.14, 0.09][i], 0.022, '#9fdcf6', 0.9 * (1 - a), 1.5); } }
let inSpace = false; function space() { inSpace = true; dome.visible = false; scene.background.set('#0c1430'); hemi.intensity = 1.2; sun.intensity = 2.6; sun.color.set('#fff6e6'); }

let T = null;
window.setup = t => { T = t; Wd = t.words; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); inSpace = false; dome.visible = true; sky(0); tank.visible = true; loo.rotation.z = 0; const o = SC[sc.id](t - sc.start, sc.end - sc.start, t);
  scene.fog.near = inSpace ? 5000 : 110; scene.fog.far = inSpace ? 9000 : 620; if (o.fill) hemi.intensity += 0.7;
  dome.position.copy(camera.position);
  const s = sun.shadow.camera, q = Math.max(1, o.e / 14); s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 80 * q; s.updateProjectionMatrix();
  sun.shadow.normalBias = 0.02 * q; sun.target.position.copy(o.f); sun.position.copy(o.f).add(o.dir ? o.dir.clone().multiplyScalar(40 * q) : V(17, 25, 16).multiplyScalar(q)); sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
  return cv.toDataURL('image/jpeg', 0.93);
};
window.ready = true;
