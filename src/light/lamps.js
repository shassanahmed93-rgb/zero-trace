// Everything that makes ctx.lamps read as lit without real lights:
// one pool map (sampled by the ground shader), one draw of glow sprites, one draw of wet streaks.
import * as THREE from 'three';
import { U, FOGFN, MAPW, MAPH } from './shared.js';
// halo radius, pool power by lamp kind (an entry may override with s and power)
const KIND = { street: [2.1, 1], sign: [.9, .55], neon: [.9, .55], bulb: [.6, .30] };
const powerOf = l => l.power ?? (KIND[l.kind] ?? (l.y > 4.6 ? KIND.street : KIND.sign))[1];
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export function buildLamps(ctx) {
  let n = 0, data = new Float32Array(0), pool = null, glow = null, streak = null;
  const add = (vs, fs, name, order, extra = {}) => {
    const m = new THREE.Mesh(QUAD(), new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: fs, ...extra }));
    m.frustumCulled = false; m.name = name; m.renderOrder = order; m.matrixAutoUpdate = false; ctx.scene.add(m); return m;
  };
  function make() {
    glow = add(`attribute vec4 aP; attribute vec3 aC; varying vec2 v; varying vec3 c; uniform float uNight, uFogD; ${FOGFN}
      void main(){ v = position.xy; vec4 p = viewMatrix*vec4(aP.xyz, 1.); float D = length(p.xyz); float r = max(aP.w*(.62+.38*uNight), D*.0045);
       c = aC*(.15+1.35*min(uNight,1.2))*(1.-.8*hazeAmt(D, uFogD))*smoothstep(.6, 3., D);
       p.xy += position.xy*r; gl_Position = projectionMatrix*p; vec4 q = projectionMatrix*vec4(p.xy, p.z + min(.75, D*.2), 1.); gl_Position.z = q.z/q.w*gl_Position.w; }`,
      `varying vec2 v; varying vec3 c; void main(){ float r = length(v); if (r > 1.) discard; float f = 1.-r; f *= f;
       gl_FragColor = vec4(c*(f*f*.42 + pow(f, 9.)*2.4), 1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       gl_FragColor.rgb *= f; }`, 'glow', 20);
    // mirror image of each light on the wet road, smeared along the view direction
    streak = add(`attribute vec4 aP; attribute vec3 aC; varying vec2 v; varying vec3 c; varying vec2 w; uniform sampler2D uMacro; uniform float uNight, uFogD, uRain; ${FOGFN}
      float bh(vec2 p){ return textureLod(uMacro, p/vec2(${MAPW}.,${MAPH}.)+.5, 0.).a*64.; }
      void main(){ v = position.xy; vec2 d = aP.xz-cameraPosition.xz; float D = length(d), cy = max(cameraPosition.y, .3), t = cy/(cy+aP.y); d /= max(D, .01);
       vec2 r = cameraPosition.xz + d*D*t; float vis = 1.;
       for (int i = 1; i < 8; i++) { float k = float(i)/8.6; vis *= step(bh(cameraPosition.xz + d*D*k), mix(cy, aP.y, k)); }
       vec2 e = aP.xz - r; for (int i = 0; i < 4; i++) { float k = float(i)/4.6; vis *= step(bh(r + e*k), aP.y*k + .3); }
       float a = D*t, near = min(a*.55, 9.), far = min((D-a)*.75, 9.); 
       vec2 s = vec2(-d.y, d.x), p = r + s*position.x*(.22 + a*.022)*(.6+.4*aP.w) + d*(position.y > 0. ? far : -near);
       w = p; c = aC*vis*min(uNight,1.3)*(1.-hazeAmt(D, uFogD))*smoothstep(1.5, 6., D)*smoothstep(95., 55., D)*smoothstep(30., 9., cameraPosition.y);
       gl_Position = dot(c, vec3(1.)) < .004 ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*vec4(p.x, .02, p.y, 1.); }`,
      `varying vec2 v, w; varying vec3 c; uniform sampler2D uMacro, uNoise; uniform float uLvl;
       void main(){ float y = abs(v.y), x = abs(v.x); float wt = texture2D(uMacro, w/vec2(${MAPW}.,${MAPH}.)+.5).g + (texture2D(uNoise, w/17.3).g-.5)*.10;
        float n = texture2D(uNoise, w*.42).b, pud = smoothstep(uLvl-.16, uLvl+.03, wt);
        float a = (1.-y)*(1.-y)*smoothstep(1., .0, x + (n-.5)*.9)*mix(.10, .62, pud)*smoothstep(.30, .62, n + pud*.25);
        gl_FragColor = vec4(c*a, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= sqrt(max(1.-y, 0.))*smoothstep(1.,.6,x); }`, 'streaks', 9, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide });
  }
  return {
    get count() { return n; },
    rebuild() {
      if (!glow) make();
      const L = ctx.lamps; n = L.length; data = new Float32Array(n * 7);
      const P = new Float32Array(n * 4), Co = new Float32Array(n * 3), c = new THREE.Color();
      L.forEach((l, i) => {
        c.set(l.color ?? 0xffc890); const s = l.s ?? l.size ?? (KIND[l.kind] ?? (l.y > 4.6 ? KIND.street : KIND.sign))[0];
        P.set([l.x, l.y, l.z, s], i * 4); Co.set([c.r, c.g, c.b], i * 3); data.set([l.x, l.y, l.z, c.r, c.g, c.b, powerOf(l)], i * 7);
      });
      for (const m of [glow, streak]) { m.geometry.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); m.geometry.setAttribute('aC', new THREE.InstancedBufferAttribute(Co, 3)); m.geometry.instanceCount = n; m.visible = n > 0; }
      // pools: irradiance of a small downlight, summed on the CPU into a half float map (0.55 m per texel, soft anyway)
      const W = 512, H = 440, sx = W / MAPW, sz = H / MAPH, acc = new Float32Array(W * H * 3), half = pool?.image.data ?? new Uint16Array(W * H * 4);
      for (let i = 0; i < n; i++) {
        const l = L[i], h = Math.min(9, Math.max(1.2, l.y)), R = 3 + h * 2.2, R2 = R * R, pw = powerOf(l) * h * h * 4.2;
        const i0 = Math.max(0, Math.floor((l.x - R) * sx + W / 2)), i1 = Math.min(W - 1, Math.ceil((l.x + R) * sx + W / 2)), j0 = Math.max(0, Math.floor((l.z - R) * sz + H / 2)), j1 = Math.min(H - 1, Math.ceil((l.z + R) * sz + H / 2));
        for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
          const dx = (q + .5 - W / 2) / sx - l.x, dz = (j + .5 - H / 2) / sz - l.z, r2 = dx * dx + dz * dz; if (r2 >= R2) continue;
          const d = h * h + r2; let k = Math.min(1, (R2 - r2) / (R2 * .75)); k = k * k * (3 - 2 * k) * pw / (d * Math.sqrt(d)); const o = (j * W + q) * 3;
          acc[o] += Co[i * 3] * k; acc[o + 1] += Co[i * 3 + 1] * k; acc[o + 2] += Co[i * 3 + 2] * k;
        }
      }
      const one = THREE.DataUtils.toHalfFloat(1);
      for (let i = 0, a = 0, o = 0; i < W * H; i++, a += 3, o += 4) { half[o] = acc[a] ? THREE.DataUtils.toHalfFloat(acc[a]) : 0; half[o + 1] = acc[a + 1] ? THREE.DataUtils.toHalfFloat(acc[a + 1]) : 0; half[o + 2] = acc[a + 2] ? THREE.DataUtils.toHalfFloat(acc[a + 2]) : 0; half[o + 3] = one; }
      if (!pool) { pool = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType); pool.magFilter = pool.minFilter = THREE.LinearFilter; }
      pool.needsUpdate = true; U.uPool.value = pool;
    },
    // light arriving at a point (for the one real light that follows the player)
    sample(x, y, z, out) {
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < n * 7; i += 7) { const dx = data[i] - x, dy = data[i + 1] - y, dz = data[i + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d > 150) continue; const k = data[i + 6] * (1 - d / 150) / (1 + d * .22); r += data[i + 3] * k; g += data[i + 4] * k; b += data[i + 5] * k; }
      out.setRGB(r, g, b); return out;
    },
  };
}
