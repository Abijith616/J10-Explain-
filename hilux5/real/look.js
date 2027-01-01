// Real-world materials for the trucks. The world around them keeps its simple cartoon materials.
import * as THREE from 'three';
const noise = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return .5*n3(p)+.25*n3(p*2.1)+.15*n3(p*4.3)+.1*n3(p*9.1);}`;
// dust gathers low down, rust shows through in specks; both are worked out per pixel from the position on the truck
export function weather(m, { dust = 0, rust = 0, fade = 0, top = .9 } = {}) {
  const u = { uD: { value: new THREE.Vector4(dust, rust, fade, top) } }; m.userData.weather = u.uD.value;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;uniform vec4 uD;float gD,gR;' + noise)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float a1=fb(vT*3.1),a2=fb(vT*19.);gD=clamp(uD.x*(smoothstep(uD.w,.25,vT.y+.35*(a1-.5))*(.45+a2)+.10*a2),0.,.92);
        gR=uD.y*smoothstep(.66,.74,fb(vT*vec3(13.,17.,13.))+.10*smoothstep(1.0,.4,vT.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.66,.62)+vec3(.045,.02,.018),uD.z*(.35+a1));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.052,.022)*(.6+a2),gR);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.225,.155),gD);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,max(gD,gR));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-max(gD,gR);\n#endif');
  };
  m.customProgramCacheKey = () => 'weather'; return m;
}
const letter = () => { const m = textMat('TOYOTA', '900 120px Arial', { color: '#eef0f1', roughness: .22, metalness: .55 }, { sx: 1.12, sp: '43px', h: 128 }); m.userData.text = true; return m; };
export function makeMats({ red, old = false }) {
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: .6, ...o }), W = old ? { dust: .16, rust: .0, fade: .14, top: .62 } : { dust: .10, rust: 0, top: .55 }, w = (m, o = W) => weather(m, o);
  const plain = { ...W, rust: 0, fade: 0 };
  return {
    red: w(new THREE.MeshPhysicalMaterial({ color: red, side: THREE.DoubleSide, envMapIntensity: 1, roughness: old ? .46 : .42, metalness: old ? 0 : .30, clearcoat: old ? .8 : 1, clearcoatRoughness: old ? .12 : .035 })),
    grey: S('#74787d', { roughness: .42, metalness: .55 }), bowl: S('#e3e6e8', { roughness: .16, metalness: 1 }), side: new THREE.MeshPhysicalMaterial({ color: '#8f9496', side: THREE.DoubleSide, roughness: .18, metalness: .35, clearcoat: 1, clearcoatRoughness: .03 }),
    inner: w(S(old ? '#5d1512' : '#15171a', { roughness: .75 }), plain),
    trim: w(S('#232426', { roughness: .82, envMapIntensity: .6 }), plain), flare: w(S('#595a5c', { roughness: .55 }), plain), black: w(S('#0e0f11', { roughness: .8 }), plain), gap: S('#050506', { roughness: 1 }),
    piano: new THREE.MeshPhysicalMaterial({ color: '#050607', side: THREE.DoubleSide, envMapIntensity: .6, roughness: .3, clearcoat: 1, clearcoatRoughness: .03 }),
    gun: w(S('#8f8880', { roughness: .42, metalness: .35, emissive: '#1a140d' }), plain), skid: w(S('#b9ab94', { roughness: .6, metalness: .1, emissive: '#33291b' }), plain),
    chrome: S('#d9dde0', { roughness: .12, metalness: 1 }), steel: S('#8c9094', { roughness: .35, metalness: .9 }), frame: w(S('#16181a', { roughness: .85 }), plain),
    bar: w(S('#191b1e', { roughness: .45, metalness: .2 }), { dust: .35, rust: 1.1, top: .8 }), rusty: w(S('#5c3626', { roughness: .85 }), { dust: .3, rust: .8, top: .8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: old ? '#10161a' : '#05080a', side: THREE.DoubleSide, transparent: true, opacity: old ? .5 : .78, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1, envMapIntensity: .9, depthWrite: false }),
    clear: new THREE.MeshPhysicalMaterial({ color: '#dfe8ee', side: THREE.DoubleSide, transparent: true, opacity: .16, roughness: .02, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.6, depthWrite: false }),
    bezel: S('#202225', { roughness: .3, metalness: .3 }), plate: S('#1a1b1d', { roughness: .55 }), lens: new THREE.MeshPhysicalMaterial({ color: '#9aa3a8', transparent: true, opacity: .30, roughness: .03, clearcoat: 1, envMapIntensity: 1.5 }), letter: letter(),
    mirror: S('#c9d3da', { roughness: .03, metalness: 1 }), seat: S('#1b1c1f', { roughness: .9 }), dash: S('#17181a', { roughness: .75 }),
    seam: S('#1d0305', { roughness: 1, envMapIntensity: .3 }), rubber: S('#101113', { roughness: .7 }), head: S('#7b8284', { roughness: .95 }), guide: new THREE.MeshPhysicalMaterial({ color: '#8f9ba3', side: THREE.DoubleSide, emissive: '#cfe0ff', emissiveIntensity: .05, roughness: .2, clearcoat: 1 }), core: new THREE.MeshStandardMaterial({ color: '#d5dee4', side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: .16, roughness: .18 }),
    house: S('#16181b', { roughness: .22, metalness: .5 }), reflector: S('#9aa1a7', { roughness: .22, metalness: .9 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#b4c0c8', side: THREE.DoubleSide, emissive: '#e4f0ff', emissiveIntensity: .35, roughness: .15 }),
    tail2: new THREE.MeshPhysicalMaterial({ color: '#3d0204', side: THREE.DoubleSide, roughness: .2, clearcoat: 1, clearcoatRoughness: .03 }), tail: new THREE.MeshPhysicalMaterial({ color: '#c20d12', side: THREE.DoubleSide, emissive: '#ff1208', emissiveIntensity: .12, roughness: .2, clearcoat: 1, clearcoatRoughness: .03 }),
    amber: new THREE.MeshPhysicalMaterial({ color: '#c85a10', side: THREE.DoubleSide, emissive: '#ff7a10', emissiveIntensity: .05, roughness: .25, clearcoat: 1, clearcoatRoughness: .05 }), white: S('#a4a8a9', { roughness: .2 }),
    tyre: w(S('#17181a', { roughness: .92 }), { dust: old ? .07 : .03, rust: 0, top: 9 }), rim: S(old ? '#b9a878' : '#242528', { roughness: old ? .6 : .36, metalness: old ? 0 : .5 }), barrel: S(old ? '#5f563e' : '#090a0b', { roughness: .6 }),
  };
}
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
export const textMat = (text, font, base, { w = 1024, h = 160, sx = 1, sp = '0px' } = {}) => { const t = canvas(w, h, c => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = sp; c.translate(w / 2, h / 2); c.scale(sx, 1); c.fillText(text, 0, h * .04); }); return new THREE.MeshStandardMaterial({ alphaMap: t, alphaTest: .45, side: THREE.DoubleSide, ...base }); };
export const plateMat = (text, bg, fg, font, sx = 1) => { const t = canvas(1040, 220, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = fg; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(w / 2, h / 2 + 8); c.scale(sx, 1); c.fillText(text, 0, 0); }); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .4 }); };
// honeycomb: white = bars, black = holes
export const hexTex = (nx, ny, W = 1024, bar = .2) => { const s = W / nx / 1.5, r = s, hh = r * Math.sqrt(3) * .62, H = Math.round(hh * ny); return canvas(W, H, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#000'; for (let i = -1; i <= nx + 1; i++) for (let j = -1; j <= ny + 1; j++) { const x = i * r * 1.5, y = (j + (i & 1 ? .5 : 0)) * hh; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r * (1 - bar), y + Math.sin(a) * r * .62 * (1 - bar * 1.1)); } c.fill(); } }); };
export const sidewall = text => canvas(4096, 256, (c, w, h) => { c.fillStyle = '#777'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 120px Arial'; c.textBaseline = 'middle'; c.textAlign = 'center'; for (let i = 0; i < 2; i++) { c.fillText(text[0], w * (.25 + i * .5), h * .5); c.font = '700 64px Arial'; c.fillText(text[1], w * (.5 * i), h * .5); c.fillText(text[1], w * (.5 * i) + w, h * .5); c.font = '900 120px Arial'; } });
// outdoor reflections: sky, haze, tree line, gravel. Use the result as envMap on the truck's own materials only
export function makeEnv(R) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${noise}
    void main(){vec3 v=normalize(d);float y=v.y;float c=smoothstep(.45,.72,fb(vec3(v.xz/(abs(y)+.25)*1.7,2.)));
    vec3 sky=mix(vec3(1.25,1.32,1.42),vec3(.27,.39,.60),smoothstep(0.,.65,y));sky=mix(sky,vec3(2.3,2.3,2.35),c*.8);
    float az=atan(v.z,v.x),t=.10+.26*fb(vec3(az*3.,1.,3.))+.05*fb(vec3(az*26.,4.,1.));
    vec3 tree=vec3(.05,.065,.04)*(.6+fb(v*22.)),gr=mix(vec3(.27,.185,.12),vec3(.13,.10,.07),smoothstep(0.,-.7,y))*(.8+.4*fb(v*9.));
    vec3 o=y<0.?gr:mix(tree,sky,smoothstep(t-.008,t+.008,y));
    o+=vec3(30.,27.,22.)*smoothstep(.985,.995,dot(v,normalize(vec3(.5,.77,-.55))));gl_FragColor=vec4(o,1.);}` });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 64, 32), m)); const g = new THREE.PMREMGenerator(R), t = g.fromScene(s, .004).texture; g.dispose(); return t;
}
export function lightUp(truck, env, k = 1) { truck.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = env; o.material.userData.k ??= o.material.envMapIntensity; o.material.envMapIntensity = o.material.userData.k * k; o.material.needsUpdate = true; } }); }
// moulded headlamp glass: vertical flutes with a few cross steps, as on 1980s sealed lamps
export const lensMat = () => { const t = canvas(512, 420, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const mid = Math.abs(x / w - .5) < .2 && Math.abs(y / h - .5) < .24, n = mid ? 26 : 15, v = 110 + 90 * Math.abs(Math.sin(x / w * n * Math.PI)) + (y % 84 < 5 ? -60 : 0), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }); return new THREE.MeshPhysicalMaterial({ color: '#e9eef0', side: THREE.DoubleSide, transparent: true, opacity: .5, roughness: .16, map: t, bumpMap: t, bumpScale: 6, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.3, depthWrite: false }); };
