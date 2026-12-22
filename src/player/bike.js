// The motorbike. Local space: ground y=0, forward +Z, rider's LEFT = +X, wheels at z=-0.65 / +0.65.
import * as THREE from 'three';
import { Kit, loft, pipe, rbox, M, V } from './kit.js';
export const WHEEL_R = .3, ZF = .65, ZR = -.65, RAKE = .42;            // fork leans back by RAKE
export const STEER = V(0, .98, .325);                                 // top of the steering axis
const INK = 0x0b0c10, FRAME = 0x17181d, STEEL = 0x8d9298, CHROME = 0xc9ced6, RUBBER = 0x0d0d0f, GREEN = 0x19ff7a;
const cyl = (r, l, s = 14, r2 = r) => new THREE.CylinderGeometry(r2, r, l, s);
export function wheel(front, lo) {
  const k = new Kit(), Y = Math.PI / 2;
  // tyre with a rounded crown and tread grooves, axle along X
  k.add(new THREE.TorusGeometry(WHEEL_R - .045, .045, lo ? 5 : 8, lo ? 12 : 30), { m: M(0, 0, 0, 0, Y, 0, 1, 1, front ? .95 : 1.15), c: RUBBER, r: .82 });
  if (!lo) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; k.add(new THREE.BoxGeometry(.05, .006, .012), { m: new THREE.Matrix4().makeRotationX(a).multiply(M(i & 1 ? .017 : -.017, WHEEL_R - .001, 0, 0, i & 1 ? .5 : -.5)), c: 0x1a1a1d, r: .9 }); }
  k.add(new THREE.TorusGeometry(.222, .017, lo ? 4 : 5, lo ? 12 : 30), { m: M(0, 0, 0, 0, Y, 0, 1, 1, 1.5), c: 0x9aa0a8, r: .25, k: .75 });
  if (lo) return k;
  for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(.213, .0035, 3, 30), { m: M(s * .024, 0, 0, 0, Y), c: GREEN, e: 1.5 });   // neon rim tape
  for (let i = 0; i < 24; i++) { // crossed spokes
    const a = i / 28 * Math.PI * 2, b = a + (i % 4 < 2 ? .42 : -.42), s = i & 1 ? .032 : -.032, p = V(s, Math.cos(b) * .035, Math.sin(b) * .035), q = V(s * .2, Math.cos(a) * .215, Math.sin(a) * .215), d = q.clone().sub(p);
    k.add(new THREE.CylinderGeometry(.0024, .0024, d.length(), 3, 1, true), { m: new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)), c: CHROME, r: .3, k: .7 });
  }
  k.add(cyl(front ? .036 : .055, .085, 16), { m: M(0, 0, 0, 0, 0, Y), c: STEEL, r: .4, k: .7 }); k.add(cyl(.012, .17, 8), { m: M(0, 0, 0, 0, 0, Y), c: CHROME, r: .3, k: .7 });
  if (front) { k.add(new THREE.RingGeometry(.062, .118, 28), { m: M(.052, 0, 0, 0, Y), c: 0x9ba0a6, r: .28, k: .75 }); k.add(new THREE.RingGeometry(.062, .118, 28), { m: M(.047, 0, 0, 0, -Y), c: 0x9ba0a6, r: .28, k: .75 }); }
  else k.add(cyl(.085, .012, 24), { m: M(.06, 0, 0, 0, 0, Y), c: 0x4b4e54, r: .45, k: .7 });
  return k;
}
export function frame(lo) {
  const k = new Kit(), Y = Math.PI / 2, P = (p, r, o, seg = lo ? 3 : 6) => k.add(pipe(p, r, Math.min(seg, 6), lo ? 1 : 2), o), F = { c: FRAME, r: .45, k: .4 };
  // tank: teardrop, gloss black with a thin green pinstripe
  k.add(loft([[0, .865, .0, .075, .05], [0, .885, .08, .105, .085], [0, .905, .2, .135, .108], [0, .915, .32, .138, .105], [0, .91, .42, .1, .075], [0, .9, .47, .055, .04]], { seg: lo ? 8 : 22, sub: lo ? 1 : 3 }), { c: 0x101218, r: .16, k: .15 });
  if (!lo) for (const s of [-1, 1]) {
    k.add(pipe([[s * .1, .866, .06], [s * .1385, .888, .2], [s * .1425, .903, .32], [s * .1, .918, .43]], .0035, 5), { c: GREEN, e: 1.3 });
    k.add(loft([[s * .118, .862, .12, .012, .02], [s * .136, .86, .24, .012, .036], [s * .125, .868, .37, .012, .02]], { seg: 10 }), { c: 0x08090b, r: .85 });         // knee pads
  }
  if (!lo) { k.add(cyl(.03, .014, 18), { m: M(0, 1.02, .27, .05), c: CHROME, r: .2, k: .8 }); k.add(cyl(.012, .012, 10), { m: M(0, 1.03, .27), c: 0x333333, r: .5, k: .5 }); }
  // seat with a step and a hump, tail cowl
  k.add(loft([[0, .832, .05, .07, .032, 2.6], [0, .822, -.08, .105, .042, 2.8], [0, .815, -.24, .13, .046, 3], [0, .84, -.38, .125, .05, 3], [0, .865, -.54, .11, .044, 2.8], [0, .875, -.66, .07, .03, 2.4]], { seg: lo ? 8 : 16, sub: lo ? 1 : 2 }), { c: 0x141417, r: .78 });
  k.add(loft([[0, .77, -.2, .12, .03, 2.6], [0, .785, -.42, .115, .045, 2.6], [0, .82, -.62, .09, .04, 2.4], [0, .845, -.77, .05, .02]], { seg: lo ? 8 : 14, sub: lo ? 1 : 2 }), { c: 0x101218, r: .18, k: .15 });
  if (!lo) for (const s of [-1, 1]) P([[s * .122, .777, -.24], [s * .118, .79, -.42], [s * .092, .825, -.62]], .003, { c: 0xa34dff, e: 1.6 }, 5);
  // tail light, plate, rear fender, indicators, grab rail
  k.add(rbox(.13, .034, .03, 3, .4), { m: M(0, .822, -.782, .2), c: 0xff1420, e: 1, ch: 1, r: .3 });
  if (!lo) {
    k.add(rbox(.16, .012, .03, 3, .4), { m: M(0, .853, -.768, .3), c: INK, r: .3 });
    k.add(loft([[0, .7, -.5, .075, .012, 3], [0, .72, -.66, .078, .012, 3], [0, .66, -.82, .075, .011, 3], [0, .57, -.9, .07, .01, 3]], { seg: 14 }), { c: INK, r: .5 });
    k.add(rbox(.19, .11, .008, 3, .3), { m: M(0, .635, -.873, .42), c: 0x0f1311, r: .5, uv: (p, n) => n.z < -.5 ? [.75 - (p.x) / .19 * .5 * .98, .125 + (p.y - .635) / .11 * .25] : [.002, .002] });
    for (const s of [-1, 1]) { P([[s * .05, .76, -.75], [s * .13, .765, -.77]], .006, F, 6); k.add(new THREE.SphereGeometry(.018, 8, 5), { m: M(s * .145, .765, -.775, 0, 0, 0, 1.2, 1, 1.1), c: 0xff8a1a, e: .5, r: .3 }); }
    P([[.1, .83, -.38], [.135, .88, -.5], [.12, .915, -.7], [0, .925, -.76], [-.12, .915, -.7], [-.135, .88, -.5], [-.1, .83, -.38]], .009, { c: 0x2b2d33, r: .3, k: .6 });
  }
  // frame tubes, swing arm, shocks
  P([[0, .93, .33], [0, .82, .1], [0, .78, -.2], [0, .78, -.6]], .018, F); P([[0, .86, .36], [0, .6, .28], [0, .36, .18], [0, .3, -.05]], .018, F);
  for (const s of [-1, 1]) {
    P([[s * .06, .8, -.1], [s * .09, .55, -.17], [s * .08, .34, -.1]], .015, F); P([[s * .08, .37, -.12], [s * .085, .33, -.4], [s * .085, .3, -.66]], .016, { c: 0x26282e, r: .4, k: .5 });
    P([[s * .11, .74, -.45], [s * .108, .32, -.61]], .012, { c: CHROME, r: .25, k: .75 });
    if (!lo) { const h = []; for (let i = 0; i <= 42; i++) { const t = i / 42, a = t * Math.PI * 14; h.push([s * .11 + Math.cos(a) * .024, .71 - t * .27, -.46 - t * .105 + Math.sin(a) * .024]); } k.add(pipe(h, .0045, 3, 1), { c: 0x7a2bd6, r: .35, k: .3 }); }
    // side panels
    k.add(loft([[s * .095, .72, -.02, .014, .05, 2.6], [s * .112, .69, -.14, .016, .085, 2.8], [s * .11, .71, -.29, .014, .05, 2.6]], { seg: lo ? 6 : 14 }), { c: 0x12141a, r: .2, k: .15 });
    if (!lo) { P([[s * .13, .655, -.08], [s * .133, .69, -.14], [s * .13, .69, -.22]], .003, { c: GREEN, e: 1.4 }, 5); }
    // foot pegs and pillion pegs
    P([[s * .08, .33, -.02], [s * .27, .335, -.02]], .014, { c: RUBBER, r: .8 }, 8); if (!lo) P([[s * .085, .42, -.36], [s * .18, .43, -.38]], .01, { c: RUBBER, r: .8 }, 6);
  }
  // engine: crankcase, side covers, finned barrel leaning forward, carb, intake
  k.add(rbox(.17, .17, .34, 4, .3), { m: M(0, .375, .03, .05), c: 0x3b3d42, r: .42, k: .6 });
  for (const s of [-1, 1]) { k.add(cyl(.082, .035, lo ? 8 : 24, .07), { m: M(s * .095, .37, .1, 0, 0, -s * Y), c: 0x9a9ea4, r: .32, k: .7 }); if (!lo) { k.add(cyl(.052, .03, 20, .045), { m: M(s * .092, .39, -.06, 0, 0, -s * Y), c: 0x6b6f75, r: .35, k: .7 }); k.add(cyl(.03, .014, 16), { m: M(s * .115, .37, .1, 0, 0, Y), c: 0x202226, r: .4, k: .5 }); } }
  const fins = lo ? 3 : 8; for (let i = 0; i < fins; i++) { const t = i / (fins - 1); k.add(rbox(.15 - t * .012, lo ? .04 : .011, .15 - t * .012, 2, .35), { m: M(0, .49 + t * .165, .13 + t * .05, .28), c: 0x54575d, r: .45, k: .6 }); }
  k.add(rbox(.1, .16, .1, 3, .3), { m: M(0, .565, .155, .28), c: 0x26282c, r: .5, k: .5 }); k.add(rbox(.115, .05, .115, 3, .35), { m: M(0, .685, .19, .28), c: 0x8f9399, r: .3, k: .7 });
  // exhaust on the right
  P([[-.03, .6, .23], [-.05, .54, .33], [-.09, .38, .33], [-.125, .27, .2], [-.135, .245, -.05], [-.14, .27, -.25]], .017, { c: 0xa98d6a, r: .25, k: .75 }, lo ? 5 : 10);
  k.add(loft([[-.14, .272, -.24, .022, .022], [-.147, .3, -.32, .04, .044], [-.153, .345, -.55, .044, .05], [-.158, .39, -.76, .036, .04]], { seg: lo ? 7 : 18, cap: .1 }), { c: CHROME, r: .2, k: .8 });
  if (!lo) { k.add(cyl(.02, .02, 12), { m: M(-.159, .397, -.785, Y - .2), c: 0x050505, r: .9 }); k.add(rbox(.012, .05, .24, 3, .4), { m: M(-.198, .335, -.47, .2), c: 0x26282c, r: .35, k: .5 }); }
  // chain guard and sprocket on the left, kick stand
  k.add(loft([[.1, .42, -.1, .012, .03, 3], [.105, .4, -.35, .012, .045, 3], [.105, .36, -.6, .012, .05, 3], [.105, .33, -.72, .012, .03, 3]], { seg: lo ? 5 : 12 }), { c: INK, r: .25, k: .2 });
  if (!lo) {
    for (const y of [.355, .245]) P([[.085, y + (y > .3 ? .03 : .08), -.1], [.085, y, -.65]], .006, { c: 0x6a6455, r: .5, k: .6 }, 5);
    P([[.09, .3, -.12], [.14, .27, -.28], [.15, .25, -.42]], .009, F, 6);
    // hacker extras: battery box with cyan light, cable loom, aerials, neon tubes under the engine
    k.add(rbox(.09, .11, .13, 3, .15), { m: M(0, .64, -.13), c: 0x1b1d22, r: .5 }); P([[.05, .7, -.1], [.09, .74, .02], [.08, .8, .12], [.04, .86, .34]], .006, { c: 0x5a1fb0, r: .5 }, 6);
    P([[-.1, .86, -.72], [-.105, 1.08, -.77], [-.112, 1.42, -.86]], .0035, { c: INK, r: .5 }, 5); k.add(new THREE.SphereGeometry(.01, 8, 6), { m: M(-.113, 1.43, -.864), c: GREEN, e: 3 });
    k.add(rbox(.07, .035, .06, 3, .3), { m: M(-.1, .865, -.735), c: INK, r: .4 });
    for (const s of [-1, 1]) P([[s * .075, .262, .2], [s * .075, .262, -.2]], .009, { c: GREEN, e: 2.6 }, 6);
  }
  return k;
}
// Everything that turns with the bars. Origin = STEER, modelled in bike space then shifted.
export function front(lo) {
  const k = new Kit(), Y = Math.PI / 2, P = (p, r, o, seg = lo ? 3 : 6) => k.add(pipe(p, r, Math.min(seg, 6), lo ? 1 : 2), o);
  for (const s of [-1, 1]) {
    P([[s * .085, .985, .35], [s * .085, .62, .51]], .017, { c: CHROME, r: .18, k: .8 }); P([[s * .085, .63, .505], [s * .082, .3, .652]], .024, { c: 0x202228, r: .35, k: .5 });
    // bar: rises, sweeps back
    P([[0, 1.02, .345], [s * .1, 1.03, .35], [s * .2, 1.075, .345], [s * .37, 1.07, .29]], .0115, { c: 0x2b2d33, r: .3, k: .6 });
    k.add(pipe([[s * .27, 1.076, .325], [s * .385, 1.069, .285]], .0175, lo ? 5 : 8, 1), { c: RUBBER, r: .85 });
    if (!lo) {
      k.add(new THREE.TorusGeometry(.018, .004, 6, 14), { m: M(s * .268, 1.076, .326, 0, Y), c: GREEN, e: 1.6 });
      P([[s * .24, 1.075, .36], [s * .3, 1.068, .385], [s * .385, 1.058, .352]], .005, { c: CHROME, r: .3, k: .7 }, 6);                    // levers
      k.add(rbox(.045, .035, .04, 3, .3), { m: M(s * .238, 1.077, .338), c: INK, r: .4 });
      P([[s * .235, 1.085, .335], [s * .27, 1.16, .33], [s * .33, 1.215, .32]], .005, { c: 0x2b2d33, r: .3, k: .6 }, 6);                   // mirrors
      k.add(new THREE.SphereGeometry(.05, 12, 7), { m: M(s * .355, 1.235, .325, 0, 0, 0, 1.15, .78, .3), c: INK, r: .22 }); k.add(new THREE.CircleGeometry(.045, 16), { m: M(s * .355, 1.235, .308, 0, Math.PI, 0, 1.13, .76, 1), c: 0x9fb0d8, r: .06, k: .9 });
      P([[s * .235, 1.065, .345], [s * .16, .99, .43], [s * .07, .86, .42]], .004, { c: INK, r: .6 }, 5);
      P([[s * .1, .9, .42], [s * .165, .895, .43]], .006, { c: INK, r: .5 }, 6); k.add(new THREE.SphereGeometry(.018, 8, 5), { m: M(s * .18, .895, .435, 0, 0, 0, 1.2, 1, 1), c: 0xff8a1a, e: .5, r: .3 });
    }
  }
  for (const [y, z] of [[.99, .345], [.86, .405]]) k.add(rbox(.21, .03, .07, 3, .4), { m: M(0, y, z, -RAKE), c: 0x202228, r: .4, k: .5 });
  // headlight bowl and lens
  k.add(new THREE.SphereGeometry(.088, lo ? 8 : 20, lo ? 5 : 8, 0, Math.PI * 2, 0, Y), { m: M(0, .9, .52, -Y, 0, 0, 1, 1.1, 1), c: INK, r: .18, k: .2 });
  k.add(new THREE.TorusGeometry(.086, .008, 5, lo ? 10 : 24), { m: M(0, .9, .522), c: CHROME, r: .2, k: .8 });
  k.add(new THREE.SphereGeometry(.083, lo ? 8 : 20, 6, 0, Math.PI * 2, 0, Y), { m: M(0, .9, .52, Y, 0, 0, 1, .32, 1), c: 0xffe3b0, e: 5, r: .1 });
  if (!lo) {
    k.add(new THREE.TorusGeometry(.066, .004, 3, 24), { m: M(0, .9, .546), c: GREEN, e: 2 });
    // dash: glowing screen, phone mount
    k.add(rbox(.15, .09, .03, 3, .3), { m: M(0, 1.055, .385, .75), c: INK, r: .35 }); k.add(new THREE.PlaneGeometry(.13, .072), { m: M(0, 1.068, .3715, .75, Math.PI, 0), c: 0x0a2a1c, r: .2, uv: p => [.25 - p.x / .13 * .5 * .96, .125 + (p.y - 1.068) / .053 * .24] });
    k.add(loft([[0, .56, .92, .05, .008, 3], [0, .628, .8, .058, .012, 3], [0, .642, .65, .06, .013, 3], [0, .6, .48, .056, .012, 3], [0, .52, .38, .05, .008, 3]], { seg: 10, sub: 2 }), { c: 0x101218, r: .18, k: .15 });
    k.add(rbox(.035, .06, .075, 3, .3), { m: M(.075, .37, .565, .5), c: 0x7a2bd6, r: .3, k: .3 }); P([[.08, .4, .55], [.1, .6, .5], [.09, .86, .42]], .004, { c: INK, r: .6 }, 5);
  }
  return k;
}
