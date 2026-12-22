// Prefiltered environment cube, computed on the CPU from the sky colours (about 10 ms). three's PMREMGenerator would add
// two slow shader programs and some 40 passes at start-up for a sky this smooth. Layout matches PMREM: roughness = 1 - sqrt(1 - lod/4).
import * as THREE from 'three';
import { U, SUN } from './shared.js';
const SIZES = [64, 32, 16, 8, 4], S = 16;
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function dir(f, i, j, n, o) {                              // GL cube face convention
  const s = (i + .5) / n * 2 - 1, t = (j + .5) / n * 2 - 1; let x, y, z;
  if (f === 0) { x = 1; y = -t; z = -s; } else if (f === 1) { x = -1; y = -t; z = s; } else if (f === 2) { x = s; y = 1; z = t; } else if (f === 3) { x = s; y = -1; z = -t; } else if (f === 4) { x = s; y = -t; z = 1; } else { x = -s; y = -t; z = -1; }
  const l = 1 / Math.hypot(x, y, z); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = l * l * l; return o;
}
const hl = Math.hypot(SUN.x, SUN.z), sx = SUN.x / hl, sz = SUN.z / hl, N = 3;
export function buildEnv(ctx) {
  const { renderer, scene } = ctx, d = [0, 0, 0, 0], c = [0, 0, 0];
  const top = U.uTop.value, mid = U.uMid.value, hA = U.uHorA.value, hS = U.uHorS.value, lit = U.uLit.value, dark = U.uDark.value, sun = U.uSunCol.value;
  const K = ['r', 'g', 'b'];
  function sky(x, y, z) {                                   // same shape as skyGrad / skyClouds in shared.js, clouds as soft streaks
    const h = Math.max(y, 0), q = Math.hypot(x, z) + 1e-5, a = ((x * sx + z * sz) / q * .5 + .5) ** 3, s = Math.max(x * SUN.x + y * SUN.y + z * SUN.z, 0);
    const k1 = sm(0, .30, h), k2 = sm(.10, .78, h), p = 1 / (h + .14), st = .5 + .5 * Math.sin((x * .34 + z * .94) * p * 2.1 + Math.sin(x * p * .7) * 1.3);
    const cov = (.18 + .55 * st) * sm(.02, .20, y), l = (1 - st * .6) * (.18 + .82 * s * s * Math.sqrt(s)), g = sm(-.04, .02, y), glow = s ** 40 * .05 + s ** 300 * .25;
    for (let i = 0; i < 3; i++) { const n = K[i]; let v = hA[n] + (hS[n] - hA[n]) * a; const m = mid[n] + (hS[n] * .8 - mid[n]) * a * .35; v += (m - v) * k1; v += (top[n] - v) * k2; v += (dark[n] + (lit[n] - dark[n]) * l - v) * cov; v += sun[n] * glow; const gr = hA[n] * .35 + .012; c[i] = Math.min(6, gr + (v - gr) * g); }
  }
  const rt = new THREE.WebGLCubeRenderTarget(SIZES[0], { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false });
  for (const s of SIZES) rt.texture.mipmaps.push({ width: s, height: s });
  rt.texture.name = 'sky-env'; rt.texture.isPMREMTexture = true;
  const src = new Float32Array(S * S * 6 * 7), buf = SIZES.map(n => new Float32Array(n * n * 4)); let ready = false;
  return { bakeEnv() {
    const gl = renderer.getContext(); if (!ready) { renderer.initRenderTarget(rt); scene.environment = rt.texture; ready = true; }
    let o = 0; for (let f = 0; f < 6; f++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, o += 7) { dir(f, i, j, S, d); sky(d[0], d[1], d[2]); src[o] = d[0]; src[o + 1] = d[1]; src[o + 2] = d[2]; src[o + 3] = c[0] * d[3]; src[o + 4] = c[1] * d[3]; src[o + 5] = c[2] * d[3]; src[o + 6] = d[3]; }
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_CUBE_MAP, renderer.properties.get(rt.texture).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    SIZES.forEach((n, lod) => {
      const B = buf[lod], ro = 1 - Math.sqrt(1 - lod / (SIZES.length - 1)), a2 = Math.max(ro, .05) ** 4;
      for (let f = 0; f < 6; f++) {
        for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
          dir(f, i, j, n, d); B[k + 3] = 1;
          if (lod < 2) { sky(d[0], d[1], d[2]); B[k] = c[0]; B[k + 1] = c[1]; B[k + 2] = c[2]; continue; }
          let r = 0, g = 0, b = 0, w = 0; const x = d[0], y = d[1], z = d[2];
          for (let q = 0; q < src.length; q += 7) {         // GGX with V = N: weight D(h) * n.l
            const nl = src[q] * x + src[q + 1] * y + src[q + 2] * z; if (nl <= 0) continue;
            const t = (nl + 1) * .5 * (a2 - 1) + 1, e = nl / (t * t); r += src[q + 3] * e; g += src[q + 4] * e; b += src[q + 5] * e; w += src[q + 6] * e;
          }
          B[k] = r / w; B[k + 1] = g / w; B[k + 2] = b / w;
        }
        gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, lod, 0, 0, n, n, gl.RGBA, gl.FLOAT, B);
      }
    });
    renderer.state.unbindTexture();
  } };
}
