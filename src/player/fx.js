// Cheap effects: ground glow (blob shadow + neon + headlight pool in one draw), beam cone, wheel spray, speed lines, after-images.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundY, rng } from '../layout.js';
import { clamp } from './physics.js';
import { U, trailMaterial } from './material.js';
import { V, M } from './kit.js';
export function groundGlow(scene) {
  const NX = 10, NZ = 22, X0 = 3.4, Z0 = -3.4, Z1 = 14.5, g = new THREE.PlaneGeometry(1, 1, NX, NZ), P = g.attributes.position, L = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const v = P.getY(i) + .5, z = Z0 + (Z1 - Z0) * v ** 1.35; L[i * 2] = P.getX(i) * 2 * X0; L[i * 2 + 1] = z; }
  g.setAttribute('aL', new THREE.BufferAttribute(L, 2)); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const u = { uGhost: U.uGhost, uBar: { value: 0 }, uLean: { value: 0 }, uBrake: U.uBrake, uTime: U.uTime };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec2 aL; varying vec2 p; void main(){ p=aL; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 p; uniform float uGhost,uBar,uLean,uBrake,uTime;
      float sq(float x){ return x*x; }
      void main(){ vec2 b=p; float sh=exp(-sq(abs(b.x+uLean*.35)/.34)-pow(abs(b.y)/.86,4.))*.62*(1.-uGhost*.8);
        float un=exp(-sq(b.x/.62)-sq(b.y/.95)); vec3 c=vec3(.05,1.,.38)*un*(.30+uGhost*.30);
        c+=vec3(1.,.05,.04)*exp(-sq(b.x/.5)-sq((b.y+1.15)/.5))*.07*uBrake;
        float s=sin(-uBar),k=cos(uBar); vec2 q=vec2(b.x*k-(b.y-.6)*-s,(b.y-.6)*k+b.x*-s); float w=max(.12,.32+q.y*.2); float ed=exp(-pow(abs(q.x)/w,2.6));
        float l=smoothstep(.9,3.6,q.y)*exp(-max(q.y-3.4,0.)*.27); float hot=exp(-sq(q.x/(w*.5))-sq((q.y-5.4)/2.6));
        l*=1.-smoothstep(10.5,13.6,b.y); l*=1.-smoothstep(2.6,3.35,abs(b.x));
        c+=mix(vec3(1.,.8,.52),vec3(.2,1.,.5),uGhost)*(ed*l*.36+hot*.10); gl_FragColor=vec4(c*smoothstep(-3.3,-2.2,b.y),sh);   // display-space values: linear tails would show as a flat disc
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'bikeGlow'; mesh.matrixAutoUpdate = false; scene.add(mesh);
  return { mesh, update(r, bar) {
    const s = Math.sin(r.h), c = Math.cos(r.h), a = P.array; for (let i = 0; i < P.count; i++) { const x = L[i * 2], z = L[i * 2 + 1], wx = r.x + c * x + s * z, wz = r.z - s * x + c * z; a[i * 3] = wx; a[i * 3 + 2] = wz; a[i * 3 + 1] = groundY(wx, wz) + .035; }
    P.needsUpdate = true; u.uBar.value = bar; u.uLean.value = r.lean;
  } };
}
export function beam() { // additive cone fixed to the headlight
  const L = 6.5, g = new THREE.CylinderGeometry(.075, 1.25, L, 28, 6, true).rotateX(-Math.PI / 2).translate(0, 0, L / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uGhost: U.uGhost }, vertexShader: `varying float z; varying vec3 n,v; void main(){ z=position.z/${L.toFixed(1)}; vec4 w=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-w.xyz; gl_Position=projectionMatrix*w; }`,
    fragmentShader: `varying float z; varying vec3 n,v; uniform float uGhost; void main(){ float f=pow(abs(dot(normalize(n),normalize(v))),1.6); float a=pow(1.-z,2.)*smoothstep(0.,.03,z)*f*.11; gl_FragColor=vec4(mix(vec3(1.,.82,.56),vec3(.2,1.,.5),uGhost)*a,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'beam'; mesh.renderOrder = 4; return mesh;
}
export function spray(scene, ctx) {
  const N = 150, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3).fill(-50), a = new Float32Array(N * 2), vel = new Float32Array(N * 3), life = new Float32Array(N), dur = new Float32Array(N).fill(1), R = rng(5); let head = 0, acc = 0, live = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.BufferAttribute(a, 2).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 768 }, uGhost: U.uGhost }, vertexShader: `attribute vec2 aS; varying float vA; uniform float uH; void main(){ vA=aS.x; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=aS.y*uH/max(.6,-v.z); }`,
    fragmentShader: `varying float vA; uniform float uGhost; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d)*vA; if(a<.004) discard; gl_FragColor=vec4(mix(vec3(.62,.60,.62),vec3(.15,.9,.45),uGhost*.7),a); }` });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'spray'; scene.add(mesh); mesh.visible = false;
  return { mesh, clear() { life.fill(0); }, update(dt, r) {
    const rain = ctx.quality.rain ?? 1, v = Math.abs(r.v), s = Math.sin(r.h), c = Math.cos(r.h), rate = (clamp((v - 5) / 17, 0, 1) * 95 + r.skid * 90) * (.35 + .65 * rain) * (ctx.quality.level === 0 ? .4 : 1);
    acc = Math.min(acc + rate * dt, 12); live = 0;
    while (acc >= 1) { acc--; const i = head = (head + 1) % N, back = R() < .78, o = back ? -.78 : .5, sd = (R() - .5), f = R(); life[i] = dur[i] = .28 + R() * .38;
      const lat = sd * .14; pos[i * 3] = r.x + s * o + c * lat; pos[i * 3 + 1] = r.y + .06 + R() * .1; pos[i * 3 + 2] = r.z + c * o - s * lat;
      const vf = v * (back ? .42 + f * .3 : .75), vl = sd * (back ? 1.6 : 3.4) - r.skid * r.yaw * 2; vel[i * 3] = s * vf + c * vl; vel[i * 3 + 2] = c * vf - s * vl; vel[i * 3 + 1] = (.7 + R() * 1.7) * (.4 + v / 24); }
    for (let i = 0; i < N; i++) { if (life[i] <= 0) { a[i * 2] = 0; a[i * 2 + 1] = 0; continue; } live++; life[i] -= dt; const k = 1 - Math.max(0, life[i]) / dur[i], dr = Math.exp(-dt * 2.2); vel[i * 3] *= dr; vel[i * 3 + 2] *= dr; vel[i * 3 + 1] -= 6.5 * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] = Math.max(.02, pos[i * 3 + 1] + vel[i * 3 + 1] * dt); pos[i * 3 + 2] += vel[i * 3 + 2] * dt; a[i * 2] = (1 - k) * (1 - k) * .17; a[i * 2 + 1] = .05 + k * .3; }
    mesh.visible = live > 0; if (live) { g.attributes.position.needsUpdate = g.attributes.aS.needsUpdate = true; m.uniforms.uH.value = ctx.renderer.domElement.height * .9; }
  } };
}
export function speedLines(scene) {
  const N = 44, g = new THREE.PlaneGeometry(1, 1), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); const a = new Float32Array(N * 4), R = rng(9); for (let i = 0; i < N; i++) a.set([(i + R()) / N * Math.PI * 2, 2.1 + R() * 2.4, R(), .6 + R() * .8], i * 4);
  ig.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); ig.instanceCount = N;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uA: { value: 0 }, uGhost: U.uGhost }, vertexShader: `attribute vec4 aI; uniform float uTime; varying float vA; varying vec2 q; void main(){ q=position.xy+.5; float z=-24.+fract(aI.z+uTime*1.5*aI.w)*22.; vec2 d=vec2(cos(aI.x),sin(aI.x)); vA=smoothstep(-24.,-16.,z)*(1.-smoothstep(-7.,-2.5,z)); vec2 t=vec2(-d.y,d.x); vec3 p=vec3(d*aI.y+t*position.x*.012,z+position.y*(1.6+aI.w)); gl_Position=projectionMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uA,uGhost; varying float vA; varying vec2 q; void main(){ gl_FragColor=vec4(mix(vec3(.8,.82,.95),vec3(.2,1.,.5),uGhost)*uA*vA*sin(q.y*3.14)*.3,1.); }` });
  const mesh = new THREE.Mesh(ig, m); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false; mesh.name = 'speedLines'; scene.add(mesh);
  return { mesh, set(v) { m.uniforms.uA.value = v; mesh.visible = v > .01; } };
}
export function afterImages(scene, parts) { // parts: [geometry, matrix]
  const g = mergeGeometries(parts.map(([geo, m]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); q.setIndex(geo.index); if (m) q.applyMatrix4(m); return q; }));
  const N = 5, mesh = new THREE.InstancedMesh(g, trailMaterial(), N), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage), age = new Float32Array(N).fill(9); g.setAttribute('aA', al);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; mesh.name = 'afterImages'; scene.add(mesh); let next = 0, i = 0;
  return { mesh, tris: g.index.count / 3, clear() { age.fill(9); mesh.visible = false; }, update(dt, matrix, on, vx, vz) {
    next -= dt; if (on && next <= 0) { next = .1; i = (i + 1) % N; mesh.setMatrixAt(i, matrix); mesh.instanceMatrix.needsUpdate = true; age[i] = 0; }
    let any = false; for (let k = 0; k < N; k++) { age[k] += dt; const v = Math.max(0, 1 - age[k] / .5); if (v > 0) { mesh.instanceMatrix.array[k * 16 + 12] += vx * dt * .8; mesh.instanceMatrix.array[k * 16 + 14] += vz * dt * .8; mesh.instanceMatrix.needsUpdate = true; } al.array[k] = v * v; if (v > 0) any = true; } al.needsUpdate = true; mesh.visible = any;
  } };
}
