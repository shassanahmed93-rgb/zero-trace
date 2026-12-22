// BUILDINGS: every plot from layout.js, plus a hazy skyline. One opaque material + one alpha tested material.
// Exposes ctx.nightMaterials = [{mat, base}] : light.js may set mat.emissiveIntensity = base * night (0..1.5).
import * as THREE from 'three';
import { Batcher } from './batch.js';
import { PLOTS, rng } from './layout.js';
import { Geo, C } from './buildings/geo.js';
import { makeCityTexture, makeGrime, makeDetail, uvFar, uvF, uvMisc, ROW, X7, M, LIT, FLAT } from './buildings/atlas.js';
import { apartment, oldtown, office } from './buildings/generic.js';
import * as L from './buildings/landmarks.js';

function cityMaterial(renderer, base) {
  const m = new THREE.MeshLambertMaterial({ map: makeCityTexture(renderer), vertexColors: true, emissive: 0xffffff, emissiveIntensity: base }), grime = { value: makeGrime(renderer) };
  m.name = 'city';
  m.onBeforeCompile = s => {
    s.uniforms.uGrime = grime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position,1.)).xyz; vUp = abs(normal.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying float vUp; uniform sampler2D uGrime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float glow = diffuseColor.a, nightK = smoothstep(.75, 1.4, emissive.r); diffuseColor.a = 1.; glow *= mix(mix(1., .12, nightK), 1., smoothstep(.17, .32, glow)); // weak glow = sky mirrored in dark glass, gone at night
        vec3 lamp = diffuseColor.rgb * glow;
        { float u = vWp.x + vWp.z; vec2 a = texture2D(uGrime, vec2(u * .061, vWp.y * .021)).rg, b = texture2D(uGrime, vec2(u * .017 + .37, vWp.y * .029 + vWp.x * .013)).rg;
          float wall = 1. - smoothstep(.3, .7, vUp), d = smoothstep(.46, .78, a.r * .62 + b.g * .5) * .62 + smoothstep(.55, .8, b.g) * .22; d += .34 * smoothstep(2.6, .2, vWp.y) * (.4 + a.g);
          d = clamp(d, 0., .8) * mix(.35, 1., wall) * (1. - glow); diffuseColor.rgb *= mix(vec3(1.), vec3(.36,.32,.28), d); }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= lamp;
        { vec3 hp = vWp - vec3(4.8, 1.8, 0.); // light bounced from the street onto the lower floors, and neon spill around the hideout door
          totalEmissiveRadiance += diffuseColor.rgb * (1. - glow) * nightK * vec3(1., .6, .34) * .11 * smoothstep(9., 1., vWp.y);
          totalEmissiveRadiance += diffuseColor.rgb * (1. - glow) * vec3(.62, .2, 1.) * (.25 + .45 * nightK) * exp(-dot(hp, hp) * .055); }`);
  };
  m.customProgramCacheKey = () => 'zt-city'; return m;
}

function skyline(g) { // far blocks beyond the road ends; seen only through haze
  const r = rng(2024), tint = ['#d8c8b8', '#c8c4c4', '#e0d0b0', '#b8c0c4', '#d0b8a8'];
  const tower = (x, z, w, d, h) => { const c = C(tint[r() * 5 | 0]); const nx = Math.max(1, Math.round(w / 16)), nz = Math.max(1, Math.round(d / 16)), ny = Math.max(1, Math.round(h / 17));
    for (let j = 0; j < ny; j++) { const y0 = h * j / ny, y1 = h * (j + 1) / ny; for (let i = 0; i < nx; i++) { const a = x - w / 2 + w * i / nx, b = a + w / nx; if (z < 60) g.quad([a, y0, z + d / 2], [b, y0, z + d / 2], [b, y1, z + d / 2], [a, y1, z + d / 2], c, uvFar(r() * 4 | 0)); if (z > -60) g.quad([b, y0, z - d / 2], [a, y0, z - d / 2], [a, y1, z - d / 2], [b, y1, z - d / 2], c, uvFar(r() * 4 | 0)); }
      for (let i = 0; i < nz; i++) { const a = z - d / 2 + d * i / nz, b = a + d / nz; if (x < 60) g.quad([x + w / 2, y0, b], [x + w / 2, y0, a], [x + w / 2, y1, a], [x + w / 2, y1, b], c, uvFar(r() * 4 | 0)); if (x > -60) g.quad([x - w / 2, y0, a], [x - w / 2, y0, b], [x - w / 2, y1, b], [x - w / 2, y1, a], c, uvFar(r() * 4 | 0)); } }
    g.quad([x - w / 2, h, z + d / 2], [x + w / 2, h, z + d / 2], [x + w / 2, h, z - d / 2], [x - w / 2, h, z - d / 2], C('#8a8278')); if (r() < .6) g.box(x - 2, x + 2, h, h + 3, z - 2, z + 2, c); if (h > 50) g.box(x - .5, x + .5, h + 3, h + 4, z - .5, z + .5, C('#ff3020', 2), LIT); };
  for (const [x0, x1, z0, z1, n] of [[138, 235, -190, 190, 62], [-235, -138, -190, 190, 62], [-135, 135, 122, 215, 46], [-135, 135, -215, -122, 46]]) {
    const cols = Math.round(Math.sqrt(n * (x1 - x0) / (z1 - z0))), rows = Math.round(n / cols); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const W = (x1 - x0) / cols, Z = (z1 - z0) / rows, far = Math.max(Math.abs(x0 + (i + .5) * W) - 135, Math.abs(z0 + (j + .5) * Z) - 118); tower(x0 + (i + .5) * W + (r() - .5) * W * .25, z0 + (j + .5) * Z + (r() - .5) * Z * .25, W * (.55 + r() * .22), Z * (.55 + r() * .22), 10 + r() * 16 + (far > 28 && r() < .3 ? 14 + r() * 45 : 0) + far * .08); }
  }
}

const SPEC = {
  S1: { paint: '#e3c89a', bal: '#b8694f', trim: '#efe7d6', kind: 'solid' }, S2: { paint: '#bfd2c6', board: 2 }, S3: { paint: '#d9a88e', bal: '#efe2cc', trim: '#b8a898', alleyShops: true }, S5: { paint: '#e9e0cc', bal: '#5f94a4', trim: '#c8bba6', kind: 'solid' }, S6: { paint: '#d6c27e', board: 3 },
  N1: { paint: '#d8b8b0', board: 1 }, N2: { paint: '#b6cbd2', bal: '#e8e2d2' }, N4: { paint: '#dfd2ae', bal: '#7fa088', alleyShops: true }, W1: { paint: '#c9d2b4', bal: '#c07a5a' }, E1: { paint: '#e0b898' }, E2: { paint: '#d4cbbb', bal: '#c9a24a', trim: '#8f7a68' },
  ON1: { paint: '#c4d0c8', board: 3 }, ON2: { paint: '#e4cdb2', bal: '#9c4f48', kind: 'solid' }, OS1: { paint: '#e2d09c', board: 1 }, OS2: { paint: '#b9c6d2', bal: '#e4dac4' }, OE1: { paint: '#dcb7a0', bal: '#6f9890' }, OE2: { paint: '#ddd6c6', board: 3 }, OW1: { paint: '#e6d8b8', bal: '#a8604a' }, OW2: { paint: '#b8ccd0' }, CNW: { paint: '#d8c6a4', bal: '#8a9f7a' }, CSE: { paint: '#d9a99c', board: 1 },
};
const OFF = { N6: { paint: '#d5d0c4', fin: '#8d7058', sign: 15 }, CNE: { paint: '#c8ced2', fin: '#5a666e', glass: true, sign: 28, board: 2 }, CSW: { paint: '#ddd4c4', fin: '#a0522d', sign: 26, board: 1 } };

export function buildBuildings(ctx) {
  const T0 = performance.now(), base = 1.15, city = cityMaterial(ctx.renderer, base), detail = new THREE.MeshLambertMaterial({ map: makeDetail(ctx.renderer), vertexColors: true, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }); detail.name = 'cityDetail';
  if (location.hash.includes('debug')) console.warn('buildings textures ms', performance.now() - T0 | 0);
  const solid = new Batcher('buildings'), fine = new Batcher('buildings-detail'), stats = {};
  for (const p of PLOTS) {
    const B = { g: new Geo(), d: new Geo() };
    if (p.type === 'bank') L.bank(B, p); else if (p.type === 'hospital') L.hospital(B, p); else if (p.type === 'university') L.university(B, p); else if (p.type === 'mosque') L.mosque(B, p); else if (p.type === 'cinema') L.cinema(B, p); else if (p.type === 'dhaba') L.dhaba(B, p); else if (p.type === 'hideout') L.hideout(B, p);
    else if (p.type === 'oldtown') oldtown(B, p); else if (p.type === 'office') office(B, p, OFF[p.id]); else apartment(B, p, SPEC[p.id]);
    stats[p.id] = Math.round(B.g.tris + B.d.tris);
    if (B.g.tris) solid.add(B.g.geometry(), city); if (B.d.tris) fine.add(B.d.geometry(), detail);
    ctx.colliders.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1 });
  }
  ctx.colliders.push({ x0: -7, x1: 7, z0: -58, z1: -57.6 }); // university portico columns
  solid.finish(ctx.scene); fine.finish(ctx.scene, { cast: false, far: 170 });
  const far = new Batcher('skyline'), G = new Geo(); skyline(G); far.add(G.geometry(), city); far.finish(ctx.scene, { cast: false, receive: false }); stats.sky = G.tris;
  (ctx.nightMaterials ||= []).push({ mat: city, base });
  if (location.hash.includes('debug')) console.warn('buildings total ms', performance.now() - T0 | 0);
  return { stats, city, detail, update() {} };
}
