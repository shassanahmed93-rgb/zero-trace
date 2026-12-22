// Rain streaks and splash rings: one instanced draw each, animated in the vertex shader, wrapped around the camera.
import * as THREE from 'three';
import { U } from './shared.js';
import { rng, BLOCK, OUT, ALLEY, CURB_H } from '../layout.js';
export function buildRain(ctx) {
  const mk = (n, vs, fs, name, order, seed) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(n * 4), r = rng(seed); for (let i = 0; i < a.length; i++) a[i] = r();
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs }));
    m.frustumCulled = false; m.name = name; m.renderOrder = order; m.matrixAutoUpdate = false; ctx.scene.add(m); return m;
  };
  const N = 2600, S = 260;
  const drops = mk(N, `attribute vec4 aS; varying vec2 v; varying vec3 c; uniform float uTime; uniform vec3 uHorA, uHorS, uFogA;
    void main(){ v = position.xy; vec3 B = vec3(26.,15.,26.); float sp = 8.5+aS.w*2.5; vec3 vel = vec3(.9,-sp,.5);
     vec3 fw = -vec3(viewMatrix[0].z, 0., viewMatrix[2].z)*8., ce = cameraPosition + fw;
     vec3 p = mod(aS.xyz*B + vel*uTime - ce + B*.5, B) - B*.5 + ce;
     vec3 tc = p - cameraPosition; float D = length(tc); vec3 dir = normalize(vel), sd = normalize(cross(dir, tc));
     p += dir*position.y*(.17+.13*aS.w) + sd*position.x*(.0022 + D*.00055);
     vec3 e = abs(p-ce)/(B*.5); float edge = smoothstep(1., .75, max(e.x, max(e.y, e.z)));
     float sun = pow(max(dot(normalize(tc), vec3(-.97,.2,.12)), 0.), 6.);
     c = mix(uHorA*1.15 + vec3(.05,.055,.07), uHorS*1.1, sun); v.x = position.x; v.y = position.y;
     float al = edge*smoothstep(.8, 2.5, D)*step(.02, p.y); c *= 1.; vA = al*(.20+.25*sun);
     gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`.replace('varying vec3 c;', 'varying vec3 c; varying float vA;'),
    `varying vec2 v; varying vec3 c; varying float vA; void main(){ gl_FragColor = vec4(c, vA*(1.-abs(v.y))*(1.-v.x*v.x));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, 'rain', 21, 11);
  const rings = mk(S, `attribute vec4 aS; varying vec2 v; varying float vA, vP; uniform float uTime;
    float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
    float gy(vec2 p){ vec2 a = abs(p); if (a.x < ${BLOCK.x}. && a.y < ${BLOCK.z}.) return a.x < ${ALLEY.x}. ? 0. : ${CURB_H}; if ((a.x > ${OUT.x}. && (a.y > ${OUT.z}. || a.y < ${BLOCK.z}.)) || (a.y > ${OUT.z}. && a.x < ${BLOCK.x}.)) return ${CURB_H}; return 0.; }
    void main(){ v = position.xy; float T = uTime*(1.9+aS.w) + aS.z*7., gen = floor(T); vP = fract(T);
     vec2 fw = -vec2(viewMatrix[0].z, viewMatrix[2].z)*8., ce = cameraPosition.xz + fw, s = vec2(h1(vec2(aS.x*91., gen)), h1(vec2(aS.y*57., gen+31.)));
     vec2 p = (s-.5)*22. + floor(ce/2.)*2.;
     float r = .015 + .065*sqrt(vP)*(.6+aS.w*.7), D = distance(cameraPosition, vec3(p.x, 0., p.y));
     vA = (1.-vP)*(1.-vP)*smoothstep(16., 7., D);
     gl_Position = projectionMatrix*viewMatrix*vec4(p.x + position.x*r, gy(p)+.02, p.y + position.y*r, 1.); }`,
    `varying vec2 v; varying float vA, vP; uniform vec3 uHorA, uHorS; void main(){ float r = length(v); float w = .30-.12*vP;
      float a = smoothstep(1., 1.-w*.5, r)*smoothstep(1.-w, 1.-w*.5, r) + smoothstep(.35,.0,r)*smoothstep(.35,.0,vP);
      gl_FragColor = vec4(uHorA*1.2 + uHorS*.12 + vec3(.07), a*vA*.55);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, 'splashes', 10, 12);
  return { set(amount) { const k = Math.min(1, Math.max(0, amount)); drops.geometry.instanceCount = Math.round(N * k); drops.visible = k > .01; rings.geometry.instanceCount = Math.round(S * Math.min(1, k * 1.6)); rings.visible = k > .01; } };
}
