// "What happens when you drive a Bugatti at full speed for 24 hours straight?" The 40-second, deadpan cut. No captions.
// Deterministic: renderFrame(i) depends only on i. On the move the car stays near the origin and the country scrolls past.
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, M, mesh, box, bake } from './kit.js';
import { GLASS, buildCar, FIAT } from './cars.js';
import { buildChiron } from './chiron.js';
import { loadChars, makeChar, pose } from './people.js';
import { addFace, setMood, drawFace } from './expr.js';
import { makeCountry, makeGlobe, ll, makeGauge, makeSpeedCam, makeBorder, makePlane, makeKitchen, makeCabin } from './world.js';

const W = 720, H = 1280, PR = +(new URLSearchParams(location.search).get('pr') || 1.5);
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.04;
const scene = new THREE.Scene(), HAZE = new THREE.Color('#dcedf4'); scene.background = new THREE.Color(); scene.fog = new THREE.Fog('#dcedf4', 110, 620);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.4, 2500);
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
const land = Object.fromEntries(['coast', 'green', 'desert', 'snow', 'city'].map(k => [k, makeCountry(scene, k)]));
const globe = makeGlobe(scene), gauge = makeGauge(), border = makeBorder(), cams = [0, 1, 2, 3].map(() => makeSpeedCam()); add(gauge.g); add(border.g); cams.forEach(c => add(c.g));
const plane = add(makePlane()), kitchen = add(makeKitchen()), cabin = add(makeCabin()), car = add(buildChiron());
const HERO = 'male-f', MUM = new URLSearchParams(location.search).get('mum') || 'female-c', EATER = 'male-d';
await loadChars([HERO, MUM, EATER, 'male-c']);
const you = add(makeChar(HERO, { height: 1.75 })), mum = add(makeChar(MUM, { height: 1.6 })), eater = add(makeChar(EATER, { height: 1.25 })), cop = add(makeChar('male-c', { height: 1.8 })); for (const c of [you, mum, eater, cop]) addFace(c);
const phoneOn = (c, x, col, k = 1) => { const p = new THREE.Group(); p.position.set(x, 0.085, 0.06); p.scale.setScalar(k); c.userData.bones.head.add(p); box(p, 0.02, 0.16, 0.075, col); box(p, 0.004, 0.13, 0.06, '#9fd2ea', Math.sign(x) * 0.011, 0, 0); return p; };
// the passenger's own legs are stubs that vanish into the seat, so he gets a proper pair: thighs on the cushion, shins down, shoes on the floor
for (const k of ['leg-left', 'leg-right']) eater.userData.bones[k].scale.setScalar(0.001);
for (const z of [-0.13, 0.13]) { const l = new THREE.Group(); l.position.set(0, 0, z); l.rotation.y = -z * 0.5; cabin.add(l); box(l, 0.5, 0.17, 0.19, '#4a5468', 0.2, 0.615, 0); box(l, 0.17, 0.5, 0.18, '#4a5468', 0.4, 0.42, 0); box(l, 0.13, 0.07, 0.14, '#f1efe8', 0.4, 0.15, 0); box(l, 0.32, 0.12, 0.19, '#8a5230', 0.46, 0.07, 0); }
const mumPhone = phoneOn(mum, -0.2, '#d8332a', 1.35);
const police = add(buildCar(FIAT, { paint: '#f4f6f8' })); const siren = new THREE.MeshStandardMaterial({ color: '#2f7de0', emissive: '#2f8cff', emissiveIntensity: 1 }); { const b = new THREE.Group(); police.add(b); box(b, 0.24, 0.16, 0.7, siren, -0.1, 1.58, 0); for (const q of [-1, 1]) box(b, 1.9, 0.18, 0.02, '#2f6fd0', -0.1, 0.72, q * 0.83); }
const weed = add(new THREE.Group()); for (let i = 0; i < 9; i++) { const o = mesh(weed, new THREE.TorusGeometry(0.42 + 0.12 * hash(i), 0.022, 4, 9), '#a9783f'); o.rotation.set(hash(i + 3) * 6, hash(i + 7) * 6, 0); }
const disc = (r, c) => { const m = add(new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false, side: THREE.DoubleSide }))); m.renderOrder = -0.5; return m; };
const sol = disc(46, '#ffe9b0'), moon = disc(26, '#eef3ff');
const wall = add(new THREE.Group()); for (let i = 0; i < 10; i++) box(wall, 0.9, 3.4, 0.4, i % 2 ? '#ffffff' : '#d8332a', (i - 4.5) * 0.9, 1.7, 0); bake(wall);   // the border fence that whips past the lens

// the car's own materials, so parts can glow or turn to glass without touching anything else
const own = new Map(), mine = m => { if (!own.has(m)) own.set(m, m.clone()); return own.get(m); };
const LAMPS = car.userData.lamps, TAIL = car.userData.tail;
const clearGlass = GLASS.clone(); clearGlass.opacity = 0.14;
car.traverse(o => { if (o.isMesh) { if (o.material === GLASS) o.material = clearGlass; o.userData.m = o.material; } });

// the driver, folded in behind the wheel. The right arm can come up with the phone; the car has no screen to take a call on
const me = (() => {
  const c = makeChar(HERO, { height: 1.05 }), u = c.userData; addFace(c); u.bones.head.scale.setScalar(0.64); for (const k of ['arm-left', 'leg-left', 'leg-right']) u.bones[k].scale.setScalar(0.001);
  const g = new THREE.Group(); c.rotation.y = Math.PI / 2; g.add(c); pose(c, 'drive', 0.3); g.updateMatrixWorld(true); const p = u.bones.head.getWorldPosition(V(0, 0, 0)); c.position.set(-p.x, -p.y, -p.z); g.position.set(0.02, 0.80, -0.36); g.userData = { c, phone: phoneOn(c, -0.205, '#f4f6f8') }; car.add(g); return g;
})();
const beams = new THREE.Group(); car.add(beams);
{ const m = new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (const q of [-1, 1]) { const c = mesh(beams, new THREE.ConeGeometry(2.6, 17, 20, 1, true).rotateZ(Math.PI / 2), m, 10.4, 0.5, q * 0.9); c.castShadow = c.receiveShadow = false; c.scale.y = 0.45; } }

// particles
const pool = Array.from({ length: 260 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })); scene.add(m); return m; });
let pi = 0;
function part(x, y, z, s, c, o = 1, sy = 1) { if (pi >= pool.length || s <= 0 || o <= 0.01) return; const m = pool[pi++]; m.visible = true; m.castShadow = false; m.position.set(x, y, z); m.scale.set(s, s * sy, s); m.material.color.set(c); m.material.opacity = o; m.material.emissive.set(c); m.material.emissiveIntensity = 0.3; m.rotation.set(x * 2, y * 2, z); }
const trail = (x, z, t, rate, n, v, s, c, o = 0.6, y = 0.25, up = 0.8) => { for (let i = 0; i < n; i++) { const a = (t * rate + i / n) % 1; part(x - v * a, y + up * a, z + (hash(i) - 0.5) * (0.6 + 2.2 * a), s * (0.35 + a), c, o * (1 - a)); } };
const NS = 120, air = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), NS)); air.frustumCulled = false; const mx = new THREE.Matrix4(), mq = new THREE.Quaternion(), me1 = new THREE.Euler();
function streaks(t, v = 60, len = 5) { air.visible = true; for (let i = 0; i < NS; i++) { const z = -12 + hash(i) * 16.5, y = 0.3 + hash(i + 200) * 6, x = 40 - ((hash(i + 400) * 80 + t * v) % 80), k = Math.abs(z) < 1.4 && y < 1.6 ? 0 : 1; mx.compose(V(x, y, z), mq.identity(), V(len * k, 0.7 * k, 0.7 * k)); air.setMatrixAt(i, mx); } air.instanceMatrix.needsUpdate = true; }

// ============================================================ helpers
const setCam = (p, l, f = 50, sh = 0, t = 0) => { camera.position.copy(p); camera.position.y += sh * Math.sin(t * 51); camera.position.z += sh * Math.sin(t * 37 + 1); camera.fov = f; camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); camera.lookAt(l); };
const drive = (x, z = 0, dist = x, bob = 0, t = 0) => { car.visible = true; car.position.set(x, bob * Math.sin(t * 47), z); car.rotation.set(0, 0, bob * 0.25 * Math.sin(t * 33)); for (const w of car.userData.wheels) w.userData.spin.rotation.z = -dist / w.userData.r; };
const ARM = [0, 0, -1.9];                                               // right arm up, hand at the ear
const seat = (t, a, b = a, k = 0, head = [0, 0, 0], call = 0) => { const c = me.userData.c; me.visible = true; setMood(c, a, b, k); me.userData.phone.visible = call > 0.6; c.userData.bones['arm-right'].scale.setScalar(call > 0.02 ? 0.8 : 0.001); pose(c, 'drive', 0.3, { head, 'arm-right': ARM.map(v => v * call) }); drawFace(c, t, 1); };
const person = (c, x, y, z, ry, clip, t, tw, a = 'calm', b = a, k = 0) => { c.visible = true; c.position.set(x, y, z); c.rotation.set(0, ry, 0); pose(c, clip, t, tw); setMood(c, a, b, k); drawFace(c, t); };
const lights = (k, beam = 0) => { LAMPS.emissiveIntensity = 0.9 + 2 * k; TAIL.emissiveIntensity = 0.55 + 1.2 * k; beams.visible = beam > 0.4; };
const orb = (o, p) => { o.visible = true; o.position.copy(p); o.lookAt(camera.position); };
const all = [...Object.values(land).map(l => l.g), globe.g, gauge.g, border.g, ...cams.map(c => c.g), plane, kitchen, cabin, car, you, mum, eater, cop, police, weed, sol, moon, wall, air];
function reset() { for (const o of all) o.visible = false; for (const p of pool) p.visible = false; pi = 0; me.visible = false; lights(0); car.scale.setScalar(1); car.quaternion.identity(); plane.rotation.set(0, 0, 0); plane.scale.setScalar(1); border.g.position.set(0, 0, 0); land.green.base.visible = true; }
const SPEED = 82;                                                       // on-screen metres a second; 440 km/h is 122, but at 30 frames a second that strobes
let Wd = {}, inSpace = false; function space() { inSpace = true; dome.visible = false; scene.background.set('#0c1430'); hemi.intensity = 1.2; sun.intensity = 2.6; sun.color.set('#fff6e6'); }

// ============================================================ scenes (lt = local time, d = length, t = film time)
const SC = {
  sunrise(lt, d, t) {                                                    // flat out along the sea, into the sun
    land.coast.set(t * SPEED); sky(lerp(0.85, 0.45, lt / d)); drive(0, 0, t * SPEED, 0.01, t); lights(0.6); seat(t, 'joy'); streaks(t, 95, 5); trail(-2.6, 0, t, 1.7, 20, 15, 1.5, '#f6e4c8', 0.35, 0.2, 1.1);
    setCam(vlerp(V(-20, 9.5, 12), V(-10.5, 2.6, 6.2), inOut(lt / d)), vlerp(V(8, 2, -3), V(5, 2.2, -1.5), inOut(lt / d)), 52, 0.012, t); orb(sol, V(620, lerp(20, 60, lt / d), -190));
    return { f: V(0, 0, 0), e: 16, dir: V(0.9, 0.5, 0.35) };
  },
  day(lt, d, t) {                                                        // a whole day goes over in two seconds
    const u = clamp((lt - 0.05) / (d - 0.1)), n = smooth(0.44, 0.54, u) * (1 - smooth(0.92, 1, u)); land.coast.set(t * SPEED); sky(lerp(0.4, 0, smooth(0, 0.12, u)) + smooth(0.28, 0.42, u) + n); drive(0, 0, t * SPEED, 0.01, t); lights(n, n); seat(t, 'joy'); streaks(t, 95, 6);
    setCam(vlerp(V(5, 2.3, 17), V(2, 2.6, 19), u), V(0, 5.2, 0), 54, 0.01, t);
    const a = Math.PI * (0.08 + 0.92 * u / 0.44), b = Math.PI * ((u - 0.46) / 0.6); if (u < 0.46) orb(sol, V(-210 * Math.cos(a), -20 + 300 * Math.sin(a), -700)); else orb(moon, V(-210 * Math.cos(b), -20 + 300 * Math.sin(b), -700));
    return { f: V(0, 0, 0), e: 15 };
  },
  empty(lt, d, t) {                                                      // nine minutes later
    land.desert.set(0); const T = 1.75, u = clamp(lt / T), x = 1.5 - 17 * (1 - u) ** 2; drive(x, 0, x); car.rotation.z = lt > T ? 0.012 * Math.exp(-(lt - T) * 6) * Math.sin((lt - T) * 22) : -0.008 * u; lights(0); seat(t, 'worry', 'bored', smooth(1.9, 2.2, lt), [0, 0.5 * smooth(1.9, 2.3, lt), 0]);
    for (let i = 0; i < 6; i++) { const a = (t * 0.7 + i / 6) % 1; part(x - 1.6 - 0.4 * a, 0.9 + 2 * a, 0.25 * Math.sin(i * 4), 0.25 + 0.8 * a, '#b9b2a6', 0.5 * (1 - a) * smooth(0.4, 1, lt)); }
    { const w = lt - 1.0; weed.visible = w > 0; weed.position.set(9 - 5.2 * w, 0.55 + Math.abs(Math.sin(w * 5)) * 0.5, 3.2 + 0.5 * w); weed.rotation.set(0, 0, w * 7); }
    setCam(vlerp(V(12.5, 3.4, 13.5), V(11.5, 2.8, 12), lt / d), V(0.2, 2.6, -0.5), 50); return { f: V(0, 0, 0), e: 16 };
  },
  gauge(lt, d, t) {                                                      // tap, tap. full
    gauge.g.visible = true; const a = Wd.pretend - (t - lt) - 0.18, tap = [a, a + 0.3].reduce((s, q) => s + Math.max(0, 1 - Math.abs(lt - q) / 0.11), 0), k = lt - a - 0.3, u = k > 0 ? backOut(k / 0.42) * 0.97 : 0; gauge.set(0.03 + u * 0.94 + 0.03 * tap * (k > 0 ? 0 : 1) + (u > 0.9 ? 0.004 * Math.sin(t * 60) : 0), k > 0.1 ? 0 : (Math.sin(t * 16) > -0.3 ? 1 : 0.2));
    const inn = ease(lt / 0.32), out = smooth(a + 0.5, a + 0.8, lt); gauge.hand.position.set(0.5 + 1.2 * (1 - inn), 0.35 - 4 * (1 - inn) - 5 * out, 0.75 - 0.4 * tap); gauge.hand.rotation.z = 0.28;
    setCam(vlerp(V(0.25, 0.15, 9.2), V(0, 0.05, 7.6), inOut(lt / d)), V(0, -0.1, 0), 40, k > 0.4 ? 0.02 : 0, t); return { f: V(0, 0, 0), e: 6, dir: V(-0.35, 0.5, 0.8) };
  },
  one(lt, d, t) {                                                        // hour one
    land.green.set(t * SPEED); drive(0, 0, t * SPEED, 0.01, t); lights(0.4); seat(t, 'smug', 'joy', lt / d); streaks(t, 95, 6); trail(-2.6, 0, t, 1.7, 20, 15, 1.5, '#e9dfc6', 0.3, 0.2, 1.1);
    setCam(vlerp(V(12.5, 4.6, 8.8), V(9.5, 1.8, 8.2), inOut(lt / d)), V(0.2, 1.7, -0.4), 50, 0.012, t); return { f: V(0, 0, 0), e: 14 };
  },
  cams(lt, d, t) {
    land.green.set(0); const T = Wd.flash + 0.1, x = (t - T) * SPEED + 2; if (x < 220) { drive(x, 0.6, x, 0.008, t); lights(0.9); seat(t, 'joy'); trail(x - 3, 0.6, t, 1.5, 18, 20, 1.8, '#e9dfc6', 0.4); }
    cams.slice(0, 3).forEach((c, i) => { c.g.visible = true; c.g.position.set((i - 1) * 2.75, 0, -6.6); const q = t - (T + (i - 1) * 0.13); c.set(q > 0 ? Math.exp(-q * 9) : 0, 0); });
    setCam(vlerp(V(13.5, 2.0, 10.5), V(10.5, 2.4, 10), inOut(lt / d)), vlerp(V(-1.2, 3.1, -4.6), V(0.2, 3.0, -5), inOut(lt / d)), 50); return { f: V(-3, 0, 0), e: 20 };
  },
  photos(lt, d, t) {                                                     // three lovely pictures of a road
    land.green.set(0); const at = [Wd.three, Wd.three + 0.45, Wd.nothing + 0.3].map(q => q - (t - lt)); cams.slice(0, 3).forEach((c, i) => { c.g.visible = true; c.g.position.set((i - 1) * 2.75, 0, -6.6); const k = lt - at[i]; c.set(0, k > 0 ? backOut(k / 0.38) : 0); c.photo.rotation.z = k > 0 ? 0.09 * Math.exp(-k * 3) * Math.sin(k * 14) : 0; });
    setCam(vlerp(V(2.2, 2.7, 11), V(0.4, 2.6, 10.2), inOut(lt / d)), V(0, 2.75, -6.6), 49); return { f: V(0, 0, -4), e: 14 };
  },
  border(lt, d, t) {                                                     // the police car stops where its country does
    land.green.set(0, -1); land.desert.set(0, 1); land.green.base.visible = false; grass.visible = true; border.g.visible = true; border.set(t); const T = Wd.crossed - 0.3, x = (t - T) * 88; if (x < 330) { drive(x, -1.4, x, 0.008, t); lights(0.6); seat(t, 'smug'); trail(x - 3, -1.4, t, 1.5, 24, 26, 2.2, '#ead9b4', 0.45); }
    const c = cams[3], q = t - T - 0.09; c.g.visible = true; c.g.position.set(8, 0, -7.4); c.set(q > 0 ? Math.exp(-q * 8) : 0, 0);
    const u = clamp((t - T - 0.0) / 1.0), px = -4.2 - 50 * (1 - u) ** 2; police.visible = true; police.position.set(px, 0, 1.6); police.rotation.set(0, 0, u < 1 ? -0.045 * smooth(0, 0.3, u) : 0.05 * Math.exp(-(t - T - 1) * 6) * Math.cos((t - T - 1) * 20) * -1); siren.emissiveIntensity = Math.sin(t * 24) > 0 ? 3 : 0.2; if (u < 1 && u > 0.1) for (const z of [0.9, 2.3]) trail(px - 1, z, t, 2, 7, 3, 0.8, '#eef1f2', 0.5);
    person(cop, -1.2, 0, -6.9, lerp(-0.9, 1.3, smooth(-0.05, 0.12, t - T)), 'idle', t % 1.33, { head: [0, 0.3, 0] }, 'calm', 'shock', smooth(0, 0.12, t - T));
    setCam(vlerp(V(-17, 6.8, 13.5), V(-15.5, 5.6, 12.5), inOut(lt / d)), vlerp(V(1, 2.4, -3), V(2, 2.4, -3), lt / d), 54); return { f: V(0, 0, 0), e: 24 };
  },
  ring(lt, d, t) {                                                       // an ordinary phone, one hand on the wheel
    land.snow.set(t * SPEED); drive(0, 0, t * SPEED, 0.004, t); const k = smooth(0.55, 0.85, lt); seat(t, 'calm', 'happy', k, [0, -0.1 * k, 0], k);
    setCam(vlerp(V(3.0, 1.62, 0.15), V(2.55, 1.5, 0.05), inOut(lt / d)), V(0.03, 0.87, -0.3), 26, 0.003, t); return { f: V(0, 0, 0), e: 5, fill: 1, dir: V(0.8, 0.6, 0.3) };
  },
  mum(lt, d, t) {
    kitchen.visible = true; mumPhone.visible = true; person(mum, -0.1, 0, 0, 0.15 + 0.05 * Math.sin(t * 2), 'idle', t % 1.33, { head: [0.05 * Math.sin(t * 9), 0, 0.08], 'arm-right': [0, 0, -1.9], 'arm-left': [0, 0, 0.35 + 0.15 * Math.sin(t * 8)] }, 'ask'); mum.userData.mood.r = 0.6; mum.userData.mood.o = 0.2 + 0.5 * Math.abs(Math.sin(t * 11)); drawFace(mum, t);
    setCam(vlerp(V(0.9, 1.6, 5.4), V(0.5, 1.5, 4.7), inOut(lt / d)), V(0.05, 1.45, -0.3), 42); return { f: V(0, 1, 0), e: 5, dir: V(0.4, 0.7, 0.75) };
  },
  answer(lt, d, t) {                                                     // he looks out, opens his mouth, and it is a different country. twice
    const c1 = Wd.crossed2 - 0.12, c2 = c1 + 0.95, k = t < c1 ? 'snow' : t < c2 ? 'desert' : 'city'; land[k].set(t * SPEED); drive(0, 0, t * SPEED, 0.004, t); streaks(t, 95, 4);
    for (const c of [c1, c2]) if (Math.abs(t - c) < 0.16) { wall.visible = true; wall.position.set(2.0 - (t - c) * 80, 0, 1.75); }
    const say = Math.max(smooth(0.55, 0.7, lt) * (1 - smooth(c1, c1 + 0.12, t)), smooth(c1 + 0.45, c1 + 0.6, t) * (1 - smooth(c2, c2 + 0.12, t))), look = Math.max(smooth(0.1, 0.35, lt) * (1 - smooth(0.5, 0.65, lt)), smooth(c1, c1 + 0.15, t) * (1 - smooth(c1 + 0.35, c1 + 0.5, t))), end = smooth(c2 + 0.1, c2 + 0.3, t);
    seat(t, end > 0 ? 'shock' : 'think', end > 0 ? 'bored' : 'ask', end > 0 ? end : say, [0, -0.75 * look - 0.15, 0], 1); setCam(vlerp(V(5.4, 2.0, 3.3), V(4.6, 1.85, 2.8), inOut(lt / d)), V(0.1, 1.12, -0.12), 32, 0.004, t); return { f: V(0, 0, 0), e: 9, fill: 0.6, dir: V(0.8, 0.6, 0.35) };
  },
  last(lt, d, t) {                                                       // hour twenty-four, desert, low sun
    land.desert.set(t * SPEED); sky(0.8); drive(0, 0, t * SPEED, 0.01, t); lights(0.6); seat(t, 'bored'); streaks(t, 95, 6); trail(-2.6, 0, t, 1.2, 60, 48, 5, '#f0c48c', 0.4, 0.4, 3);
    setCam(vlerp(V(19, 6, 9.6), V(14.5, 2.8, 9), inOut(lt / d)), vlerp(V(-6, 2, 0), V(-3, 2.2, 0), inOut(lt / d)), 50, 0.01, t); orb(sol, V(-560, 75, -420)); return { f: V(0, 0, 0), e: 18, dir: V(-0.5, 0.45, 0.6) };
  },
  globe(lt, d, t) {
    globe.g.visible = true; const k = inOut(clamp((lt - 0.1) / (Wd.earth - 26.4))), lon = globe.set(k); space(); const p = ll(lon, 0, 10.32), up = p.clone().normalize(), e = ll(lon + 90, 0, 1), m = new THREE.Matrix4().makeBasis(e, up, e.clone().cross(up)); drive(0, 0, t * 40); car.position.copy(p); car.quaternion.setFromRotationMatrix(m); car.scale.setScalar(0.42);
    const z = inOut(clamp(lt / 2.6)); setCam(ll(lerp(16, 62, inOut(lt / d)), lerp(26, 17, z), lerp(23, 49, z)), vlerp(ll(lon, 4, 9), V(0, 0, 0), z), 42); return { f: V(0, 0, 0), e: 14, dir: ll(75, 30, 1) };
  },
  legend(lt, d, t) {
    land.coast.set(0); drive(-1.2, -1.2, 0); lights(0.3); const k = backOut(clamp((lt - 0.25) / 0.35)); person(you, 1.9, 0, 1.6, 1.0, 'idle', t % 1.33, { head: [-0.18 * k, 0, 0], 'arm-left': [0, 0, 1.9 * k], 'arm-right': [0, 0, -1.9 * k] }, 'smug', 'joy', smooth(0.3, 0.5, lt));
    setCam(vlerp(V(9.5, 1.0, 7.5), V(8.4, 1.1, 6.6), inOut(lt / d)), V(0.2, 2.3, -0.3), 50); return { f: V(0, 0, 0), e: 12 };
  },
  plane(lt, d, t) {                                                      // and then the sky gets louder
    land.coast.set(0); drive(-1.2, -1.2, 0); lights(0.3); const x = -62 + 34 * lt; plane.visible = true; plane.position.set(x, 21, -12); plane.scale.setScalar(0.62); const s = smooth(0.75, 1.05, lt), f = smooth(1.1, 1.7, lt); person(you, 1.9, 0, 1.6, 1.0 - 0.5 * s + 0.9 * smooth(1.2, 2.2, lt), 'idle', t % 1.33, { head: [-0.18 - 0.5 * s, 0, 0], 'arm-left': [0, 0, 1.9 * (1 - f)], 'arm-right': [0, 0, -1.9 * (1 - f)] }, s < 1 ? 'joy' : 'shock', s < 1 ? 'shock' : 'sad', s < 1 ? s : f);
    setCam(vlerp(V(13, 1.1, 11.5), V(12, 1.0, 10.5), inOut(lt / d)), V(0, 6.6, -2), 60); return { f: V(0, 0, -3), e: 26 };
  },
  above(lt, d, t) {                                                      // the plane overtakes without noticing
    land.green.set(t * 130); plane.visible = true; plane.position.set(4, 46 + 0.5 * Math.sin(t * 1.4), 0); plane.rotation.x = 0.03 * Math.sin(t * 1.1); drive(lerp(31, -27, smooth(0, 1.1, lt / d)), 0, t * SPEED, 0, t); car.scale.setScalar(1.9); lights(0.5); trail(car.position.x - 4, 0, t, 1.3, 18, 26, 4, '#e9dfc6', 0.45);
    setCam(vlerp(V(-30, 74, 36), V(-22, 71, 40), inOut(lt / d)), V(2, 31, -2), 56); return { f: V(0, 10, 0), e: 60 };
  },
  lunch(lt, d, t) {                                                      // and they serve lunch
    cabin.visible = true; const a = (t * 1.1) % 1, up = Math.sin(Math.PI * clamp((lt - 0.45) / 0.7)), chew = lt > 0.8 ? 0.35 * Math.abs(Math.sin(t * 13)) : 0; eater.userData.cur = null; /* replay the clip every frame: a clip that doesn't move is otherwise written only once and he ends up standing in the seat */ person(eater, 0.0, 0.56, 0.02, Math.PI / 2 - 0.3, 'sit', 0, { head: [0.1 - 0.05 * up, -0.5, 0], 'arm-right': [-0.5 - 0.7 * up, 0, 0.35] }, 'happy', 'smug', smooth(1.0, 1.3, lt)); eater.userData.mood.o = chew; drawFace(eater, t);
    scene.background.set('#a9dcf3'); setCam(vlerp(V(2.0, 1.5, 3.5), V(1.8, 1.42, 3.1), inOut(lt / d)), V(0.32, 1.02, -0.05), 42); return { f: V(0, 1, 0), e: 4, dir: V(0.5, 0.75, 0.8) };
  },
};
const grass = box(scene, 1200, 0.1, 1600, '#93c86c', -600, -0.08, 0); grass.castShadow = false; all.push(grass);

let T = null;
window.setup = t => { T = t; Wd = t.words; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); inSpace = false; dome.visible = true; sky(0); const o = SC[sc.id](t - sc.start, sc.end - sc.start, t);
  scene.fog.near = inSpace ? 5000 : 110; scene.fog.far = inSpace ? 9000 : 620; if (o.fill) hemi.intensity += 0.7 * o.fill;
  dome.position.copy(camera.position);
  const s = sun.shadow.camera, q = Math.max(1, o.e / 14); s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 80 * q; s.updateProjectionMatrix();
  sun.shadow.normalBias = 0.02 * q; sun.target.position.copy(o.f); sun.position.copy(o.f).add(o.dir ? o.dir.clone().normalize().multiplyScalar(36 * q) : V(17, 25, 16).multiplyScalar(q)); sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
  return cv.toDataURL('image/jpeg', 0.93);
};
window.ready = true;
