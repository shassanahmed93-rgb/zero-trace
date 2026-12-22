// Pedestrians: 3 body meshes, instanced; walk, sit and hold poses are done in the vertex shader so 14 people cost 3 draws.
import * as THREE from 'three';
import { groundY } from '../layout.js';
import { Kit, mat4 } from './kit.js';
import { surfShader } from './materials.js';
import { ringPath } from './traffic.js';
import { SIDES, at } from './places.js';
const POSE = `
attribute vec3 aRig; attribute vec4 iAnim;
void rx(inout vec3 p,inout vec3 n,float py,float pz,float a){float c=cos(a),s=sin(a);float y=p.y-py,z=p.z-pz;p.y=py+y*c+z*s;p.z=pz+z*c-y*s;y=n.y;n.y=y*c+n.z*s;n.z=n.z*c-y*s;}
void pose(inout vec3 p,inout vec3 n){float ph=iAnim.x,amp=iAnim.y,sit=iAnim.z,hold=iAnim.w;float y0=p.y;
 float sR=sin(ph),sL=-sR; float side=aRig.y;
 if(aRig.x>.5&&aRig.x<1.5){float s=side>0.?sR:sL,q=side>0.?ph:ph+3.14159;float kn=max(0.,-sin(q-.9))*amp*1.7+sit*1.5;
  rx(p,n,.5,0.,-kn*(1.-smoothstep(.42,.58,y0)));rx(p,n,.93,0.,(s*amp+sit*1.48)*(1.-smoothstep(.84,1.,y0)));}
 else if(aRig.x>2.5){float m=smoothstep(-.12,.12,p.x),w=1.-smoothstep(.55,1.02,y0);float th=mix(sL,sR,m);th=mix(th,abs(th)*sign(p.z+.001),.45)*amp*.62;rx(p,n,.95,0.,th*w+sit*1.4*(1.-smoothstep(.86,1.,y0)));}
 else if(aRig.x>1.5){float s=side>0.?sL:sR;float h=side>0.?hold:hold*.35;rx(p,n,1.13,-.01,(.16+amp*.5+h*1.75+sit*.7)*(1.-smoothstep(1.07,1.2,y0)));rx(p,n,1.4,0.,(s*amp*.85+h*.35+sit*.35)*(1.-smoothstep(1.34,1.46,y0)));}
 p.y+=abs(cos(ph))*amp*.05-amp*.035-sit*.44;p.z+=amp*.06*(p.y-.9);}`;
const TINT = `if(aRig.z>.5)vColor.rgb*=aRig.z<1.5?iA:aRig.z<2.5?iB:iSkin;`;
function pedMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { surfShader(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iA,iB,iSkin;' + POSE).replace('#include <color_vertex>', '#include <color_vertex>\n' + TINT)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pp=position; pose(pp,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=pp;'); };
  m.customProgramCacheKey = () => 'street-ped';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + POSE).replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 nn=vec3(0.,1.,0.); pose(transformed,nn);'); };
  d.customProgramCacheKey = () => 'street-ped-d'; return [m, d];
}
// tint: 0 as is, 1 shirt, 2 trousers/scarf, 3 skin.  rig: 0 body, 1 leg, 2 arm, 3 skirt of the kameez
function body(kind) {
  const geos = [], rig = [], part = (limb, sd, tint, f) => { const k = new Kit(); f(k); const g = k.geo(), n = g.attributes.position.count; geos.push(g); for (let i = 0; i < n; i++) rig.push(limb, sd, tint); };
  const el = (y, a, c, z = 0, x = 0, n = 8) => Array.from({ length: n }, (_, j) => { const t = j/n*6.283; return [x + Math.cos(t)*a, y, z + Math.sin(t)*c]; });
  const C = [0xffffff, .9, 0], C2 = [0xe2e2e2, .9, 0], fem = kind === 'woman', pant = kind === 'shirt', cr = { crease: 1.3 };
  // torso, then the skirt which swings with the legs
  part(0, 0, 1, k => k.loft([el(.96, .172, .125), el(1.08, .162, .118), el(1.24, .19, .13), el(1.36, .205, .128), el(1.43, .175, .105), el(1.475, .08, .07), el(1.49, .055, .055)], () => C, { ...cr, cap1: C }));
  part(pant ? 0 : 3, 0, 1, k => { const h = pant ? [.96, .93, .9, .86] : fem ? [.96, .82, .64, .46] : [.96, .84, .7, .54], w = pant ? [.172, .176, .178, .178] : [.172, .19, .205, .222]; k.loft(h.map((y, i) => el(y, w[i], w[i]*.76)), i => i === 2 ? C2 : C, cr); });
  for (const s of [-1, 1]) {
    const x = s*.092; part(1, s, 2, k => k.loft((pant ? [[.99, .07, .1], [.86, .082, .1], [.54, .068, .075], [.3, .062, .068], [.07, .058, .068]] : [[.99, .07, .1], [.8, .096, .11], [.54, .094, .1], [.3, .082, .088], [.12, .052, .06], [.075, .056, .064]]).map(([y, a, c]) => el(y, a, c, 0, x, 8)), () => C, cr));
    part(1, s, 0, k => { k.ball(x, .04, .045, .047, .045, .125, pant ? 0x2a2320 : 0x3b2a1e, .7, 0, 7, 5);  });
    const ax = s*.222; part(2, s, 1, k => k.loft([el(1.45, .035, .045, 0, s*.18, 7), el(1.41, .058, .062, 0, s*.205, 7), el(1.28, .052, .056, 0, ax, 7), el(1.12, .046, .05, 0, ax + s*.012, 7), el(pant ? 1.08 : .93, .044, .047, 0, ax + s*.02, 7)], () => C, { ...cr, cap0: C }));
    part(2, s, 3, k => { k.loft([el(1.1, .036, .038, 0, ax + s*.014, 6), el(.9, .026, .03, 0, ax + s*.022, 6)], () => C, cr); k.ball(ax + s*.022, .855, .008, .024, .06, .036, ...C, 6, 5); });
  }
  part(0, 0, 3, k => { k.cyl(0, 1.51, .005, .052, .048, .1, ...C, 8); k.ball(0, 1.625, .012, .076, .105, .09, ...C, 9, 7); k.ball(0, 1.57, .035, .052, .05, .058, ...C, 7, 4); k.ball(0, 1.615, .105, .013, .022, .018, ...C, 5, 4); for (const s of [-1, 1]) k.ball(s*.077, 1.62, .005, .012, .025, .016, ...C, 5, 4); });
  part(0, 0, 0, k => { for (const s of [-1, 1]) { k.ball(s*.03, 1.642, .093, .011, .007, .006, 0x120d0b, .3, 0, 5, 3); k.box(s*.031, 1.664, .096, .028, .006, .008, 0x17100c, .9, 0); } if (!fem) { k.ball(0, 1.662, -.012, .083, .085, .092, 0x15100e, .85, 0, 8, 5); k.ball(0, 1.555, .042, .054, .043, .057, 0x18120f, .95, 0, 7, 4); } else k.ball(0, 1.585, .092, .02, .006, .008, 0x8a3a35, .6, 0, 6, 3); if (kind === 'man') { k.cyl(0, 1.735, -.008, .084, .076, .062, 0xe6dfcd, .9, 0, 10); } });
  if (fem) part(0, 0, 2, k => { const R = (y, a, c, z, o) => Array.from({ length: 10 }, (_, j) => { const t = -.5*Math.PI - 2.35*o + j/9*4.7*o; return [Math.cos(t)*a, y, z + Math.sin(t)*c]; }); k.loft([R(1.755, .03, .03, -.01, 1), R(1.73, .075, .085, -.01, 1), R(1.65, .1, .112, -.005, .94), R(1.55, .1, .115, -.01, 1), R(1.47, .15, .125, 0, 1.15), R(1.36, .222, .15, 0, 1.2), R(1.18, .215, .152, 0, 1.12)], () => C, { ...cr, closed: false }); });
  const k = new Kit(); k.parts = geos; const g = k.geo(); g.setAttribute('aRig', new THREE.Float32BufferAttribute(rig, 3)); return g;
}
const SH = [0xd9d3c2, 0x8fa3ad, 0x5d6b52, 0xb7a27c, 0x3d4a5c, 0xe9e6dc, 0x6b4a3a, 0x97a88f], SK = [0x8a5a3c, 0x9c6b48, 0x74482f, 0xa97852];
export function buildPeople(ctx) {
  const ring = (d, o) => ringPath(0, 0, 60 - o, 40 - o, 1.4, d), paths = [ring(1, 3.35), ring(-1, 2.5), ringPath(0, 56.75, 46, .42, .4, 1), ringPath(-6, -56.75, 40, .42, .4, 1), ringPath(76.75, 0, .42, 30, .4, 1)];
  const beside = (s, u, off, face, o) => { const [x, z] = at(s, u, off); return { x, z, h: SIDES[s].ry + face, ...o }; };
  // walkers [path, s, kind]; standers at stalls and carts
  const P = Math.PI, walkers = [[0, 20, 'man'], [0, 170, 'woman'], [0, 178, 'man'], [1, 95, 'shirt'], [1, 270, 'man'], [2, 60, 'woman'], [3, 30, 'shirt'], [4, 45, 'man']];
  const stand = [beside('Si', 10, .12, P, { k: 'man', hold: .9 }), beside('Si', 12.35 - 4.7, .8, P*.6, { k: 'shirt', sit: 1, hold: .55 }), beside('Si', 10.3, 1.5, 0, { k: 'shirt', hold: .8 }), beside('Ni', -23, -.95 + 1.1 + .15, P, { k: 'man', hold: .4 }), beside('Eo', 28.6, 1.5, 0, { k: 'man', hold: .7 }), beside('No', -32.2, .12, P, { k: 'man', hold: .9 })];
  const all = [...walkers.map(([p, s, k]) => ({ p, s, k, walk: 1, amp: .31 })), ...stand], kinds = ['man', 'woman', 'shirt'], [mat, dep] = pedMaterial(), out = [0, 0, 0], M4 = new THREE.Matrix4(), c = new THREE.Color(), sets = [];
  for (const kind of kinds) {
    const L = all.filter(a => a.k === kind), g = body(kind), an = new Float32Array(L.length*4), A = new Float32Array(L.length*3), B = A.slice(), K = A.slice();
    L.forEach((a, i) => { const id = all.indexOf(a), sh = kind === 'woman' ? [0x8c3352, 0x2f6d72, 0xb5762b][i % 3] : SH[id % SH.length]; c.set(sh).toArray(A, i*3); c.set(kind === 'shirt' ? [0x2b3038, 0x4a4438, 0x23344a][i % 3] : kind === 'woman' ? [0xd8b4b8, 0xe3d2a6, 0x7b3a52][i % 3] : sh).toArray(B, i*3); c.set(SK[id % 4]).toArray(K, i*3); a.i = i; a.ph = id*1.3; an[i*4+1] = a.amp || 0; an[i*4+2] = a.sit || 0; an[i*4+3] = a.hold || 0; a.col = { x: a.x || 0, z: a.z || 0, r: .3 }; ctx.dynamicColliders.push(a.col); a.size = .95 + (id*37 % 11)/100; });
    const iA = new THREE.InstancedBufferAttribute(an, 4); iA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAnim', iA); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 3)); g.setAttribute('iSkin', new THREE.InstancedBufferAttribute(K, 3));
    const m = new THREE.InstancedMesh(g, mat, L.length); m.customDepthMaterial = dep; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'people:' + kind; ctx.scene.add(m); sets.push({ L, m, an, iA });
  }
  const place = (a, m) => { const s = a.size; M4.makeRotationY(a.h).scale(SC.set(s, s, s)).setPosition(a.x, a.y, a.z); m.setMatrixAt(a.i, M4); a.col.x = a.x; a.col.z = a.z; }, SC = new THREE.Vector3();
  for (const q of sets) for (const a of q.L) { if (a.walk) { paths[a.p].at(a.s, out); [a.x, a.z, a.h] = out; a.v = 1.2; } a.y = groundY(a.x, a.z); place(a, q.m); }
  const update = (dt, t) => {
    if (!(dt > 0)) return;
    const pl = ctx.player && ctx.player.pos;
    for (const q of sets) { for (const a of q.L) {
      const o = a.i*4; if (!a.walk) { q.an[o+3] = a.hold*(1 + .12*Math.sin(t*.9 + a.ph)); continue; }
      let want = 1.2; paths[a.p].at(a.s + .9, out); if (pl) { const dx = pl.x - out[0], dz = pl.z - out[1]; if (dx*dx + dz*dz < 2.6) want = 0; }
      for (const b of all) if (b !== a && b.walk && b.p === a.p) { const d = ((b.s - a.s) % paths[a.p].len + paths[a.p].len) % paths[a.p].len; if (d < 1.1) want = 0; }
      a.v += (want - a.v)*Math.min(1, dt*5); a.s += a.v*dt; a.ph += a.v*dt*6.1; paths[a.p].at(a.s, out); a.x = out[0]; a.z = out[1]; let dh = out[2] - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += dh*Math.min(1, dt*7);
      a.y += (groundY(a.x, a.z) - a.y)*Math.min(1, dt*12); q.an[o] = a.ph % 6.28318; q.an[o+1] = .31*a.v/1.2; place(a, q.m); }
      q.iA.needsUpdate = true; q.m.instanceMatrix.needsUpdate = true; }
  };
  return { update, people: all };
}
