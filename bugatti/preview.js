import * as THREE from 'three';
import { V, M, mesh, box, lerp, cone } from './kit.js';
import { FIAT, MONSTER, lerpSpec, buildCar, makeRadiator, makeGearbox, makeBrake, makeSuspension, makeWheel, makeBench, makeSmallEngine } from './cars.js';
import { buildChiron } from './chiron.js';
import { makeW16, W16_SIZE, makeCrane } from './w16.js';
import { loadChars, makeChar, pose } from './people.js';
const W = 1600, H = 1100, cv = document.getElementById('gl');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H, false);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.02;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9edf0'); scene.fog = new THREE.Fog('#e9edf0', 25, 60);
scene.add(new THREE.HemisphereLight('#f2f7ff', '#a9a498', 1.5));
const sun = new THREE.DirectionalLight('#ffedcc', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.position.set(7, 10, 8);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 40 }); scene.add(sun);
box(scene, 200, 0.1, 200, '#dfe3e6', 0, -0.05, 0);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 200);
let g; const at = (o, x, z = 0, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
const fit = () => { const e = makeW16(); e.scale.setScalar(W16_SIZE); return e; };
const monster = () => buildCar(MONSTER, { engine: fit() });
const OFF = { doorL: [0.1, 0.1, -1.1], doorR: [0.1, 0.1, 1.1], bonnet: [0.9, 0.9, 0], roof: [0, 1.5, 0], windscreen: [0.7, 1.25, 0], bumperF: [1.2, 0, 0], bumperR: [-1.1, 0, 0], hatch: [-1.0, 0.8, 0], shell: [0, 0.75, 0], lights: [1.5, 0.35, 0], mirrors: [0.4, 0.5, 0], floor: [0, 0, 0], engine: [1.6, 0.1, 1.4], gearbox: [1.6, 0.1, -1.4], radiator: [2.2, 0, 0] };
const shots = {
  'fiat-1-front': [() => at(buildCar(), 0), [5.4, 2.7, 4.6], [0, 0.62, 0]],
  'fiat-2-rear': [() => at(buildCar(), 0), [-5.4, 2.6, 4.6], [0, 0.62, 0]],
  'fiat-3-side': [() => at(buildCar(), 0), [0, 1.1, 8], [0, 0.7, 0]],
  'fiat-4-face': [() => at(buildCar(), 0), [6.5, 0.9, 0.8], [0, 0.7, 0]],
  'fiat-5-exploded': [() => { const c = at(buildCar(), 0); for (const [n, p] of Object.entries(c.userData.parts)) { const o = OFF[n]; if (o) p.position.add(V(...o)); else if (/^wheel/.test(n)) p.position.z += Math.sign(p.position.z) * 1.0; else if (/^brake/.test(n)) p.position.z += Math.sign(p.position.z) * 0.55; else if (/^seat|bench|dash/.test(n)) p.position.y += 0.05; } }, [9, 6, 9], [0.1, 0.9, 0]],
  'w16-1-front': [() => at(makeW16(), 0), [3.6, 2.4, 2.7], [0, 0.6, 0]],
  'w16-2-rear': [() => at(makeW16(), 0), [-3.4, 2.4, 3.0], [0, 0.6, 0]],
  'w16-3-face': [() => at(makeW16(), 0), [4.8, 1.2, 0], [0, 0.63, 0]],
  'w16-4-exploded': [() => { const e = at(makeW16(), 0, 0, 0, 0.5); e.userData.explode(1); }, [7.4, 4.4, 5.8], [0, 1.3, 0]],
  'final-1-front': [() => at(monster(), 0), [6.4, 3.0, 5.2], [0, 0.55, 0]],
  'final-2-rear': [() => at(monster(), 0), [-6.2, 3.2, 5.2], [0, 0.6, 0]],
  'final-3-side': [() => at(monster(), 0), [0, 1.1, 9.5], [0, 0.6, 0]],
  'final-4-face': [() => at(monster(), 0), [8, 1.0, 0.9], [0, 0.6, 0]],
  'real-1-front': [() => at(buildChiron(), 0), [6.4, 3.4, -4.6], [0, 0.55, 0]],
  'real-2-rear': [() => at(buildChiron(), 0), [-6.2, 3.2, 5.2], [0, 0.6, 0]],
  'real-3-side': [() => at(buildChiron(), 0), [0, 1.1, 9.5], [0, 0.6, 0]],
  'badly': [() => { at(monster(), 0, 1.6); at(buildChiron(), 0, -1.6); }, [12, 4.2, 5.5], [0, 0.5, 0]],
  'morph': [() => [0, 0.33, 0.66, 1].forEach((k, i) => at(k === 1 ? monster() : buildCar(lerpSpec(FIAT, MONSTER, k), { engine: k > 0.5 ? fit() : null }), 0, -4.6 + i * 3.0)), [17, 9, 6.5], [0, 0.4, 0]],
  'scale': [() => { const c = at(makeCrane(3.0, 3.0), 0.4, 0); c.userData.set(1.78); at(fit(), 0.4, 0, 0.5, 1.0); at(buildCar(), -0.2, 3.1, 0.3); const m = at(makeChar('male-a', { height: 1.7 }), 0.9, -2.3, 0.5); pose(m, 'idle', 0.5); }, [14, 3.8, 7], [0, 1.4, 0.9]],
  'props': [() => { for (let i = 0; i < 10; i++) at(makeRadiator(), -2, -3.4 + i * 0.75); at(makeGearbox(0), 0, -2.6, 0.5, 0.15); at(makeGearbox(1), 0.1, -1.2, 0.5, 0.32); at(makeBrake(0), 0, 0.1, 1.2, 0.13); at(makeBrake(1), 0, 0.8, 1.2, 0.23); at(makeSuspension(0), 1.4, -2.2, 0, 0.09); at(makeSuspension(1, 0.72), 1.4, -0.3, 0, 0.09); at(makeWheel(0.29, 0.17), 1.4, 1.5, 0.9, 0.29); at(makeWheel(0.36, 0.36, 1), 1.4, 2.5, 0.9, 0.36); at(makeBench(), 0, 1.9, 0.2); at(makeSmallEngine(), 0, 3.1, 0.6); }, [11.5, 6.6, 0.4], [0, 0.2, 0]],
};
window.list = Object.keys(shots);
window.shot = n => { if (g) scene.remove(g); g = new THREE.Group(); scene.add(g); const [f, p, t] = shots[n]; f(); cam.position.set(...p); cam.lookAt(...t); R.render(scene, cam); return cv.toDataURL('image/jpeg', 0.92); };
await loadChars(['male-a']); window.ready = true;
