// Characters: Kenney "Mini Characters" (CC0, www.kenney.nl), rigged GLB.
// Bones: root > leg-left, leg-right, torso > arm-left, arm-right, head. Faces +z, 0.67 units tall.
// pose() plays a clip at an exact time (deterministic per frame), then bone tweaks are applied on top.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const cache = {};
export const CHAR_NAMES = ['male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f', 'male-g',
  'female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f', 'worker'];

export async function loadChars(names = CHAR_NAMES, base = 'chars/') {
  const loader = new GLTFLoader();
  for (const n of [...names.map(n => 'character-' + n), 'aid-sunglasses']) {
    if (!cache[n]) cache[n] = await loader.loadAsync(base + n + '.glb');
  }
}

const BONES = ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];
// height in metres for scale 1 of the group
export function makeChar(name, { height = 1.7, shades = false } = {}) {
  const src = cache['character-' + name];
  const root = SkeletonUtils.clone(src.scene);
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  const bones = {};
  root.traverse(o => { if (BONES.includes(o.name) && !bones[o.name]) bones[o.name] = o; });
  if (shades) {
    const gl = cache['aid-sunglasses'].scene.clone();
    gl.position.set(0, SHADES.y, SHADES.z);
    bones.head.add(gl);
  }
  const g = new THREE.Group();
  g.add(root);
  root.scale.setScalar(height / 0.67);
  const mixer = new THREE.AnimationMixer(root);
  const clips = Object.fromEntries(src.animations.map(c => [c.name, c]));
  const rest = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, b.quaternion.clone()]));
  g.userData = { mixer, clips, bones, rest, cur: null, name };
  return g;
}
export const SHADES = { y: 0.085, z: 0.135 };

const _e = new THREE.Euler(), _q = new THREE.Quaternion();
// clip: animation name, t: seconds into it; tweak: { bone: [rx, ry, rz] } added on top (local radians)
export function pose(ch, clip, t = 0, tweak = {}) {
  const u = ch.userData;
  if (u.cur !== clip) {
    u.mixer.stopAllAction();
    for (const [k, b] of Object.entries(u.bones)) b.quaternion.copy(u.rest[k]);
    u.mixer.clipAction(u.clips[clip]).play();
    u.cur = clip;
  }
  // back to rest first so tweaks never pile up on bones the clip doesn't animate
  for (const [k, b] of Object.entries(u.bones)) b.quaternion.copy(u.rest[k]);
  u.mixer.setTime(t);
  for (const [k, r] of Object.entries(tweak)) {
    const b = u.bones[k]; if (!b) continue;
    b.quaternion.multiply(_q.setFromEuler(_e.set(r[0] || 0, r[1] || 0, r[2] || 0)));
  }
}

// Seat a character in the F1 cockpit: smaller head so it fits inside the halo, arms tucked away,
// and the whole body shifted so the chin sits just above the cockpit rim.
const _v = new THREE.Vector3();
export function seatDriver(car, ch, { cockpitZ = -0.47, headScale = 0.62, chinY = 0.7, t = 0.3 } = {}) {
  const u = ch.userData;
  u.bones.head.scale.setScalar(headScale);
  for (const k of ['arm-left', 'arm-right']) u.bones[k].scale.setScalar(0.001);
  ch.rotation.set(0, Math.PI, 0);
  ch.position.set(0, 0, cockpitZ);
  car.add(ch);
  pose(ch, 'drive', t);
  car.updateMatrixWorld(true);
  u.bones.head.getWorldPosition(_v);
  car.worldToLocal(_v);
  ch.position.y += chinY - _v.y;
  ch.position.z += cockpitZ - _v.z;
  u.seated = true;
}
// show / hide one arm of a seated driver (for waves and reaches)
export function seatedArm(ch, side, on) { ch.userData.bones['arm-' + side].scale.setScalar(on ? 1 : 0.001); }
