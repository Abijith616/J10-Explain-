// Version 3: same script, audio, timing and Defender; new cameras, light and graphics.
// Each scene reuses the v2 choreography (so every sound still lands) and then
// replaces the mood, the camera and, where needed, the overlay.
import * as THREE from 'three';
import { MAT } from './defender-model.js';

const PALE = '#efe9df';

export function installV3(S) {
  const { scene, SCENES, STYLE, hemi, sun, fleet, hero, yours, lotTrees, bayX, setCam, setMorph, proj, popPill, placeCar,
    makeDefender, makeTree, box, mesh, M, V, vlerp, lerp, clamp, ease, inOut, smooth, rng, W, H, C0, G0, PS, RAMP, ROW_A,
    LANE_S, LANE_N, STREET_Z, HERO_BAY, EMPTY_A, hill, fieldH, globe, stars, driver, cashier, farmCar, ctx } = S;

  STYLE.card = true; STYLE.caption = '#ffd43b';
  lotTrees.forEach(t => { t.visible = false; });          // the new opening camera looks in from this side
  for (let i = 0; i < 16; i++) { const d = makeDefender(); d.visible = false; scene.add(d); fleet.push(d); }

  // ---------------------------------------------------------- moods
  const skies = new Map();
  function sky(top, bottom) {
    const k = top + bottom;
    if (!skies.has(k)) {
      const c = document.createElement('canvas'); c.width = 8; c.height = 512;
      const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, top); g.addColorStop(0.5, bottom); g.addColorStop(1, bottom);
      x.fillStyle = g; x.fillRect(0, 0, 8, 512);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; skies.set(k, t);
    }
    return skies.get(k);
  }
  function mood({ top, low, sunC, sunI, hemiC, hemiG = '#6b7a55', hemiI, fog = [60, 240], lamps = 0 }) {
    scene.background = sky(top, low);
    scene.fog = fog ? new THREE.Fog(low, ...fog) : null;
    sun.color.set(sunC); sun.intensity = sunI;
    hemi.color.set(hemiC); hemi.groundColor.set(hemiG); hemi.intensity = hemiI;
    MAT.bulb.emissiveIntensity = lerp(0.75, 2.4, lamps);
    MAT.lens.emissiveIntensity = lerp(0.1, 0.9, lamps);
    MAT.red.emissiveIntensity = lerp(0.45, 1.8, lamps); MAT.red.emissive.set(lamps ? '#ff2a1c' : '#a01510');
  }
  const SUNRISE = { top: '#6fa8dc', low: '#ffd2a6', sunC: '#ffc98f', sunI: 3.1, hemiC: '#ffe9d8', hemiI: 1.45 };
  const MIDDAY = { top: '#3f9be0', low: '#cdebf7', sunC: '#fff8ea', sunI: 2.7, hemiC: '#eaf6ff', hemiI: 1.6 };
  const GOLDEN = { top: '#f2a65a', low: '#ffe3b0', sunC: '#ffb765', sunI: 3.2, hemiC: '#ffe6c4', hemiI: 1.35 };
  const MEADOW = { top: '#4fb0d8', low: '#fff0c9', sunC: '#ffe0a6', sunI: 3.2, hemiC: '#f4f6e4', hemiI: 1.45, fog: [80, 300] };
  const DUSK = { top: '#2b2a5e', low: '#f08a6b', sunC: '#ff9a6a', sunI: 2.0, hemiC: '#b9b4f0', hemiG: '#5a5478', hemiI: 2.1, fog: [50, 190], lamps: 1 };
  const SPACE = { top: '#120d33', low: '#3a2468', sunC: '#fff1dc', sunI: 3.0, hemiC: '#cfc9ff', hemiG: '#3a3566', hemiI: 1.2, fog: null };

  // ---------------------------------------------------------- tiny planet: farm on one side, city on the other
  const PR = 6, CAR_S = 0.6;
  globe.children.forEach(c => { if (c !== stars) c.visible = false; });
  const planet = new THREE.Group(); planet.position.copy(G0); scene.add(planet);
  {
    const g = new THREE.IcosahedronGeometry(PR, 9), p = g.attributes.position, col = [], r = rng(9);
    const farm = ['#79c255', '#6db54b', '#8acb5f', '#d9c45a'].map(c => new THREE.Color(c));
    const town = ['#8d929c', '#9a9fa8', '#858a95'].map(c => new THREE.Color(c));
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, set = y > 0 ? farm : town;
      const c = set[Math.floor(r() * set.length * 0.999)];
      for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const ball = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
    ball.receiveShadow = true; planet.add(ball);
    for (const [c, a] of [['#7a5636', Math.PI / 2], ['#3b3e46', -Math.PI / 2]]) {      // the road round the middle
      const q = new THREE.CylinderGeometry(PR + 0.03, PR + 0.03, 1.9, 48, 1, true, a, Math.PI); q.rotateX(Math.PI / 2);
      const m = mesh(planet, q, M(c, { flatShading: false, roughness: 0.95 })); m.castShadow = false;
    }
    const put = (o, a, z) => {                                                        // a: angle round the road, z: sideways
      const n = V(Math.cos(a), Math.sin(a), 0).multiplyScalar(Math.cos(z / PR)).add(V(0, 0, Math.sin(z / PR)));
      o.position.copy(n).multiplyScalar(PR); o.quaternion.setFromUnitVectors(V(0, 1, 0), n); planet.add(o); return o;
    };
    const R = rng(21), up = Math.PI / 2;
    for (let i = 0; i < 11; i++) {                                                    // lane markings, city side
      const m = new THREE.Group(); box(m, 0.36, 0.02, 0.06, '#f2f2f2', 0, 0.04, 0); put(m, -up + (i - 5) * 0.26, 0).rotateY(0);
    }
    for (let i = 0; i < 34; i++) {                                                    // farm: trees, sheep
      const a = up + (R() - 0.5) * 2.7, z = R() > 0.3 ? -(1.7 + R() * 2.8) : 2.7 + R() * 1.8;
      const t = new THREE.Group(); makeTree(t, 0, 0, R); t.scale.setScalar(0.28 + R() * 0.16); put(t, a, z);
    }
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Group();
      box(s, 0.22, 0.16, 0.3, '#f7f5ee', 0, 0.16, 0); box(s, 0.1, 0.1, 0.12, '#2a2a2a', 0, 0.22, -0.18);
      put(s, up + (R() - 0.5) * 2.2, (i % 2 ? 1 : -1) * (1.35 + R() * 0.6)).rotateY(R() * 6);
    }
    const barn = new THREE.Group();
    box(barn, 1.1, 0.75, 0.8, '#b5402f', 0, 0.37, 0); box(barn, 0.3, 0.42, 0.04, PALE, 0, 0.21, 0.41);
    for (const s of [-1, 1]) box(barn, 0.68, 0.06, 0.92, '#4a3a36', s * 0.28, 0.9, 0).rotation.z = -s * 0.62;
    put(barn, up - 0.3, -2.0);
    for (let i = 0; i < 62; i++) {                                                    // city: towers behind, low blocks in front
      const front = i % 4 === 0, a = -up + (R() - 0.5) * 2.75, z = front ? 2.5 + R() * 1.8 : -(1.7 + R() * 2.7);
      const h = front ? 0.35 + R() * 0.45 : 0.9 + R() * 2.1, w = 0.45 + R() * 0.3;
      const b = new THREE.Group(), c = ['#d8cdb8', '#b7c3cf', '#c98f6b', '#e6dfd0', '#7f93a8'][Math.floor(R() * 4.99)];
      box(b, w, h, w, c, 0, h / 2, 0); box(b, w + 0.05, 0.05, w + 0.05, '#3b3e46', 0, h, 0);
      for (let y = 0.25; y < h - 0.1; y += 0.24) box(b, w + 0.015, 0.09, w + 0.015, '#ffdf8a', 0, y, 0, { emissive: '#ffb84a', emissiveIntensity: 0.35 });
      put(b, a, z);
    }
    for (let k = 1; k <= 4; k++) {                                                    // the jam it drives into
      const d = makeDefender(), hold = new THREE.Group(); d.rotation.y = -Math.PI / 2; d.scale.setScalar(CAR_S); hold.add(d);
      put(hold, -up - 0.57 * k, 0);
    }
  }

  // ---------------------------------------------------------- scenes
  const base = { ...SCENES };
  const bx = bayX(HERO_BAY);
  const FRONT = { pos: V(bx - 2.5, 1.75, -13.6), look: V(bx + 0.15, 1.3, -5.2) };
  const noseSun = V(-11, 15, -15);
  driver.position.set(PS.x + 2.0, 0, 1.35);

  SCENES.hook = (u, lt, d, Wd) => {
    const r = base.hook(u, lt, d, Wd); mood(SUNRISE);
    // nose-on with the hero, then one smooth drone climb over its roof to the street
    const k = inOut((lt - 0.95) / 1.7);
    const pos = vlerp(FRONT.pos.clone().add(V(0.25 * lt, 0, 0)), V(-13 + 0.55 * lt, 19, -20 + 0.2 * lt), k);
    setCam(pos, vlerp(FRONT.look, V(0.6, 0, 5.5), k), lerp(48, 50, k));
    return { ...r, sunOff: noseSun };
  };

  SCENES.next = (u, lt, d, Wd) => {
    const r = base.next(u, lt, d, Wd); mood(SUNRISE);
    setCam(FRONT.pos, FRONT.look, 48);
    return { ...r, sunOff: noseSun };
  };

  SCENES.parking = (u, lt, d, Wd) => {
    const r = base.parking(u, lt, d, Wd); mood(MIDDAY);
    // ground level, from the front of the bay: the car comes straight at us
    const x = bayX(EMPTY_A), car = fleet[0], tD = Wd(/^didn/i, d * 0.7), stopT = Math.max(1.2, tD - 0.15);
    setCam(V(x + 3.4 - 0.9 * u, 2.5 - 0.3 * u, -14.6 + 0.6 * u), V(x - 0.7, 1.0, -4.2), 46);
    return {
      ...r, sunOff: noseSun,
      draw: () => {
        if (lt > tD) popPill('BAYS: STILL HATCHBACK-SIZED', W / 2, 345, 28, '#e2412f', lt - tD);
        if (lt > stopT - 0.4 && lt < tD + 1.5) {
          const p = proj(V(car.position.x, 2.9, car.position.z - 1));
          popPill('BEEEEEP', clamp(p.x, 110, W - 110), 925, 28, '#16181c', lt - (stopT - 0.4), '#ffdd57');
        }
      },
    };
  };

  SCENES.fuel = (u, lt, d, Wd) => {
    const r = base.fuel(u, lt, d, Wd); mood(GOLDEN);
    const tS = Wd(/^petrol$/i, d * 0.45) - 0.12;
    if (lt < tS) {                                          // kerb-height, long lens down the queue
      setCam(V(PS.x + 4 + 0.5 * lt, 1.5 + 0.12 * lt, 17.6), V(PS.x + 27, 1.5, LANE_S), 40);
    } else {                                                // cut: side-on between driver and cashier
      const k = (lt - tS) / (d - tS);
      driver.rotation.y = Math.PI;
      placeCar(fleet[0], PS.x + 10, 0.9, Math.PI / 2, 0);     // next in line, waiting between them
      placeCar(fleet[1], PS.x + 16, 1.5, Math.PI / 2, 0);
      setCam(V(PS.x - 4.3 + 0.6 * k, 1.75, 1.3), V(PS.x + 2.2, 1.42, 0.45), 48);
    }
    return { ...r, focus: lt < tS ? V(PS.x + 18, 0, LANE_S) : V(PS.x + 2, 0, 2), sunOff: lt < tS ? V(-16, 13, -3) : V(-14, 8, 8) };
  };

  SCENES.country = (u, lt, d, Wd) => {
    const r = base.country(u, lt, d, Wd); mood(MEADOW);
    // chase shot that swings round to the nose for "exactly what a Defender is built for"
    const z = farmCar.position.z, a = lerp(0.42, 2.25, inOut((lt - 1.5) / 4.2)), rad = lerp(8.6, 7.6, u);
    const cx = -Math.sin(a) * rad, cz = z + Math.cos(a) * rad;
    const y = Math.max(fieldH(cx, cz) + 1.1, hill(cz) + 1.2, farmCar.position.y + lerp(3.4, 1.5, smooth(2, 5.5, lt)));
    setCam(V(C0.x + cx, C0.y + y, C0.z + cz), V(C0.x, C0.y + farmCar.position.y + 1.15, C0.z + z), 56);
    return { ...r, sunOff: V(-16, 13, 2) };
  };

  SCENES.traffic = (u, lt, d, Wd) => {
    const r = base.traffic(u, lt, d, Wd); mood(DUSK);
    for (let i = 0; i < 16; i++) {                          // the queue goes on and on
      const c = fleet[22 + i], s = i % 2 === 0, n = Math.floor(i / 2); c.visible = true;
      const x = s ? RAMP.x + 2 + (6 + n) * 5.9 : RAMP.x - 20 + (9 + n) * 5.9;
      placeCar(c, x, s ? LANE_S : LANE_N, s ? Math.PI / 2 : -Math.PI / 2, s ? -x : x);
    }
    const tT = Wd(/^taller$/i, d * 0.75), k = inOut((lt - tT + 0.95) / 1.15);
    // pavement level, headlights towards us; then crane up to see there is no end to it
    const posA = V(RAMP.x - 12.4 - 0.15 * lt, 1.25, 6.9), lookA = V(RAMP.x - 1.5, 1.55, LANE_S + 0.2);
    const posB = V(RAMP.x - 25, 10.5, STREET_Z - 1.5), lookB = V(RAMP.x + 6, 0, STREET_Z);
    setCam(vlerp(posA, posB, k), vlerp(lookA, lookB, k), lerp(46, 44, k));
    return {
      focus: V(RAMP.x + 2, 0, STREET_Z), sunOff: V(-18, 9, -7),
      draw: () => { if (lt > tT) popPill('TALLER. NOT FASTER.', W / 2, 1010, 32, '#d9622b', lt - tT - 0.25); },
    };
  };

  SCENES.verdict = (u, lt, d, Wd) => {
    mood(SPACE); stars.visible = true;
    const tF = Wd(/^farm$/i, d * 0.35), tC = Wd(/^city$/i, d * 0.75);
    // the planet rolls under the car: farm on top, then city, where it joins the queue
    const roll = t => lerp(-0.32, 0.12, clamp(t / 1.5)) + (Math.PI - 0.12) * inOut((t - 1.2) / 1.65);
    const a = roll(lt); planet.rotation.z = a;
    const car = fleet[0]; car.visible = true;
    placeCar(car, G0.x, G0.z, -Math.PI / 2, a * PR / CAR_S, G0.y + PR + 0.03);
    car.scale.setScalar(CAR_S);
    car.userData.body.position.y = 0.04 * Math.abs(Math.sin(a * 22)) * (1 - smooth(1.4, 2.4, lt));
    const k = ease(lt / d);
    setCam(V(G0.x - 3 + 2 * k, G0.y + lerp(9, 8.2, k), G0.z + lerp(17.5, 23, k)), V(G0.x, G0.y + lerp(4.6, 3.2, k), G0.z), 46);
    return {
      focus: V(G0.x, G0.y + 4, G0.z), sunOff: V(-12, 16, 13),
      draw: () => {
        if (lt > tF) popPill('FARM: BRILLIANT', W / 2, 960, 32, '#3fbf6a', lt - tF);
        if (lt > tC) popPill('CITY: RUBBISH', W / 2, 1045, 32, '#e2412f', lt - tC);
      },
    };
  };
}
