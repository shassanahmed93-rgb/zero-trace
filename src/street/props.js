// Fixed street furniture. Everything goes in the two batch materials (surf, art); wires are one LineSegments.
import * as THREE from 'three';
import { groundY, rng, BARRIER, STOPS } from '../layout.js';
import { Kit, mat4, panel, loftGeo } from './kit.js';
import { SIDES, at, wallAt, POLES, LAMPS, SIGNALS, STALLS } from './places.js';
import { wheelGeometry } from './vehicles.js';
const STEEL = [0x8b9094, .5, -.5], GALV = [0x787d80, .6, -.35], DARK = [0x1b1c1e, .8, 0], WOOD = [0x7a5a38, .9, 0], CONC = [0x9a958b, .95, 0], CHR = [0xc9ccd0, .22, -.9];
const WARM = 0xffb566, COOL = 0xfff0d6, BULB = 0xffc070;

export function buildProps(ctx, b, M) {
  const R = rng(2024), wires = [], lens = [];
  const circ = (x, z, r) => ctx.colliders.push({ x, z, r }), rect = (x, z, w, d, ry = 0) => { const s = Math.abs(Math.sin(ry)), c = Math.abs(Math.cos(ry)), hw = (w*c + d*s)/2, hd = (w*s + d*c)/2; ctx.colliders.push({ x0: x-hw, x1: x+hw, z0: z-hd, z1: z+hd }); };
  const put = (k, m) => { b.add(k.geo ? k.geo() : k, M.surf, m); };
  const wire = (a, c, sag, n = 12) => { let p = a; for (let i = 1; i <= n; i++) { const t = i/n, q = [a[0]+(c[0]-a[0])*t, a[1]+(c[1]-a[1])*t - sag*4*t*(1-t), a[2]+(c[2]-a[2])*t]; wires.push(...p, ...q); p = q; } };

  // --- street lamps
  const lampKit = (color) => { const k = new Kit(); k.cyl(0, .12, 0, .17, .14, .24, ...CONC, 8); k.cyl(0, 3.6, 0, .085, .05, 7.0, ...GALV, 7, 0, 0, 0, true); k.pipe([[0, 7.0, 0], [0, 7.35, .35], [0, 7.5, 1.0], [0, 7.5, 1.75]], .035, ...GALV, 5, 5); k.cbox(0, 7.5, 2.0, .24, .1, .62, 0x55595c, .5, -.3); k.box(0, 7.44, 2.03, .17, .03, .46, color, .3, 5); k.box(0, .95, .088, .1, .22, .02, ...DARK); return k.geo(); };
  const lk = [lampKit(WARM), lampKit(COOL)]; let n = 0;
  for (const s in LAMPS) for (const u of LAMPS[s]) { const [x, z] = at(s, u, .55), c = n++ % 4 === 3 ? 1 : 0, ry = SIDES[s].ry; b.add(lk[c], M.surf, mat4(x, groundY(x, z), z, ry)); circ(x, z, .17); ctx.lamps.push({ x: x + Math.sin(ry)*2.03, y: groundY(x, z) + 7.4, z: z + Math.cos(ry)*2.03, color: c ? COOL : WARM, kind: 'street' }); }

  // --- utility poles, chained round the block, with crossarms, coils and service drops
  const chain = [], corner = (x, z) => chain.push({ x, z, ry: 0, s: null });
  const run = (s, rev) => { const q = [...POLES[s]].sort((a, c) => rev ? c - a : a - c); for (const u of q) { const [x, z] = at(s, u, .5); chain.push({ x, z, s, u, ry: SIDES[s].ry }); } };
  corner(-59.1, 39.1); run('Si'); corner(59.1, 39.1); run('Ei', 1); corner(59.1, -39.1); run('Ni', 1); corner(-59.1, -39.1); run('Wi');
  chain.forEach((p, i) => { if (!p.s) p.ry = [Math.PI/4, 3*Math.PI/4, -3*Math.PI/4, -Math.PI/4][(p.x < 0 ? (p.z > 0 ? 3 : 2) : (p.z > 0 ? 0 : 1))]; });
  const TOP = 8.9, loops = r => { const k = new Kit(); for (let i = 0; i < 2; i++) { const a = r()*6, q = .16 + r()*.13, pts = []; for (let j = 0; j <= 7; j++) { const t = j/7*6.283*1.0; pts.push([Math.cos(a)*(.12 + Math.cos(t)*q*.5) , Math.sin(t)*q + (r()-.5)*.06, Math.sin(a)*(.12 + Math.cos(t)*q*.5) + (r()-.5)*.05]); } k.pipe(pts, .014, ...DARK, 3, 11); } return k; };
  chain.forEach((p, i) => {
    const k = new Kit(), y0 = groundY(p.x, p.z); k.cyl(0, TOP/2, 0, .16, .1, TOP, 0x857f75, .95, 0, 7);
    for (const y of [8.55, 7.85]) { k.cbox(0, y, .12, .1, .1, 1.9, ...GALV); for (const o of [-.75, .1, .95]) { k.cyl(0, y + .13, .02 + o, .035, .05, .16, 0x5d2f22, .3, 0, 5); } }
    k.merge(loops(R), mat4(0, 6.5, 0)); k.merge(loops(R), mat4(0, 5.9 + R()*.3, 0, 1.3)); k.cbox(0, 6.9, .16, .3, .42, .2, 0x6e7478, .7, 0); if (i % 2) k.cbox(.0, 1.75, -.18, .26, .36, .14, 0x7d8286, .7, 0); k.pipe([[.09, 6.4, .1], [.13, 4, .1], [.15, 1.9, 0]], .014, ...DARK, 4, 5);
    put(k, mat4(p.x, y0, p.z, p.ry)); circ(p.x, p.z, .2); p.y0 = y0;
    p.pt = (o, y) => [p.x + Math.sin(p.ry)*o, y0 + y, p.z + Math.cos(p.ry)*o];
    if (p.s) for (let j = 0; j < 4; j++) { const u = p.u + (R()-.5)*11, h = wallAt(p.s, u); if (!h) continue; const y = Math.min(h - 1.2, 5.6 + R()*2.4), [wx, wz] = at(p.s, u, 4.05); wire(p.pt(.05, 6.5 + R()*.6), [wx, y, wz], .15 + R()*.35, 7); }
    if (p.s) { const o = p.s[0] + 'o', u = Math.max(-46, Math.min(46, p.u + (R()-.5)*8)), h = wallAt(o, u); if (h > 9.5) { const [wx, wz] = at(o, u, 4.05); for (let j = 0; j < 2; j++) wire(p.pt(.1, 7.9), [wx, 8.3 + j*.5, wz], .5 + j*.35, 14); } }
  });
  chain.forEach((p, i) => { const q = chain[(i+1) % chain.length]; for (const y of [8.75, 8.05]) for (const o of [-.73, .12, .97]) wire(p.pt(o, y), q.pt(o, y), .45 + R()*.25, 14); for (let j = 0; j < 5; j++) wire(p.pt((R()-.5)*.24, 6.2 + R()*.9), q.pt((R()-.5)*.24, 6.2 + R()*.9), .35 + R()*.55, 14); });
  // thick telecom bundle
  { const k = new Kit(); chain.forEach((p, i) => { const q = chain[(i+1) % chain.length], a = p.pt(.13, 6.75), c = q.pt(.13, 6.75), P = t => [a[0]+(c[0]-a[0])*t, a[1] - .55*4*t*(1-t), a[2]+(c[2]-a[2])*t]; const g = new Kit(); g.pipe([0,.2,.4,.6,.8,1].map(P), .024, ...DARK, 4, 10); put(g); }); }

  // --- pole transformers
  for (const [s, u] of [['Ni', -33.4], ['Ei', 13.6]]) { const [x, z] = at(s, u, .5), ry = SIDES[s].ry, k = new Kit(); k.cyl(0, 2.6, 0, .13, .1, 5.2, 0x857f75, .95, 0, 7); k.cbox(.78, 3.5, .22, 1.9, .1, .1, ...GALV); k.cbox(.78, 3.5, -.22, 1.9, .1, .1, ...GALV); k.cbox(.8, 4.15, 0, .82, 1.15, .62, 0x5d6b66, .55, 0); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) k.box(.5 + i*.12, 4.1, q*.39, .03, .9, .16, 0x54625d, .55, 0); k.cyl(.8, 4.92, 0, .13, .13, .7, 0x5d6b66, .55, 0, 8, 0, 0, Math.PI/2); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) k.cyl(.55 + i*.25, 4.78 + j*.09, .2, .055 - j*.008, .03, .08, 0x5d2f22, .3, 0, 6); k.cbox(.8, 3.05, .3, .5, .55, .25, 0x7d8286, .6, 0);
    put(k, mat4(x, groundY(x, z), z, ry)); circ(x, z, .18); for (let i = 0; i < 3; i++) { const c = Math.cos(ry), sn = Math.sin(ry), lx = .55 + i*.25; wire([x + lx*c + .2*sn, 5.15, z - lx*sn + .2*c], [x + 1.6*c + (i-1)*.8*sn, 8.0, z - 1.6*sn + (i-1)*.8*c], .25, 8); } }

  // --- traffic signals; lens: positions for the instanced lamps
  for (const [s, u, j] of SIGNALS) { const [x, z] = at(s, u, .6), q = SIDES[s], y0 = groundY(x, z), k = new Kit(); k.cyl(0, .15, 0, .2, .17, .3, ...CONC, 8); k.cyl(0, 2.8, 0, .1, .075, 5.4, 0x2d3134, .5, 0, 8); 
    const f = [Math.sin(q.h), Math.cos(q.h)], rd = [Math.sin(q.ry), Math.cos(q.ry)]; // travel dir, toward road
    const local = new Kit(); local.rod([0, 5.35, 0], [0, 5.6, 3.5], .05, 0x2d3134, .5, 0, 6); put(local, mat4(x, y0, z, q.ry)); put(k, mat4(x, y0, z));
    for (const [o, y] of [[3.3, 5.05], [.26, 3.1]]) { const hx = x + rd[0]*o, hz = z + rd[1]*o, h = new Kit(); h.cbox(0, 0, 0, .3, .94, .2, 0x17191a, .6, 0); h.box(0, 0, -.115, .44, 1.08, .02, 0x101112, .9, 0); for (let i = 0; i < 3; i++) h.add(new THREE.CylinderGeometry(.115, .115, .16, 9, 1, true, -Math.PI/2, Math.PI), mat4(0, .3 - i*.3, .17, 0, Math.PI/2), 0x0d0e0f, .9, 0);
      put(h, mat4(hx, y0 + y, hz, q.h + Math.PI)); for (let i = 0; i < 3; i++) lens.push({ x: hx - f[0]*.115, y: y0 + y + .3 - i*.3, z: hz - f[1]*.115, h: q.h + Math.PI, sig: s, j, i }); }
    circ(x, z, .22); }

  // --- billboards on tall poles at the outer corners
  [[75.3,55.3],[-75.3,55.3],[-75.3,-55.3],[75.3,-55.3]].forEach(([x, z], i) => { const ry = Math.atan2(-x, -z*1.35), k = new Kit(); k.cyl(0, 3.6, -.25, .2, .17, 7.2, 0x5c6266, .5, -.3, 9); k.cyl(0, .15, -.25, .4, .36, .3, ...CONC, 9); k.cbox(0, 7.9, 0, 5.4, 2.8, .16, 0x3a3d40, .7, 0); for (const y of [6.9, 8.8]) k.box(0, y, -.16, 5, .1, .16, ...GALV); for (const o of [-2, -.7, .7, 2]) { k.box(o, 7.9, -.14, .08, 2.6, .1, ...GALV); k.rod([o, 9.2, 0], [o, 9.45, .75], .02, ...GALV, 4); k.cbox(o, 9.43, .8, .26, .08, .16, 0xfff0d0, .3, 3); }
    const m = mat4(x, .15, z, ry); put(k, m); b.add(panel('bb' + i, 5.2, 2.6, mat4(0, 7.9, .115), .55), M.art, m); circ(x + Math.sin(ry)*-.25, z + Math.cos(ry)*-.25, .4); });

  // --- stalls
  const umbrella = (k, x, z, h, r, c1, c2) => { k.rod([x, 0, z], [x, h + .32, z], .022, ...STEEL, 6); const n = 10, ring = (rr, y) => Array.from({ length: n }, (_, j) => { const a = j/n*6.283; return [x + Math.cos(a)*rr, y - (j % 2)*.0, z + Math.sin(a)*rr]; }); const rs = [ring(r*.985, h - .13), ring(r, h - .12), ring(r, h), ring(r*.55, h + .22), ring(.03, h + .34)]; k.loft(rs, (i, j) => [j % 2 ? c1 : c2, .9, 0], { crease: .9 }); k.loft([ring(r*.985, h - .13), ring(r*.985, h - .015), ring(r*.55, h + .2), ring(.03, h + .32)].map(q => q.slice().reverse()).reverse(), (i, j) => [j % 2 ? 0x6b2320 : 0x8d8064, .95, 0], { crease: .9 }); };
  const stool = (k, x, z, c) => { k.cyl(x, .43, z, .16, .165, .035, c, .6, 0, 9); for (let i = 0; i < 4; i++) { const a = i*1.571 + .5; k.rod([x + Math.cos(a)*.11, .42, z + Math.sin(a)*.11], [x + Math.cos(a)*.17, 0, z + Math.sin(a)*.17], .014, c, .6, 0, 4); } };
  // local +z faces the shops (customers), -z the road
  const stall = kind => { const k = new Kit(), a = []; k.cbox(0, .47, 0, 1.9, .86, .62, kind === 'chai' ? 0x4f7a86 : kind === 'paan' ? 0x34407a : 0x5d7a3a, .7, 0); k.cbox(0, .93, 0, 2.0, .06, .72, ...(kind === 'chai' ? STEEL : WOOD)); a.push(panel(kind, 1.84, .4, mat4(0, .55, .327))); a.push(panel(kind, 1.84, .4, mat4(0, .55, -.327, Math.PI))); for (const x of [-.85, .85]) for (const z of [-.24, .24]) k.box(x, .03, z, .08, .08, .08, ...DARK);
    umbrella(k, .15, -.02, 2.4, 1.3, kind === 'juice' ? 0xd98a1c : 0xa8302a, kind === 'paan' ? 0x2f5d8a : 0xe8dcc0);
    if (kind === 'chai') { k.cyl(-.62, 1.0, 0, .2, .2, .09, ...DARK, 9); k.cyl(-.62, 1.16, 0, .19, .23, .26, ...STEEL, 11); k.cyl(-.62, 1.27, 0, .2, .2, .02, 0x9b5a2a, .2, 0, 11); k.ball(-.12, 1.1, .08, .13, .13, .13, ...STEEL, 9, 6); k.rod([-.02, 1.1, .08], [.1, 1.2, .08], .018, ...STEEL, 5); k.pipe([[-.22, 1.16, .08], [-.12, 1.32, .08], [-.02, 1.16, .08]], .012, ...DARK, 4, 6); for (let i = 0; i < 9; i++) k.cyl(.28 + (i%5)*.11, 1.015, -.12 + ((i/5)|0)*.13, .03, .036, .1, i % 3 ? 0xb06a34 : 0xcfd8da, .15, 0, 6); for (let i = 0; i < 4; i++) { k.cyl(.35 + i*.17, 1.06, .24, .06, .06, .2, [0xb58a4a, 0xd9c9a0, 0x7d4a26, 0xc9a24a][i], .25, 0, 7); k.cyl(.35 + i*.17, 1.18, .24, .062, .062, .04, 0xa3161c, .5, 0, 7); } k.cyl(-1.12, .28, -.1, .15, .15, .5, 0x9c3526, .5, 0, 9); k.cyl(-1.12, .57, -.1, .06, .05, .1, ...STEEL, 7); }
    if (kind === 'juice') { k.cbox(.45, 1.2, 0, .5, .5, .4, 0x9b2a22, .5, 0); for (const y of [1.12, 1.3]) k.cyl(.45, y, .23, .07, .07, .4, ...CHR, 9, 0, 0, Math.PI/2); k.cyl(.9, 1.2, .1, .22, .22, .05, ...DARK, 10, 0, 0, Math.PI/2); for (let i = 0; i < 9; i++) k.rod([-.8 + i*.06, .96, -.2 + (i%3)*.05], [-.9 + i*.07, 2.0 + (i%4)*.06, -.28 + (i%3)*.04], .02, i % 2 ? 0x8a9a3c : 0x6d5a34, .7, 0, 5); for (let i = 0; i < 4; i++) k.cyl(-.15 + i*.11, 1.03, .18, .032, .04, .13, 0xc7c86a, .15, 0, 6); }
    if (kind === 'paan') { k.cbox(.3, 1.2, -.1, 1.1, .5, .35, 0x7a4a26, .6, 0); for (let i = 0; i < 14; i++) k.cbox(-.15 + (i%7)*.15, 1.09 + ((i/7)|0)*.22, .1, .11, .16, .05, [0xc1121f, 0xe8b31c, 0x146b3a, 0x1456b8, 0xe7e2d2, 0xd81b60][i%6], .4, 0, 0, 0, 0, .01); k.cyl(-.6, 1.0, .05, .2, .22, .07, ...CHR, 10); for (let i = 0; i < 6; i++) k.ball(-.6 + Math.cos(i)*.1, 1.05, .05 + Math.sin(i)*.1, .07, .012, .05, 0x2f7a35, .5, 0, 6, 3); }
    k.ball(.15, 2.12, -.02, .045, .06, .045, BULB, .3, 6, 6, 5); return { s: k.geo(), a }; };
  const made = {};
  for (const [s, u, kind] of STALLS) { const v = made[kind] ||= stall(kind), [x, z] = at(s, u, .72), ry = SIDES[s].ry + Math.PI, m = mat4(x, .15, z, ry); b.add(v.s, M.surf, m); v.a.forEach(g => b.add(g, M.art, m)); rect(x, z, 2.0, .8, ry); ctx.lamps.push({ x: x + .15*Math.cos(ry), y: 2.2, z: z - .15*Math.sin(ry), color: BULB, kind: 'bulb' });
    if (kind === 'chai') { const k = new Kit(); [[1.75,.12],[2.35,-.1],[3.05,.05],[3.6,-.12]].forEach(([a, c], i) => stool(k, a, c, [0xa3262a, 0x1d5f8a, 0xa3262a, 0x2c7a45][i])); k.cbox(2.7, .42, .33, .5, .04, .36, ...WOOD); for (const q of [[2.5,.2],[2.9,.2],[2.5,.46],[2.9,.46]]) k.box(q[0], .2, q[1], .04, .4, .04, ...WOOD); k.cyl(2.65, .48, .3, .03, .036, .09, 0xb06a34, .15, 0, 6); k.cyl(2.8, .48, .36, .03, .036, .09, 0xb06a34, .15, 0, 6); put(k, m); const c = Math.cos(ry), sn = Math.sin(ry); for (const a of [1.75, 2.7, 3.6]) circ(x + a*c, z - a*sn, .28); } }

  // --- fruit carts (called from street.js for the parking band)
  const cart = v => { const k = new Kit(), a = []; k.cbox(0, .8, 0, 2.1, .07, 1.05, ...WOOD); for (const q of [-1, 1]) { k.cbox(0, .87, q*.5, 2.1, .1, .05, 0x2f6a4a, .8, 0); k.cbox(q*1.03, .87, 0, .05, .1, 1.05, 0x2f6a4a, .8, 0); k.rod([q*1.0, .8, .4], [q*1.45, .92, .4], .025, ...WOOD, 5); k.rod([q*1.0, .8, -.4], [q*1.45, .92, -.4], .025, ...WOOD, 5);
      for (const z of [-.42, .42]) { k.box(q*.68, .55, z, .05, .45, .05, ...WOOD); k.add(wheelGeometry('spoke'), mat4(q*.68, .33, z + Math.sign(z)*.06, Math.PI/2, 0, 0, .06, .33, .33), 0x3a3a3a, .7, 0); } k.rod([q*.68, .33, -.42], [q*.68, .33, .42], .02, ...DARK, 5); }
    a.push(panel('fruit', 1.7, .2, mat4(0, .7, .56))); a.push(panel('fruit', 1.7, .2, mat4(0, .7, -.56, Math.PI))); for (const q of [-1, 1]) k.box(0, .7, q*.53, 1.74, .22, .02, ...WOOD);
    const ico = new THREE.IcosahedronGeometry(1, 0); { const p = ico.attributes.position; ico.setAttribute('normal', new THREE.BufferAttribute(p.array.slice(), 3)); }
    const heap = (cx, r, c, n, wz = .8) => { let i = 0; for (let l = 0; l < n; l++) for (let x = 0; x < n - l; x++) for (let z = 0; z < Math.max(1, n + 1 - l); z++) { if (l < n - 1 && x > 0 && x < n - l - 1 && z > 0 && z < n - l) continue; k.add(ico, mat4(cx + (x - (n-l-1)/2)*r*1.95, .84 + r + l*r*1.5, (z - (n-l)/2)*r*1.95 * wz * 1.2, i, i*1.3, 0, r), c, .5, 0); i++; } };
    const S = [[0xd9731a, 0xa3201e, 0x8fae2e], [0xe0a81c, 0xd9731a, 0x5d8a2c], [0xa3201e, 0xe0a81c, 0x6b3f7a], [0x8fae2e, 0xd9731a, 0xc9402a]][v]; heap(-.68, .1, S[0], 3); heap(0, .105, S[1], 3); heap(.68, .098, S[2], 3);
    if (v % 2 === 0) { for (const q of [[-1, -.5], [1, -.5], [-1, .5], [1, .5]]) k.rod([q[0]*1.0, .85, q[1]], [q[0]*1.0, 2.15 + (q[1] > 0 ? .12 : 0), q[1]], .018, ...WOOD, 5); const sh = (y, d) => [0,1,2,3,4,5,6].map(i => { const t = i/6; return [[-1.12 + t*2.24, y + 2.16 - Math.sin(t*Math.PI*2)*.03 - Math.sin(t*Math.PI)*.1, -.62], [-1.12 + t*2.24, y + 2.29 - Math.sin(t*Math.PI)*.1, .62], [-1.12 + t*2.24, y + 2.27 - Math.sin(t*Math.PI)*.1, .62], [-1.12 + t*2.24, y + 2.14 - Math.sin(t*Math.PI*2)*.03 - Math.sin(t*Math.PI)*.1, -.62]]; }); k.loft(sh(0), (i) => [i % 2 ? 0x2d6d8f : 0xd8cfb4, .95, 0], { crease: .9 }); k.ball(0, 1.92, 0, .04, .055, .04, BULB, .3, 6, 6, 5); }
    k.rod([.3, 1.25, .1], [.75, 1.25, .1], .01, ...CHR, 4); k.rod([.52, .9, .1], [.52, 1.3, .1], .014, ...CHR, 4); for (const q of [.3, .75]) k.cyl(q, 1.08, .1, .09, .11, .03, ...CHR, 8); return { s: k.geo(), a }; };
  const carts = {};
  const addCart = (s, u, v) => { const c = carts[v] ||= cart(v), [x, z] = at(s, u, -.95), ry = SIDES[s].ry, m = mat4(x, 0, z, ry); b.add(c.s, M.surf, m); c.a.forEach(g => b.add(g, M.art, m)); rect(x, z, 2.3, 1.2, ry); if (v % 2 === 0) ctx.lamps.push({ x, y: 1.95, z, color: BULB, kind: 'bulb' }); };

  // --- garbage: knotted bags and loose litter
  const bag = seed => { const r = rng(seed), g = new THREE.SphereGeometry(1, 8, 5), p = g.attributes.position, sd = [r()*9, r()*9, r()*9]; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = .86 + .2*Math.sin(x*3.1 + sd[0])*Math.sin(z*3.7 + sd[1]) + .1*Math.sin(y*6 + sd[2] + x*4), n = y > .75 ? .55 : 1; p.setXYZ(i, x*f*n, Math.max(-.62, y*f*.85 + (y > .9 ? .35 : 0)), z*f*n); } g.computeVertexNormals(); return g; };
  const bags = [bag(3), bag(8), bag(15)];
  for (const [s, u] of [['Si',-34],['Si',38.6],['So',-26.6],['So',37],['Ni',35.6],['Ni',-32],['No',41.5],['Ei',-10.5],['Ei',21],['Wi',9.6],['Wi',-26],['Wo',27.5],['Eo',-28.4]]) { const k = new Kit(); for (let i = 0; i < 4; i++) { const r = .2 + R()*.1, a = i*1.7 + R(); k.add(bags[i % 3], mat4(i ? Math.cos(a)*.33 : 0, r*.62 + (i === 3 ? .2 : 0), i ? Math.sin(a)*.2 : 0, R()*6, 0, 0, r), [0x15161a, 0x1c1d22, 0x21457a, 0xb9b4a6][(R()*4)|0], .35, 0); } for (let i = 0; i < 4; i++) k.box((R()-.5)*1.4, .012, (R()-.5)*.7, .12 + R()*.1, .016, .08 + R()*.08, [0xc9bfa4, 0x9a2d2a, 0x38608a][i%3], .9, 0, R()*3); const [x, z] = at(s, u, .55); put(k, mat4(x, .15, z, SIDES[s].ry)); circ(x, z, .42); }

  // --- bollards, manholes, boards
  const bol = new Kit(); bol.cyl(0, .4, 0, .13, .11, .8, 0xe0b420, .8, 0, 9); bol.cyl(0, .42, 0, .127, .122, .2, 0x1a1a1a, .8, 0, 9); bol.ball(0, .8, 0, .11, .07, .11, 0xe0b420, .8, 0, 9, 4); const bg = bol.geo();
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const [a, c] of [[5.6, 39.45], [59.45, 37.2], [59.45, 35.6], [54.4, 39.45]]) { b.add(bg, M.surf, mat4(x*a, .15, z*c)); circ(x*a, z*c, .16); }
  const mh = new Kit(); mh.cyl(0, .005, 0, .42, .4, .05, 0x35342f, .75, -.3, 14, 0, 0, 0); mh.cyl(0, .026, 0, .33, .32, .02, 0x4a4842, .65, -.4, 12); for (let i = 0; i < 5; i++) mh.box(0, .046, -.2 + i*.1, .5 - Math.abs(i-2)*.09, .01, .035, 0x5a574f, .6, -.4); const mg = mh.geo();
  for (const [x, z] of [[-22,47.4],[27,46.6],[-49,47.2],[18,-46.7],[-31,-47.3],[67.2,-18],[66.6,26],[-67.3,-24],[-66.7,15],[67,47],[-67,-47],[1.5,30],[-1.2,-27]]) b.add(mg, M.surf, mat4(x, 0, z, x));
  const fr = new Kit(); for (const q of [-1, 1]) { fr.cbox(0, .52, q*.17, .74, .96, .035, ...WOOD, 0, -q*.2); } const fg = fr.geo();
  [['Si',-17,5],['Si',20,0],['Si',33.6,6],['So',9.8,3],['So',-15.8,2],['Ni',24.4,7],['Ni',-17.4,1],['No',33.4,6],['No',-24.8,4],['Ei',-4,2],['Ei',21.8+6,3],['Wi',-4,1],['Wi',23,5],['Wo',-17,7],['Eo',23.6,2]].forEach(([s, u, n]) => { const [x, z] = at(s, u, .75), m = mat4(x, .15, z, SIDES[s].h + Math.PI + (SIDES[s].d > 0 ? .5 : -.5)); b.add(fg, M.surf, m); for (const q of [0, 1]) b.add(panel('s' + n, .68, .88, new THREE.Matrix4().makeRotationY(q*Math.PI).multiply(mat4(0, .53, .215, 0, -.2))), M.art, m); circ(x, z, .42); });
  // tyre stacks at the puncture shops
  for (const [s, u] of [['Ni',-18.8],['Wi',-2.6]]) { const [x, z] = at(s, u, .6), k = new Kit(); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(.23, .085, 6, 12), mat4(R()*.05, .09 + i*.165, R()*.05, R(), Math.PI/2), 0x1d1d1e, .9, 0); k.add(new THREE.TorusGeometry(.23, .085, 6, 12), mat4(.42, .3, .1, 1.2, 0, .1), 0x242425, .9, 0); put(k, mat4(x, .15, z)); circ(x + .1, z, .42); }

  // --- containers, two high, across all eight stubs
  const COL = [0x8c2f22, 0x1f4a73, 0x2f6b4a, 0xb0641f, 0x6d7276, 0x7a1f2b, 0x2a5d66, 0xa8873a], cg = new Map();
  const container = (len, col, end, txt) => { const key = [len, col, end].join(); if (cg.has(key)) return cg.get(key); const k = new Kit(), H = 2.59, W = 2.44, C = [col, .62, 0], F = [col, .55, 0], L2 = len/2, D = .045;
    // corrugated long sides: +z detailed, -z coarser
    for (const [zs, per] of end ? [[1, 1.2], [-1, 1.2]] : [[1, .5], [-1, 6]]) { const n = Math.round((len - .3)/per), pr = [], x0 = -L2 + .15, p = (len - .3)/n; for (let i = 0; i < n; i++) for (const [a, d] of [[0, 0], [.3, 0], [.45, 1], [.85, 1]]) pr.push([x0 + (i + a)*p, zs*(W/2 - .02 - d*D)]); pr.push([-x0, zs*(W/2 - .02)]); const rg = y => pr.map(q => [q[0], y, q[1]]); const r = zs > 0 ? [rg(.15), rg(H - .12)] : [rg(H - .12), rg(.15)];
      const g = new THREE.BufferGeometry(), pos = []; for (let i = 0; i < pr.length - 1; i++) { const [A, B, E, G] = [r[0][i], r[0][i+1], r[1][i+1], r[1][i]]; pos.push(...A, ...B, ...E, ...A, ...E, ...G); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); k.add(g, null, ...C); }
    for (const z of end ? [-1, 1] : [1]) for (const y of [.075, H - .06]) k.box(0, y, z*(W/2 - .06), len - .2, y < 1 ? .15 : .12, .12, ...F); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(x*(L2 - .08), H/2, z*(W/2 - .08), .16, H - .3, .16, ...F); if (z > 0 || (end && x > 0)) for (const y of [.06, H - .06]) k.box(x*(L2 - .085), y, z*(W/2 - .08), .18, .125, .18, 0x4b4038, .8, 0); }
    k.box(0, H - .05, 0, len - .2, .04, W - .2, ...C); k.box(0, .12, 0, len - .2, .06, W - .2, ...DARK);
    for (const x of [-1, 1]) { k.box(x*(L2 - .1), H/2, 0, .08, H - .2, W - .3, ...C); if (end) for (const y of [.09, H - .08]) k.box(x*(L2 - .06), y, 0, .1, .16, W - .3, ...F); }
    if (end) for (const z of [-.78, -.33, .33, .78]) { k.rod([L2 - .015, .16, z], [L2 - .015, H - .16, z], .022, ...STEEL, 5); k.box(L2 - .01, 1.1, z + .1, .025, .05, .26, ...STEEL); for (const y of [2.25]) k.box(L2 - .03, y, z, .05, .08, .12, ...F); } k.box(L2 - .05, H/2, 0, .03, H - .3, .05, ...DARK);
    cg.set(key, k.geo()); return cg.get(key); };
  const jb = new Kit(); { const pr = x => [[x, 0, .3], [x, .12, .3], [x, .3, .16], [x, .85, .09], [x, .85, -.09], [x, .3, -.16], [x, .12, -.3], [x, 0, -.3]]; jb.loft([pr(-1), pr(1)], (i, j) => j === 7 ? DARK : CONC, { cap0: CONC, cap1: CONC, crease: .3 }); } const jg = jb.geo();
  const stubs = []; for (const s of [-1, 1]) for (const t of [-1, 1]) { stubs.push([s*BARRIER.x, t*47, s > 0 ? -Math.PI/2 : Math.PI/2, 1]); stubs.push([t*67, s*BARRIER.z, s > 0 ? Math.PI : 0, 0]); }
  stubs.forEach(([x, z, ry, ew], q) => { const base = mat4(x, .15, z, ry), orders = [[['E'],[12.19],[6.06]], [[6.06],[12.19],['E']], [[12.19],['E'],[6.06]], [[6.06],['E'],[12.19]]];
    for (let t = 0; t < 2; t++) { let a = -11 + .27; const o = orders[(q + t*(q % 2 ? 1 : 3)) % 4]; o.forEach(([L], i) => { const e = L === 'E', w = e ? 2.44 : L, cc = COL[(q*3 + t*5 + i*2) % COL.length], cx = a + w/2, j = (R()-.5)*.1; a += w + .33;
      const m = base.clone().multiply(e ? mat4(cx, t*2.6, 1.22 - 3.03 + j, -Math.PI/2) : mat4(cx, t*2.6, j)); b.add(container(e ? 6.06 : L, cc, e), M.surf, m); if (!e) b.add(panel('c' + ((q + i + t) % 4), L > 10 ? 4.6 : 3, L > 10 ? 1.1 : .72, mat4(L*.12, 1.45, 1.245)), M.art, m); }); }
    const k = new Kit(); for (let a = -6.4; a < 6.6; a += 1.6) k.box(a, -.08, -.0, .25, .14, 2.3, 0x4a3a2a, .95, 0); put(k, base);
    ctx.colliders.push(ew ? { x0: x - (x > 0 ? 1.35 : 5), x1: x + (x > 0 ? 5 : 1.35), z0: z - 11, z1: z + 11 } : { x0: x - 11, x1: x + 11, z0: z - (z > 0 ? 1.35 : 5), z1: z + (z > 0 ? 5 : 1.35) });
    const road = mat4(x, 0, z, ry); for (const [a, r, d] of [[-4.6, .08, 3], [-2.2, -.05, 3.1], [2.6, .04, 3.05], [5.0, -.1, 3.2]]) { const m = road.clone().multiply(mat4(a, 0, d, r)); b.add(jg, M.surf, m); b.add(panel('warn', 1.6, .3, mat4(0, .62, .165, 0, -.13)), M.art, m); const v = new THREE.Vector3(a, 0, d).applyMatrix4(road); rect(v.x, v.z, 2.1, .7, ry); }
    { const m = road.clone().multiply(mat4(.2, 0, 3.1)), f = new Kit(); for (const w of [-.8, .8]) { f.rod([w, 0, 0], [w, 1.45, 0], .03, ...STEEL, 5); f.rod([w, .02, -.35], [w, .02, .35], .025, ...STEEL, 4); f.ball(w, 1.52, 0, .07, .08, .07, 0xff7a1a, .3, 1.5, 7, 5); } f.cbox(0, 1.12, 0, 1.75, .44, .03, ...DARK); put(f, m); b.add(panel('keep', 1.7, .4, mat4(0, 1.12, .045)), M.art, m); const v = new THREE.Vector3(.2, 0, 3.1).applyMatrix4(road); rect(v.x, v.z, 1.8, .6, ry); } });

  // --- the alley: crates hug the walls, bulbs and cables high up
  const crate = new Kit(); crate.box(0, .24, 0, .68, .46, .48, 0x33261a, .95, 0); for (const z of [-.25, .25]) { for (const y of [.07, .24, .41]) crate.box(0, y, z, .72, .125, .024, [0x8a6a42, 0x9b7a4e, 0x7c5d38][(y*5)|0], .9, 0); for (const x of [-.31, .31]) crate.box(x, .24, z*1.09, .06, .48, .02, 0x6f5232, .9, 0); } for (const x of [-.35, .35]) for (const y of [.07, .24, .41]) crate.box(x, y, 0, .024, .125, .5, 0x8a6a42, .9, 0); for (let i = 0; i < 4; i++) crate.box(0, .475, -.19 + i*.127, .72, .02, .1, 0x94734a, .9, 0);const crg = crate.geo();
  for (const [x, z, n] of [[-4.55,24,3],[4.5,27.5,2],[-4.5,33,1],[4.55,-23.5,2],[-4.5,-28,3],[4.5,-32.5,1]]) { for (let i = 0; i < n; i++) b.add(crg, M.surf, mat4(x + (i === 1 ? .04 : 0), i === 2 ? .495 : 0, z + (i === 1 ? .84 : i === 2 ? .4 : 0), Math.PI/2 + (i - 1)*.08)); ctx.colliders.push({ x0: x - .3, x1: x + .3, z0: z - .45, z1: z + (n > 1 ? 1.25 : .45) }); }
  for (const z of [22, 27, 32, -22, -27, -32]) { const y = 5.35; wire([-5, y, z], [5, y + .2, z + 1.2], .45, 12); const k = new Kit(); for (let i = 1; i < 6; i++) { const t = i/6, X = -5 + 10*t, Y = y + .2*t - .45*4*t*(1-t), Z = z + 1.2*t; k.rod([X, Y, Z], [X, Y - .13, Z], .02, ...DARK, 4); k.ball(X, Y - .2, Z, .05, .065, .05, BULB, .3, 6, 7, 5); } put(k); ctx.lamps.push({ x: 0, y: y - .5, z: z + .6, color: BULB, kind: 'bulb' }); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wire([5, 5.4 + i*.22, s*(5 + i*.8)], [-5, 5.6 + i*.3, s*(20.6 + i*.5)], .4 + R()*.4, 12);

  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const wl = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x26262b })); wl.name = 'wires'; wl.matrixAutoUpdate = false; ctx.scene.add(wl);
  return { lens, addCart, circ, rect };
}
