// Reusable pieces: window picking, balconies, AC units, shops, roofs.
import { PLOTS } from '../layout.js';
import { Face, C, mul, flip } from './geo.js';
import { uvF, uvShop, uvDoor, uvSign, uvBlade, uvBoard, uvMisc, uvD, D, M, ROW, X7, LIT, FLAT, SIGNS } from './atlas.js';

export const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const pick = (r, a) => a[r() * a.length | 0];
export const PAINT = ['#e3cfa6', '#e8d9bd', '#d9b8a4', '#bfd0c0', '#b4c6cf', '#dcc58e', '#e4e0d4', '#cdb59a', '#d6a98c', '#c9d2b4', '#e6c9b6'];
const CLOTH = ['#ffffff', '#f0e6e0', '#e6f0f4', '#fff2dc'];

export function win(r, row, lit = .36) { // mostly dark, some warm, few TV blue / tube white
  const k = r(); let s; if (k > lit) s = [0, 0, 1, 1, 6][r() * 5 | 0]; else { const q = k / lit; s = q < .27 ? 2 : q < .52 ? 3 : q < .7 ? 7 : q < .84 ? 5 : 4; }
  const uv = uvF(row, s); return row !== ROW.balc && r() < .5 ? flip(uv) : uv;
}
export function classify(p, dir) {
  const n = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] }[dir], cx = (p.x0 + p.x1) / 2 + n[0] * ((p.x1 - p.x0) / 2 + 2), cz = (p.z0 + p.z1) / 2 + n[1] * ((p.z1 - p.z0) / 2 + 2);
  const other = PLOTS.find(q => q !== p && cx > q.x0 && cx < q.x1 && cz > q.z0 && cz < q.z1); if (other) return { kind: 'party', h: { BANK: 8.8, UNI: 0, MASJID: 0, HIDE: 6.9 }[other.id] ?? other.h };
  if (dir === p.face) return { kind: 'front', h: 0 };
  if (Math.abs(cx) < 5) return { kind: 'alley', h: 0 };
  const ax = Math.abs(cx), az = Math.abs(cz); if ((ax > 56 && ax < 78 && az < 84) || (az > 36 && az < 58 && ax < 104)) return { kind: 'street', h: 0 };
  return { kind: 'back', h: 0 };
}

export function ac(B, f, u, y, r, o = 0) {
  const c = C(pick(r, ['#ffffff', '#efe9da', '#dcd6c8'])); f.box(B.g, u - .42, u + .42, y, y + .58, o + .1, o + .44, c, uvMisc(M.fan));
  f.box(B.g, u - .46, u + .46, y - .06, y, o, o + .46, C('#4a4a48')); if (r() < .7) f.box(B.g, u + .3, u + .35, y - 1.6 - r() * 1.4, y, o, o + .05, C('#cfcabc'), FLAT, { top: false });
}
export function pipe(B, f, u, y0, y1, o = 0, col = '#8d8a80') { f.box(B.g, u - .06, u + .06, y0, y1, o, o + .13, C(col), FLAT, { bottom: false }); }

export function balcony(B, f, u0, u1, y, fh, kind, col, trim, r, dep = 1.1) {
  const g = B.g, d = B.d; f.box(g, u0, u1, y - .16, y, 0, dep, trim);
  if (kind === 'solid') { f.box(g, u0, u1, y, y + .92, dep - .1, dep, col, uvF(ROW.misc, X7.plaster), { back: true }); for (const [a, b] of [[u0, u0 + .1], [u1 - .1, u1]]) f.box(g, a, b, y, y + .92, 0, dep - .1, col); f.box(g, u0 - .04, u1 + .04, y + .92, y + .99, dep - .16, dep + .05, trim); }
  else {
    const full = kind === 'grille', uv = uvD(full ? D.grille : kind === 'ornate' ? D.ornate : D.bars), iron = C(pick(r, full ? ['#e8e4da', '#6f7f78', '#8a5a48'] : ['#3b3f42', '#e6e2d6', '#4d6a5c', '#7a4a38']), .8), H = full ? fh - .2 : 1;
    const n = Math.max(1, Math.round((u1 - u0) / (full ? 2.6 : 2))); f.grid(d, u0, u1, y, y + H, dep - .05, n, 1, iron, () => uv);
    for (const u of [u0 + .04, u1 - .04]) d.quad(f.at(u, y, 0), f.at(u, y, dep - .05), f.at(u, y + H, dep - .05), f.at(u, y + H, 0), iron, uv);
    if (!full) f.box(g, u0, u1, y, y + .1, dep - .08, dep, trim);
  }
  const k = r(), w = u1 - u0; if (k < .36 && kind !== 'grille') { const lw = Math.min(w - .5, 2.6), a = u0 + .25 + r() * (w - .5 - lw); f.quad(d, a, a + lw, y + .42, y + 2.1, dep + .06, C(pick(r, CLOTH)), uvD(D.kurta + (r() * 4 | 0))); }
  else if (k < .5) f.quad(d, u0 + .2, u0 + 1.5, y + .02, y + 1.25, dep - .18, C('#ffffff'), uvD(D.plant));
  else if (k < .57 && kind !== 'grille') f.quad(d, u1 - 1.8, u1 - .1, y - .6, y + 1.1, dep + .05, C('#ffffff'), uvD(D.bush));
}

export function sign(B, f, u0, u1, y0, y1, i, o = .02, dep = .16) { f.box(B.g, u0, u1, y0, y1, o, o + dep, C('#8a8a8a'), FLAT); f.quad(B.g, u0 + .04, u1 - .04, y0 + .04, y1 - .04, o + dep + .03, C('#ffffff'), uvSign(i)); }
export function blade(B, f, u, y, i, h = 3.6, w = .9) { const a = .3, b = a + w, g = B.g, c = C('#ffffff'), uv = uvBlade(i), t = .08;
  g.quad(f.at(u + t, y, b), f.at(u + t, y, a), f.at(u + t, y + h, a), f.at(u + t, y + h, b), c, uv); g.quad(f.at(u - t, y, a), f.at(u - t, y, b), f.at(u - t, y + h, b), f.at(u - t, y + h, a), c, uv);
  f.box(g, u - t + .02, u + t - .02, y - .05, y + h + .05, a - .02, b + .02, C('#3a3a3c')); for (const Y of [y + .3, y + h - .3]) f.box(g, u - .03, u + .03, Y, Y + .06, 0, a, C('#3a3a3c')); }
export function awning(B, f, u0, u1, y, o0, o1, style) { const uv = uvMisc(style), g = B.g, c = C('#ffffff'), n = Math.max(1, Math.round((u1 - u0) / 2.2)), lo = Math.max(3.24, y - .5);
  for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n; g.quad(f.at(a, lo, o1), f.at(b, lo, o1), f.at(b, y, o0), f.at(a, y, o0), c, uv); g.quad(f.at(b, lo - .02, o1), f.at(a, lo - .02, o1), f.at(a, y - .02, o0), f.at(b, y - .02, o0), C('#ffffff', .5), uv); } }
// lit box behind an opening
export function interior(B, f, u0, u1, y0, y1, o, dep, uv, tint = C('#ffffff'), side = null) {
  const g = B.g, b = o - dep, [a0, v0, a1, v1] = uv, k = (a1 - a0) * .12, wall = mul(tint, .75);
  f.quad(g, u0, u1, y0, y1, b, tint, uv);
  g.quad(f.at(u0, y0, o), f.at(u0, y0, b), f.at(u0, y1, b), f.at(u0, y1, o), wall, side || [a0, v0, a0 + k * 3, v1]); g.quad(f.at(u1, y0, b), f.at(u1, y0, o), f.at(u1, y1, o), f.at(u1, y1, b), wall, side || [a1 - k * 3, v0, a1, v1]);
  g.quad(f.at(u0, y0, o), f.at(u1, y0, o), f.at(u1, y0, b), f.at(u0, y0, b), tint, uvMisc(M.tile)); g.quad(f.at(u0, y1, b), f.at(u1, y1, b), f.at(u1, y1, o), f.at(u0, y1, o), mul(tint, .5), LIT);
}
const STOCK = ['#c9482c', '#e0a52c', '#4f9a3c', '#d8d0bc', '#3a6aa8', '#8a5a34'];
// ground floor row of shops recessed by rec under the overhang. u0..u1 on face f
export function shops(B, f, u0, u1, gh, rec, r, bag, col, trim, { unit = 3.9, entrance = true, open = .72, deepFrom = 0, deepTo = 1e9, cols = true } = {}) {
  const g = B.g, n = Math.max(1, Math.round((u1 - u0) / unit)), w = (u1 - u0) / n, sy = gh - .92, soff = sy - .36, ent = entrance ? (r() * n | 0) : -1;
  f.quad(g, u0, u1, soff, gh, 0, col, uvF(ROW.misc, X7.plaster)); g.quad(f.at(u0, soff, -rec), f.at(u1, soff, -rec), f.at(u1, soff, 0), f.at(u0, soff, 0), C('#a39a8c'));
  f.box(g, u0, u1, .1, .29, -rec - .1, -rec + .45, C('#9a9184')); g.quad(f.at(u0, .19, 0), f.at(u1, .19, 0), f.at(u1, .19, -rec), f.at(u0, .19, -rec), C('#a09684'), uvF(ROW.misc, X7.marble));
  for (let i = 0; i <= n; i++) { const u = Math.min(u1 - .185, Math.max(u0 + .185, u0 + i * w)); f.box(g, u - .16, u + .16, .15, soff, -rec - .05, -rec + .14, trim); if (cols && i % 2 === 0) f.box(g, u - .17, u + .17, .15, soff, -.42, -.08, trim, uvF(ROW.misc, X7.concrete), { back: true, bottom: false, top: false }); }
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w + .16, b = u0 + (i + 1) * w - .16, y0 = .3, top = soff - .22; f.quad(g, a, b, top, soff, -rec, trim);
    if (i === ent) { f.quad(g, a, b, y0, top, -rec, C('#ffffff'), uvDoor(r() < .5 ? 4 : 3)); f.box(g, a + .5, b - .5, gh - .7, gh - .3, 0, .06, trim); continue; }
    const id = bag(), k = r(), deep = a > deepFrom && b < deepTo, shut = k > open || !deep;
    if (shut) f.quad(g, a, b, y0, top, -rec, C(pick(r, ['#ffffff', '#b9cfd8', '#cfd8b4', '#e0c8a8', '#a8b8b0'])), uvDoor(r() < .6 ? 0 : 1 + (r() * 2 | 0)));
    else {
      interior(B, f, a, b, y0, top, -rec, 1.7, uvShop(SIGNS[id][4]), C(pick(r, ['#ffffff', '#fff0d8', '#f0ffff'])));
      if (k > open - .14) f.quad(g, a, b, y0 + 1.5, top, -rec + .03, C('#d8d8d0'), uvDoor(0));
      for (let q = 0, m = 1 + r() * 3 | 0; q < m && rec > .6; q++) { const cu = a + .4 + r() * (b - a - .9), s = .3 + r() * .22, h = .3 + r() * .5, O = -rec + .2 + r() * .15; f.box(g, cu - s, cu + s, .3, .3 + h, O - .1, O + .22, C(pick(r, STOCK)), r() < .5 ? uvMisc(M.wood) : FLAT, { back: true }); }
    }
    sign(B, f, a - .06, b + .06, sy + .04, gh - .06, id);
    if (r() < .42) awning(B, f, a - .05, b + .05, sy, .03, 1.05 + r() * .3, M.awnR + (r() * 3 | 0));
  }
}
export function signBag(r) { let a = []; return () => { if (!a.length) { a = [...Array(24).keys(), 26, 27, 28, 29]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } } return a.pop(); }; }

export function tank(B, x, y, z, r, s = 1) {
  const g = B.g, c = C(pick(r, ['#2a4f86', '#1d1f22', '#d8d6cc', '#1d1f22', '#5c86a8'])); g.box(x - .6 * s, x + .6 * s, y, y + .45, z - .6 * s, z + .6 * s, C('#8f8a80'));
  g.lathe(x, z, [[.62 * s, y + .45], [.65 * s, y + .8], [.62 * s, y + 1], [.65 * s, y + 1.2], [.62 * s, y + 1.4], [.62 * s, y + 1.75], [.25 * s, y + 1.98], [.22 * s, y + 2.06], [0, y + 2.06]], 10, c);
}
export function dish(B, x, y, z, r, a) { const g = B.g, s = .5 + r() * .25, n = [Math.sin(a) * .8, .6, Math.cos(a) * .8], t = [Math.cos(a), 0, -Math.sin(a)], b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], c = [x, y + .9, z], col = C('#cfcfc8');
  g.rod([x, y, z], c, .035, C('#5a5a58')); const P = i => { const q = i * Math.PI / 4, S = Math.sin(q) * s, K = Math.cos(q) * s; return [0, 1, 2].map(j => c[j] + t[j] * K + b[j] * S + n[j] * .18); };
  for (let i = 0; i < 8; i++) { const p0 = P(i), p1 = P(i + 1); g.quad(c, p0, p1, c, col); g.quad(c, p1, p0, c, mul(col, .6)); } g.rod(P(6), [0, 1, 2].map(j => c[j] + n[j] * .7), .015, C('#5a5a58')); }

export function roof(B, p, h, r, { inset = 0, par = 1, parCol, cap, stair = true, junk = 1, board = -1, style = 'solid', boardFace } = {}) {
  const g = B.g, x0 = p.x0 + inset, x1 = p.x1 - inset, z0 = p.z0 + inset, z1 = p.z1 - inset, W = x1 - x0, L = z1 - z0, t = .18, e = .04, uvP = uvF(ROW.misc, X7.plaster);
  const nx = Math.ceil(W / 6), nz = Math.ceil(L / 6); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + W * i / nx, b = x0 + W * (i + 1) / nx, c = z0 + L * j / nz, d = z0 + L * (j + 1) / nz; g.quad([a, h, d], [b, h, d], [b, h, c], [a, h, c], C('#ffffff', .8 + r() * .2), uvF(ROW.misc, X7.roof)); }
  const ph = style === 'rail' ? .4 : par;
  g.box(x0 - e, x1 + e, h - .12, h + ph, z1 - t, z1 + e, parCol, uvP); g.box(x0 - e, x1 + e, h - .12, h + ph, z0 - e, z0 + t, parCol, uvP); g.box(x0 - e, x0 + t, h - .12, h + ph, z0 + t, z1 - t, parCol, uvP, 'bns'); g.box(x1 - t, x1 + e, h - .12, h + ph, z0 + t, z1 - t, parCol, uvP, 'bns');
  if (style === 'rail') for (const dir of ['+z', '-z', '+x', '-x']) { const f = new Face({ x0: x0 + .05, x1: x1 - .05, z0: z0 + .05, z1: z1 - .05 }, dir); f.grid(B.d, 0, f.w, h + ph, h + ph + .75, 0, Math.round(f.w / 2.2), 1, C('#50565a'), () => uvD(D.bars)); }
  let sx = x0 + 3 + r() * (W - 7), sz = z0 + 3 + r() * (L - 7);
  if (stair) { const uv = uvF(ROW.misc, X7.plaster); g.box(sx - 1.7, sx + 1.7, h, h + 2.7, sz - 2, sz + 2, parCol, uv); g.box(sx - 1.95, sx + 1.95, h + 2.7, h + 2.86, sz - 2.25, sz + 2.25, cap || C('#a8a096'), FLAT, ''); const f = new Face({ x0: sx - 1.7, x1: sx + 1.7, z0: sz - 2, z1: sz + 2 }, p.face); f.box(g, f.w / 2 - .5, f.w / 2 + .5, h, h + 2.05, 0, .05, C('#7f98a0'), uvMisc(M.dark)); f.box(g, f.w / 2 - .12, f.w / 2 + .12, h + 2.2, h + 2.35, 0, .12, C('#ffe2b0', 1.3), LIT); tank(B, sx + .7, h + 2.86, sz + .9, r, .9); if (r() < .6) tank(B, sx - .8, h + 2.86, sz - .8, r, .9); }
  junk *= Math.max(.8, W * L / 260); const free = (m = 1.4) => { for (let q = 0; q < 12; q++) { const x = x0 + m + r() * (W - 2 * m), z = z0 + m + r() * (L - 2 * m); if (!stair || Math.abs(x - sx) > 1.7 + m || Math.abs(z - sz) > 2 + m) return [x, z]; } return null; };
  for (let i = 0; i < Math.round(2 * junk); i++) { const q = free(); q && tank(B, q[0], h, q[1], r); }
  for (let i = 0; i < Math.round(3 * junk); i++) { const q = free(1); q && dish(B, q[0], h, q[1], r, 2.4 + r() * .8); }
  if (junk && r() < .55) { const q = free(2.4); if (q) for (let i = 0; i < 3; i++) { const z = q[1] - 1.2 + i * 1.2; g.quad([q[0] - 1.6, h + .25, z + .5], [q[0] + 1.6, h + .25, z + .5], [q[0] + 1.6, h + .85, z - .5], [q[0] - 1.6, h + .85, z - .5], C('#ffffff'), uvMisc(M.solar)); g.quad([q[0] + 1.6, h, z - .5], [q[0] - 1.6, h, z - .5], [q[0] - 1.6, h + .85, z - .5], [q[0] + 1.6, h + .85, z - .5], C('#6a6a68')); } }
  if (junk && r() < .8) { const q = free(2.2); if (q) { const c = C('#6a6a66'); g.rod([q[0] - 2, h, q[1]], [q[0] - 2, h + 2.1, q[1]], .04, c); g.rod([q[0] + 2, h, q[1]], [q[0] + 2, h + 2.1, q[1]], .04, c); B.d.quad([q[0] - 2, h + .35, q[1]], [q[0], h + .35, q[1]], [q[0], h + 2.05, q[1]], [q[0] - 2, h + 2.05, q[1]], C('#ffffff'), uvD(D.sheet)); B.d.quad([q[0], h + .35, q[1]], [q[0] + 2, h + .35, q[1]], [q[0] + 2, h + 2.05, q[1]], [q[0], h + 2.05, q[1]], C('#ffffff'), uvD(D.mixed)); } }
  if (junk && r() < .5) for (const [x, z] of [[x0 + .5, z0 + .5], [x1 - .5, z1 - .5], [x0 + .5, z1 - .5]]) { g.box(x - .22, x + .22, h, h + 1.3, z - .22, z + .22, C('#b5b0a6')); B.d.quad([x - .3, h + 1.2, z], [x + .3, h + 1.2, z], [x + .3, h + 2.2, z], [x - .3, h + 2.2, z], C('#ffffff'), uvD(D.rebar)); }
  if (junk && r() < .7) { const q = free(1); if (q) { g.rod([q[0], h, q[1]], [q[0], h + 4.2, q[1]], .035, C('#77776f')); g.rod([q[0] - .7, h + 3.8, q[1]], [q[0] + .7, h + 3.8, q[1]], .02, C('#77776f')); g.rod([q[0] - .45, h + 3.4, q[1]], [q[0] + .45, h + 3.4, q[1]], .02, C('#77776f')); } }
  if (board >= 0) billboard(B, new Face({ x0: x0, x1: x1, z0: z0, z1: z1 }, boardFace || p.face), h, board, Math.min(9.6, (new Face(p, boardFace || p.face)).w - 3));
}
export function billboard(B, f, h, i, w, bottom = 1.6) {
  const H = w / 2, m = f.w / 2, y = h + bottom, o = -.9; f.box(B.g, m - w / 2, m + w / 2, y, y + H, o - .15, o, C('#55555a'), FLAT, { back: true }); f.quad(B.g, m - w / 2 + .12, m + w / 2 - .12, y + .12, y + H - .12, o + .04, C('#ffffff', .85), uvBoard(i));
  const n = Math.round(w / 2.4); for (let k = 0; k <= n; k++) { const u = m - w / 2 + .3 + (w - .6) * k / n; B.g.rod(f.at(u, h, o - .1), f.at(u, y + .1, o - .1), .07, C('#4a4a4c')); B.g.rod(f.at(u, h, o - 2), f.at(u, y + H * .7, o - .15), .05, C('#4a4a4c')); }
  f.grid(B.d, m - w / 2, m + w / 2, h + .1, y, o - .12, Math.round(w / 1.6), 1, C('#4a4a4c'), () => uvD(D.truss));
  for (let k = 0; k < 3; k++) { const u = m - w / 3 + k * w / 3; f.box(B.g, u - .12, u + .12, y - .12, y - .02, o, o + .7, C('#fff2d0', 1.2), LIT); }
}
