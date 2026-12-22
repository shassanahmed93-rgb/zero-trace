// Road, alley, sidewalks, curbs, courtyards, painted markings. Owner: light/weather agent.
// Two world-textured meshes (road level, walk level) + one decal mesh. Markings are computed in the road shader, so they cannot z-fight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK, OUT, CURB_H, ALLEY } from './layout.js';
import { U, SKY, MAPW, MAPH } from './light/shared.js';
import { installBlob } from './light/blob.js';
import { prepareBake, decalAtlas } from './light/bake.js';

const FRAG_PARS = `
varying vec3 vW; varying vec2 vG;
uniform sampler2D uMacro, uDet, uPool, uDecal; uniform float uNight, uLvl, uTime, uRain, uIsDecal; uniform vec3 uFacade;
${SKY}
vec3 gN, gRef; float gRough, gPud, gAO; vec3 gPool;
float band(float x, float a, float b){ float w = max(fwidth(x), 1e-4); return clamp((x-a)/w+.5,0.,1.) - clamp((x-b)/w+.5,0.,1.); }
float hs(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
float bh(vec2 p){ return textureLod(uMacro, p/vec2(${MAPW}.,${MAPH}.)+.5, 0.).a*64.; }
// Reflected street wall at horizontal distance t along R: building silhouettes, lit windows and shop fronts.
vec4 wall(vec3 R, float t, vec2 inw, float along, float rough){
  float y = R.y*t, H = bh(vW.xz + R.xz*t + inw);
  float soft = .4 + rough*t*.55, m = smoothstep(-soft, soft, H - y)*step(.5, H);
  float ph = hs(floor(vec2(along/9., inw.x+inw.y)));
  vec3 c = uFacade*(.55 + .9*ph);
  vec2 w = vec2(along/2.7, y/3.3), id = floor(w), q = abs(fract(w)-.5);
  float e = .08 + rough*1.2, win = smoothstep(.34+e, .34-e, q.x)*smoothstep(.30+e, .30-e, q.y), r = hs(id+17.);
  c += uNight*win*step(.60, r)*mix(vec3(1.,.55,.20), vec3(.45,.75,.9), step(.9, r))*(.35+r*.5)*step(3.3, y);
  float sid = floor(along/5.2), sr = hs(vec2(sid, inw.x*3.+inw.y+5.));
  vec3 neon = .5+.5*cos(6.283*(sr*1.7+vec3(0.,.33,.62)));
  float sw = .5-abs(fract(along/5.2)-.5);
  c += uNight*smoothstep(3.9+soft, 2.9-soft*.4, y)*step(.42, sr)*mix(vec3(1.,.70,.42), neon, .38*step(.72, sr))*.62*smoothstep(.06-e*.3, .12+e, sw)*(.55+.45*hs(vec2(floor(along/1.3), sid)));
  return vec4(c, m);
}
vec3 street(vec3 R, float rough){
  R.y = max(R.y, .015); R = normalize(R);
  vec3 c = skyGrad(R); if (rough < .3) c = skyClouds(R, c);
  vec2 P = vW.xz, A = abs(P); float tz = 999., tx = 999.; vec2 wp;
  // wall planes facing the open space we stand in
  wp.y = R.z > 0. ? (P.y > 37. ? 58. : (P.y < -57. ? -57. : -36.)) : (P.y < -37. ? -58. : (P.y > 57. ? 57. : 36.));
  wp.x = R.x > 0. ? (P.x > 57. ? 78. : -56.) : (P.x < -57. ? -78. : 56.);
  if (A.x < 5.2 && A.y < 36.) { wp.x = sign(R.x)*5.; }
  tz = (wp.y - P.y)/(abs(R.z) < 1e-3 ? 1e-3 : R.z); tx = (wp.x - P.x)/(abs(R.x) < 1e-3 ? 1e-3 : R.x);
  vec4 a = tz > 0. ? wall(R, tz, vec2(0., sign(R.z)*1.2), P.x + R.x*tz, rough) : vec4(0.);
  vec4 b = tx > 0. ? wall(R, tx, vec2(sign(R.x)*1.2, 0.), P.y + R.z*tx, rough) : vec4(0.);
  if (tz < tx) { vec4 s = a; a = b; b = s; }           // a = far, b = near
  a.rgb = mix(a.rgb, c, .75*smoothstep(30., 170., max(tz, tx)));
  c = mix(c, a.rgb, a.a); return mix(c, b.rgb, b.a);
}`;

const ROAD = `
  vec2 P = vW.xz, A = abs(P); float dist = length(vViewPosition);
  vec4 M = texture2D(uMacro, P/vec2(${MAPW}.,${MAPH}.)+.5), N = texture2D(uNoise, P/17.3), N2 = texture2D(uNoise, P.yx/4.7+.31);
  vec4 D = texture2D(uDet, P/1.7), E = texture2D(uDet, mat2(.8,.6,-.6,.8)*P/4.9);
  float al = (1.-step(5.2, A.x))*(1.-smoothstep(40.2, 40.6, A.y)), tone = D.r*.62 + E.r*.38; vec2 gx = dFdx(vG), gy = dFdy(vG);
  vec3 col = vec3(.098,.095,.098)*(tone*1.5+.2)*M.r*2.;
  float crack = N.r*smoothstep(.47,.58,M.b)*(1.-.6*al);
  float water = M.g + (N.g-.5)*.10 + (N2.g-.5)*.035 + (D.a-.35)*.035 + crack*.02, paint = 0.; vec3 pc = vec3(.60,.59,.55);
  if (al > 0.) {
    vec3 k = vec3(.235,.222,.200)*(tone*.55+.62)*(M.r*2.)*(.72+N.g*.56);
    float jx = fract(P.y/3.2), jd = min(jx, 1.-jx)*3.2, j = max(1.-smoothstep(.012,.03, jd), 1.-smoothstep(.012,.03, abs(P.x-1.1)));
    float dr = abs(P.x+3.2), slab = fract(P.y/.62), sd = min(slab,1.-slab)*.62;
    float gap = band(dr,.29,.33) + band(dr,-.1,.29)*max(1.-smoothstep(.008,.022,sd), band(abs(sd-.31),-.01,.055)*band(dr,-.02,.022));
    k *= 1.-.68*max(j, clamp(gap,0.,1.)); k = mix(k, k*vec3(.55,.62,.48), smoothstep(1.2,.25,dr)*.55*N.b*1.6);
    water += clamp(gap,0.,1.)*.05 - .01; col = mix(col, k, al);
  } else {
    bool onX = A.y > 40. && A.y < 54., onZ = A.x > 60. && A.x < 74.;
    float v = onX ? A.y-47. : A.x-67., u = onX ? A.x : A.y, su = onX ? P.x : P.y, dir = sign(P.x*P.y);
    vec4 k = onX ? vec4(54.6, 56.2, 74.9, 79.4) : vec4(34.6, 36.2, 54.9, 59.4);   // line end, inner zebra, outer zebra, line restart
    if (onX != onZ) {
      float av = abs(v), arm = 1. - band(u, k.x, k.w);
      float cen = band(abs(av-.14), -1., .055), lane = band(abs(av-3.5), -1., .06)*band(fract(su/9.)*9., 0., 3.2), edge = band(abs(av-6.45), -1., .055);
      paint = max(lane, edge*.85)*arm; float yl = cen*arm; pc = mix(pc, vec3(.62,.36,.045), yl); paint = max(paint, yl);
      float zb = band(u, k.y, k.y+3.) + band(u, k.z, k.z+3.);
      paint = max(paint, zb*band(fract(v/1.08+.27)*1.08, 0., .54)*step(av, 6.3));
      float side = u < 60. && onX || u < 40. && onZ ? 1. : -1.; float lf = onX ? -dir*side : dir*side;       // left half of the approach
      paint = max(paint, band(u, side > 0. ? k.x+.1 : k.w-.5, side > 0. ? k.x+.55 : k.w-.05)*band(v*lf, .25, 6.35));
    }
    float wear = N2.b*.62 + D.r*.30 + M.b*.32 - (M.r-.5)*.42;
    paint *= mix(1.-smoothstep(.60,.80,wear), .62, smoothstep(25.,70.,dist)*.6)*(1.-crack*.8);
  }
  float solid = 0.;
  if (uIsDecal > .5) {
    vec4 dc = textureGrad(uDecal, vG, gx, gy); if (dc.a < .02) discard;
    diffuseColor.a = dc.a; float iron = dc.g;
    paint = dc.r*(1.-smoothstep(.50,.80, N2.b*.66 + D.r*.4)); diffuseColor.a = max(paint*.92*dc.a, dc.a*step(dc.r, .3)*(dc.b > .1 ? .75 : 1.));
    col = mix(col*(1.-.45*dc.b), vec3(.085,.072,.062)*(.35+iron*1.2)*(.6+N2.b*.8), step(dc.r,.3)*step(dc.b,.1)); solid = step(dc.r,.3)*step(dc.b,.1);
  }
  col = mix(col, pc*(.70+tone*.45), paint*.86);
  col *= 1.-.62*crack;
  float nS = mix(1., .10, smoothstep(3., 26., dist));
  vec2 nn = ((D.gb-.5)*1.1 + (E.gb-.5)*.6)*nS; gRough = .64 - .08*paint; water -= solid*.12;
`;
const WALK = `
  vec2 P = vW.xz, A = abs(P); float dist = length(vViewPosition);
  vec4 M = texture2D(uMacro, P/vec2(${MAPW}.,${MAPH}.)+.5), N = texture2D(uNoise, P/17.3), N2 = texture2D(uNoise, P.yx/4.7+.31);
  vec2 q = vec2(A.x < 60. ? 60.-A.x : A.x-74., A.y < 40. ? 40.-A.y : A.y-54.); float d = min(q.x, q.y);
  float water = M.g + (N.g-.5)*.10 + (N2.g-.5)*.05, crack = 0., nS = mix(1., .2, smoothstep(8., 45., dist)); vec3 col; vec2 nn; 
  bool side = vG.y > .001;
  if (side) {                                            // curb stone: vG.x = metres along, vG.y = 1 painted, 2 bare
    float s = vG.x, j = fract(s/.9)*.9; vec4 D = texture2D(uDet, vec2(s, vW.y*3.+P.x*.7)/2.4*vec2(.13,.5));
    float jn = 1.-smoothstep(.006,.018, min(j,.9-j)); 
    col = vec3(.27,.255,.23)*(.62+N2.g*.75);
    float w1 = band(fract(s/1.8)*1.8, .9, 1.8), chip = smoothstep(.60,.70, N2.b*.75 + N.b*.35 + (1.-smoothstep(.03,.13,vW.y))*.10);
    col = mix(col, mix(vec3(.60,.38,.035), vec3(.018,.018,.020), w1)*(.65+N2.g*.6), step(vG.y,1.5)*(1.-chip)*.93);
    col *= (1.-.6*jn)*mix(.42, 1., smoothstep(-.02,.11,vW.y)); nn = vec2(0.); water = .1; gRough = .52;
  } else if (d < 4. && A.x > 5. && max(A.x-130., A.y-110.) < 0.) {
    vec4 D = texture2D(uDet, P/2.4);
    float bandr = max(band(d,.62,.98), band(d,3.1,3.46)), z = hs(floor(P/vec2(2.4,2.4)));
    vec3 grey = vec3(.300,.280,.248), red = vec3(.285,.125,.085);
    float patch_ = smoothstep(.565,.60, M.b + (N.g-.5)*.12);            // broken stretch, filled with rough concrete
    col = mix(grey*(.93+.14*z), red, bandr*.88)*(D.r*1.72+.08); nn = (D.gb-.5)*1.5*nS;
    vec3 conc = vec3(.215,.20,.178)*(.55+N2.g*.85); col = mix(col, conc, patch_); nn *= 1.-patch_*.85; crack = N.r*patch_; water += patch_*.02 - (D.a-.4)*.03*(1.-patch_);
    col *= M.r*1.9; float spit = smoothstep(.735,.77, N2.b)*smoothstep(.55,.6,N.b); col = mix(col, vec3(.15,.03,.02), spit*.6);
    gRough = .74;
  } else {                                               // courtyards, plot ground, land beyond the block
    float e = smoothstep(.44,.56, M.b + (N2.g-.5)*.35);
    vec3 conc = vec3(.30,.28,.25)*(.45+N2.g*.95), dirt = vec3(.25,.185,.125)*(.45+N2.b*1.05);
    float jj = min(abs(fract(P.x/3.6)-.5), abs(fract(P.y/3.6)-.5))*3.6; conc *= 1.-.55*(1.-smoothstep(.015,.035,jj));
    col = mix(conc, dirt, e)*(M.r*1.9); crack = N.r*(1.-e)*.8; vec4 N3 = texture2D(uNoise, P/1.37); col *= .70+N3.b*.62; nn = (N3.gb-.5)*.55*nS*(.35+e); gRough = .85; water += .05*e;
    float far = max(A.x-130., A.y-110.); if (far > 0.) { vec2 c = floor(P/19.); col = mix(vec3(.12,.105,.095), vec3(.20,.17,.145), hs(c))*(.7+.6*hs(floor(P/6.3)))*mix(.72, 1., smoothstep(.03, .10, min(fract(P.x/19.), fract(P.y/19.)))); water = 0.; }
  }
  col *= 1.-.6*crack;
`;
const FINISH = `
  gPud = smoothstep(uLvl, uLvl+.030, water); float damp = smoothstep(uLvl-.20, uLvl-.01, water);
  col *= mix(1., .62, damp); col = mix(col, col*.42, gPud);
  gRough = mix(gRough, gRough*.66, damp); gRough = mix(gRough, .045, gPud);
  nn = mix(nn*(1.-.35*damp), (N2.gb-.5)*.020*(1.+uRain), gPud);
  vec3 gn = normalize(vNormal*mat3(viewMatrix)); gN = normalize(gn + vec3(nn.x, 0., nn.y)*step(.9, gn.y));
  gAO = clamp(.35 + M.r*1.25, 0., 1.);
  gPool = texture2D(uPool, P/vec2(${MAPW}.,${MAPH}.)+.5).rgb; gPool *= uNight;
  diffuseColor.rgb = col;
`;
function groundMat(body, det, atlas, key, decal = 0) {      // road and decals share one program
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...(decal ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } : { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }) });
  m.customProgramCacheKey = () => 'zt-ground-' + key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uDet: det, uDecal: { value: atlas }, uIsDecal: { value: decal } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vG;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix*vec4(transformed,1.)).xyz; vG = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + FRAG_PARS)
      .replace('#include <map_fragment>', body + FINISH)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <lights_fragment_maps>', `
        #if defined(USE_ENVMAP)
         irradiance += getIBLIrradiance(nonPerturbedNormal)*gAO;
        #endif
        irradiance += gPool*3.14159;
        { vec3 V = normalize(vW - cameraPosition), R = reflect(V, gN); radiance += street(R, gRough)*mix(gAO, 1., gPud); }`);
  };
  return m;
}

// ---- geometry
function outline(x0, x1, z0, z1, r, o, seg = 7) {          // rounded rect, counter-clockwise from above, inset by o. r = [x0z0, x1z0, x1z1, x0z1]
  const pts = [], cs = [[x0, z0, 1, 1, Math.PI], [x1, z0, -1, 1, Math.PI * 1.5], [x1, z1, -1, -1, 0], [x0, z1, 1, -1, Math.PI * .5]];
  cs.forEach(([cx, cz, sx, sz, a0], i) => {
    const R = r[i]; if (R <= 0) { pts.push([cx + sx * o, cz + sz * o]); return; }
    const ox = cx + sx * R, oz = cz + sz * R, q = R - o;
    for (let k = 0; k <= seg; k++) { const a = a0 + k / seg * Math.PI / 2; pts.push([ox + Math.cos(a) * q, oz + Math.sin(a) * q]); }
  });
  return pts;
}
class Soup {
  p = []; n = []; u = [];
  tri(a, b, c, na, nb, nc, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); this.u.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, na, nb, ua, ub, uc, ud) { this.tri(a, b, c, na, na, nb, ua, ub, uc); this.tri(a, c, d, na, nb, nb, ua, uc, ud); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; }
}
export function buildGround(ctx) {
  installBlob(ctx);
  const bake = prepareBake(ctx.renderer), dA = { value: null }, dP = { value: null };
  // called by light.js once the buildings are done: by then the driver has compiled the program in the background
  ctx.bakeGroundMaps = () => { const old = ctx.renderer.getRenderTarget(), t = bake(); ctx.renderer.setRenderTarget(old); U.uNoise.value = t.noise; U.uMacro.value = t.macro; dA.value = t.asph; dP.value = t.pave; ctx.bakeGroundMaps = null; };
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; U.uPool.value = black;
  const atlas = decalAtlas();
  const road = groundMat(ROAD, dA, atlas, 'road'), walk = groundMat(WALK, dP, atlas, 'walk'), decal = groundMat(ROAD, dA, atlas, 'road', 1);
  const s = new Soup(), up = [0, 1, 0];
  // painted(mx, mz): whether the curb segment with that midpoint gets yellow/black paint
  const slab = (x0, x1, z0, z1, r) => {
    const prof = [[0, -.03], [0, CURB_H - .035], [.035, CURB_H], [.24, CURB_H]].map(([o, y]) => ({ y, pts: outline(x0, x1, z0, z1, r, o) }));
    const n = prof[0].pts.length; let len = 0;
    const nor = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = prof[0].pts[i], b = prof[0].pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mx = Math.abs(a[0] + b[0]) / 2, mz = Math.abs(a[1] + b[1]) / 2;
      const kind = mx > 105 || mz > 90 ? 0 : (mx < ALLEY.x + 1.3 && mz < 38 ? 2 : 1);
      if (kind) {
        const e = nor(a, b), nn = [[e[0], 0, e[1]], [e[0] * .7, .7, e[1] * .7], up, up];
        const u0 = [len, kind], u1 = [len + l, kind];
        for (let k = 0; k < 3; k++) { const A = prof[k], B = prof[k + 1], P = (q, i) => [q.pts[i][0], q.y, q.pts[i][1]];
          s.quad(P(A, i), P(B, i), P(B, j), P(A, j), nn[k], k === 2 ? up : nn[k], u0, u0, u1, u1); }
      }
      len += l;
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = prof[3].pts;
    for (let i = 0; i < n; i++) { const a = t[i], b = t[(i + 1) % n]; s.tri([cx, CURB_H, cz], [b[0], CURB_H, b[1]], [a[0], CURB_H, a[1]], up, up, up, [0, 0], [0, 0], [0, 0]); }
  };
  const R = 2.8, r = 1.3, { x: bx, z: bz } = BLOCK, { x: ox, z: oz } = OUT;
  slab(-bx, -ALLEY.x, -bz, bz, [R, r, r, R]); slab(ALLEY.x, bx, -bz, bz, [r, R, R, r]);
  slab(-bx, bx, oz, 110, [R, R, 0, 0]); slab(-bx, bx, -110, -oz, [0, 0, R, R]);
  slab(ox, 130, -bz, bz, [R, 0, 0, R]); slab(-130, -ox, -bz, bz, [0, R, R, 0]);
  slab(ox, 130, oz, 110, [R, 0, 0, 0]); slab(-130, -ox, oz, 110, [0, R, 0, 0]);
  slab(ox, 130, -110, -oz, [0, 0, 0, R]); slab(-130, -ox, -110, -oz, [0, 0, R, 0]);
  // land beyond, down to the haze
  const F = 560, y = -.05;
  for (const [a, b, c, d] of [[-F, F, 110, F], [-F, F, -F, -110], [130, F, -110, 110], [-F, -130, -110, 110]])
    s.quad([a, y, c], [a, y, d], [b, y, d], [b, y, c], up, up, [0, 0], [0, 0], [0, 0], [0, 0]);
  const add = (g, m, name, order) => { const o = new THREE.Mesh(g, m); o.name = 'ground:' + name; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.renderOrder = order; ctx.scene.add(o); return o; };
  add(s.geo(), walk, 'walk', 5);                           // after buildings, so hidden ground is never shaded
  add(new THREE.PlaneGeometry(260, 220).rotateX(-Math.PI / 2), road, 'road', 6);
  // decals: [atlas cell, x, z, width, length, heading]
  const D = [], W = Math.PI / 2, dec = (c, x, z, w, l, h) => {
    const g = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).rotateY(h + Math.PI), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (c % 4 + .01 + uv.getX(i) * .98) / 4, 1 - ((c >> 2) + 1 - .01 - uv.getY(i) * .98) / 2);
    D.push(g.translate(x, .012, z));
  };
  for (const q of [1, -1]) {                                // q mirrors through the origin: left-hand traffic is point symmetric
    dec(0, q * 48, q * 45.2, 1.5, 3.4, q * W); dec(1, q * 48, q * 41.9, 1.5, 3.4, q * W);
    dec(0, -q * 48, q * 48.8, 1.5, 3.4, -q * W); dec(1, -q * 48, q * 52.1, 1.5, 3.4, -q * W);
    dec(0, q * 68.8, q * 28, 1.5, 3.4, q > 0 ? 0 : Math.PI); dec(0, q * 65.2, -q * 28, 1.5, 3.4, q > 0 ? Math.PI : 0);
    dec(2, q * 24, q * 44.4, 3.4, 3.4, q * W); dec(5, q * 30, q * 44.4, 2.6, 3.4, q * W);
    dec(2, q * 68.9, -q * 20, 3.4, 3.4, q > 0 ? 0 : Math.PI); dec(5, q * 68.9, -q * 14, 2.6, 3.4, q > 0 ? 0 : Math.PI);
  }
  for (const [x, z] of [[-29, 45.6], [13, 48.9], [36, 43], [-14, -45.4], [27, -48.6], [-46, -50], [64.8, -20], [68.6, 14], [-68.4, 22], [-65, -9], [67, 47.6], [-66, -46], [1.4, 22], [1.6, -17]]) dec(3, x, z, .86, .86, x);
  for (const x of [-50, -32, -14, 18, 34, 50]) for (const z of [40.32, 53.68, -40.32, -53.68]) dec(4, x, z, .8, .5, 0);
  for (const z of [-28, -8, 12, 30]) for (const x of [60.32, 73.68, -60.32, -73.68]) dec(4, x, z, .8, .5, W);
  for (const [x, z, k] of [[-20, 43, 2], [6, 51, 1.6], [41, 45, 1.8], [-37, -44, 2], [16, -51, 1.7], [64, 6, 2], [70, -25, 1.6], [-70, 3, 1.8], [-63, 30, 2], [2, 8, 1.5]]) dec(6, x, z, k, k * 1.2, x);
  add(mergeGeometries(D), decal, 'decals', 7);
}
