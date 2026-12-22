// Everyday Karachi: apartment blocks, commercial plazas, old town, offices.
import { rng } from '../layout.js';
import { Face, C, mul } from './geo.js';
import { uvF, uvDoor, uvSign, uvBoard, uvMisc, uvD, D, M, ROW, X7, FLAT, LIT } from './atlas.js';
import { hash, pick, PAINT, win, classify, ac, pipe, balcony, sign, blade, shops, signBag, roof, interior } from './parts.js';

const LEFT = { '+z': '-x', '-x': '-z', '-z': '+x', '+x': '+z' }, RIGHT = { '-x': '+z', '-z': '-x', '+x': '-z', '+z': '+x' }, DIRS = ['+z', '-z', '+x', '-x'];
const plaster = uvF(ROW.misc, X7.plaster);
export function faces(p) { const o = {}; for (const d of DIRS) o[d] = Object.assign(new Face(p, d), classify(p, d)); return o; }

// ground floor on every side; returns nothing. Sides next to streets get shops too.
export function groundFloor(B, p, F, r, gh, rec, col, trim, o = {}) {
  const front = F[p.face], bag = o.bag || signBag(r), g = B.g, street = d => F[d].kind === 'street' || (F[d].kind === 'alley' && o.alleyShops);
  shops(B, front, .35, front.w - .35, gh, rec, r, bag, col, trim, o);
  for (const [a, b] of [[0, .35], [front.w - .35, front.w]]) { front.box(g, a ? a : .015, a ? b - .015 : b, .1, gh - 1.28, -rec - .1, 0, col, plaster, { bottom: false, top: false }); front.quad(g, a, b, gh - 1.28, gh, 0, col, plaster); }
  for (const d of DIRS) { if (d === p.face) continue; const f = F[d], atEnd = d === LEFT[p.face], atStart = d === RIGHT[p.face], a = atStart ? rec : 0, b = f.w - (atEnd ? rec : 0);
    if (street(d)) {
      if (atStart) f.quad(g, 0, rec, .1, gh, 0, col, plaster); if (atEnd) f.quad(g, b, f.w, .1, gh, 0, col, plaster);
      shops(B, f, a, b, gh, .3, r, bag, col, trim, { ...o, entrance: false, cols: false, open: .5, deepFrom: atStart ? 2.9 : 2.2, deepTo: f.w - (atEnd ? 2.9 : 2.2) });
    } else if (f.kind === 'party') f.quad(g, 0, f.w, .1, gh, 0, col, plaster);
    else { const n = Math.round(f.w / 3.4), w = f.w / n; for (let i = 0; i < n; i++) { const k = r(), door = k < .3; f.quad(g, i * w, (i + 1) * w, .1, gh, 0, col, door || k > .75 ? plaster : uvF(ROW.misc, 1 + (r() < .3 ? 1 : 0)), mul(col, .7)); if (door) { f.box(g, i * w + .7, (i + 1) * w - .7, .1, 2.7, -.02, .04, C(pick(r, ['#ffffff', '#a8c0b4', '#c8a888'])), uvDoor(r() < .5 ? 7 : 0)); if (r() < .6) { f.box(g, (i + .5) * w - .2, (i + .5) * w + .2, 2.95, 3.05, 0, .25, C('#ffd9a0', 1.4), LIT); } } } }
  }
}

export function sideWall(B, p, f, r, y0, h, nf, col, trim, busy = 1, raw) { // alley, yard and party walls
  const g = B.g, n = Math.max(2, Math.round(f.w / 3.5)), fh = (h - y0) / nf;
  if (f.kind === 'party') { if (f.h < h) { const lo = Math.max(y0, f.h); const uv = raw || plaster; f.grid(g, 0, f.w, lo, h, 0, n, Math.max(1, Math.round((h - lo) / 3.4)), col, () => uv); f.at && r() < .5 && h - lo > 4 && pipe(B, f, 1 + r() * (f.w - 2), lo, h, 0); } return; }
  const cols = [...Array(n)].map(() => { const k = r(); return k < .34 ? 'v' : k < .74 ? 'w' : 'p'; }), w = f.w / n;
  f.grid(g, 0, f.w, y0, h, 0, n, nf, col, (i, j) => cols[i] === 'p' ? plaster : cols[i] === 'v' ? uvF(ROW.misc, r() < .25 ? 2 : 1) : win(r, ROW.aptA, .32));
  for (let j = 1; j <= nf; j++) f.box(g, 0, f.w, y0 + j * fh - .14 - (j === nf ? .1 : 0), y0 + j * fh - (j === nf ? .1 : 0), 0, .05, trim);
  for (let i = 0; i < n; i++) { if (cols[i] === 'v') { pipe(B, f, i * w + .5, .2, h - .5, 0); if (r() < .6) pipe(B, f, i * w + .75, .2, h - 1 - r() * 6, 0, '#5d5a54'); }
    if (cols[i] === 'w') for (let j = 0; j < nf; j++) { const y = y0 + j * fh; f.box(g, i * w + .5, (i + 1) * w - .5, y + fh * .8, y + fh * .8 + .08, 0, .42, trim); if (r() < .5 * busy) ac(B, f, (i + .5) * w + (r() - .5), y + .18, r); if (r() < .16 * busy) { f.box(g, i * w + .5, (i + 1) * w - .5, y + .72, y + .76, 0, .5, C('#6a6a66')); f.quad(B.d, i * w + .5, (i + 1) * w - .5, y - .7, y + .76, .52, C('#ffffff'), uvD(D.kurta + (r() * 4 | 0))); } } }
}

export function apartment(B, p, o = {}) {
  const r = rng(hash(p.id) + (o.seed || 0)), F = faces(p), g = B.g, plaza = p.type === 'shops', gh = o.gh || 4.6, nf = Math.max(1, Math.round((p.h - gh) / 3.25)), fh = (p.h - gh) / nf;
  const col = C(o.paint || pick(r, PAINT)), trim = C(o.trim || pick(r, ['#f0ece2', '#c2b8a6', '#9c8b78', '#b0675a', '#7f9a92', '#8f8a82'])), bal = C(o.bal || pick(r, ['#c98f6a', '#a8b8a8', '#e8e2d2', '#8fa8b8', '#cfa84f', '#b87a68'])), bag = signBag(r);
  groundFloor(B, p, F, r, gh, 1, col, trim, { bag, open: o.open || .74, alleyShops: o.alleyShops });
  for (const d of DIRS) { const f = F[d];
    if (f.kind !== 'front' && f.kind !== 'street') { sideWall(B, p, f, r, gh, p.h, nf, f.kind === 'party' ? mul(col, .92) : col, trim, 1, r() < .35 ? uvF(ROW.misc, r() < .5 ? X7.brick : X7.concrete) : null); continue; }
    const n = Math.max(3, Math.round(f.w / 3.5)), w = f.w / n, half = Math.ceil(n / 2), base = [...Array(half)].map(() => r() < (plaza ? .34 : .58) ? 'b' : 'w'); if (!plaza && !base.includes('b')) base[0] = 'b'; if (!base.includes('w')) base[half - 1] = 'w';
    const cols = [...Array(n)].map((_, i) => base[Math.min(i, n - 1 - i)]), row = r() < .5 ? ROW.aptA : ROW.aptB, kind = o.kind || pick(r, ['solid', 'solid', 'bars', 'ornate']), lit = plaza ? .45 : .4;
    f.grid(g, 0, f.w, gh, p.h, 0, n, nf, col, (i, j) => win(r, cols[i] === 'b' ? ROW.balc : row, lit));
    for (let j = 0; j <= nf; j++) { const y = gh + j * fh; if (j === nf) { f.box(g, 0, f.w, y - .3, y - .13, 0, .16, trim); break; } f.box(g, 0, f.w, y - .2, y + .06, 0, .09, trim, FLAT); }
    const piers = r() < .6; if (piers) for (let i = 0; i <= n; i++) { const u = Math.max(.14, Math.min(f.w - .14, i * w)); f.box(g, u - .14, u + .14, gh, p.h - .12, 0, .13, r() < .15 ? mul(trim, .85) : trim, plaster, { top: false }); }
    for (let i = 0; i < n; i++) {
      if (cols[i] === 'b') { let run = 1; while (i + run < n && cols[i + run] === 'b') run++; for (let j = 0; j < nf; j++) for (let q = 0; q < run; q++) { if (nf >= 2 && j < 2 && ((i + q === 0 && !j) || (plaza && i + q === n - 1))) continue; const y = gh + j * fh, k = r(), kd = k < .13 ? 'grille' : k < .2 ? 'bars' : kind; balcony(B, f, (i + q) * w + .16, (i + q + 1) * w - .16, y + .08, fh, kd, r() < .1 ? mul(bal, .75) : bal, trim, r, plaza ? .85 : 1.15); if (r() < .2) ac(B, f, (i + q) * w + .75, y + 2.15, r); } i += run - 1; }
      else for (let j = 0; j < nf; j++) { const y = gh + j * fh; f.box(g, i * w + .38, (i + 1) * w - .38, y + fh * .815, y + fh * .815 + .09, 0, .5, trim); if (r() < .42) ac(B, f, (i + .5) * w + (r() - .5) * 1.2, y + .17, r); }
    }
    if (plaza && nf > 1) for (let i = 0; i < n; i++) if (cols[i] === 'w' && r() < .75) { const id = bag(); sign(B, f, i * w + .2, (i + 1) * w - .2, gh + fh - .52, gh + fh + .24, id, .1, .1); }
    if (nf >= 2) { const m = plaza ? 2 : 1; for (let q = 0; q < m; q++) { const u = q ? f.w - .55 : .55; blade(B, f, u, gh + .4 + (q ? 1.2 : 0), (hash(p.id + d) + q * 3) % 6 + (r() < .2 ? 1 : 0), plaza ? 3.6 : 3.2, .85); } }
    for (const u of [.32, f.w - .32]) if (r() < .5) pipe(B, f, u, gh, p.h - .3, .13);
  }
  roof(B, p, p.h, r, { parCol: col, cap: trim, style: r() < .3 ? 'rail' : 'solid', board: o.board ?? -1, boardFace: o.boardFace, junk: o.junk ?? 1 });
}

export function archPanel(g, f, u0, u1, y0, yS, yT, aw, o, dep, col, uv, seg = 12) {
  const m = (u0 + u1) / 2, R = aw / 2, rise = Math.min(R, yT - yS - .15), U = u => uv[0] + (uv[2] - uv[0]) * (u - u0) / (u1 - u0), V = y => uv[3] + (uv[1] - uv[3]) * (y - y0) / (yT - y0), N = [f.nx, 0, f.nz];
  const T = (...a) => a.forEach(([u, y]) => g.v(f.at(u, y, o), N, U(u), V(y), col)), Q = (a, b, c, d) => { T(a, b, c); T(a, c, d); };
  Q([u0, y0], [m - R, y0], [m - R, yT], [u0, yT]); Q([m + R, y0], [u1, y0], [u1, yT], [m + R, yT]);
  const dk = mul(col, .72); let pu = m - R, py = yS;
  g.quad(f.at(m - R, y0, o), f.at(m - R, y0, o - dep), f.at(m - R, yS, o - dep), f.at(m - R, yS, o), dk); g.quad(f.at(m + R, y0, o - dep), f.at(m + R, y0, o), f.at(m + R, yS, o), f.at(m + R, yS, o - dep), dk);
  for (let i = 1; i <= seg; i++) { const t = Math.PI * (1 - i / seg), u = m + Math.cos(t) * R, y = yS + Math.sin(t) * rise; Q([pu, py], [u, y], [u, yT], [pu, yT]); g.quad(f.at(pu, py, o - dep), f.at(u, y, o - dep), f.at(u, y, o), f.at(pu, py, o), dk); pu = u; py = y; }
}
const SAND = ['#f2e2c2', '#e8d2a8', '#e6d8c0'], stone = uvF(ROW.misc, X7.stone), WOOD = uvMisc(M.wood);
export function jharokha(B, f, u, y, w, h, tint, r) { const g = B.g, a = u - w / 2, b = u + w / 2, dep = 1.05, c = C(tint), low = y < 5.6;
  f.box(g, a, b, y - .14, y, 0, dep + .06, c, WOOD); for (const q of [a + .15, b - .3]) for (let i = 0; i < (low ? 0 : 3); i++) f.box(g, q, q + .14, y - .14 - (i + 1) * .16, y - .14 - i * .16, 0, dep - .1 - i * .3, c, WOOD, { top: false });
  f.quad(B.d, a, b, y, y + 1, dep, c, uvD(D.jaali)); for (const q of [a, b]) B.d.quad(f.at(q, y, 0), f.at(q, y, dep), f.at(q, y + 1, dep), f.at(q, y + 1, 0), c, uvD(D.jaali)); f.box(g, a - .04, b + .04, y + 1, y + 1.08, dep - .1, dep + .05, c, WOOD);
  for (let i = 0; i <= 3; i++) { const q = a + .06 + (w - .12) * i / 3; f.box(g, q - .06, q + .06, y, y + h, dep - .12, dep, c, WOOD, { back: true, top: false }); }
  g.quad(f.at(a - .2, y + h, dep + .3), f.at(b + .2, y + h, dep + .3), f.at(b + .2, y + h + .45, 0), f.at(a - .2, y + h + .45, 0), C('#c89878'), uvMisc(M.tin)); g.quad(f.at(b + .2, y + h - .01, dep + .3), f.at(a - .2, y + h - .01, dep + .3), f.at(a - .2, y + h - .01, 0), f.at(b + .2, y + h - .01, 0), mul(c, .5), WOOD);
  for (const [q, s] of [[a - .2, 1], [b + .2, -1]]) { const P = [f.at(q, y + h, dep + .3), f.at(q, y + h + .45, 0), f.at(q, y + h, 0)]; if (s < 0) g.quad(P[0], P[2], P[1], P[0], c); else g.quad(P[0], P[1], P[2], P[0], c); }
  if (r() < .5) f.quad(B.d, a + .1, a + 1.3, y + .1, y + 1.3, dep - .2, C('#ffffff'), uvD(D.plant)); if (r() < .4) f.quad(B.d, a + .3, b - .3, y + .3, y + 1.7, dep + .07, C('#fff4e4'), uvD(D.kurta + (r() * 4 | 0)));
}
export function oldtown(B, p) {
  const r = rng(hash(p.id)), F = faces(p), g = B.g, gh = 5, nf = Math.max(1, Math.round((p.h - gh) / 3.4)), fh = (p.h - gh) / nf, col = C(pick(r, SAND)), trim = C('#f6ead0'), wood = pick(r, ['#b0896a', '#6f9a86', '#8a6a54']), soff = gh - 1.28;
  groundFloor(B, p, F, r, gh, 1.9, col, trim, { cols: false, open: .8 });
  for (const d of DIRS) { const f = F[d]; if (f.kind === 'party' || f.kind === 'back' || f.kind === 'alley') { sideWall(B, p, f, r, gh, p.h, nf, col, trim, .7, stone); continue; }
    const n = Math.round(f.w / 3.4), w = f.w / n;
    if (f.kind === 'front') { const m = Math.round((f.w - .7) / 3.6), aw = (f.w - .7) / m; for (let i = 0; i < m; i++) archPanel(g, f, .35 + i * aw, .35 + (i + 1) * aw, .12, 2.1, soff, aw - .75, 0, .4, col, stone); for (let i = 0; i <= m; i++) { const u = Math.min(f.w - .4, Math.max(.4, .35 + i * aw)); f.box(g, u - .3, u + .3, .12, .6, 0, .08, trim); f.box(g, u - .28, u + .28, 2.0, 2.18, 0, .1, trim); } }
    f.grid(g, 0, f.w, gh, p.h, 0, n, nf, col, () => win(r, ROW.old, .5));
    for (let j = 0; j <= nf; j++) { const y = gh + j * fh - (j === nf ? .3 : 0); f.box(g, 0, f.w, y - .12, y + .06, 0, .22, trim); f.box(g, 0, f.w, y - .26, y - .12, 0, .1, trim, FLAT, { top: false }); }
    for (let i = 0; i <= n; i++) if (i % 2 === 0) { const u = Math.max(.2, Math.min(f.w - .2, i * w)); f.box(g, u - .2, u + .2, gh, p.h - .3, 0, .12, trim, stone, { top: false }); }
    for (let j = 0; j < nf; j++) { let i = j % 2; for (; i < n; i += 2 + (r() * 2 | 0)) if (r() < .85) jharokha(B, f, (i + .5) * w, gh + j * fh + .22, w - .5, fh - .85, wood, r); }
  }
  roof(B, p, p.h, r, { parCol: col, cap: trim, par: .55, junk: .6 });
  for (const d of DIRS) { const f = F[d]; if (f.kind !== 'front' && f.kind !== 'street') continue; f.grid(B.d, 0, f.w, p.h + .55, p.h + 1.15, 0, Math.round(f.w / 1.4), 1, trim, () => uvD(D.baluster)); f.box(g, 0, f.w, p.h + 1.15, p.h + 1.27, -.14, .1, trim, FLAT, { back: true }); const m = Math.round(f.w / 4.5); for (let i = 0; i <= m; i++) { const u = .2 + (f.w - .4) * i / m; f.box(g, u - .2, u + .2, p.h + .5, p.h + 1.4, -.25, .13, trim, FLAT, { back: true }); } }
}

export function office(B, p, o = {}) {
  const r = rng(hash(p.id)), F = faces(p), g = B.g, gh = 5.2, nf = Math.round((p.h - gh) / 3.5), fh = (p.h - gh) / nf, col = C(o.paint || '#d9d6ce'), fin = C(o.fin || '#8a7a68'), glass = o.glass, bag = signBag(r);
  const front = F[p.face], mar = uvF(ROW.misc, X7.marble);
  for (const d of DIRS) { const f = F[d], n = Math.round(f.w / 3.4), w = f.w / n, show = f.kind === 'front' || f.kind === 'street';
    if (f.kind === 'party') { f.quad(g, 0, f.w, .1, gh, 0, col, plaster); sideWall(B, p, f, r, gh, p.h, nf, col, col, 0, uvF(ROW.misc, X7.concrete)); continue; }
    if (show) { // granite colonnade, glass doors in the middle, lit lobby
      const mid = n >> 1; for (let i = 0; i < n; i++) { const a = i * w, b = a + w, door = f.kind === 'front' && i === mid; if (door) { interior(B, f, a + .25, b - .25, .3, 3.6, -.5, 1.4, uvDoor(5)); f.box(g, a - .3, b + .3, 3.6, 3.85, 0, 1.5, C('#4a4c50')); f.box(g, a - .2, b + .2, 3.55, 3.6, .1, 1.4, C('#ffe9c4', .9), LIT); f.box(g, a - .1, b + .1, .1, .3, -.5, .05, C('#8a8478')); }
        else f.quad(g, a + .25, b - .25, .7, 3.6, -.25, C('#ffffff'), r() < .4 ? uvDoor(5) : uvF(ROW.glass, r() < .5 ? 5 : 0)); f.box(g, a - (i ? .25 : -.015), a + .25, .1, gh, -.5, .12, fin, mar, { bottom: false }); f.box(g, a + .25, b - .25, 3.6, gh, -.5, 0, col, mar); if (!door) f.box(g, a + .25, b - .25, .1, .7, -.5, 0, fin, mar); }
      f.box(g, f.w - .25, f.w - .015, .1, gh, -.5, .12, fin, mar, { bottom: false });
      if (f.kind === 'front') { const id = bag(); sign(B, f, f.w / 2 - 3.4, f.w / 2 + 3.4, 3.95, 5.1, o.sign ?? 15, .13, .1); }
    } else f.grid(g, 0, f.w, .1, gh, 0, n, 1, col, () => mar);
    f.grid(g, 0, f.w, gh, p.h, 0, n, nf, show ? C('#ffffff') : col, (i, j) => win(r, glass && show ? ROW.glass : ROW.office, .32));
    if (show) for (let i = 0; i <= n; i++) { const u = Math.max(.12, Math.min(f.w - .12, i * w)); f.box(g, u - .12, u + .12, gh, p.h + .8, 0, glass ? .16 : .42, fin, FLAT, { bottom: true }); }
    for (let j = 0; j <= nf; j += glass ? 3 : 1) f.box(g, 0, f.w, gh + j * fh - .1, gh + j * fh + .1, 0, show ? .24 : .06, col);
    if (!glass) for (let i = 0; i < n; i++) for (let j = 0; j < nf; j++) if (r() < .2) ac(B, f, (i + .5) * w, gh + j * fh + .16, r);
    if (show) blade(B, f, .6, gh + 1, 4 + (r() * 2 | 0), 4, 1);
  }
  roof(B, p, p.h, r, { parCol: col, cap: fin, board: o.board ?? -1, boardFace: o.boardFace, junk: .7 });
}
