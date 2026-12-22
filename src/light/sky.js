// Sky dome (gradient, streaky clouds, sun, hazy skyline).
import * as THREE from 'three';
import { U, SKY, FOGFN } from './shared.js';
import { buildEnv } from './env.js';
export function buildSky(ctx) {
  const FS = `varying vec3 vD; uniform vec3 uFogA,uFogS; uniform float uNight;
${SKY}${FOGFN}
float hh(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  vec3 d = normalize(vD); vec3 c = skyClouds(d, skyGrad(d));
  float s = dot(d, SUND);
  c += uSunCol*(pow(max(s,0.), 900.)*.45 + pow(max(s,0.), 40.)*.05);
  c += uFlash*vec3(.22,.25,.42)*pow(max(dot(d, uFlashDir),0.), 6.)*smoothstep(.5,.0,d.y);
  c = mix(c, uSunCol*1.5 + vec3(.2,.08,0.), smoothstep(.99955,.99975,s)*smoothstep(-.005,.02,d.y)*step(.03, uSunCol.r-uSunCol.b));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 hz = mix(uFogA, uFogS, hazeAz(d));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, smoothstep(.17, .0, d.y));
  // far city in the haze, two layers
  float az = atan(d.x, d.z);
  for (int i = 0; i < 2; i++) { float k = float(i), w = i == 0 ? 74. : 41., x = az*w + k*31., id = floor(x), h = (.012 + .034*hh(id+k*9.) + .035*step(.88, hh(id*3.1+k)))*(1.+k*.25);
    float m = smoothstep(h+.0012, h-.0012, d.y)*step(-.002, d.y);
    vec3 b = mix(hz, hz*vec3(.40,.38,.46), (.38+k*.27)*smoothstep(-.004, .035, d.y+.012));
    vec2 q = vec2(fract(x)*7., d.y*260.); float l = step(.80, hh(dot(floor(q), vec2(3.7,17.3)) + id*5.1))*step(.25, fract(q.x))*step(.35, fract(q.y));
    b += l*uNight*vec3(.30,.19,.09)*(.35+.4*k);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, b, m*.92); }
}`;
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U }, side: THREE.BackSide, depthWrite: false, fog: false, fragmentShader: FS,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position = vec4(p.xy, p.w*.999999, p.w); }' });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), mat); dome.frustumCulled = false; dome.renderOrder = 8; dome.name = 'sky'; dome.matrixAutoUpdate = false; ctx.scene.add(dome);
  return buildEnv(ctx);
}
