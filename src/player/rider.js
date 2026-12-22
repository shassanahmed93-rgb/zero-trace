// Ayan. Modelled directly in riding pose (bike space), skinned to 15 flat bones that are solved with 2-bone IK,
// so hands stay on the grips, feet on the pegs and the left foot reaches the road when he stops.
import * as THREE from 'three';
import { Kit, loft, pipe, rbox, M, V } from './kit.js';
import { STEER } from './bike.js';
import { rng } from '../layout.js';
const B = { pelvis: 0, chest: 1, head: 2, ua: [3, 4], fa: [5, 6], hand: [7, 8], th: [9, 10], sh: [11, 12], ft: [13, 14] };   // [left, right]
const HIP = .945, PEL = V(0, .95, -.21), CHEST = V(0, 1.06, -.2), NECK = V(0, 1.49, -.02);
const SHO = s => V(s * .185, 1.385, -.055), WRI = s => V(s * .322, 1.105, .222), HIPJ = s => V(s * .09, HIP, -.21), ANK = s => V(s * .205, .432, -.075);
const LU = .285, LF = .265, LT = .435, LS = .43;
const BLACK = 0x15161b, CARGO = 0x1d1f24, GREEN = 0x19ff7a, SKIN = 0xb98262, PURPLE = 0x8b3dff, TEAL = 0x1fe0d0, HAIR = 0x0c0c12;
const lerp3 = (a, b, t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const _d = V(0, 0, 0), _q = V(0, 0, 0);
export function ik(S, T, l1, l2, pole, E) {            // elbow / knee position; pulls T in when out of reach
  _d.subVectors(T, S); let d = _d.length(); const mx = (l1 + l2) * .996; if (d > mx) { _d.multiplyScalar(mx / d); T.copy(S).add(_d); d = mx; } _d.divideScalar(d);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); _q.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return E.copy(S).addScaledVector(_d, a).addScaledVector(_q, h);
}
const POLE_ARM = s => V(s * .8, -.62, -.25), POLE_LEG = s => V(s * .22, .55, 1);

function model(lo) {
  const k = new Kit(true), sg = n => lo ? Math.max(4, n * .3 | 0) : Math.max(6, Math.round(n * .7)), sb = n => lo ? 1 : Math.max(1, Math.round(n * .4));
  const wave = (f, a, p = 0) => (t, an) => a * Math.sin(t * f + Math.sin(an * 2 + p) * 1.6 + p) * (.6 + .4 * Math.sin(an + p));   // cloth folds
  const torso = p => [B.pelvis, 1 - ss(.96, 1.2, p.y), B.chest];
  const back = p => [.5 - p.x / .47, .25 + Math.min(1, Math.max(.01, (p.y - .9) / .54)) * .745];
  // hoodie body, ribbed hem
  k.add(loft([[0, .885, -.225, .16, .122, 2.3], [0, .95, -.232, .176, .137, 2.3], [0, 1.05, -.222, .174, .134, 2.3], [0, 1.16, -.188, .186, .138, 2.4], [0, 1.27, -.142, .2, .138, 2.5], [0, 1.35, -.1, .192, .122, 2.4], [0, 1.41, -.066, .14, .095, 2.1], [0, 1.46, -.04, .08, .074, 2]],
    { seg: sg(40), sub: sb(6), bump: lo ? null : (t, a) => .02 * Math.sin(t * 26 + Math.sin(a * 2) * 2.2) * (1 - t) + .008 * Math.sin(t * 61 + a * 3) * (1 - t) }), { c: BLACK, r: .82, skin: torso, uv: back });
  k.add(loft([[0, .868, -.225, .16, .122, 2.3], [0, .905, -.227, .165, .126, 2.3]], { seg: sg(40), sub: sb(2), cap: .1, bump: lo ? null : (t, a) => .008 * Math.sin(a * 40) }), { c: 0x0c0d10, r: .9, bone: B.pelvis });
  // hood lying on the back, purple lining
  k.add(loft([[.05, 1.405, .062, .02, .02], [.108, 1.44, .018, .036, .034], [.118, 1.462, -.07, .046, .042], [.07, 1.462, -.142, .056, .05], [0, 1.455, -.165, .062, .056], [-.07, 1.462, -.142, .056, .05], [-.118, 1.462, -.07, .046, .042], [-.108, 1.44, .018, .036, .034], [-.05, 1.405, .062, .02, .02]], { seg: sg(16), sub: sb(5), side: [0, 1, 0], bump: lo ? null : wave(34, .07) }), { c: 0x101116, r: .85, bone: B.chest });
  if (!lo) k.add(loft([[.075, 1.462, .02, .012, .018], [.088, 1.496, -.06, .014, .026], [.052, 1.502, -.115, .014, .03], [0, 1.5, -.132, .014, .032], [-.052, 1.502, -.115, .014, .03], [-.088, 1.496, -.06, .014, .026], [-.075, 1.462, .02, .012, .018]], { seg: 10, sub: 5, side: [0, 1, 0] }), { c: 0x5b24b8, r: .7, bone: B.chest });
  k.add(loft([[0, 1.45, -.2, .1, .028, 2.4], [0, 1.39, -.232, .088, .03, 2.4], [0, 1.335, -.243, .045, .018, 2.2]], { seg: sg(18), sub: sb(4), bump: lo ? null : wave(9, .05, 1) }), { c: 0x101116, r: .85, bone: B.chest });
  // neck and head
  k.add(loft([[0, 1.4, -.045, .056, .055], [0, 1.48, -.022, .05, .052], [0, 1.57, .012, .05, .054]], { seg: sg(16), sub: sb(3) }), { c: SKIN, r: .62, bone: B.head });
  k.add(loft([[0, 1.528, .1, .024, .02], [0, 1.54, .082, .042, .042, 2.2], [0, 1.565, .06, .057, .068, 2.2], [0, 1.6, .046, .068, .086, 2.1], [0, 1.64, .038, .075, .096], [0, 1.68, .03, .079, .1], [0, 1.72, .022, .078, .099], [0, 1.76, .014, .066, .084], [0, 1.785, .01, .04, .052]], { seg: sg(28), sub: sb(4) }), { c: SKIN, r: .6, bone: B.head });
  const H = { bone: B.head };
  if (!lo) {
    k.add(loft([[0, 1.672, .127, .007, .006], [0, 1.65, .137, .009, .009], [0, 1.632, .146, .0125, .011], [0, 1.625, .136, .009, .006]], { seg: 10 }), { ...H, c: 0xb47c5d, r: .55 });
    for (const s of [-1, 1]) {
      k.add(new THREE.SphereGeometry(.0165, 10, 7), { ...H, m: M(s * .031, 1.665, .1185, 0, s * .24, s * .1, 1.1, .62, .55), c: 0xe9e6e2, r: .25 });
      k.add(new THREE.SphereGeometry(.0085, 12, 8), { ...H, m: M(s * .0305, 1.665, .1255, 0, s * .2, 0, 1, 1.08, .42), c: 0x7a4de0, r: .1, e: .25 }); k.add(new THREE.SphereGeometry(.0042, 8, 6), { ...H, m: M(s * .0305, 1.665, .1283, 0, 0, 0, 1, 1, .4), c: 0x050308, r: .1 });
      k.add(pipe([[s * .013, 1.669, .1245], [s * .03, 1.6775, .1285], [s * .049, 1.669, .1175]], .0024, 6), { ...H, c: HAIR, r: .6 });
      k.add(loft([[s * .012, 1.686, .128, .003, .0045], [s * .032, 1.695, .1265, .0035, .006], [s * .056, 1.688, .11, .0015, .003]], { seg: 8, side: [0, 0, 1] }), { ...H, c: HAIR, r: .8 });
      k.add(loft([[s * .076, 1.622, .022, .006, .009], [s * .085, 1.64, .018, .008, .016], [s * .088, 1.665, .012, .007, .02], [s * .082, 1.68, .012, .005, .011]], { seg: 10 }), { ...H, c: SKIN, r: .6 });
    }
    k.add(pipe([[-.022, 1.594, .124], [-.008, 1.5925, .1305], [.006, 1.592, .1305], [.025, 1.597, .122]], .0022, 6), { ...H, c: 0x7a4038, r: .6 });
    k.add(loft([[-.016, 1.586, .125, .002, .002], [0, 1.584, .1295, .004, .004], [.016, 1.586, .125, .002, .002]], { seg: 8, side: [0, 0, 1] }), { ...H, c: 0xa56a58, r: .5 });
  }
  hair(k, lo);
  // headphones round the neck
  const HP = { bone: B.chest };
  k.add(pipe([[.098, 1.475, .06], [.128, 1.505, -.01], [.118, 1.532, -.1], [.062, 1.54, -.168], [0, 1.542, -.186], [-.062, 1.54, -.168], [-.118, 1.532, -.1], [-.128, 1.505, -.01], [-.098, 1.475, .06]], .0125, sg(10), sb(4)), { ...HP, c: 0x22242b, r: .3, k: .3 });
  if (!lo) k.add(pipe([[.108, 1.538, -.1], [.06, 1.549, -.178], [0, 1.551, -.198], [-.06, 1.549, -.178], [-.108, 1.538, -.1]], .004, 6), { ...HP, c: PURPLE, e: 1.7 });
  for (const s of [-1, 1]) {
    const m = M(s * .088, 1.46, .078, .25, s * .75, 0); k.add(new THREE.CylinderGeometry(.04, .046, .034, sg(22)), { ...HP, m: m.clone().multiply(M(0, 0, 0, Math.PI / 2)), c: 0x1a1b21, r: .28, k: .3 });
    if (!lo) { k.add(new THREE.TorusGeometry(.034, .0045, 4, 16), { ...HP, m: m.clone().multiply(M(0, 0, .018)), c: TEAL, e: 1.8 }); k.add(new THREE.TorusGeometry(.036, .013, 5, 14), { ...HP, m: m.clone().multiply(M(0, 0, -.02)), c: 0x0b0b0e, r: .8 }); }
  }
  for (const s of [-1, 1]) {
    const i = s > 0 ? 0 : 1, S = SHO(s), W = WRI(s), E = ik(S, W, LU, LF, POLE_ARM(s), V(0, 0, 0)), j = (a, b, t, r, r2 = r) => [...lerp3(a, b, t), r, r2];
    // sleeve
    const arm = [[s * .115, 1.395, -.06, .07, .07], j(S, E, 0, .077, .074), j(S, E, .35, .069), j(S, E, .72, .061), j(S, E, 1, .061, .058), j(E, W, .3, .059, .056), j(E, W, .65, .052), j(E, W, .85, .047), j(E, W, .95, .037)], tn = arm.length - 1;
    const askin = (p, t) => { const x = t * tn; return x < 2.2 ? [B.chest, 1 - ss(.2, 2, x), B.ua[i]] : [B.ua[i], 1 - ss(3.2, 4.8, x), B.fa[i]]; };
    k.add(loft(arm, { seg: sg(20), sub: sb(5), side: [0, 0, 1], cap: .15, bump: lo ? null : (t, a) => .035 * Math.sin(t * 40 + Math.sin(a + s) * 2) * ss(.3, .55, t) + .02 * Math.sin(t * 23 + a * 2) }), { c: BLACK, r: .82, skin: askin });
    // glowing traces on the outside of the sleeve
    if (!lo) for (const [o, c, a0, a1] of [[0, GREEN, .5, 7.6], [.022, GREEN, 1.6, 5.2]]) {
      const tr = []; for (let q = 0; q <= 10; q++) { const x = a0 + (a1 - a0) * q / 10, f = Math.floor(Math.min(x, tn - 1e-3)), u = x - f, A = arm[f], C = arm[f + 1], r = (A[3] + (C[3] - A[3]) * u) * 1.035, n = V(s, .25 - o * 14, -.75).normalize(); tr.push([A[0] + (C[0] - A[0]) * u + n.x * r, A[1] + (C[1] - A[1]) * u + n.y * r, A[2] + (C[2] - A[2]) * u + n.z * r, .0042, .0042]); }
      const map = (p, t) => askin(p, (a0 + (a1 - a0) * t) / tn); k.add(loft(tr, { seg: 4, sub: 1, side: [0, 1, 0] }), { c, e: 1.7, skin: map });
    }
    // glove, curled fingers, bare finger tips
    const HB = { bone: B.hand[i] };
    k.add(loft([[W.x - s * .004, W.y - .002, W.z - .012, .034, .028], [W.x, W.y + .006, W.z + .03, .042, .026, 2.4], [W.x + s * .002, W.y + .003, W.z + .072, .046, .024, 2.6], [W.x + s * .002, W.y - .008, W.z + .1, .042, .018, 2.6]], { seg: sg(16), sub: sb(3) }), { ...HB, c: 0x0d0d11, r: .55 });
    if (!lo) {
      k.add(new THREE.TorusGeometry(.036, .005, 4, 14), { ...HB, m: M(W.x, W.y, W.z - .004, 0, 0, 0, 1, .82, 1), c: PURPLE, e: 1.2 });
      for (let f = 0; f < 4; f++) { const x = W.x + s * (-.034 + f * .0235), z = W.z; k.add(loft([[x, W.y + .004, z + .085, .0115, .0115], [x, W.y - .004, z + .118, .0115, .0115], [x, W.y - .03, z + .126, .0108, .0108]], { seg: 5, sub: 1 }), { ...HB, c: 0x0d0d11, r: .55 }); k.add(loft([[x, W.y - .03, z + .126, .0102, .0102], [x, W.y - .052, z + .112, .0098, .0098], [x, W.y - .058, z + .088, .009, .009]], { seg: 5, sub: 1 }), { ...HB, c: SKIN, r: .6 }); }
      k.add(loft([[W.x - s * .034, W.y - .004, W.z + .03, .013, .013], [W.x - s * .05, W.y - .03, W.z + .055, .0125, .0125], [W.x - s * .036, W.y - .054, W.z + .082, .01, .01]], { seg: 8, sub: 3 }), { ...HB, c: SKIN, r: .6 });
    }
    // leg: cargo trousers gathered at the ankle
    const Hp = HIPJ(s), A = ANK(s), K = ik(Hp, A, LT, LS, POLE_LEG(s), V(0, 0, 0));
    const leg = [[s * .06, .945, -.255, .1, .1], j(Hp, K, .06, .103, .098), j(Hp, K, .4, .093, .09), j(Hp, K, .78, .076, .074), j(Hp, K, 1, .07, .068), j(K, A, .25, .07, .072), j(K, A, .55, .066, .068), j(K, A, .8, .058, .058), j(K, A, .9, .043, .043)], ln = leg.length - 1;
    const lskin = (p, t) => { const x = t * ln; return x < 2 ? [B.pelvis, 1 - ss(.1, 1.8, x), B.th[i]] : [B.th[i], 1 - ss(3.2, 4.8, x), B.sh[i]]; };
    k.add(loft(leg, { seg: sg(22), sub: sb(5), side: [1, 0, 0], cap: .2, bump: lo ? null : (t, a) => .03 * Math.sin(t * 46 + Math.sin(a * 2 + s) * 1.8) * ss(.25, .5, t) + .014 * Math.sin(t * 90 + a * 2) * ss(.75, .95, t) }), { c: CARGO, r: .86, skin: lskin });
    const along = V(0, 0, 0).subVectors(K, Hp).normalize(), up = V(-s, 0, 0).cross(along).normalize(), bas = new THREE.Matrix4().makeBasis(V(1, 0, 0).addScaledVector(along, -along.x).normalize(), along, up);
    if (!lo) {
      const at = (t, ox) => new THREE.Matrix4().makeTranslation(...lerp3(Hp, K, t)).multiply(bas).multiply(M(s * ox, 0, 0));
      k.add(rbox(.034, .15, .115, 3, .4), { bone: B.th[i], m: at(.56, .083), c: 0x202228, r: .85 }); k.add(rbox(.04, .045, .12, 3, .35), { bone: B.th[i], m: at(.68, .082), c: 0x17181d, r: .8 }); k.add(rbox(.012, .02, .03, 2, .3), { bone: B.th[i], m: at(.665, .104), c: GREEN, e: 1, r: .4 });
      const sm = new THREE.Matrix4().makeTranslation(...lerp3(Hp, K, .87)).multiply(bas).multiply(M(0, 0, 0, Math.PI / 2)); k.add(new THREE.TorusGeometry(.075, .0075, 4, 16), { bone: B.th[i], m: sm.multiply(M(0, 0, 0, 0, 0, 0, 1, 1, 2)), c: 0x0a0b0d, r: .6 });
    }
    // high-top trainer: upper, tongue, strap, two-tone glowing sole
    const FT = { bone: B.ft[i] }, x = A.x, y = A.y, z = A.z;
    k.add(loft([[x, y + .055, z - .008, .043, .046], [x, y + .01, z - .004, .045, .05], [x, y - .03, z + .006, .042, .058, 2.4]], { seg: sg(18), sub: sb(3) }), { ...FT, c: 0x131419, r: .5 });
    k.add(loft([[x, y - .034, z - .07, .03, .03, 2.4], [x, y - .024, z - .03, .042, .044, 2.4], [x + s * .003, y - .024, z + .04, .044, .042, 2.4], [x + s * .006, y - .038, z + .11, .046, .03, 2.4], [x + s * .006, y - .045, z + .165, .036, .022, 2.4]], { seg: sg(18), sub: sb(4) }), { ...FT, c: 0x131419, r: .5 });
    k.add(loft([[x, y - .066, z - .078, .034, .014, 3], [x, y - .068, z - .03, .043, .016, 3], [x + s * .004, y - .069, z + .05, .046, .014, 3], [x + s * .007, y - .068, z + .12, .049, .014, 3], [x + s * .007, y - .06, z + .185, .034, .012, 3]], { seg: sg(18), sub: sb(4) }), { ...FT, r: .4, c: p => new THREE.Color(PURPLE).lerp(new THREE.Color(TEAL), ss(z - .04, z + .13, p.z)), e: .55 });
    if (!lo) { k.add(rbox(.094, .02, .06, 3, .4), { ...FT, m: M(x, y + .012, z + .02, .5), c: 0x2a2c34, r: .5 }); k.add(rbox(.02, .035, .012, 2, .4), { ...FT, m: M(x, y + .03, z - .053), c: PURPLE, e: 1, r: .4 }); for (let q = 0; q < 3; q++) k.add(pipe([[x - .022, y - .006 - q * .008, z + .06 + q * .022], [x + .022, y - .006 - q * .008, z + .06 + q * .022]], .0032, 5, 2), { ...FT, c: 0x3a3d47, r: .6 }); }
  }
  // laptop bag across the lower back, strap over the right shoulder
  const bm = M(.005, 1.035, -.405, .2, 0, -.13), BG = { bone: B.chest }, bx = (w, h, d, X, Y, Z, o, r = .3) => k.add(rbox(w, h, d, lo ? 1 : 3, r), { ...BG, m: bm.clone().multiply(M(X, Y, Z)), ...o });
  bx(.34, .225, .085, 0, 0, 0, { c: 0x1b1d24, r: .72 });
  if (!lo) {
    bx(.3, .13, .024, 0, -.035, -.047, { c: 0x23252e, r: .7 }, .45); bx(.336, .012, .012, 0, .062, -.042, { c: 0x0a0a0d, r: .4 });
    bx(.1, .008, .008, -.08, .062, -.05, { c: TEAL, e: 1.6 }); bx(.25, .012, .05, 0, .113, 0, { c: 0x5b606b, r: .3, k: .6 }); bx(.05, .026, .006, .1, -.055, -.06, { c: GREEN, e: 1.3 });
    for (const q of [-.1, .1]) { bx(.022, .2, .008, q, 0, -.047, { c: 0x0c0d10, r: .7 }); bx(.03, .022, .012, q, .035, -.062, { c: 0x43474f, r: .4, k: .5 }); }
    k.add(loft([[-.13, 1.13, -.375, .02, .004, 3], [-.14, 1.25, -.297, .02, .004, 3], [-.128, 1.36, -.222, .02, .004, 3], [-.118, 1.43, -.12, .02, .004, 3], [-.105, 1.425, -.02, .02, .004, 3], [-.075, 1.35, .036, .02, .004, 3], [.0, 1.22, -.005, .02, .004, 3], [.09, 1.09, -.068, .02, .004, 3], [.17, 1.0, -.15, .02, .004, 3], [.188, .975, -.24, .02, .004, 3], [.16, .98, -.365, .02, .004, 3]], { seg: 6, sub: 2, side: [.75, .5, 0] }), { ...BG, c: 0x2b2e37, r: .7 });
    // hoodie strings
    for (const s of [-1, 1]) k.add(pipe([[s * .035, 1.415, .055], [s * .04, 1.36, .052], [s * .036, 1.29, .03]], .0035, 6), { ...BG, c: PURPLE, e: .7, fl: p => (1.4 - p.y) * 8 });
  }
  return k.build();
}
function hair(k, lo) {
  const R = rng(77), C = V(0, 1.685, .022), H = { bone: B.head };
  k.add(loft([[0, 1.6, -.045, .055, .03], [0, 1.64, -.024, .077, .068], [0, 1.69, -.004, .085, .092], [0, 1.735, .012, .084, .1], [0, 1.775, .012, .07, .083], [0, 1.8, .01, .04, .05]], { seg: lo ? 8 : 22, sub: lo ? 1 : 3 }), { ...H, c: HAIR, r: .85 });
  // locks: az 0 = forehead, PI = back of the head; el = height on the skull
  const lock = (az, el, len, w, drop, col, twist = 0) => {
    const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), p0 = V(d.x * .078, d.y * .1, d.z * .097).add(C), t = V(Math.cos(az) * twist, 0, -Math.sin(az) * twist);
    const q = f => [p0.x + (d.x * (.5 - f * .22) + t.x * f) * len * f, p0.y + (d.y * .55 * f - drop * f * f) * len + .004, p0.z + (d.z * (.5 - f * .22) + t.z * f) * len * f];
    k.add(loft([[...q(-.12), w * .75, w * .45], [...q(.25), w, w * .5], [...q(.65), w * .72, w * .34], [...q(1), w * .06, w * .05]], { seg: lo ? 3 : 5, sub: 1, side: [Math.cos(az), 0, -Math.sin(az)], cap: .3 }), { ...H, c: col, r: .62, fl: p => Math.max(0, p.distanceTo(C) - .1) * 14 });
  };
  const rows = lo ? [[.15, 6, .08, .04, .7]] : [[-.55, 10, .045, .02, .9], [-.25, 13, .06, .022, .7], [.05, 14, .07, .021, .55], [.45, 13, .085, .024, .4], [.88, 9, .092, .026, .2], [1.25, 5, .08, .026, -.05]];
  rows.forEach(([el, n, len, w, drop], r) => { for (let i = 0; i < n; i++) {
    const az = (i + .5 * (r & 1) + (R() - .5) * .5) / n * Math.PI * 2, fz = Math.cos(az); if (fz > .45 && el < .4) continue;                       // keep the face free
    const L = len * (.8 + R() * .5) * (fz < -.3 && el < .2 ? .95 : 1); lock(az, el + (R() - .5) * .16, L, w * (.85 + R() * .4), drop * (.8 + R() * .5), R() < .3 ? 0x171722 : HAIR, (R() - .5) * .8); } });
  if (lo) return;
  for (const [az, len, tw] of [[-.85, .1, -.3], [-.55, .105, .35], [-.28, .1, .4], [.02, .095, .5], [.78, .105, -.2]]) lock(az, .62, len, .021, 1.05, HAIR, tw);      // fringe
  for (const [az, el, len, dr, tw] of [[.26, .66, .112, 1.05, .1], [.42, .62, .118, 1.1, .25], [.36, .95, .1, .7, .0], [.7, 1.2, .085, .35, .2], [1.6, 1.3, .12, .1, .5], [2.5, 1.2, .14, .25, -.1], [2.75, .85, .135, .5, .1], [2.45, .6, .125, .6, 0]]) lock(az, el, len, .023, dr, 0xe9ecf4, tw);   // the white streak, front to crown
}
const X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), m4 = new THREE.Matrix4(), I = new THREE.Quaternion();
function limb(b, o, tip, ref) { Y.subVectors(tip, o).normalize(); X.copy(ref).addScaledVector(Y, -ref.dot(Y)).normalize(); Z.crossVectors(X, Y); m4.makeBasis(X, Y, Z); b.position.copy(o); b.quaternion.setFromRotationMatrix(m4); }
export function buildRider(material) {
  const geo = model(false), mesh = new THREE.SkinnedMesh(geo, material), bones = Array.from({ length: 15 }, () => new THREE.Bone()); bones.forEach(b => mesh.add(b));
  const t = { sho: [V(0,0,0), V(0,0,0)], wri: [V(0,0,0), V(0,0,0)], hip: [HIPJ(1), HIPJ(-1)], ank: [V(0,0,0), V(0,0,0)], mid: V(0,0,0), e: new THREE.Euler(), e2: new THREE.Euler(0, 0, 0, 'YXZ'), q: new THREE.Quaternion(), down: V(0,0,0) };
  const S0 = [SHO(1), SHO(-1)], W0 = [WRI(1), WRI(-1)], A0 = [ANK(1), ANK(-1)], PA = [POLE_ARM(1), POLE_ARM(-1)], PL = [POLE_LEG(1), POLE_LEG(-1)], RX = V(1, 0, 0), axis = V(0, Math.cos(.42), -Math.sin(.42));
  // o: bar, crouch, roll, twist, headYaw, headPitch, headRoll, foot, lean, dy (body bounce), breathe
  function pose(o) {
    const p = bones[B.pelvis], c = bones[B.chest], h = bones[B.head];
    p.position.copy(PEL); p.position.y += o.dy; p.quaternion.identity();
    t.e.set(o.crouch + o.breathe * .012, o.twist, o.roll); c.position.copy(CHEST); c.position.y += o.dy; c.quaternion.setFromEuler(t.e);
    h.position.copy(NECK).sub(CHEST).applyQuaternion(c.quaternion).add(c.position); t.e2.set(o.headPitch, o.headYaw, o.headRoll); h.quaternion.setFromEuler(t.e2);
    t.q.setFromAxisAngle(axis, o.bar);
    for (let i = 0; i < 2; i++) {
      const S = t.sho[i].copy(S0[i]).sub(CHEST).applyQuaternion(c.quaternion).add(c.position); S.y += o.breathe * .003;
      const W = t.wri[i].copy(W0[i]).sub(STEER).applyQuaternion(t.q).add(STEER), hb = bones[B.hand[i]]; hb.position.copy(W); hb.quaternion.copy(t.q);
      ik(S, W, LU, LF, PA[i], t.mid); limb(bones[B.ua[i]], S, t.mid, PA[i]); limb(bones[B.fa[i]], t.mid, W, PA[i]);
      const A = t.ank[i].copy(A0[i]), P = t.hip[i]; P.copy(A0[i]).set(i ? -.09 : .09, HIP + o.dy, -.21); const f = i ? 0 : o.foot;
      if (f > .001) { // foot on the road, in un-leaned space
        const cl = Math.cos(o.lean), sl = Math.sin(o.lean), gx = .37, gy = .078 - o.baseY; t.down.set(gx * cl - gy * sl, gx * sl + gy * cl, .02); A.lerp(t.down, f); A.x += Math.sin(f * Math.PI) * .1; }
      ik(P, A, LT, LS, PL[i], t.mid); limb(bones[B.th[i]], P, t.mid, RX); limb(bones[B.sh[i]], t.mid, A, RX);
      const fb = bones[B.ft[i]]; fb.position.copy(A); fb.quaternion.setFromAxisAngle(Z.set(0, 0, 1), f * o.lean);
    }
  }
  const rest = { bar: 0, crouch: 0, roll: 0, twist: 0, headYaw: 0, headPitch: 0, headRoll: 0, foot: 0, lean: 0, dy: 0, breathe: 0, baseY: 0 };
  pose(rest); bones.forEach(b => b.updateMatrix());
  const sk = new THREE.Skeleton(bones, bones.map(b => b.matrix.clone().invert())); mesh.bind(sk, new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = 'ayan';
  return { mesh, pose, o: { ...rest }, lowGeo: () => model(true) };
}
