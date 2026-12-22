import * as THREE from 'three';
import { rng } from '../layout.js';
import { Kit, mat4 } from './kit.js';
export const wind = { value: 0 };
const T = 1024;
const RG = { neem: [0, 0, 512, 512], boug: [0, 512, 512, 512], palm: [512, 0, 256, 1024], fern: [768, 0, 256, 512], broad: [768, 512, 256, 512] };
const reg = n => { const [x, y, w, h] = RG[n]; return [x/T + .003, y/T + .003, (x+w)/T - .003, (y+h)/T - .003]; };   // v runs down the canvas
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d', { willReadFrequently: true }), R = rng(5);
  const into = (n, f) => { const [x, y, w, h] = RG[n]; g.save(); g.beginPath(); g.rect(x+3, y+3, w-6, h-6); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const leaf = (x, y, l, wd, t, col) => { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l*.4, -wd, l, 0); g.quadraticCurveTo(l*.4, wd, 0, 0); g.fill(); g.restore(); };
  const hsl = (h, s, l) => `hsl(${h + (R()-.5)*14},${s + (R()-.5)*12}%,${l + (R()-.5)*13}%)`;
  into('neem', (w, h) => { for (let k = 0; k < 40; k++) { const a = R()*6.283, r0 = R()*90, len = 95 + R()*90; let x = w/2 + Math.cos(a)*r0, y = h/2 + Math.sin(a)*r0, d = a + (R()-.5)*.9, bend = (R()-.5)*.06; const n = 11, st = len/n, L = 26 + k*.22;
    for (let i = 0; i < n; i++) { g.strokeStyle = '#4d4a22'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); x += Math.cos(d)*st; y += Math.sin(d)*st; g.lineTo(x, y); g.stroke(); d += bend; for (const s of [-1, 1]) leaf(x, y, 36 + R()*12, 8.5, d + s*(.85 + R()*.25), hsl(84, 30, L - 3)); } leaf(x, y, 40, 8, d, hsl(80, 34, L + 2)); } });
  into('boug', (w, h) => { for (let k = 0; k < 150; k++) { const a = R()*6.283, r = Math.sqrt(R())*215, x = w/2 + Math.cos(a)*r, y = h/2 + Math.sin(a)*r; if (R() < .38) for (let i = 0; i < 4; i++) leaf(x, y, 40, 15, R()*6.283, hsl(100, 38, 27)); else { const L = 44 + R()*14; for (let i = 0; i < 5; i++) leaf(x, y, 31, 17, i*1.257 + a, hsl(326, 72, L)); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } } });
  into('palm', (w, h) => { g.strokeStyle = '#8a8142'; g.lineWidth = 9; g.beginPath(); g.moveTo(w/2, h); g.lineTo(w/2, 30); g.stroke(); for (let i = 0; i < 92; i++) { const t = i/92, y = h - 60 - t*(h-110), l = (.45 + .55*Math.sin(Math.min(1, t*1.25+.12)*Math.PI*.8)) * 150; for (const s of [-1, 1]) leaf(w/2, y, l*(1.12 - t*.35), 8.5, -Math.PI/2 + s*(1.02 - t*.55 + (R()-.5)*.16), hsl(92, 28, 31)); } leaf(w/2, 60, 58, 8, -Math.PI/2, '#5c6b33'); });
  into('fern', (w, h) => { for (let i = 0; i < 15; i++) { const s = (i-7)/7; let x = w/2 + s*22, y = h; const tx = w/2 + s*108, ty = 30 + Math.abs(s)*150 + R()*70; g.fillStyle = hsl(105, 38, 28); g.beginPath(); g.moveTo(x-12, y); g.quadraticCurveTo(x + s*10 - 15, h*.5, tx, ty); g.quadraticCurveTo(x + s*10 + 15, h*.5, x+12, y); g.fill(); } });
  into('broad', (w, h) => { for (let i = 0; i < 26; i++) { const a = -Math.PI/2 + (R()-.5)*2.3, r = 90 + R()*250, x = w/2 + Math.cos(a)*r*.45, y = h - 20 + Math.sin(a)*r; g.strokeStyle = '#46602c'; g.lineWidth = 4; g.beginPath(); g.moveTo(w/2, h); g.quadraticCurveTo(w/2, y+90, x, y+20); g.stroke(); leaf(x, y+20, 105, 40, a + (R()-.5)*.8, hsl(112, 42, 28)); } });
  // bleed leaf colour into transparent texels so mip levels have no dark fringe
  const im = g.getImageData(0, 0, T, T), d = im.data, out = new Uint8Array(d.length), avg = {};
  for (const n in RG) { const [x0, y0, w, h] = RG[n]; let r = 0, gg = 0, b = 0, q = 0; for (let y = y0; y < y0+h; y += 3) for (let x = x0; x < x0+w; x += 3) { const i = (y*T+x)*4; if (d[i+3] > 200) { r += d[i]; gg += d[i+1]; b += d[i+2]; q++; } } avg[n] = [r/q, gg/q, b/q];
    for (let y = y0; y < y0+h; y++) for (let x = x0; x < x0+w; x++) { const i = (y*T+x)*4, a = d[i+3]; for (let k = 0; k < 3; k++) out[i+k] = a > 100 ? d[i+k] : avg[n][k]; out[i+3] = a; } }
  const t = new THREE.DataTexture(out, T, T, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: .36, side: THREE.DoubleSide, roughness: .9, vertexColors: true });
  m.alphaToCoverage = true;
  m.onBeforeCompile = s => { s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float wk=smoothstep(.8,5.,position.y); transformed.xz+=wk*.085*vec2(sin(uWind*1.1+position.x*.35+position.z*.2),cos(uWind*.9+position.z*.31+position.x*.13));
      transformed.y+=wk*.03*sin(uWind*2.7+position.x*2.1+position.z*1.7);`);
    // keep the baked canopy normals on both faces
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.); material.specularColorBlended=vec3(0.); material.specularF90=0.;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.05;'); };
  m.customProgramCacheKey = () => 'street-leaf'; return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
class Leaves {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri4(a, b, c, d, uvs, ns, cs) { for (const i of [0, 1, 2, 0, 2, 3]) { const q = [a, b, c, d][i]; this.p.push(q.x, q.y, q.z); this.n.push(ns[i].x, ns[i].y, ns[i].z); this.u.push(...uvs[i]); this.c.push(cs[i], cs[i], cs[i]); } }
  card(name, o, right, up, nf, cf) { const [u0, v0, u1, v1] = reg(name), q = [o.clone().sub(right).sub(up), o.clone().add(right).sub(up), o.clone().add(right).add(up), o.clone().sub(right).add(up)]; this.tri4(...q, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], q.map(nf), q.map(cf)); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}
const rdir = R => { const z = R()*2 - 1, a = R()*6.283, s = Math.sqrt(1 - z*z); return V(Math.cos(a)*s, z, Math.sin(a)*s); };
function limb(k, pts, r0, r1, c, seg = 6) { // tapered curved branch
  const cv = new THREE.CatmullRomCurve3(pts), n = pts.length > 2 ? pts.length : 1, rings = []; for (let i = 0; i <= n; i++) { const t = i/n, p = cv.getPoint(t), d = cv.getTangent(t), a = V(1, 0, .3).cross(d).normalize(), b = d.clone().cross(a), r = r0 + (r1-r0)*Math.pow(t, .8); rings.push(Array.from({ length: seg }, (_, j) => { const q = j/seg*6.283; return p.clone().addScaledVector(a, Math.cos(q)*r).addScaledVector(b, Math.sin(q)*r).toArray(); })); }
  k.loft(rings, () => c, { crease: 1.4 });
}
export function neem(seed) {
  const R = rng(seed), k = new Kit(), L = new Leaves(), BARK = [0x5a4837, .95, 0], H = 2.9 + R()*.5, lean = V((R()-.5)*.4, 0, .25 + R()*.3);
  const top = V(lean.x, H, lean.z), C = V(lean.x*1.4, H + 2.0, lean.z + .45), rad = V(2.35, 1.75, 2.25);
  limb(k, [V(0, -.05, 0), V(0, .25, 0), V(lean.x*.2, 1.3, lean.z*.1), top], .26, .13, BARK, 7);
  const tips = [], n = 5; for (let i = 0; i < n; i++) { const a = i/n*6.283 + R()*.7, e = V(C.x + Math.cos(a)*rad.x*.62, C.y + (R()-.35)*1.3, C.z + Math.sin(a)*rad.z*.62), m = top.clone().lerp(e, .5).add(V(0, .15 + R()*.25, 0)); limb(k, [top.clone().add(V(0, -.25, 0)), m, e], .085, .03, BARK, 4); tips.push(e);
    for (let j = 0; j < 2; j++) { const d = rdir(R); d.y = Math.abs(d.y)*.7; const f = m.clone().addScaledVector(d, 1.0); limb(k, [m, f], .04, .015, BARK, 3); tips.push(f); } }
  tips.push(C.clone().add(V(0, 1, 0)));
  // leaf clumps: a dozen lobes, so the crown has an uneven outline with sky gaps
  const lobes = tips.map(p => ({ p, r: .7 + R()*.45 }));
  const nf = q => q.clone().sub(C).add(V(0, .7, 0)).normalize(), cf = q => { const d = q.clone().sub(C).divide(rad), o = Math.min(1, d.length()); return Math.max(.3, .36 + o*.42 + d.y*.32) * 1.25; };
  for (const l of lobes) for (let i = 0; i < 8; i++) { const d = rdir(R), o = l.p.clone().addScaledVector(d, l.r*(.35 + R()*.5)), up0 = Math.abs(d.y) > .8 ? V(1, 0, 0) : V(0, 1, 0), nrm = d.clone().addScaledVector(rdir(R), .55).normalize(), rt = up0.cross(nrm).normalize(), up = nrm.clone().cross(rt), s = .62 + R()*.28, a = R()*6.283;
    if (o.y < 3.35) o.y = 3.35 + R()*.3; const r2 = rt.clone().multiplyScalar(Math.cos(a)*s).addScaledVector(up, Math.sin(a)*s), u2 = up.clone().multiplyScalar(Math.cos(a)*s).addScaledVector(rt, -Math.sin(a)*s); L.card('neem', o, r2, u2, nf, cf); }
  return { wood: k.geo(), leaf: L.geo() };
}
export function palm(seed) {
  const R = rng(seed), k = new Kit(), L = new Leaves(), H = 4.7 + R()*1.5, bx = (R()-.5)*.5, bz = (R()-.2)*.4, rings = [], N = 12;
  const cx = t => [bx*t*t, bz*t*t]; for (let i = 0; i <= N; i++) { const t = i/N, [x, z] = cx(t), y = t*H - .03; for (const o of [0, 1]) { const r = (.21 - .05*t + (t < .06 ? .07 : 0)) * (o ? .84 : 1.06); if (i === N && o) continue; rings.push(Array.from({ length: 6 }, (_, j) => { const a = (j + (i % 2)*.5)/6*6.283; return [x + Math.cos(a)*r, y + o*.04, z + Math.sin(a)*r]; })); } }
  k.loft(rings, i => i % 2 ? [0x6a5641, .95, 0] : [0x493a2b, .95, 0], { crease: .5 });
  const [tx, tz] = cx(1), O = V(tx, H, tz); k.ball(tx, H + .05, tz, .23, .33, .23, 0x5d5a34, .9, 0, 7, 5);
  const [u0, v0, u1, v1] = reg('palm'), um = (u0+u1)/2;
  for (let i = 0; i < 24; i++) { const dead = i > 20, a = i*2.399 + R()*.3, e0 = dead ? -.9 : 1.25 - (i/21)*1.15, len = dead ? 1.3 : 2.1 + R()*.5, dr = 1.35 + R()*.35, w = .36, dir = V(Math.cos(a), 0, Math.sin(a)), sd = V(-dir.z, 0, dir.x), pts = [O.clone().addScaledVector(dir, .1)], S = 5; let e = e0;
    for (let s = 1; s <= S; s++) { pts.push(pts[s-1].clone().addScaledVector(dir, Math.cos(e)*len/S).add(V(0, Math.sin(e)*len/S, 0))); e -= dr/S; }
    const nf = q => V(0, 1, 0).addScaledVector(dir, .35).normalize(), cc = s => dead ? .55 : .7 + s*.09;
    for (let s = 0; s < S; s++) for (const g of [-1, 1]) { const f = t => w*(t === 0 ? .55 : t === S ? .5 : 1), A = pts[s], B = pts[s+1], dn = t => -.22*f(t), A2 = A.clone().addScaledVector(sd, g*f(s)).add(V(0, -dn(s)*.6, 0)), B2 = B.clone().addScaledVector(sd, g*f(s+1)).add(V(0, -dn(s+1)*.6, 0)), va = v1 + (v0-v1)*s/S, vb = v1 + (v0-v1)*(s+1)/S, uo = g > 0 ? u1 : u0; L.tri4(A, A2, B2, B, [[um, va], [uo, va], [uo, vb], [um, vb]], [A, A2, B2, B].map(nf), [cc(s)*.8, cc(s), cc(s+1), cc(s+1)*.8]); } }
  for (let i = 0; i < 3; i++) { const a = i*2.1 + R(), x = tx + Math.cos(a)*.34, z = tz + Math.sin(a)*.34; k.rod([tx, H + .05, tz], [x, H - .1, z], .015, 0xb98a2f, .7, 0, 3); k.ball(x, H - .32, z, .11, .24, .11, 0xa8571d, .7, 0, 6, 5); }
  return { wood: k.geo(), leaf: L.geo() };
}
// bougainvillea in a big concrete tub / small planter with broad leaves
export function shrub(seed, kind) {
  const R = rng(seed), k = new Kit(), L = new Leaves(), big = kind === 'boug';
  const r = big ? .36 : .25, h = big ? .5 : .38, c = big ? 0x9d9486 : 0x9a5636;
  k.add(new THREE.LatheGeometry([[0, 0], [r*.74, 0], [r*.98, h*.82], [r*1.1, h*.84], [r*1.1, h], [r*.93, h], [r*.9, h*.9]].map(p => new THREE.Vector2(...p)), 8), null, c, .9, 0); k.cyl(0, h*.9 - .02, 0, r*.92, r*.92, .02, 0x3a2b1e, 1, 0, 6);
  if (big) { const C = V(0, .95, 0), nf = q => q.clone().sub(C).add(V(0, .4, 0)).normalize(), cf = q => Math.min(1.15, Math.max(.42, .5 + (q.y - .5)*.42));
    for (let i = 0; i < 9; i++) { const a = i*2.4 + R(), up = .5 + R()*.75, rr = .35 + R()*.55, d = V(Math.cos(a), 0, Math.sin(a)), cv = new THREE.CatmullRomCurve3([V(0, h*.85, 0), d.clone().multiplyScalar(rr*.35).setY(h + up*.75), d.clone().multiplyScalar(rr*.75).setY(h + up), d.clone().multiplyScalar(rr).setY(h + up*.72 - .1)]);
      limb(k, [cv.getPoint(0), cv.getPoint(.35), cv.getPoint(.7)], .024, .01, [0x5a4632, .95, 0], 3);
      for (const t of [.3, .52, .74, .96]) { const o = cv.getPoint(t), n = d.clone().multiplyScalar(.7).add(V((R()-.5), .7, (R()-.5))).normalize(), rt = V(n.z, 0, -n.x).normalize(), u2 = n.clone().cross(rt), s = .27 - t*.09 + R()*.05, q = R()*6; const x = rt.clone().multiplyScalar(Math.cos(q)*s).addScaledVector(u2, Math.sin(q)*s), y = u2.clone().multiplyScalar(Math.cos(q)*s).addScaledVector(rt, -Math.sin(q)*s); L.card('boug', o, x, y, nf, cf); } } }
  else for (let i = 0; i < 4; i++) { const a = i*.785 + R()*.3, rt = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.26); L.card(seed % 2 ? 'fern' : 'broad', V(0, h*.85 + .42, 0), rt, V(0, .44, 0), q => V(q.x*1.6, .8, q.z*1.6).normalize(), q => .55 + (q.y - h)*.7); }
  return { wood: k.geo(), leaf: L.geo() };
}
