// "What if Germany removed every speed limit?" Low-poly, mostly wide shots, no on-screen text anywhere.
// Deterministic: renderFrame(i) depends only on i. World: x = along the road, right-hand traffic (heading +x -> z = +2).
import * as THREE from 'three';
import { V, clamp, lerp, vlerp, ease, inOut, smooth, backOut, hash, rng, M, mesh, box, bake, Stage, pine, tree, timber, church, turbine, hill, peak,
  makeSign, makeLight, cone, GLASS, makeHatch, makeVan, makeTruck, makeTractor, makeHand } from './kit.js';
import { loadChars, makeChar, pose } from './people.js';

const W = 720, H = 1280, PR = 1.5;
const cv = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(PR); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
const HAZE = '#d9eef6';
scene.background = new THREE.Color(HAZE); scene.fog = new THREE.Fog(HAZE, 110, 480);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.3, 1500);
scene.add(new THREE.HemisphereLight('#eaf5ff', '#8c9a62', 1.4));
const sun = new THREE.DirectionalLight('#ffedcc', 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const dome = (() => {
  const g = new THREE.SphereGeometry(1200, 24, 16), p = g.attributes.position, c = [], a = new THREE.Color('#6fbdea'), b = new THREE.Color(HAZE);
  for (let i = 0; i < p.count; i++) { const q = b.clone().lerp(a, smooth(0.0, 0.55, p.getY(i) / 1200)); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); m.renderOrder = -1; scene.add(m); return m;
})();

const ROAD = '#474b54', LINE = '#f4f4f0', GRASS = '#8fca66';
const FIELDS = ['#e9cf4a', '#a9d468', '#7fbd5b', '#c9d977', '#d9bb6a', '#94cc63'];
const rotors = [];
const addTurbine = (S, x, z, s, ry) => rotors.push(turbine(S.g, x, z, s, ry).userData.rotor);
function clouds(S, r, n, x0, x1, zr, y0 = 55) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dfeaf2', emissiveIntensity: 0.6, flatShading: true, fog: false }), g = new THREE.Group(); S.g.add(g);
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), y = y0 + r() * 45, z = (r() - 0.5) * zr; for (let k = 0; k < 4; k++) { const s = 6 + r() * 7; mesh(g, new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.6, 1), m, x + (k - 1.5) * 8, y + r() * 3, z + (k - 1.5) * 7); } }
  bake(g); g.children.forEach(c => { c.castShadow = c.receiveShadow = false; });
}
const plane = (S, c = GRASS) => S.box(2400, 0.1, 2400, c, 0, -0.2, 0);

// ============================================================ stages
const ST = {};
// ---- country road with fields, forest, village, turbines and the Alps
{
  const S = ST.country = new Stage(scene), r = rng(7);
  plane(S);
  S.box(1000, 0.1, 8, ROAD, 0, -0.05, 0);
  for (const s of [-1, 1]) { S.box(1000, 0.012, 0.16, LINE, 0, 0.004, s * 3.7); S.box(1000, 0.08, 1.2, '#b9b08d', 0, -0.07, s * 4.6); }
  for (let x = -496; x < 500; x += 9) S.box(4, 0.012, 0.16, LINE, x, 0.004, 0);
  for (const s of [-1, 1]) for (let x = -400; x < 480; x += 52) for (let k = 0; k < 4; k++) {
    const c = FIELDS[Math.floor(r() * 6)], w = 48, d = 34, z = s * (27 + k * 38);
    S.box(w, 0.06, d, c, x, -0.13, z);
    if (r() > 0.4) for (let q = -4; q <= 4; q++) S.box(w - 2, 0.1, 0.7, r() > .5 ? '#79b052' : '#b7a44c', x, -0.09, z + q * 3.6);
  }
  for (let x = -300; x < 460; x += 12.5) for (const s of [-1, 1]) if (r() > 0.45 && !(s < 0 && x > 50 && x < 135)) tree(S, x + r() * 5, s * (9.5 + r() * 2.5), 0.9 + r() * 0.5, r);
  for (let i = 0; i < 190; i++) { const s = i % 2 ? 1 : -1; pine(S, -200 + r() * 640, s * (50 + r() * 75), 1.3 + r() * 0.9, r); }
  for (const [x, z, a] of [[70, -20, 0.1], [84, -23, 0], [98, -20, -0.1], [77, -36, 0.5], [92, -38, 0], [110, -30, -0.4], [122, -22, 0]]) timber(S, x, z, a, r);
  church(S, 104, -48, 0.6, 1.1);
  for (const [x, z, s] of [[60, 70, 1.1], [105, 95, 1.2], [150, 66, 1.1], [200, 100, 1.2], [170, -95, 1.2], [235, -75, 1.1]]) addTurbine(S, x, z, s, 0.25);
  for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; hill(S, -160 + i * 32, s * (185 + r() * 60), 55 + r() * 30, 16 + r() * 18, 45, ['#83bf62', '#74b15c', '#96c96c'][i % 3]); }
  for (let i = 0; i < 9; i++) peak(S, 560 + r() * 70, -210 + i * 54, 60 + r() * 25, 75 + r() * 60, r() * 3);
  // hay bales
  for (let i = 0; i < 16; i++) S.geo('#e2bd55', new THREE.CylinderGeometry(1, 1, 1.7, 10).rotateX(Math.PI / 2), -10 + r() * 130, 0.85, 17 + r() * 20, r());
  clouds(S, r, 12, 120, 480, 620);
  S.flush();
}
// solid centre line (no overtaking), shown only behind the tractor
const solid = mesh(scene, new THREE.BoxGeometry(1000, 0.012, 0.2), M(LINE), 0, 0.008, 0);
// ---- Germany
const mapSigns = []; let mapPieces = [];
{
  const S = ST.map = new Stage(scene), r = rng(21), sc = 3.05, kx = Math.cos(51.2 * Math.PI / 180);
  S.box(900, 0.1, 900, '#a5d8ec', 0, -1.3, 0);
  const geo = await (await fetch('germany-map.json')).json();
  const P = ([a, b]) => [(a - 10.4) * kx * sc, (b - 51.1) * sc];
  const COL = { Bayern: '#6fb35a', Sachsen: '#8cc768', Hessen: '#b5d66f', Niedersachsen: '#93cc68', Brandenburg: '#a7d36c', Berlin: '#f0d368', Hamburg: '#f0d368', Bremen: '#f0d368', Saarland: '#b5d66f',
    'Nordrhein-Westfalen': '#76ba62', 'Baden-Württemberg': '#9fd070', 'Rheinland-Pfalz': '#85c264', 'Thüringen': '#79bb60', 'Sachsen-Anhalt': '#c3da76', 'Schleswig-Holstein': '#a9d56f', 'Mecklenburg-Vorpommern': '#7fbf66' };
  const inside = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > pt[1]) !== (e > pt[1]) && pt[0] < (d - a) * (pt[1] - b) / (e - b) + a) c = !c; } return c; };
  const outer = [];
  for (const f of geo.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, nm = f.properties.name;
    const h = { Bayern: 1.25, 'Baden-Württemberg': 1.15, Sachsen: 1.1, 'Thüringen': 1.1, Hessen: 1.05 }[nm] || 0.9;
    for (const p of polys) {
      const rings = p.map(q => q.slice(0, -1).map(P)); outer.push([rings[0], h]);
      const s = new THREE.Shape(rings[0].map(q => new THREE.Vector2(...q)));
      s.holes = rings.slice(1).map(q => new THREE.Path(q.map(v => new THREE.Vector2(...v))));
      // green top on a brown earth base
      const top = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: -0.05, bevelOffset: 0, bevelThickness: 0.05, bevelSegments: 1 }).rotateX(-Math.PI / 2);
      S.geo(COL[nm] || '#93cc68', top, 0, h - 0.35, 0);
      S.geo('#a9764a', new THREE.ExtrudeGeometry(s, { depth: h + 0.85, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, -1.2, 0);
    }
  }
  const height = (x, z) => { for (const [q, h] of outer) if (inside([x, -z], q)) return h; return null; };
  const clear = (x, z, d) => [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].every(([a, b]) => height(x + a, z + b) !== null);
  // Autobahn ribbons between the big cities (lon, lat)
  const city = { HH: [10, 53.5], B: [13.35, 52.45], M: [11.55, 48.2], K: [7, 50.95], F: [8.65, 50.1], L: [12.35, 51.3], H: [9.75, 52.35], S: [9.2, 48.8], N: [11.05, 49.45] };
  for (const [a, b] of [['HH', 'H'], ['H', 'B'], ['H', 'K'], ['K', 'F'], ['F', 'S'], ['S', 'M'], ['M', 'N'], ['N', 'F'], ['N', 'L'], ['L', 'B'], ['H', 'F']]) {
    const A = P(city[a]), B = P(city[b]), n = 14;
    for (let i = 0; i < n; i++) {
      const pt = t => [lerp(A[0], B[0], t) + Math.sin(t * Math.PI * 2) * 0.22, -lerp(A[1], B[1], t) + Math.sin(t * Math.PI) * 0.25];
      const [x0, z0] = pt(i / n), [x1, z1] = pt((i + 1) / n), x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = height(x, z); if (h === null) continue;
      S.box(Math.hypot(x1 - x0, z1 - z0) + 0.08, 0.05, 0.26, '#565b66', x, h + 0.03, z, -Math.atan2(z1 - z0, x1 - x0));
    }
  }
  for (const k in city) { const [x, y] = P(city[k]); for (let i = 0; i < 6; i++) { const a = r() * 6.3, q = 0.25 + r() * 0.35, h = 0.3 + r() * 0.55; S.box(0.26, h, 0.26, ['#f7f0df', '#f4e2b8', '#f3d3bd'][i % 3], x + Math.cos(a) * q, height(x, -y) + h / 2, -y + Math.sin(a) * q); S.box(0.3, 0.1, 0.3, '#b5483a', x + Math.cos(a) * q, height(x, -y) + h + 0.05, -y + Math.sin(a) * q); } }
  for (let i = 0, n = 0; i < 1500 && n < 150; i++) { const x = (r() - 0.5) * 18, z = (r() - 0.5) * 25; if (clear(x, z, 0.35)) { pine(S, x, z, 0.12 + r() * 0.07, r, height(x, z)); n++; } }
  for (let i = 0; i < 9; i++) { const x = -3 + i * 0.75, z = 10.3 + Math.sin(i) * 0.35; const h = height(x, z); if (h !== null && clear(x, z, 0.3)) { const s = 0.9 + r() * 0.7; S.geo('#8296a5', new THREE.ConeGeometry(0.5, s, 5), x, h + s / 2, z); S.geo('#ffffff', new THREE.ConeGeometry(0.2, s * 0.4, 5), x, h + s * 0.81, z); } }
  for (const [x, z] of [[-2.2, -8.6], [-1.6, -9.6], [-5.2, -6.6], [3.8, -7], [5.2, -6.3]]) if (height(x, z) !== null) { const t = turbine(S.g, x, z, 0.055, 1.2); t.position.y = height(x, z); rotors.push(t.userData.rotor); }
  S.flush();
  for (let i = 0; i < 4000 && mapSigns.length < 44; i++) {
    const x = (r() - 0.5) * 18, z = (r() - 0.5) * 25;
    if (clear(x, z, 0.35) && mapSigns.every(s => Math.hypot(s.position.x - x, s.position.z - z) > 1.75)) { const s = makeSign(0.62); s.position.set(x, height(x, z), z); s.rotation.set(-0.45, Math.PI / 2 + 0.1, 0, 'XYZ'); S.g.add(s); mapSigns.push(s); }
  }
}
// ---- town junction
let townLights = [];
{
  const S = ST.town = new Stage(scene), r = rng(33);
  plane(S, '#a4cc7c');
  S.box(420, 0.1, 9, ROAD, 0, -0.05, 0); S.box(9, 0.1, 420, ROAD, 0, -0.051, 0);
  for (const s of [-1, 1]) for (const q of [-1, 1]) { S.box(200, 0.14, 3, '#cfc8b8', q * 106, 0, s * 6); S.box(3, 0.14, 200, '#cfc8b8', s * 6, 0.001, q * 106); }
  for (const q of [-1, 1]) { for (let x = 13; x < 200; x += 7) { S.box(3, 0.012, 0.15, LINE, q * x, 0.004, 0); S.box(0.15, 0.012, 3, LINE, 0, 0.004, q * x); }
    for (let k = -3; k <= 3; k++) { S.box(2.4, 0.012, 0.6, LINE, q * 7.2, 0.004, k * 1.2); S.box(0.6, 0.012, 2.4, LINE, k * 1.2, 0.004, q * 7.2); }
    S.box(0.4, 0.012, 4, LINE, q * 9.2, 0.004, -q * 2.1); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) for (let i = 0; i < 16; i++) {
    const x = q * (13.5 + i * 8.6);
    timber(S, x, s * 12.5, s > 0 ? Math.PI : 0, r); if (i) timber(S, s * 12.5, q * (13.5 + i * 8.6), s > 0 ? -Math.PI / 2 : Math.PI / 2, r);
    if (i > 1 && i < 12) for (let j = 0; j < 3; j++) if (r() > 0.3) timber(S, q * (22 + i * 9), s * (26 + j * 13), r() > .5 ? 0 : Math.PI / 2, r);
    if (r() > 0.4) tree(S, x + 4.3, s * 7, 0.65, r);
  }
  church(S, 30, -30, -0.4, 1.3);
  for (let i = 0; i < 90; i++) { const a = r() * 6.3, d = 150 + r() * 90; pine(S, Math.cos(a) * d, Math.sin(a) * d, 2 + r(), r); }
  for (let i = 0; i < 12; i++) hill(S, 260 + r() * 60, -260 + i * 48, 60, 22 + r() * 20, 50, '#83bf62');
  for (let i = 0; i < 6; i++) peak(S, 460, -200 + i * 80, 75, 90 + r() * 40, r());
  S.flush();
  for (const [x, z, ry] of [[7.2, 5.4, 0], [-7.2, -5.4, Math.PI], [5.4, -7.2, Math.PI / 2], [-5.4, 7.2, -Math.PI / 2]]) { const l = makeLight(); l.position.set(x, 0, z); l.rotation.y = ry; S.g.add(l); townLights.push(l); }
}
// ---- one-way boulevard with a traffic light every 14 m
const BL = 16, blvLights = [];
{
  const S = ST.blvd = new Stage(scene), r = rng(44);
  plane(S, '#a4cc7c');
  S.box(500, 0.1, 9, ROAD, 60, -0.05, 0);
  for (const s of [-1, 1]) { S.box(500, 0.14, 3.6, '#cfc8b8', 60, 0, s * 6.3); S.box(500, 0.16, 0.25, '#ece6d8', 60, 0.01, s * 4.55); }
  for (let x = -100; x < 260; x += 5) S.box(2, 0.012, 0.15, LINE, x, 0.004, 0);
  for (let i = -12; i < 34; i++) { for (const s of [-1, 1]) { timber(S, i * 8.7, s * 13.4, s > 0 ? Math.PI : 0, r); if (i % 2) tree(S, i * 8.7 + 4.3, s * 7.4, 0.6, r); if (r() > .4) timber(S, i * 8.7, s * 27, 0, r); } }
  church(S, 120, -38, 0.3, 1.4);
  for (let k = 0; k < 8; k++) { S.box(0.4, 0.012, 8.6, LINE, k * BL, 0.005, 0); const l = makeLight(false); l.position.set(k * BL + 0.6, 0, 5.1); S.g.add(l); blvLights.push(l); }
  for (let i = 0; i < 8; i++) hill(S, 300, -200 + i * 55, 60, 30, 50, '#83bf62');
  S.flush();
}
// ---- closed test track
{
  const S = ST.track = new Stage(scene), r = rng(55);
  plane(S);
  S.box(900, 0.1, 15, '#53575f', 100, -0.05, 0);
  for (const s of [-1, 1]) {
    S.box(900, 0.012, 0.2, LINE, 100, 0.004, s * 6.6); S.box(900, 0.06, 5, '#dccf9f', 100, -0.09, s * 10.5);
    for (let x = -120; x < 260; x += 2.4) S.box(2.4, 0.1, 0.9, Math.round(x / 2.4) % 2 ? '#d8392d' : '#f7f7f4', x, 0.0, s * 7.9);
    for (let x = -120; x < 260; x += 1.5) S.geo(Math.round(x / 6) % 2 ? '#2b2e33' : '#e9e9e4', new THREE.CylinderGeometry(0.55, 0.55, 1.1, 7), x, 0.5, s * 14);
    for (let x = -60; x < 230; x += 9) cone(S, x, s * 6.0);
  }
  for (let x = -120; x < 260; x += 9) S.box(4, 0.012, 0.15, LINE, x, 0.004, 0);
  // grandstand (empty: closed track), tower, floodlights
  for (let k = 0; k < 7; k++) S.box(56, 0.8, 1.6, k % 2 ? '#3f78b5' : '#e8ecef', 32, 0.8 + k * 0.8, 19 + k * 1.6);
  S.box(58, 0.5, 13, '#e8ecef', 32, 11.5, 25); for (let x = 5; x < 62; x += 9) S.box(0.4, 11, 0.4, '#8b949c', x, 5.7, 31);
  S.box(5, 11, 5, '#e8ecef', 74, 5.5, 23); S.box(7, 2.6, 7, '#48677c', 74, 12.2, 23); S.box(7.6, 0.5, 7.6, '#d8392d', 74, 13.7, 23);
  for (const x of [-30, 20, 70, 120]) { S.box(0.5, 17, 0.5, '#8b949c', x, 8.5, -18); S.box(0.7, 2, 4.6, '#f3f5f5', x, 17.5, -18); }
  for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1; pine(S, -90 + r() * 420, s * (38 + r() * 80), 1.5 + r() * 1.1, r); }
  for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1; hill(S, -100 + i * 32, s * (190 + r() * 40), 60, 18 + r() * 20, 45, '#83bf62'); }
  for (let i = 0; i < 8; i++) hill(S, 400, -210 + i * 60, 60, 34, 50, '#74b15c');
  for (const [x, z] of [[130, -70], [175, -90], [220, -66], [150, 80], [210, 95]]) addTurbine(S, x, z, 1.2, 0.2);
  clouds(S, r, 9, 140, 420, 520);
  S.flush();
}
// ---- Autobahn
{
  const S = ST.abahn = new Stage(scene), r = rng(66);
  plane(S);
  for (const s of [-1, 1]) {
    S.box(1300, 0.1, 13.5, ROAD, 250, -0.05, s * 8.5);
    for (const z of [2.4, 14.4]) S.box(1300, 0.012, 0.22, LINE, 250, 0.004, s * z);
    for (const z of [6.2, 10]) for (let x = -200; x < 700; x += 12) S.box(5, 0.012, 0.17, LINE, x, 0.004, s * z);
    S.box(1300, 0.35, 0.12, '#c3c9ce', 250, 0.7, s * 0.7); S.box(1300, 0.35, 0.12, '#c3c9ce', 250, 0.7, s * 16.2);
    for (let x = -80; x < 380; x += 5) S.box(0.14, 0.7, 0.14, '#98a0a7', x, 0.3, s * 16.2);
  }
  for (let x = -90; x < 400; x += 4) if (r() > .3) S.geo('#5aa548', new THREE.IcosahedronGeometry(0.75, 0), x, 0.3, 0, r());
  // green bridge
  S.box(8, 1, 44, '#d9d6cc', 135, 7, 0); for (const q of [-1, 1]) S.box(0.3, 1.1, 44, '#c3c9ce', 135 + q * 3.8, 8, 0); for (const z of [-18.5, 0, 18.5]) S.box(5, 7, 1, '#c9c5b9', 135, 3.3, z);
  for (const s of [-1, 1]) S.geo('#83bf62', new THREE.ConeGeometry(17, 7.6, 7), 135, 3.5, s * 32);
  for (let i = 0; i < 420; i++) { const s = i % 2 ? 1 : -1, x = -90 + r() * 520, z = s * (23 + Math.pow(r(), 1.4) * 100); if (Math.abs(x - 135) < 20 && Math.abs(z) < 52) continue; pine(S, x, z, 1.4 + r() * 1.2, r); }
  for (const s of [-1, 1]) for (let x = -100; x < 450; x += 60) for (let k = 0; k < 2; k++) S.box(56, 0.06, 40, FIELDS[Math.floor(r() * 6)], x, -0.13, s * (120 + k * 44));
  for (const [x, z] of [[70, -44], [120, -62], [175, -42], [235, -60], [95, 58], [170, 66], [250, 48], [310, -45]]) addTurbine(S, x, z, 1.25, 0.2);
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; hill(S, -20 + i * 32, s * (215 + r() * 30), 65, 20 + r() * 20, 45, '#83bf62'); }
  for (let i = 0; i < 10; i++) peak(S, 600 + r() * 60, -240 + i * 54, 65 + r() * 20, 90 + r() * 60, r());
  clouds(S, r, 12, 160, 520, 620);
  S.flush();
}

// ============================================================ actors
const add = o => { scene.add(o); return o; };
const hatch = add(makeHatch('#f7c531', { open: true }));
const blue = add(makeHatch('#3f86c9', { open: true }));
const third = add(makeHatch('#f7c531')), second = add(makeHatch('#f7c531'));
const tractor = add(makeTractor());
const hand = add(makeHand());
const signs = Array.from({ length: 12 }, () => add(makeSign()));
const COLS = ['#d9503f', '#3f86c9', '#f4f1ea', '#57a773', '#8b6fc0', '#ef8b3a', '#8f9aa3', '#2f5d7c', '#e7b7c2', '#efe0b0'];
const traffic = Array.from({ length: 46 }, (_, i) => add(i % 11 === 5 ? makeTruck(COLS[(i * 3) % 10], '#f1efe8') : i % 6 === 3 ? makeVan(COLS[(i * 7) % 10]) : makeHatch(COLS[(i * 3 + (i / 10 | 0)) % 10])));
const small = traffic.filter((_, i) => i % 11 !== 5), trucks = traffic.filter((_, i) => i % 11 === 5);

await loadChars(['male-a', 'male-f', 'female-c']);
const you = add(makeChar('male-a', { height: 1.75 }));
function seat(car, name, { height, x, z, chin, head }) {
  const c = makeChar(name, { height }), u = c.userData;
  u.bones.head.scale.setScalar(head); c.rotation.y = Math.PI / 2; c.position.set(x, 0, z); car.userData.body.add(c);
  if (car !== tractor) for (const k of ['arm-left', 'arm-right']) u.bones[k].scale.setScalar(0.001);
  pose(c, 'drive', 0.3); car.updateMatrixWorld(true);
  const p = u.bones.head.getWorldPosition(V(0, 0, 0)); car.worldToLocal(p); c.position.y += chin - p.y; c.position.x += x - p.x; return c;
}
const youSeat = seat(hatch, 'male-a', { height: 1.3, x: -0.25, z: -0.34, chin: 0.98, head: 0.68 });
const evSeat = seat(blue, 'female-c', { height: 1.3, x: -0.25, z: -0.34, chin: 0.98, head: 0.68 });
const farmer = seat(tractor, 'male-f', { height: 1.75, x: -0.75, z: 0, chin: 2.1, head: 0.72 });

// blue advisory board: a dial pictogram, no number
const board = add(new THREE.Group());
{
  for (const z of [-1.7, 1.7]) mesh(board, new THREE.CylinderGeometry(0.13, 0.13, 6, 7), '#9aa1a8', 0, 3, z);
  box(board, 0.16, 5, 5, '#ffffff', -0.1, 7.2, 0); box(board, 0.18, 4.7, 4.7, '#1f62b5', -0.12, 7.2, 0);
  const a = new THREE.Shape(); a.absarc(0, 0, 1.75, 0, Math.PI, false); a.absarc(0, 0, 1.4, Math.PI, 0, true);
  mesh(board, new THREE.ExtrudeGeometry(a, { depth: 0.04, bevelEnabled: false }).rotateY(-Math.PI / 2), '#ffffff', -0.22, 6.5, 0);
  mesh(board, new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12).rotateZ(Math.PI / 2), '#ffffff', -0.24, 6.5, 0);
  const n = box(board, 0.05, 1.35, 0.17, '#ffffff', -0.24, 7.0, 0.28); n.rotation.x = 0.5;
  bake(board);
}
// strips on the track: one tile per unit of distance
const mkTiles = (n, c, e) => Array.from({ length: n }, () => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 3.3), M(c, { emissive: e, emissiveIntensity: 0.45 }))); m.receiveShadow = true; return m; });
const redT = mkTiles(5, '#ff6a2b', '#ff4a10'), cyT = mkTiles(3, '#39c6e8', '#12a5d0');
function strip(tiles, from, x0, z, L, len) { const n = Math.ceil(len / L - 1e-6); for (let j = 0; j < n; j++) { const m = tiles[from + j]; if (!m) return; const l = clamp(len - j * L, 0.01, L - 0.35); m.visible = true; m.scale.x = l; m.position.set(x0 + j * L + l / 2 + 0.17, 0.035, z); } }
// beacon that flashes "brake now"
const beacon = add(new THREE.Group()), beaconMat = new THREE.MeshStandardMaterial({ color: '#7a1c16', emissive: '#ff2414', emissiveIntensity: 0 });
box(beacon, 0.4, 7, 0.4, '#8b949c', 0, 3.5, 0); box(beacon, 0.6, 2.8, 2.8, '#24282d', 0, 7.6, 0); mesh(beacon, new THREE.CylinderGeometry(1.1, 1.1, 0.4, 16).rotateZ(Math.PI / 2), beaconMat, -0.25, 7.6, 0);
// energy cubes: 1, 4 and 9
const cubes = [];
[[1, -5], [2, -1.6], [3, 3.6]].forEach(([n, z], c) => { for (let i = 0; i < n * n; i++) cubes.push({ c, i, n, z, m: add(mesh(scene, new THREE.BoxGeometry(1.42, 1.42, 1.42), new THREE.MeshStandardMaterial({ color: ['#ffd23e', '#ff9a2b', '#f2452e'][c], emissive: ['#ffb400', '#ff6a00', '#e01a08'][c], emissiveIntensity: 0.5, flatShading: true }))) }); });
const plinths = [[1, -5], [2, -1.6], [3, 3.6]].map(([n, z]) => { const g = add(new THREE.Group()); box(g, 1.9, 1.75, n * 1.5 + 0.3, '#e8ecef', 4.4, 0.875, z); box(g, 2.0, 0.16, n * 1.5 + 0.4, '#3f78b5', 4.4, 1.72, z); return bake(g); });
// roof tanks for the air scene
function tank(car, color, cells) {
  const g = new THREE.Group(); g.userData.keep = true; car.userData.body.add(g); g.position.set(-0.5, 1.65, 0);
  box(g, 1.8, 0.12, 1.2, '#33373d', 0, 0.06, 0); mesh(g, new THREE.BoxGeometry(1.7, 1.5, 1.1), GLASS, 0, 0.88, 0).castShadow = false; box(g, 1.8, 0.12, 1.2, '#33373d', 0, 1.68, 0);
  const mat = M(color, { emissive: color, emissiveIntensity: 0.35 }), f = [];
  if (cells) { for (let i = 0; i < 5; i++) f.push(box(g, 0.26, 1.3, 0.95, mat, -0.66 + i * 0.33, 0.87, 0)); box(g, 0.3, 0.14, 0.5, '#33373d', 0, 1.8, 0); }
  else { f.push(box(g, 1.6, 1, 1.0, mat, 0, 0.6, 0)); mesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8), '#d8392d', 0.5, 1.85, 0); }
  return { g, set(k) { if (cells) f.forEach((m, i) => { m.visible = k * 5 > i + 0.02; m.scale.y = clamp(k * 5 - i, 0.05, 1); m.position.y = 0.22 + 0.65 * m.scale.y; }); else { f[0].scale.y = Math.max(0.02, 1.36 * k); f[0].position.y = 0.16 + 0.68 * k; } } };
}
const petrol = tank(hatch, '#e8452c', false), batt = tank(blue, '#46d07a', true);
// airflow
const NS = 90, air = add(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }), NS)); air.frustumCulled = false;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// particles
const pool = Array.from({ length: 260 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, flatShading: true, depthWrite: false })); scene.add(m); return m; });
let pi = 0;
function part(x, y, z, s, c, o = 1) { if (pi >= pool.length || s <= 0 || o <= 0.01) return; const m = pool[pi++]; m.visible = true; m.castShadow = o > 0.9; m.position.set(x, y, z); m.scale.setScalar(s); m.material.color.set(c); m.material.opacity = o; m.material.emissive.set(o < 1 ? c : '#000000'); m.material.emissiveIntensity = 0.4; m.rotation.set(x, y * 2, z); }
function dust(x, y, z, age, n = 10, R = 2, s = 0.8, life = 0.7, c = '#efe7d3') { if (age < 0 || age > life) return; const k = age / life; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + x; part(x + Math.cos(a) * R * ease(k), y + 0.2 + k * 0.6 * s, z + Math.sin(a) * R * ease(k), s * lerp(0.6, 1.5, k), c, 0.85 * (1 - k)); } }
function shards(x, y, z, age, k = 1, n = 9, seed = 1) { const life = 0.75; if (age < 0 || age > life) return; for (let j = 0; j < n; j++) { const a = hash(seed * 13 + j) * 6.283, v = (1.2 + hash(seed + j * 7) * 2.6) * k; part(x + Math.cos(a) * v * age * 1.6, y + (2.2 + 2 * hash(j + seed * 3)) * k * age - 6 * k * age * age, z + Math.sin(a) * v * age * 1.6, 0.32 * k * (1 - age / life * 0.7), ['#e0342a', '#ffffff', '#e0342a', '#b9c0c6'][j % 4], 1); } }

// ============================================================ helpers
let T0 = 0;
const setCam = (p, l, f = 50) => { camera.position.copy(p); camera.fov = f; camera.updateProjectionMatrix(); camera.lookAt(l); };
function place(c, x, z, h = 0, dist = x, y = 0, pitch = 0) {
  c.visible = true; c.position.set(x, y, z); c.rotation.set(0, h, 0);
  const b = c.userData.body; b.rotation.z = pitch; b.position.y = 0; b.rotation.x = 0;
  for (const w of c.userData.wheels) w.rotation.z = -dist / w.userData.r;
}
function driveTractor(x, z, t, v = 4) {
  place(tractor, x, z, 0, x);
  const b = tractor.userData.body; b.position.y = 0.035 * Math.abs(Math.sin(t * 17)); b.rotation.x = 0.022 * Math.sin(t * 8.5); b.rotation.z = 0.012 * Math.sin(t * 12);
  pose(farmer, 'drive', 0.3, { head: [0.08 * Math.sin(t * 8.5), 0.15 * Math.sin(t * 1.7), 0.05 * Math.sin(t * 8.5)] });
  const P = tractor.userData.pipe, dt = 0.16;                       // smoke puffs stay in the world, so they trail behind
  for (let k = Math.floor((t - 1.3) / dt); k <= t / dt; k++) { const a = t - k * dt; if (a < 0 || a > 1.3) continue; const q = a / 1.3; part(x + P.x - v * a * 0.9, P.y + 1.9 * q, z + P.z + 0.3 * Math.sin(k), lerp(0.3, 1.15, q), '#6d747b', 0.75 * (1 - q)); }
}
const driverHead = (rx = 0, ry = 0, rz = 0, c = youSeat) => pose(c, 'drive', 0.3, { head: [rx, ry, rz] });
function signRow(i, x, z, back = false) { const s = signs[i]; s.visible = true; s.position.set(x, 0, z); s.rotation.set(0, back ? Math.PI : 0, 0); s.scale.setScalar(1); return s; }
function popSign(s, age, k = 1, seed = 1) { if (age <= 0) return; const q = clamp(age / 0.16), b = s.userData.base ??= s.scale.x; s.scale.setScalar(b * (q < 0.4 ? 1 + q * 0.6 : 1.24 * (1 - (q - 0.4) / 0.6)) + 1e-4); if (q >= 1) s.visible = false; shards(s.position.x, s.position.y + 2.6 * b, s.position.z, age, k, 9, seed); }

function reset() {
  for (const k in ST) ST[k].g.visible = false;
  for (const o of [hatch, blue, second, third, tractor, hand, you, board, beacon, air, solid, ...plinths, ...signs, ...traffic, ...redT, ...cyT, ...cubes.map(c => c.m)]) o.visible = false;
  for (const p of pool) p.visible = false; pi = 0;
  petrol.g.visible = batt.g.visible = false;
  for (const c of [hatch, blue]) c.userData.brake(0);
  beaconMat.emissiveIntensity = 0; driverHead(); 
}
const show = k => { ST[k].g.visible = true; };

// braking kinematics: brakes go on at tb with the nose at x = 0; same deceleration for every speed
const nose = 1.95;
function brakeX(t, tb, v, D) { const u = t - tb; if (u < 0) return v * u; const ts = 2 * D / v, a = v / ts, q = Math.min(u, ts); return v * q - a * q * q / 2; }

// distance still to go for a car that arrives fast and brakes to a stop; u = seconds since it hit the brakes
const arrive = (u, D, dur) => u < 0 ? D - 2 * D / dur * u : D * Math.pow(1 - clamp(u / dur), 2);
// ============================================================ scenes (lt = local time, t = global time)
const SC = {
  wake(lt, d, t) {
    show('country');
    place(hatch, 0.2, 2.1); youSeat.visible = false;
    you.visible = true; you.position.set(1.7, 0, 4.15); you.rotation.y = -2.0;
    const up = Math.sin(clamp(lt / 1.35) * Math.PI), look = smooth(1.45, 1.75, lt);
    pose(you, 'idle', t % 1, { 'arm-right': [0, 0, -2.0 * up - 0.5 * look], 'arm-left': [0, 0, 2.0 * up + 0.5 * look], head: [-0.25 * up, 0.75 * look, 0] });
    [3.4, 17, 31, 45, 59, 73].forEach((x, i) => { const s = signRow(i, x, 5.5); s.userData.base = i ? 1 : 1.12; s.scale.setScalar(s.userData.base); popSign(s, lt - 1.5 - i * 0.1, 1, i + 1); });
    [24, 52].forEach((x, i) => { const s = signRow(6 + i, x, -5.5, true); popSign(s, lt - 1.65 - i * 0.15, 1, i + 9); });
    setCam(vlerp(V(-12.2, 3.5, 7.6), V(-11.2, 3.9, 7.4), lt / d), V(4, 2.0, 1.6), 52);
    return { f: V(6, 0, 1), e: 26 };
  },
  map(lt, d, t) {
    show('map');
    const p = smooth(0, d, lt), c = vlerp(V(-6, 36, 27), V(4, 41, 23), p);
    mapSigns.forEach((s, i) => { s.visible = true; s.scale.setScalar(0.62); s.userData.base = 0.62; popSign(s, lt - 0.3 - (s.position.x + 9 + (12 - s.position.z) * 0.6) * 0.038, 0.62, i); });
    setCam(c, V(-0.1, 0, 0.2), 47);
    return { f: V(0, 0, 0), e: 17 };
  },
  go(lt, d, t) {
    show('country');
    const cut = 1.0, v = 30 + 9 * lt, x = -70 + 30 * lt + 4.5 * lt * lt;
    place(hatch, x, 2, 0, x, 0, 0.02); youSeat.visible = true;
    hatch.userData.body.position.y = 0.012 * Math.sin(t * 40);
    if (lt < cut) {                                     // the only driver close-up
      driverHead(-0.12, -0.1, 0.1 * Math.sin(t * 9));
      setCam(V(x + 5.4, 2.1, 0.9), V(x, 1.1, 1.85), 40);
      return { f: V(x, 0, 2), e: 14, flip: true };
    }
    const q = (lt - cut) / (d - cut);
    for (let i = 0; i < 9; i++) { const a = (t * 2.2 + i * 0.11) % 1; part(x - 2.5 - a * 9, 0.3 + a * 0.9, 2 + (hash(i) - 0.5) * 2, 0.4 + a, '#efe7d3', 0.5 * (1 - a)); }
    setCam(vlerp(V(x - 15, 6, 10), V(x - 21, 14, 13), ease(q)), V(x + 9, 0.8, 0.5), 54);
    return { f: V(x + 12, 0, 0), e: 40 };
  },
  tractor(lt, d, t) {
    show('country');
    const v = 4, tx = 6 + v * lt; driveTractor(tx, 2, t, v); youSeat.visible = true;
    // hatch comes in fast, stands on the brakes, then crawls
    const gap = 6.6 + 46 * Math.pow(1 - clamp(lt / 1.0), 2);
    const br = lt < 1.25 ? smooth(0.1, 0.3, lt) : 0, dip = -0.05 * smooth(0.1, 0.4, lt) * (1 - smooth(1.0, 1.25, lt)) + 0.03 * Math.exp(-Math.max(0, lt - 1.05) * 6) * Math.sin(Math.max(0, lt - 1.05) * 18);
    const peek = smooth(1.3, 1.68, lt) - smooth(1.9, 2.16, lt), yaw = 0.2 * (smooth(1.25, 1.45, lt) - smooth(1.5, 1.7, lt)) - 0.3 * (smooth(1.85, 1.98, lt) - smooth(2.04, 2.2, lt));
    place(hatch, tx - gap, 2 - 1.95 * peek, yaw, tx - gap, 0, dip); hatch.userData.brake(Math.max(br, smooth(1.84, 1.9, lt) - smooth(2.4, 2.6, lt)));
    solid.visible = true;
    [-43, -30, -17, -3.5, 10, 23.4, 65, 78, 91, 104, 117, 130].forEach((x0, i) => { const x = x0 - 16 * lt; place(small[14 + i], x, -2.25, Math.PI, -x); });
    { const x = 49.4 - 16 * lt; place(trucks[0], x, -2.25, Math.PI, -x); }
    driverHead(lt > 1.3 ? 0.2 * smooth(1.3, 1.7, lt) : 0, 0, lt > 1.4 ? 0.12 * Math.sin((lt - 1.4) * 5) : 0);
    if (lt < 1.1) for (let i = 0; i < 8; i++) { const a = (lt * 3 + i / 8) % 1; part(tx - gap - 1.5 - a * 3, 0.2 + a, 2 + (i % 2 ? .8 : -.8), 0.4 + a * 0.9, '#f3f3f0', 0.6 * (1 - a)); }
    for (let i = 0; i < 12; i++) { const g = 6.6 + 6.4 * (i + 1) + arrive(lt - 0.5 - i * 0.2, 30, 1.0); place(small[i], tx - g, 2, 0, tx - g); }
    const k = inOut((lt - 0.9) / 2.6);
    setCam(vlerp(V(tx + 14, 7.6, -7.5), V(tx + 19, 13.5, -10), k), vlerp(V(tx - 3.2, 1.0, 1.1), V(tx - 6.5, 0, 0.8), k), 50);
    return { f: V(tx - 6, 0, 0), e: 34, flip: true };
  },
  town(lt, d, t) {
    show('town');
    townLights.forEach((l, i) => l.userData.set(i < 2 ? 0 : 2));
    driveTractor(-11.8, 2.1, t, 0); tractor.userData.wheels.forEach(w => { w.rotation.z = 0; });
    place(hatch, -17.6, 2.1); hatch.userData.brake(1); youSeat.visible = true; driverHead(0.15, 0.5 * Math.sin(t * 1.5), 0);
    let n = 0;
    const smoke = (x, z, dir, u) => { if (u > 0 && u < 0.9) for (let j = 0; j < 4; j++) { const a = (u * 3 + j / 4) % 1; part(x - dir * (2 + a * 3), 0.2 + a, z + (j % 2 ? .8 : -.8), 0.5 + a, '#f3f3f0', 0.6 * (1 - a)); } };
    for (let i = 0; i < 9; i++) { const u = lt - 0.35 - i * 0.3, x = -23.6 - i * 6 - arrive(u, 30, 1.1); place(small[n++], x, 2.1); smoke(x, 2.1, 1, u); }
    // the road beyond the light is clear: the light is the bottleneck
    for (let i = 0; i < 14; i++) { const u = lt - 0.1 - i * 0.22, x = 13 + i * 6.3 + arrive(u, 30, 1.1); place(small[n++], x, -2.1, Math.PI, -x); smoke(x, -2.1, -1, u); }
    for (let i = 0; i < 7; i++) { const q = -46 + i * 13 + 8.5 * lt; place(small[n++], -2.1, q, -Math.PI / 2, q); }        // cross traffic flows
    for (let i = 0; i < 6; i++) { const q = 40 - i * 14 - 8 * lt; place(small[n++], 2.1, q, Math.PI / 2, -q); }
    const k = inOut((lt - 0.45) / (d - 0.9));
    setCam(vlerp(V(-32, 8.5, -1.2), V(-62, 45, -2.5), k), vlerp(V(0, 1.6, 1.4), V(-8, 0, 0.6), k), 52);
    return { f: V(-6, 0, 0), e: 62 };
  },
  average(lt, d, t) {
    show('blvd');
    // the tractor never stops; the hatch sprints to every red light and is caught each time
    const v = 10, P = BL / v, x0 = -7, tx = x0 + v * lt; driveTractor(tx, -2.2, t, v); youSeat.visible = true;
    const stop = k => k * BL - 2.6, go0 = 0.25;
    const tl = lt - go0, k = Math.max(0, Math.floor(tl / P)), u = tl < 0 ? 0 : tl - k * P, s = inOut(u / 0.62);
    const hx = tl < 0 ? stop(0) : lerp(stop(k), stop(k + 1), s), moving = tl >= 0 && u < 0.62;
    place(hatch, hx, 2.2, 0, hx, 0, moving ? 0.05 * Math.cos(clamp(u / 0.62) * Math.PI) : 0); hatch.userData.brake(moving && u < 0.35 ? 0 : 1);
    blvLights.forEach((l, i) => { const g = i === 0 ? lt > go0 - 0.08 : lt > go0 + i * P - 0.08; l.userData.set(g ? 2 : 0); });
    driverHead(moving ? -0.15 : 0.22, moving ? 0 : -0.7, 0);
    setCam(V(tx - 17, 12.5, -1.0), V(tx + 7, 0.4, 0), 52);
    return { f: V(tx + 6, 0, 0), e: 34 };
  },
  hand(lt, d, t) {
    show('track'); youSeat.visible = true;
    const y0 = 7.5, land = 1.35, y = lt < land ? y0 * (1 - inOut(lt / land)) : 0, rel = smooth(land + 0.05, land + 0.3, lt), up = inOut((lt - land - 0.25) / 0.8);
    const sw = lt < land ? Math.sin(lt * 5) * 0.12 * (1 - lt / land) : 0;
    place(hatch, 0, 0, 0, 0, y); hatch.rotation.x = sw;
    if (lt > land) { const a = lt - land; hatch.userData.body.position.y = -0.11 * Math.exp(-a * 7) * Math.sin(a * 24); }
    driverHead(lt < land ? 0.35 : -0.1, 0.4 * Math.sin(t * 6) * (lt < land ? 1 : 0), 0);
    hand.visible = true; hand.position.set(-0.3, y - 1.15 + 0.0 + 17 * up, 0); hand.rotation.set(sw, 0, 0); hand.scale.setScalar(1); hand.userData.open(rel);
    dust(0, 0, 0, lt - land, 12, 3.2, 0.7);
    setCam(vlerp(V(-15, 5.2, -10.5), V(-17.5, 6.4, -11.5), lt / d), V(1.5, 3.4, 0.6), 52);
    return { f: V(2, 0, 0), e: 30 };
  },
  brake(lt, d, t) {
    show('track'); youSeat.visible = true;
    const D = 9, tb = 1.0, v1 = 17.2, a = brakeX(lt, tb, v1, D), b = brakeX(lt, tb, 2 * v1, 4 * D);
    place(blue, a - nose, -2.9, 0, a, 0, lt > tb && a < D - 0.05 ? -0.045 : 0); place(hatch, b - nose, 2.9, 0, b, 0, lt > tb && b < 4 * D - 0.05 ? -0.05 : 0);
    if (lt > tb) { blue.userData.brake(1); hatch.userData.brake(1); if (a > 0) strip(redT, 0, 0, -2.9, D, a); if (b > 0) strip(redT, 1, 0, 2.9, D, b); }
    for (const [x, z, on] of [[a, -2.9, lt > tb && a < D - 0.1], [b, 2.9, lt > tb && b < 4 * D - 0.1]]) if (on) for (let i = 0; i < 6; i++) { const q = (lt * 3 + i / 6) % 1; part(x - 4 - q * 3, 0.2 + q, z + (i % 2 ? .9 : -.9), 0.4 + q, '#f3f3f0', 0.6 * (1 - q)); }
    setCam(vlerp(V(-46, 19, -2.5), V(-17, 31, -2), inOut((lt - 0.35) / 2.2)).add(V(1.1 * Math.max(0, lt - 1.6), 0.5 * Math.max(0, lt - 1.6), 0)), vlerp(V(-6, 0, 0), V(19, 0, 0), inOut((lt - 0.5) / 2.2)), 52);
    return { f: V(14, 0, 0), e: 38 };
  },
  react(lt, d, t) {
    show('track'); youSeat.visible = true;
    // x = 0 is where the lamp flashes; blue strip = ground covered before the foot reaches the brake
    const R = 8, v1 = 8.4, tf = 0.45, tr = R / v1, D = 6;
    const pos = (v, L, DD) => { const u = lt - tf; return u < tr ? v * u : L + brakeX(lt, tf + tr, v, DD); };
    const a = pos(v1, R, D), b = pos(2 * v1, 2 * R, 4 * D);
    beacon.visible = true; beacon.position.set(31, 0, 9.8); beaconMat.emissiveIntensity = lt > tf ? 1.4 + 1.2 * Math.abs(Math.sin((lt - tf) * 11)) : 0;
    place(blue, a - nose, -2.9, 0, a); place(hatch, b - nose, 2.9, 0, b);
    if (lt > tf) { strip(cyT, 0, 0, -2.9, R, Math.min(a, R)); strip(cyT, 1, 0, 2.9, R, Math.min(b, 2 * R)); }
    if (lt > tf + tr) { blue.userData.brake(1); hatch.userData.brake(1); strip(redT, 0, R, -2.9, 99, a - R); strip(redT, 1, 2 * R, 2.9, 99, b - 2 * R); }
    setCam(vlerp(V(-27, 18, -7), V(-22, 22, -7), lt / d), V(9, 0.5, 0.6), 52);
    return { f: V(8, 0, 0), e: 34 };
  },
  energy(lt, d, t) {
    show('track');
    plinths.forEach(p => { p.visible = true; }); const cars = [second, third, hatch]; youSeat.visible = true; driverHead(0, 0.25 * Math.sin(t * 2), 0);
    [-5, -1.6, 3.6].forEach((z, i) => { const c = cars[i]; place(c, 0, z, Math.PI, 0); const sp = (i + 1) * 9 * lt; c.userData.wheels.forEach(w => { w.rotation.z = -sp / 0.34; }); c.userData.body.position.y = 0.012 * (i + 1) * Math.sin(t * 40 + i);
      // speed streaks: one, two, three car-lengths long
      for (let k = 0; k < 4 * (i + 1); k++) { const a = (t * (1.2 + i * 0.5) + hash(k + i * 9)) % 1; part(2.4 + a * 1.3, 0.25 + 0.5 * a, z + (k % 2 ? 0.8 : -0.8), 0.25 + 0.35 * a, '#ffffff', 0.55 * (1 - a)); } });
    const st = [0.35, 1.35, 2.15], dt = [0, 0.11, 0.085];
    for (const q of cubes) {
      const a = lt - st[q.c] - q.i * dt[q.c]; if (a < 0) continue;
      const col = q.i % q.n, row = Math.floor(q.i / q.n), y = 2.55 + row * 1.5; q.m.visible = true;
      q.m.position.set(4.4, y + 5 * Math.pow(1 - clamp(a / 0.22), 2), q.z + (col - (q.n - 1) / 2) * 1.5); q.m.scale.setScalar(backOut(a / 0.3)); q.m.material.emissiveIntensity = 0.45 + 0.8 * Math.exp(-a * 5);
    }
    const k = inOut((lt - 0.8) / 2.4);
    setCam(vlerp(V(-21.5, 4.2, -2.5), V(-23.5, 6.8, 1.2), k), vlerp(V(2, 2.6, 0), V(2, 2.7, 0), k), 53);
    return { f: V(2, 0, 0), e: 22 };
  },
  air(lt, d, t) {
    show('track'); youSeat.visible = true;
    const x = -30 + 27 * lt + 2 * lt * lt, k = smooth(0.2, d - 0.4, lt);
    place(hatch, x, -2.9, 0, x, 0, 0.02); place(blue, x + 0.6, 2.9, 0, x, 0, 0.02);
    for (const c of [hatch, blue]) c.userData.body.position.y = 0.02 * k * Math.sin(t * 46);
    petrol.g.visible = batt.g.visible = true; const f = 1 - 0.93 * smooth(0.5, d - 0.25, lt); petrol.set(f); batt.set(f);
    driverHead(0.1, 0, 0.05 * Math.sin(t * 20)); driverHead(0.1, 0, 0.05 * Math.cos(t * 21), evSeat);
    air.visible = true; const act = Math.floor(lerp(24, NS, k));
    for (let i = 0; i < NS; i++) {
      const c = i % 2 ? hatch : blue, r1 = hash(i + 3), r2 = hash(i + 77), r3 = hash(i + 200);
      const u = (t * (1.1 + 1.0 * k) + r1) % 1, rx = lerp(8.5, -7, u);
      const base = 0.3 + r2 * 3.2, bump = Math.exp(-Math.pow((rx + 0.2) / 4.4, 2)), y = base + bump * Math.max(0, 3.7 - base) * 0.85;
      const dy = -2 * (rx + 0.2) / (4.4 * 4.4) * bump * Math.max(0, 3.7 - base) * 0.85, side = (r3 - 0.5) * 2.3, L = i < act ? lerp(1.2, 2.6, k) : 0.0001, th = lerp(0.7, 1.7, k);
      _m.compose(V(c.position.x + rx, y, c.position.z + side), _q.setFromEuler(_e.set(0, 0, Math.atan(dy))), V(L, th * (i < act ? 1 : 0.001), th)); air.setMatrixAt(i, _m);
    }
    air.instanceMatrix.needsUpdate = true;
    // compressed air piling up on the nose and windscreen
    for (const c of [hatch, blue]) for (let i = 0; i < 26; i++) { if (i > 26 * k) break; const j = 0.12 * Math.sin(t * 30 + i * 2); part(c.position.x + 2.35 - (i / 26) * 1.6 + hash(i) * 0.7 + j, 0.45 + (i / 26) * 1.5 + hash(i + 5) * 0.4, c.position.z + (hash(i + 9) - 0.5) * 2.1, 0.55 + 0.35 * hash(i + 1), '#eaf8ff', 0.62); }
    setCam(vlerp(V(x + 13, 5.2, -15.5), V(x + 10, 7.6, -18.5), k), V(x - 0.5, 1.7, 0.4), 47);
    return { f: V(x, 0, 0), e: 24, flip: true };
  },
  autobahn(lt, d, t) {
    show('abahn');
    const p = inOut((lt - 2.6) / 2.0), cx = 5 * lt;
    let n = 0, m = 0;
    for (let i = 0; i < 9; i++) { const x = ((i * 47 + 22 * lt + 60) % 400) - 60; place(trucks[m % trucks.length], trucks.length > m ? x : -900, 12.2, 0, x); m++; if (m >= trucks.length) break; }
    for (let i = 0; i < 13; i++) { const x = ((i * 31 + 36 * lt + 40) % 400) - 60; place(small[n++], x, 8.1, 0, x); }
    for (let i = 0; i < 5; i++) { const x = ((i * 83 + 46 * lt + 60) % 400) - 60; place(small[n++], x, 4.3, 0, x); }
    for (let i = 0; i < 9; i++) { const x = 340 - ((i * 41 + 38 * lt) % 400); place(small[n++], x, -8.1, Math.PI, -x); }
    for (let i = 0; i < 6; i++) { const x = 340 - ((i * 66 + 27 * lt + 10) % 400); place(small[n++], x, -12.2, Math.PI, -x); }
    const hx = -30 + 46 * lt; place(hatch, hx, 4.3, 0, hx); youSeat.visible = true;
    // the first stretch still has signs, the open stretch after the bridge has none
    [30, 62].forEach((x, i) => { const s = signRow(i, x, 17.4); s.scale.setScalar(2.1); });
    const bs = lt - 3.15; if (bs > 0) { board.visible = true; board.position.set(66, -9 + 9 * backOut(bs / 0.45), 18.6); board.rotation.y = -0.12; dust(66, 0, 18.6, bs - 0.12, 12, 4, 1.4); }
    signs[1].visible = signs[1].visible && bs < 0;
    setCam(vlerp(V(-34 + cx, 31, -7), V(30, 13, 1.5), p), vlerp(V(48 + cx, 0, 1), V(66, 5.4, 15.8), p), 52);
    return { f: V(48 + cx * 0.6, 0, 2), e: 72 };
  },
  physics(lt, d, t) {
    show('country'); youSeat.visible = true;
    const K = 1.75, g0 = 0.42, up = 4.4, tr = 1.9, fall = tr + Math.sqrt(2 * up / 9.81), sx = 5, sz = 5.8;
    const lift = inOut((lt - g0 - 0.15) / 0.8) * up;
    const sy = lt < tr ? lift : lt < fall ? up - 4.905 * (lt - tr) ** 2 : 0, a = lt - fall;
    const s = signRow(0, sx, sz); s.scale.setScalar(K); s.position.y = sy;
    if (a > 0) s.rotation.z = 0.12 * Math.exp(-a * 5) * Math.sin(a * 26); else if (lt < tr) s.rotation.x = 0.05 * Math.sin(lt * 7) * clamp(lift);
    hand.visible = true; const gy = 3.36 * K - 2.75, inn = 1 - ease(lt / g0), out = inOut((lt - tr - 0.12) / 0.75);
    hand.position.set(sx, gy + 13 * inn + lift + 0.0 + 9 * out, sz); hand.rotation.set(0, 0, 0); hand.userData.open(Math.max(1 - smooth(g0 - 0.1, g0 + 0.1, lt), smooth(tr - 0.06, tr + 0.06, lt)));
    // every other sign falls back out of the sky too
    for (let i = 1; i < 8; i++) { const tf = fall + 0.1 * i, x = sx + 13 * i, z = i % 4 === 3 ? -5.6 : 5.6, u = lt - (tf - 1.5); if (u < 0) continue; const q = signRow(i, x, z, i % 4 === 3); q.scale.setScalar(1.3); q.position.y = Math.max(0, 11 - 4.905 * u * u); dust(x, 0, z, lt - tf, 7, 1.6, 0.8); }
    const hop = a > 0 ? Math.max(0, 1.5 * a - 4.9 * a * a) : 0;
    place(hatch, 0, 2, 0, 0, hop, hop * 0.12); driverHead(lt < fall ? -0.4 : 0.1, 0.65, 0); dust(sx, 0, sz, a, 16, 3.4, 1.3, 0.8);
    const sh = a > 0 ? 0.16 * Math.exp(-a * 7) * Math.sin(a * 60) : 0;
    setCam(V(-14.5, 5.4 + sh, 6.2), V(5, 4.6 + sh, 2.6), 54);
    return { f: V(6, 0, 1), e: 26 };
  },
  ending(lt, d, t) {
    show('country'); youSeat.visible = true;
    const tx = 24 + 4 * lt; driveTractor(tx, 2, t, 4); place(hatch, tx - 6.8, 2, 0, tx); driverHead(0.25, 0, 0.1 * Math.sin(t * 2));
    solid.visible = true;
    for (let i = 0; i < 20; i++) { const x = -26 + i * 14.5 - 16 * lt, c = i % 5 === 2 ? trucks[(i / 5) | 0] : small[14 + i]; place(c, x, -2.25, Math.PI, -x); }
    for (let i = 0; i < 14; i++) { const g = 6.8 + 6.5 * (i + 1); place(small[i], tx - g, 2, 0, tx - g); }
    for (let i = 0; i < 9; i++) { const s = signRow(i, 34 + i * 16, 5.6); s.scale.setScalar(1.15); }
    const k = inOut((lt - 0.7) / (d - 0.9));
    setCam(vlerp(V(tx - 23, 6.6, -5.2), V(tx - 48, 25, -15), k), vlerp(V(tx - 3, 1.3, 1.7), V(tx - 6, 0, 3), k), 50);
    return { f: V(tx - lerp(4, 16, k), 0, 0), e: lerp(26, 52, k) };
  },
};

let T = null;
window.setup = t => { T = t; return true; };
window.renderFrame = i => {
  const t = i / T.fps, sc = T.scenes.find(s => t < s.end) || T.scenes[T.scenes.length - 1];
  reset(); 
  const o = SC[sc.id](t - sc.start, sc.end - sc.start, t);
  rotors.forEach((r, k) => { r.rotation.x = t * 1.7 + k * 1.3; });
  dome.position.copy(camera.position);
  const s = sun.shadow.camera; s.left = s.bottom = -o.e; s.right = s.top = o.e; s.near = 1; s.far = 260; s.updateProjectionMatrix();
  const D = o.flip ? V(46, 70, -34) : V(-46, 70, -30);
  sun.target.position.copy(o.f); sun.position.copy(o.f).add(D); sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
  return cv.toDataURL('image/jpeg', 0.93);
};
window.ready = true;
