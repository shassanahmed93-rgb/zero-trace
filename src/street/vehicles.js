// Vehicle geometry builders. Local space: origin on the ground under the centre, forward = +z, driver sits on the right (-x).
// buildVehicle(type,{color,lit}) -> { surf, art|null, wheels:[{x,y,z,r,w,steer}], len, wid, hei }   (surf: SURF material, art: atlas material)
// types: hatch sedan van ambulance rickshaw bike minibus
import * as THREE from 'three';
import { Kit, LiteKit, PAINT, mat4, panel, recolor, artColor, mergeArt } from './kit.js';
import { region } from './atlas.js';
const GLASS = [0x0c1216, .09, 0], DARK = [0x17181a, .75, 0], RUB = [0x1b1b1c, .9, 0], CHR = [0xc9ccd0, .22, -.9], STEEL = [0x8f959b, .4, -.6], UNDER = [0x0b0b0c, 1, 0];
const PT = [PAINT, .3, 0];
let LITE = false; const newKit = () => LITE ? new LiteKit() : new Kit();
const side = j => j < 6 ? j : j < 12 ? 11 - j : -1;

// rows: [z, belt, halfW at belt, top, halfW at top, tag of the span to the next row]
function shell(k, o) {
  const { W, sill, r, paint, crown = .03 } = o, ax = o.wheels, rows = LITE ? o.rows.filter((q, i) => q[5] !== 'gap' && i !== 1) : o.rows, hw = W / 2, R = r + .055, zs = new Map();
  rows.forEach((q, i) => zs.set(q[0], i));
  const add = z => { if (z < rows[0][0] && z > rows[rows.length-1][0] && ![...zs.keys()].some(a => Math.abs(a - z) < .012)) zs.set(z, -1); };
  for (const a of ax) { for (const c of LITE ? [.62, .995] : [0, .7, .995]) { add(a + R*c); add(a - R*c); } add(a + R + .014); add(a - R - .014); }
  const Z = [...zs.keys()].sort((a, b) => b - a), tags = [], rings = Z.map(z => {
    let i = 0; while (i < rows.length - 2 && rows[i+1][0] >= z) i++;
    if (z <= rows[rows.length-1][0]) i = rows.length - 2;
    const a = rows[i], b = rows[i+1], t = (a[0] - z) / (a[0] - b[0]), L = n => a[n] + (b[n] - a[n]) * t;
    tags.push(t > .999 ? b[5] : a[5]);
    let bot = o.sillAt ? o.sillAt(z) : sill; for (const w of ax) { const d = Math.abs(z - w); if (d < R) bot = Math.max(bot, r + Math.sqrt(R*R - d*d)); }
    const belt = L(1), wb = L(2), top = L(3), wt = L(4), ws = Math.min(hw, wb + .035), m1 = bot + (belt - bot) * .4;
    const h = [[ws*.965, bot, z], [ws, m1, z], [ws, belt - .07 * Math.min(1, (belt - bot) * 2), z], [wb, belt, z], [wt, top - .025, z], [wt*.84, top, z], [0, top + crown, z]];
    return h.concat([5,4,3,2,1,0].map(q => [-h[q][0], h[q][1], z]));
  });
  k.loft(rings, (i, j) => side(j) < 0 ? UNDER : paint(tags[i], side(j), Z[i], j < 6 ? 1 : -1), { cap0: o.cap0, cap1: o.cap1, crease: o.crease || .62 });
}
const carPaint = (t, j) => {
  if (t === 'gap' && j < 3) return DARK;
  if (j === 3) return t === 'ws' || t === 'win' ? GLASS : t === 'gap' || t === 'pil' ? DARK : PT;
  if (j === 5 && (t === 'ws' || t === 'rg')) return GLASS;
  return PT;
};
function plate(art, n, z, y, back, tilt = 0) { art.push({ n, w: .42, h: .16, m: mat4(0, y, z, back ? Math.PI : 0, tilt) }); }   // plate number is filled in by buildVehicle

function lights(k, o, lit) {
  const { x, y, z, w = .13, h = .09 } = o.head, t = o.tail;
  for (const s of [-1, 1]) {
    k.ball(s*x, y, z + .02, w, h, .055, lit ? 0xfff0d0 : 0xdfe6ea, .1, lit ? 4 : 0, 8, 4);
    k.cbox(s*(x + w + .035), y - .01, z - .035, .06, h*1.6, .07, 0xd9791a, .3, 0);
    k.cbox(s*t.x, t.y, t.z, t.w, t.h, .07, 0x8e0f10, .25, lit ? 1.6 : 0); k.cbox(s*(t.x - t.w*.5 - .03), t.y, t.z, .06, t.h, .06, 0xd8d8d8, .25, 0);
  }
}
function mirrors(k, x, y, z) { for (const s of [-1, 1]) { k.rod([s*x, y - .04, z], [s*(x + .1), y, z], .012, ...DARK, 4); k.cbox(s*(x + .15), y + .02, z, .14, .1, .05, ...DARK); } }

function hatch(lit) {
  const k = newKit(), art = [], L = 1.74;
  shell(k, { W: 1.48, sill: .21, wheels: [1.12, -1.1], r: .27, crown: .035, paint: carPaint, cap0: PT, cap1: PT, rows: [
    [L, .55, .56, .58, .48, 'n'], [1.69, .63, .64, .68, .56, 'n'], [1.55, .72, .69, .77, .6, 'h'], [.92, .83, .70, .90, .61, 'h'], [.8, .86, .70, .93, .62, 'ws'],
    [.71, .865, .705, 1.0, .61, 'gap'], [.695, .866, .705, 1.01, .61, 'ws'], [.24, .87, .71, 1.38, .54, 'win'], [-.17, .88, .71, 1.41, .55, 'gap'], [-.185, .88, .71, 1.41, .55, 'win'],
    [-.88, .88, .70, 1.39, .54, 'gap'], [-.895, .88, .70, 1.39, .54, 'win'], [-1.2, .88, .69, 1.36, .53, 'pil'], [-1.32, .88, .685, 1.34, .52, 'rg'], [-1.6, .87, .67, .96, .58, 'b'], [-1.68, .82, .65, .87, .56, 'b'], [-1.73, .6, .6, .64, .5, 'b']] });
  k.cbox(0, .37, L-.02, 1.44, .15, .16, 0x2a2b2d, .6, 0); k.cbox(0, .37, -1.71, 1.42, .15, .16, 0x2a2b2d, .6, 0);
  k.cbox(0, .57, L-.015, .66, .1, .05, ...DARK); for (let i = 0; i < 2; i++) k.box(0, .55+i*.04, L+.014, .62, .01, .01, ...CHR);
  lights(k, { head: { x: .5, y: .585, z: L-.055 }, tail: { x: .57, y: .73, z: -1.68, w: .13, h: .17 } }, lit); mirrors(k, .7, .93, .6);
  for (const s of [-1, 1]) { k.box(s*.742, .72, -.05, .02, .025, .13, ...CHR); k.box(s*.738, .72, -.75, .02, .025, .13, ...CHR); k.box(s*.752, .52, -.1, .015, .035, 1.7, ...DARK); }
  for (const s of [-1, 1]) k.rod([s*.1 - .05, .965, .77], [s*.1 + .32, 1.06, .67], .008, ...DARK, 3);
  plate(art, 1, L+.075, .38); plate(art, 1, -1.725, .66, true, .12);
  return { k, art, wheels: axles(.63, 1.12, -1.1, .27, .16), len: 3.55, wid: 1.5, hei: 1.45 };
}
function sedan(lit) {
  const k = newKit(), art = [], L = 2.13;
  shell(k, { W: 1.68, sill: .22, wheels: [1.35, -1.25], r: .3, crown: .035, paint: carPaint, cap0: PT, cap1: PT, rows: [
    [L, .56, .66, .6, .58, 'n'], [2.08, .66, .74, .71, .66, 'n'], [1.93, .74, .78, .79, .69, 'h'], [1.0, .86, .80, .92, .70, 'h'], [.84, .89, .80, .95, .70, 'ws'],
    [.75, .89, .80, 1.01, .69, 'gap'], [.735, .89, .80, 1.02, .69, 'ws'], [.2, .9, .80, 1.4, .58, 'win'], [-.22, .905, .80, 1.43, .59, 'gap'], [-.235, .905, .80, 1.43, .59, 'win'],
    [-.93, .91, .795, 1.4, .58, 'gap'], [-.945, .91, .795, 1.4, .58, 'win'], [-1.12, .91, .79, 1.36, .57, 'pil'], [-1.2, .915, .785, 1.33, .565, 'rg'], [-1.6, .92, .77, .98, .66, 'b'], [-2.02, .9, .74, .95, .64, 'b'], [-2.1, .8, .71, .84, .6, 'b'], [-2.14, .58, .66, .62, .56, 'b']] });
  k.cbox(0, .38, L-.02, 1.62, .17, .18, PAINT, .4, 0); k.cbox(0, .38, -2.12, 1.6, .17, .18, PAINT, .4, 0); k.box(0, .38, L+.073, 1.1, .05, .012, ...DARK); 
  k.cbox(0, .58, L-.01, .72, .13, .05, ...DARK); for (let i = 0; i < 3; i++) k.box(0, .545+i*.035, L+.02, .68, .01, .01, ...CHR);
  lights(k, { head: { x: .585, y: .6, z: L-.055, w: .15, h: .075 }, tail: { x: .54, y: .74, z: -2.085, w: .3, h: .13 } }, lit); mirrors(k, .8, .95, .64);
  for (const s of [-1, 1]) { k.box(s*.832, .74, -.1, .02, .025, .14, ...CHR); k.box(s*.828, .74, -.82, .02, .025, .14, ...CHR); k.box(s*.842, .5, -.05, .012, .03, 2.0, ...CHR); }
  for (const s of [-1, 1]) k.rod([s*.12 - .05, .985, .81], [s*.12 + .36, 1.08, .7], .008, ...DARK, 3);
  plate(art, 2, L+.09, .4); plate(art, 2, -2.16, .58, true, .1);
  return { k, art, wheels: axles(.71, 1.35, -1.25, .3, .18), len: 4.35, wid: 1.72, hei: 1.47 };
}
function van(lit, amb) {
  const k = newKit(), art = [], L = 1.72;
  const p = (t, j) => t === 'gap' && j < 4 ? DARK : j === 3 ? (t === 'ws' || t === 'win' ? (amb && t === 'win' ? [0xcfd8da, .3, 0] : GLASS) : t === 'pil' ? PT : PT) : j === 5 && t === 'ws' ? GLASS : j === 5 && t === 'rg' ? GLASS : PT;
  shell(k, { W: 1.5, sill: .24, wheels: [1.08, -1.02], r: .27, crown: .04, paint: p, cap0: PT, cap1: PT, rows: [
    [L, .62, .62, .66, .56, 'n'], [1.69, .86, .68, .9, .62, 'n'], [1.62, .98, .7, 1.03, .64, 'ws'], [1.2, 1.0, .715, 1.66, .6, 'ws'], [1.08, 1.0, .72, 1.75, .6, 'win'],
    [.45, 1.0, .72, 1.78, .6, 'gap'], [.435, 1.0, .72, 1.78, .6, 'win'], [-.5, 1.0, .72, 1.78, .6, 'gap'], [-.515, 1.0, .72, 1.78, .6, 'win'],
    [-1.4, 1.0, .715, 1.76, .6, 'pil'], [-1.56, 1.0, .71, 1.72, .59, 'rg'], [-1.69, .98, .7, 1.1, .64, 'b'], [-1.73, .7, .68, .74, .6, 'b']] });
  k.cbox(0, .38, L, 1.46, .17, .12, 0x34363a, .6, 0); k.cbox(0, .38, -1.73, 1.46, .17, .12, 0x34363a, .6, 0);
  k.cbox(0, .6, L-.005, .62, .1, .05, ...DARK);
  lights(k, { head: { x: .47, y: .64, z: L-.04, w: .11, h: .1 }, tail: { x: .61, y: .72, z: -1.72, w: .12, h: .24 } }, lit); mirrors(k, .72, 1.12, 1.3);
  for (const s of [-1, 1]) { k.box(s*.755, .55, .1, .012, .04, 1.6, 0x55585c, .6, 0); k.box(s*.757, .8, -.42, .02, .03, .12, ...DARK); k.box(s*.757, .82, .58, .02, .03, .12, ...DARK); }
  for (const s of [-1, 1]) k.rod([s*.25, 1.07, 1.64], [s*.25 + .3, 1.2, 1.55], .009, ...DARK, 3);
  plate(art, 4, L+.066, .4); plate(art, 4, -1.795, .4, true);
  if (amb) { k.cbox(0, 1.86, .9, .9, .11, .22, 0x9b1010, .2, .8); k.cbox(0, 1.86, .9, .2, .12, .23, 0xeeeeee, .3, 0);
    for (const s of [-1, 1]) art.push(panel('amb', 1.75, .33, mat4(s*.782, .79, -.02, s*Math.PI/2))); art.push(panel('ambBack', .62, .24, mat4(0, .8, -1.775, Math.PI))); }
  else for (const s of [-1, 1]) { k.rod([s*.5, 1.88, .7], [s*.5, 1.88, -1.3], .015, ...STEEL, 4); for (const z of [.5, -.4, -1.2]) k.rod([-.5, 1.88, z], [.5, 1.88, z], .012, ...STEEL, 4); for (const z of [.6, -1.2]) k.rod([s*.5, 1.78, z], [s*.5, 1.88, z], .012, ...STEEL, 4); }
  return { k, art, wheels: axles(.63, 1.08, -1.02, .27, .16), len: 3.6, wid: 1.54, hei: 1.9 };
}
function axles(x, f, b, r, w) { return [[-x, f, 1], [x, f, 1], [-x, b, 0], [x, b, 0]].map(([x, z, s]) => ({ x, y: r, z, r, w, steer: s })); }

function rickshaw(lit, variant = 0, driver = false) {
  const k = newKit(), art = [], Y = [0xe8b31c, .45, 0], CAN = [[0x1a1c1b, 0x1d3f2a, 0x20242e][variant], .9, 0];
  // floor pan and front cowl
  k.cbox(0, .3, -.1, 1.16, .1, 1.5, ...DARK);
  const cowl = (z, w, y0, y1, d = 0) => [[w, y0, z], [w, y0 + (y1-y0)*.55, z], [w*.86, y1 - .06, z + d], [w*.5, y1, z + d], [0, y1 + .015, z + d], [-w*.5, y1, z + d], [-w*.86, y1 - .06, z + d], [-w, y0 + (y1-y0)*.55, z], [-w, y0, z]];
  k.loft([cowl(1.3, .1, .44, .7), cowl(1.25, .19, .38, .82), cowl(1.08, .3, .34, .93), cowl(.82, .46, .27, .99), cowl(.62, .57, .26, 1.0)], (i, j) => j === 8 ? UNDER : i === 3 && (j === 0 || j === 7) ? Y : PT, { cap0: PT, cap1: DARK, crease: .8 });
  // rear body
  const rear = (z, w, y0, y1) => [[w*.95, y0, z], [w, y0 + .12, z], [w, y1 - .1, z], [w*.95, y1, z], [-w*.95, y1, z], [-w, y1 - .1, z], [-w, y0 + .12, z], [-w*.95, y0, z]];
  k.loft([rear(-.28, .58, .26, .66), rear(-.36, .62, .42, .8), rear(-.62, .635, .5, 1.0), rear(-1.0, .635, .5, 1.06), rear(-1.25, .62, .36, 1.06), rear(-1.31, .58, .34, 1.0)], (i, j) => j === 7 ? UNDER : (j === 1 || j === 5) && i > 1 ? Y : PT, { cap0: DARK, cap1: PT, crease: .7 });
  for (const s of [-1, 1]) { k.cbox(s*.58, .36, .17, .06, .2, .92, PAINT, .35, 0); k.box(s*.617, .4, .17, .01, .03, .9, ...Y); k.cbox(s*.6, .47, -.8, .13, .05, .62, ...DARK); }
  // canopy: one bent sheet with thickness
  const can = (z, w, y0, y1) => { const a = [[w, y0, z], [w*.98, y1 - .1, z], [w*.8, y1 - .015, z], [w*.4, y1 + .03, z], [0, y1 + .04, z], [-w*.4, y1 + .03, z], [-w*.8, y1 - .015, z], [-w*.98, y1 - .1, z], [-w, y0, z]]; return a.concat(a.map(p => [p[0]*.96, p[1] - (Math.abs(p[0]) > w*.9 ? 0 : .025), z]).reverse()); };
  k.loft([can(.66, .5, 1.52, 1.62), can(.55, .57, 1.48, 1.69), can(.0, .61, 1.47, 1.72), can(-.45, .625, 1.46, 1.73), can(-.55, .63, .98, 1.73), can(-1.08, .63, 1.0, 1.71), can(-1.24, .6, 1.02, 1.62)], (i, j) => i === 2 && j > 0 && j < 8 ? Y : CAN, { cap0: Y, cap1: CAN, crease: .8 });
  k.cbox(0, 1.31, -1.235, 1.14, .62, .03, ...CAN); k.cbox(0, 1.42, -1.262, .5, .2, .02, ...GLASS);
  for (const s of [-1, 1]) { k.rod([s*.54, .98, .62], [s*.51, 1.56, .57], .02, ...Y, 5); k.rod([s*.59, .4, -.3], [s*.59, 1.5, -.3], .018, ...STEEL, 5); }
  k.box(0, 1.27, .6, 1.02, .52, .012, 0x27343a, .06, 0, 0, -.09); k.rod([-.52, 1.0, .635], [.52, 1.0, .635], .022, ...Y, 5); k.rod([-.5, 1.54, .59], [.5, 1.54, .59], .022, ...Y, 5); k.rod([-.3, 1.02, .65], [.1, 1.4, .62], .008, ...DARK, 3);
  // inside: seats, bar, meter
  k.cbox(0, .58, .02, .5, .14, .32, 0x5b1a1e, .6, 0); k.cbox(0, .72, -.62, 1.08, .16, .4, 0x7a1f24, .6, 0); k.cbox(0, 1.06, -.93, 1.08, .5, .1, 0x7a1f24, .6, 0, 0, .12);
  k.rod([-.33, 1.0, .42], [.33, 1.0, .42], .015, ...CHR, 5); k.rod([0, .4, .74], [0, 1.0, .43], .025, ...DARK, 5); for (const s of [-1, 1]) k.rod([s*.33, 1.0, .42], [s*.23, 1.0, .42], .024, ...RUB, 5);
  // lights, mudguard, bumper
  for (const s of [-1, 1]) { k.ball(s*.33, .74, 1.02, .07, .07, .05, lit ? 0xfff0d0 : 0xdfe6ea, .1, lit ? 4 : 0, 8, 5); k.cbox(s*.54, .92, -1.31, .1, .12, .04, 0x8e0f10, .25, lit ? 1.6 : 0); k.ball(s*.56, .86, .7, .035, .035, .035, 0xd9791a, .3, 0, 6, 4);
    k.rod([s*.52, 1.12, .62], [s*.68, 1.16, .66], .009, ...CHR, 4); k.cbox(s*.7, 1.19, .66, .1, .13, .025, ...CHR); }
  k.pipe([[-.32, .36, 1.12], [-.2, .4, 1.36], [0, .41, 1.42], [.2, .4, 1.36], [.32, .36, 1.12]], .018, ...CHR, 5, 8); k.rod([-.5, .34, -1.38], [.5, .34, -1.38], .025, ...CHR, 6); for (const s of [-1, 1]) k.rod([s*.4, .4, -1.25], [s*.4, .34, -1.38], .015, ...CHR, 4);
  arc(k, 1.0, .21, .3, .11, .15, 2.6, [PAINT, .35, 0]);
  art.push(panel('r' + variant, .88, .46, mat4(0, .74, -1.345, Math.PI))); art.push(panel('p' + (8 + variant), .34, .13, mat4(0, .43, -1.345, Math.PI)));
  if (driver) seated(k, 0, .65, -.02, [0x9db4c4, 0xd8cfb8, 0x6f7f5c][variant]);
  return { k, art, wheels: [{ x: 0, y: .21, z: 1.0, r: .21, w: .1, steer: 1 }, { x: -.52, y: .21, z: -.78, r: .21, w: .11, steer: 0 }, { x: .52, y: .21, z: -.78, r: .21, w: .11, steer: 0 }], len: 2.85, wid: 1.36, hei: 1.78 };
}
// mudguard strip over a wheel at z, axle height y
function arc(k, z, y, r, hw, a0, a1, p, n = 7) {
  if (LITE) n = 3; const rings = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0)*i/n, c = Math.cos(a), s = Math.sin(a), q = r - .02; rings.push([[hw, y + s*q, z + c*q], [hw*.7, y + s*r, z + c*r], [-hw*.7, y + s*r, z + c*r], [-hw, y + s*q, z + c*q], [-hw*.7, y + s*(q-.004), z + c*(q-.004)], [hw*.7, y + s*(q-.004), z + c*(q-.004)]]); }
  k.loft(rings, () => p, { crease: 1 });
}
// simple seated person (driver), hip at x,y,z
function seated(k, x, y, z, shirt, skin = 0x8a5a3c) {
  const C = [shirt, .9, 0], S = [skin, .7, 0];
  k.ball(x, y + .08, z, .19, .13, .15, ...C, 8, 5); k.ball(x, y + .33, z - .02, .2, .3, .13, ...C, 8, 7); k.cyl(x, y + .62, z, .055, .05, .12, ...S, 6); k.ball(x, y + .76, z + .01, .088, .115, .1, ...S, 8, 7); k.ball(x, y + .8, z - .015, .094, .095, .105, 0x15110f, .9, 0, 8, 6);
  for (const s of [-1, 1]) { k.rod([x + s*.21, y + .5, z], [x + s*.27, y + .27, z + .12], .05, ...C, 6, .043); k.rod([x + s*.27, y + .27, z + .12], [x + s*.27, y + .36, z + .4], .04, ...S, 6, .03); k.rod([x + s*.09, y + .05, z], [x + s*.12, y + .05, z + .38], .085, ...C, 6, .07); k.rod([x + s*.12, y + .05, z + .38], [x + s*.12, y - .26, z + .46], .07, ...C, 6, .05); }
}
function bike(lit) {
  const k = newKit(), art = [], F = [.62, .29], B = [-.6, .29], FR = [0x141414, .4, 0];
  k.rod([0, .84, .4], [0, .42, .3], .025, ...FR); k.rod([0, .82, .38], [0, .68, -.35], .025, ...FR); k.rod([0, .42, .3], [0, .34, -.12], .022, ...FR); k.rod([0, .34, -.12], [0, .68, -.35], .022, ...FR);
  for (const s of [-1, 1]) { k.rod([s*.07, .34, -.12], [s*.08, .29, B[0]], .018, ...FR, 4); k.rod([s*.1, .3, B[0]], [s*.1, .68, -.5], .024, ...CHR, 5); k.rod([s*.085, .29, F[0]], [s*.075, .86, .41], .022, ...CHR, 5); k.rod([s*.06, .7, -.35], [s*.09, .64, -.85], .015, ...FR, 4); }
  const tk = (z, w, y0, y1) => [[w*.7, y0, z], [w, (y0+y1)/2, z], [w*.72, y1 - .02, z], [0, y1, z], [-w*.72, y1 - .02, z], [-w, (y0+y1)/2, z], [-w*.7, y0, z]];
  k.loft([tk(.4, .05, .76, .85), tk(.34, .1, .72, .93), tk(.18, .125, .71, .95), tk(0, .11, .71, .91), tk(-.1, .07, .71, .82)], (i, j) => j === 1 || j === 4 ? [PAINT, .2, 0] : j === 6 ? UNDER : [PAINT, .25, 0], { cap0: PT, cap1: PT, crease: 1.1 });
  k.ball(0, .955, .16, .03, .012, .03, ...CHR, 6, 3); for (const s of [-1, 1]) k.box(s*.124, .83, .18, .012, .018, .2, ...CHR);
  const st = (z, w, y) => [[w, y - .07, z], [w, y - .01, z], [w*.6, y + .012, z], [-w*.6, y + .012, z], [-w, y - .01, z], [-w, y - .07, z]];
  k.loft([st(-.06, .08, .8), st(-.2, .11, .79), st(-.5, .125, .8), st(-.8, .11, .83)], () => [0x16130f, .55, 0], { cap0: DARK, cap1: DARK, crease: .9 });
  k.cyl(0, .4, .02, .1, .1, .2, ...STEEL, 8, 0, 0, Math.PI/2); k.cbox(0, .37, -.08, .2, .18, .26, ...STEEL); k.cyl(0, .48, .18, .055, .055, .2, 0x6d7276, .5, -.5, 7, 0, 1.2); for (let i = 0; i < 3; i++) k.box(0, .455 + i*.028, .15 + i*.055, .14, .15, .012, ...STEEL, 0, 1.2-1.57);
  k.pipe([[-.05, .46, .27], [-.09, .3, .26], [-.11, .22, .05], [-.12, .25, -.35], [-.13, .32, -.62]], .02, ...CHR, 4, 6); k.rod([-.13, .27, -.38], [-.14, .36, -.82], .036, ...CHR, 7);
  k.pipe([[-.34, 1.0, .28], [-.2, 1.02, .36], [0, .95, .42], [.2, 1.02, .36], [.34, 1.0, .28]], .012, ...CHR, 4, 6); for (const s of [-1, 1]) { k.rod([s*.36, 1.0, .27], [s*.24, 1.015, .335], .018, ...RUB, 5); k.rod([s*.2, 1.02, .36], [s*.27, 1.17, .34], .006, ...CHR, 3); k.ball(s*.28, 1.2, .34, .05, .04, .015, ...CHR, 7, 4); k.ball(s*.15, .87, .47, .025, .025, .035, 0xd9791a, .3, 0, 5, 4); }
  k.ball(0, .87, .47, .09, .09, .09, ...DARK, 7, 4); k.ball(0, .87, .505, .076, .076, .065, lit ? 0xfff0d0 : 0xdfe6ea, .1, lit ? 4 : 0, 7, 4); k.cbox(0, .98, .43, .16, .06, .08, ...DARK, 0, -.5);
  arc(k, F[0], .29, .335, .055, .5, 2.7, [PAINT, .3, 0], 4); arc(k, B[0], .29, .345, .065, .2, 2.75, CHR, 5); k.cbox(0, .67, -.93, .1, .08, .05, 0x8e0f10, .25, lit ? 1.6 : 0);
  k.pipe([[-.12, .78, -.6], [-.13, .9, -.86], [0, .92, -.92], [.13, .9, -.86], [.12, .78, -.6]], .01, ...CHR, 3, 6); k.rod([-.2, .3, -.02], [.2, .3, -.02], .012, ...STEEL, 4); k.rod([.08, .3, -.05], [.2, .02, -.12], .01, ...STEEL, 4);
  k.box(0, .52, -.945, .2, .13, .01, ...DARK, 0, .15); art.push({ n: 10, w: .19, h: .1, m: mat4(0, .52, -.965, Math.PI, -.15) });
  return { k, art, wheels: [{ x: 0, y: .29, z: F[0], r: .29, w: .075, steer: 1, spoke: 1 }, { x: 0, y: .29, z: B[0], r: .29, w: .075, steer: 0, spoke: 1 }], len: 2.0, wid: .72, hei: 1.2 };
}
function minibus(lit) {
  const k = newKit(), art = [], L = 3.15, SILL = .42, BELT = 1.42, WT = 2.08, RW = [1.95, -1.75], r = .4, hw = 1.02;
  const wins = [[2.75, 1.95], [1.75, 1.0], [.9, .15], [.05, -.7], [-.8, -1.55], [-1.65, -2.4]], rows = [];
  const row = (z, tag, i = 0) => rows.push([z, BELT - (i ? .02 : 0), hw - i, 0, 0, tag]);
  row(L, 'n', .09); row(L - .07, 'n', .02); for (const [a, b] of wins) { row(a, 'win'); row(b, 'p'); } row(-2.98, 'p', .01); row(-L, 'p', .07);
  const R = r + .07, zs = new Set(rows.map(q => q[0])); for (const a of RW) for (const c of [0, .7, .995, 1.03]) { zs.add(a + R*c); zs.add(a - R*c); }
  const Z = [...zs].sort((a, b) => b - a), T = [], bot = z => { let b = SILL; for (const a of RW) { const d = Math.abs(z - a); if (d < R) b = Math.max(b, r + Math.sqrt(R*R - d*d)); } return b; };
  const rings = Z.map(z => { let i = 0; while (i < rows.length - 2 && rows[i+1][0] >= z) i++; const a = rows[i], b = rows[i+1], t = Math.min(1, (a[0]-z)/(a[0]-b[0])), w = a[2] + (b[2]-a[2])*t; T.push(t >= .999 ? b[5] : a[5]);
    const e = 1 - (hw - w)*.35, h = [[w*.97, bot(z), z], [w, bot(z) + .06, z], [w, BELT, z], [w*.985, WT, z], [w*.95, 2.38*e, z], [w*.74, 2.5*e, z], [0, 2.55*e, z]]; return h.concat([5,4,3,2,1,0].map(q => [-h[q][0], h[q][1], z])); });
  const CREAM = [0xe9dfc2, .45, 0], doorZ = [2.75, 1.95];
  k.loft(rings, (i, j) => { const q = side(j); if (q < 0) return UNDER; if (q === 2 && T[i] === 'win') return GLASS; if (q === 1 && j < 6 && Z[i] <= doorZ[0] && Z[i] > doorZ[1]) return PT; return q === 5 ? CREAM : q === 2 ? [0x0d6b46, .4, 0] : PT; }, { cap0: PT, cap1: PT, crease: .65 });
  // painted sides: follow the arches
  for (const s of [-1, 1]) for (const [y0, y1, reg] of [[0, BELT - .03, 'busSide'], [2.1, 2.34, 'busBand']]) {
    const zz = [...new Set([2.98, ...Z.filter(z => z < 2.98 && z > -2.9), -2.9])], pos = [], uv = [], [u0, v0, u1, v1] = region(reg);
    for (let i = 0; i < zz.length - 1; i++) { const q = [[zz[i], y0 || bot(zz[i]) + .05], [zz[i+1], y0 || bot(zz[i+1]) + .05], [zz[i+1], y1], [zz[i], y1]].map(([z, y]) => ({ p: [s*(hw + (y0 ? .0 : .028)), y, z], t: [u0 + (u1-u0)*(s > 0 ? (2.98 - z)/5.88 : 1 - (2.98 - z)/5.88), v0 + (v1-v0)*(y0 ? (y - y0)/(y1 - y0) : (y - SILL)/(y1 - SILL))] }));
      if (Math.abs(zz[i] - zz[i+1]) < 1e-4) continue; for (const a of s > 0 ? [0,1,2,0,2,3] : [0,2,1,0,3,2]) { pos.push(...q[a].p); uv.push(...q[a].t); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); art.push(artColor(g));
  }
  // front: windscreen, grille, crown (taj), visor, bumper
  k.box(0, 1.73, L + .005, 1.72, .62, .02, ...GLASS); k.box(0, 1.73, L + .02, .035, .62, .02, ...CHR); for (const y of [1.41, 2.05]) k.box(0, y, L + .02, 1.8, .035, .03, ...CHR);
  k.cbox(0, 1.0, L + .015, 1.0, .34, .05, ...DARK); for (let i = 0; i < 6; i++) k.box(0, .87 + i*.052, L + .05, .96, .016, .012, ...CHR); art.push(panel('busRoute', .7, .2, mat4(-.35, 1.9, L + .05)));
  k.cbox(0, 2.52, L - .12, 1.96, .52, .18, PAINT, .4, 0); art.push(panel('busCrown', 1.9, .5, mat4(0, 2.52, L - .0))); for (let i = 0; i < 7; i++) k.ball(-.87 + i*.29, 2.8, L - .12, .045, .07, .045, ...(i % 2 ? CHR : [0xe8b31c, .3, 0]), 6, 4);
  k.cbox(0, .52, L + .1, 2.06, .2, .16, ...CHR); k.cbox(0, .52, -L - .08, 2.04, .2, .14, ...CHR); for (let i = 0; i < 11; i++) k.rod([-.9 + i*.18, .42, L + .12], [-.9 + i*.18, .27 + (i % 2)*.03, L + .12], .008, ...CHR, 3);
  for (const s of [-1, 1]) { k.ball(s*.74, .98, L + .02, .15, .15, .05, ...CHR, 10, 5); k.ball(s*.74, .98, L + .045, .12, .12, .05, lit ? 0xfff0d0 : 0xdfe6ea, .1, lit ? 4 : 0, 10, 5); k.ball(s*.74, .74, L + .02, .06, .06, .04, 0xd9791a, .3, lit ? 1 : 0, 7, 4);
    k.cbox(s*.85, .85, -L - .02, .16, .34, .06, 0x8e0f10, .25, lit ? 1.6 : 0); k.rod([s*.95, 2.0, L - .05], [s*1.18, 1.95, L + .12], .014, ...CHR, 4); k.cbox(s*1.2, 1.78, L + .12, .13, .3, .05, ...CHR); }
  // rear art, ladder, roof rack
  art.push(panel('busRear', 1.7, 1.55, mat4(0, 1.42, -L - .03, Math.PI))); art.push(panel('p7', .42, .16, mat4(0, .53, -L - .165, Math.PI))); art.push(panel('p7', .42, .16, mat4(0, .53, L + .195)));
  for (const x of [.6, .92]) k.rod([x, .7, -L - .1], [x, 2.6, -L - .1], .016, ...CHR, 5); for (let i = 0; i < 6; i++) k.rod([.6, .85 + i*.3, -L - .1], [.92, .85 + i*.3, -L - .1], .012, ...CHR, 4);
  for (const s of [-1, 1]) { k.rod([s*.82, 2.68, 2.4], [s*.82, 2.68, -2.9], .018, ...CHR, 5); for (let i = 0; i < 5; i++) k.rod([s*.82, 2.44, 2.3 - i*1.28], [s*.82, 2.68, 2.3 - i*1.28], .014, ...CHR, 4); } for (let i = 0; i < 5; i++) k.rod([-.82, 2.62, 2.3 - i*1.28], [.82, 2.62, 2.3 - i*1.28], .014, ...CHR, 4);
  k.cbox(-.2, 2.76, -.6, .9, .28, .7, 0x6d5b3f, .95, 0, .1, 0, 0, .1); k.cbox(.3, 2.74, -1.6, .6, .24, .8, 0x35506a, .95, 0, -.2, 0, 0, .1);
  // door with steps and grab rails on the kerb (left) side
  k.box(hw + .012, 1.4, 2.35, .03, 1.75, .72, ...DARK); k.box(hw + .035, 1.72, 2.53, .02, .7, .3, ...GLASS); k.box(hw + .035, 1.72, 2.17, .02, .7, .3, ...GLASS); k.rod([hw + .07, 1.0, 2.75], [hw + .07, 2.0, 2.75], .015, ...CHR, 5); k.rod([hw + .07, 1.0, 1.95], [hw + .07, 2.0, 1.95], .015, ...CHR, 5); k.cbox(hw + .02, .4, 2.35, .16, .05, .7, ...STEEL);
  return { k, art, wheels: [[-.84, 1.95, 1], [.84, 1.95, 1], [-.84, -1.75, 0], [.84, -1.75, 0]].map(([x, z, s]) => ({ x, y: r, z, r, w: .26, steer: s, bus: 1 })), len: 6.6, wid: 2.12, hei: 2.95 };
}
const BUILD = { hatch: o => hatch(o.lit), sedan: o => sedan(o.lit), van: o => van(o.lit), ambulance: o => van(o.lit, true), rickshaw: o => rickshaw(o.lit, o.variant || 0, o.driver), bike: o => bike(o.lit), minibus: o => minibus(o.lit) };
const cache = new Map();
export function buildVehicle(type, o = {}) {
  const key = [type, !!o.lit, o.variant || 0, !!o.driver].join();
  if (!cache.has(key)) { const v = BUILD[type](o); cache.set(key, { base: v.k.geo(), art: v.art.filter(a => a.isBufferGeometry), plates: v.art.filter(a => a.m), wheels: v.wheels, len: v.len, wid: v.wid, hei: v.hei }); }
  const c = cache.get(key), p = o.plate; return { surf: recolor(c.base, o.color ?? 0xd8d8d2), art: mergeArt([...c.art, ...c.plates.map(q => panel('p' + (p === undefined ? q.n : q.n > 7 ? 8 + p % 4 : p % 8), q.w, q.h, q.m))]), wheels: c.wheels, len: c.len, wid: c.wid, hei: c.hei };
}
// Unit wheels: axle along x, radius 1, width 1. 'spoke' = motorbike wheel.
const wc = {};
export function wheelGeometry(kind = 'car') {
  if (wc[kind]) return wc[kind];
  const k = new Kit(), rot = mat4(0, 0, 0, 0, 0, Math.PI/2), lathe = (pts, c, n = 14) => k.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), rot, ...c);
  if (kind === 'spoke') {
    lathe([[.84, -.4], [.95, -.45], [1, 0], [.95, .45], [.84, .4]], RUB, 12); lathe([[.84, .4], [.79, 0], [.84, -.4]], CHR, 12); k.cyl(0, 0, 0, .16, .16, .9, ...STEEL, 6, 0, 0, Math.PI/2);
    for (let i = 0; i < 7; i++) { const a = i/7*Math.PI*2, b = a + .5; k.rod([(i%2-.5)*.6, Math.cos(a)*.14, Math.sin(a)*.14], [0, Math.cos(b)*.82, Math.sin(b)*.82], .011, ...STEEL, 3); }
  } else {
    lathe([[.55, -.42], [.92, -.5], [1, -.3], [1, .3], [.92, .5], [.62, .46]], RUB, 11);
    const hub = kind === 'bus' ? [0xc4452c, .4, 0] : CHR;
    // dished steel wheel on the +x (outer) face only; left/right wheels are turned round
    const g = new THREE.LatheGeometry([[.62, .46], [.53, .28], [.25, .26], [.2, .38], [0, .4]].map(p => new THREE.Vector2(...p)), 10);
    k.add(g, mat4(0, 0, 0, 0, 0, -Math.PI/2), 0, 0, 0, t => { const seg = (t / 8) | 0, b = ((t % 8) / 2) | 0; return b === 1 && seg % 2 ? [0x101112, .9, 0] : b > 1 ? hub : [0xb4b8bc, .35, -.6]; });
  }
  return wc[kind] = k.geo();
}
// Whole vehicle in one geometry with paint left as a placeholder (instanceColor fills it). lite = far version.
const pc = new Map();
export function parkedGeometry(type, lite) {
  const key = type + lite; if (pc.has(key)) return pc.get(key);
  LITE = lite; const v = BUILD[type]({}); LITE = false; const k = v.k;
  for (const w of v.wheels) { const m = mat4(w.x, w.y, w.z, (w.steer && !lite ? .22 : 0) + (w.x < 0 ? Math.PI : 0), 0, 0, w.w, w.r, w.r);
    if (!lite) k.parts.push(wheelGeometry(wheelKind(w)).clone().applyMatrix4(m));
    else if (w.spoke) k.add(new THREE.LatheGeometry([[.82, -.4], [1, 0], [.82, .4]].map(p => new THREE.Vector2(...p)), 9), m.clone().multiply(mat4(0, 0, 0, 0, 0, -Math.PI/2)), ...RUB);
    else k.add(new THREE.CylinderGeometry(1, 1, 1, 8, 1), m.clone().multiply(mat4(0, 0, 0, 0, 0, -Math.PI/2)), ...RUB).add(new THREE.CircleGeometry(.6, 7), m.clone().multiply(mat4(.52, 0, 0, Math.PI/2)), 0x85898d, .5, -.3); }
  const g = k.geo(); pc.set(key, g); return g;
}
export const wheelKind = w => w.spoke ? 'spoke' : w.bus ? 'bus' : 'car';
// Put a parked (static) vehicle in a Batcher. tilt = lean (bikes).
export function parkVehicle(b, M, type, o, x, y, z, h, tilt = 0, steer = 0) {
  const v = buildVehicle(type, o), m = mat4(x, y, z, h, 0, tilt);
  if (o.fleet) { o.fleet.push({ type, color: o.color, m }); if (v.art) b.add(v.art, M.art, m); return v; }
  b.add(v.surf, M.surf, m); if (v.art) b.add(v.art, M.art, m);
  for (const w of v.wheels) b.add(wheelGeometry(wheelKind(w)), M.surf, m.clone().multiply(mat4(w.x, w.y, w.z, (w.steer ? steer : 0) + (w.x < 0 ? Math.PI : 0), 0, 0, w.w, w.r, w.r)));
  return v;
}
