// One 4096x3072 canvas atlas for every opaque building surface. RGB = albedo, A = glow mask (how much that texel emits).
// Second small atlas (1024) with real alpha for railings, laundry, cables, plants.
import * as THREE from 'three';
import { rng } from '../layout.js';
export const AW = 4096, AH = 3072;
const FONT = '"Urdu Typesetting","Noto Nastaliq Urdu","Segoe UI",Arial';

class Painter {
  constructor(w, h) {
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
    this.a = mk(); this.m = mk(); this.m.fillStyle = '#000'; this.m.fillRect(0, 0, w, h);
  }
  both(f) { f(this.a, 0); f(this.m, 1); }
  static g(v) { const k = Math.round(Math.min(1, v) * 255); return `rgb(${k},${k},${k})`; }
  cell(X, Y, w, h, fn) {
    this.both(c => { c.save(); c.beginPath(); c.rect(X, Y, w, h); c.clip(); c.translate(X, Y); });
    fn(this); this.both(c => c.restore());
  }
  rect(x, y, w, h, c, g = 0, al = 1) { this.both((k, i) => { k.globalAlpha = al; k.fillStyle = i ? Painter.g(g) : c; k.fillRect(x, y, w, h); k.globalAlpha = 1; }); }
  shade(x, y, w, h, al) { this.a.fillStyle = `rgba(20,14,10,${al})`; this.a.fillRect(x, y, w, h); }
  grad(x, y, w, h, c0, c1, g0 = 0, g1 = 0, horiz) {
    this.both((k, i) => { const l = horiz ? k.createLinearGradient(x, 0, x + w, 0) : k.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, i ? Painter.g(g0) : c0); l.addColorStop(1, i ? Painter.g(g1) : c1); k.fillStyle = l; k.fillRect(x, y, w, h); });
  }
  line(x0, y0, x1, y1, w, c, g = 0) { this.both((k, i) => { k.strokeStyle = i ? Painter.g(g) : c; k.lineWidth = w; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); }); }
  poly(p, c, g = 0) { this.both((k, i) => { k.fillStyle = i ? Painter.g(g) : c; k.beginPath(); p.forEach((q, j) => j ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1])); k.fill(); }); }
  circ(x, y, r, c, g = 0, ry = r) { this.both((k, i) => { k.fillStyle = i ? Painter.g(g) : c; k.beginPath(); k.ellipse(x, y, r, ry, 0, 0, 7); k.fill(); }); }
  ring(x, y, r, w, c, g = 0) { this.both((k, i) => { k.strokeStyle = i ? Painter.g(g) : c; k.lineWidth = w; k.beginPath(); k.arc(x, y, r, 0, 7); k.stroke(); }); }
  text(s, x, y, size, c, g = 0, { align = 'center', weight = 700, max, font = FONT, halo } = {}) {
    this.both((k, i) => {
      k.font = `${weight} ${size}px ${font}`; k.textAlign = align; k.textBaseline = 'middle';
      k.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr';
      if (halo && !i) { k.shadowColor = halo; k.shadowBlur = size * .35; }
      k.fillStyle = i ? Painter.g(g) : c; k.fillText(s, x, y, max); k.shadowBlur = 0;
    });
  }
}

// uv rects (v grows downwards, textures are not flipped)
const R = (x, y, w, h, p = 1.5) => [(x + p) / AW, (y + p) / AH, (x + w - p) / AW, (y + h - p) / AH];
export const uvF = (row, col) => R(col * 256, row * 256, 256, 256);                          // facade cells
export const uvShop = i => R(2048 + (i % 4) * 512, (i >> 2) * 512, 512, 512);               // shop interiors 0..7
export const uvDoor = i => R(2048 + i * 256, 1024, 256, 256);                               // shutters, doors
export const uvSign = i => R(2048 + (i % 4) * 512, 1280 + (i >> 2) * 96, 512, 96, 2);       // 32 shop signs
export const uvBoard = i => R((i % 2) * 1024, 2048 + (i >> 1) * 512, 1024, 512, 3);         // 0 cinema, 1-3 billboards
export const uvBlade = i => R(2048 + i * 128, 2048, 128, 512, 2);                           // 8 vertical signs
export const uvHide = R(3072, 2048, 512, 512), uvDhaba = R(3584, 2048, 512, 512);
export const uvBig = i => R(2048, 2560 + i * 128, 1024, 128, 2);                            // landmark names
export const uvFar = i => R(3072 + i * 256, 2560, 256, 256);
export const uvMisc = i => R(3072 + (i % 8) * 128, 2816 + (i >> 3) * 128, 128, 128, 2);
const mid = r => { const u = (r[0] + r[2]) / 2, v = (r[1] + r[3]) / 2; return [u, v, u, v]; };
export const FLAT = mid(uvMisc(9)), LIT = mid(uvMisc(3));                                    // pure vertex colour: matte / fully glowing
export const M = { fan: 0, clock: 1, emblem: 2, lit: 3, wood: 4, tin: 5, awnR: 6, awnG: 7, awnB: 8, flat: 9, dark: 10, solar: 11, postA: 12, postB: 13, gate: 14, tile: 15 };
export const ROW = { aptA: 0, aptB: 1, balc: 2, old: 3, office: 4, glass: 5, hosp: 6, misc: 7 };
export const X7 = { plaster: 0, ventDark: 1, ventLit: 2, stone: 3, concrete: 4, brick: 5, marble: 6, roof: 7 };

export const SIGNS = [ // urdu, english, bg, fg, interior
  ['الکرم بیکری', 'AL-KARAM BAKERY', '#a3201c', '#ffe9b0', 1], ['نور جنرل اسٹور', 'NOOR GENERAL STORE', '#0d5c36', '#ffffff', 0],
  ['شفا میڈیکوز', 'SHIFA MEDICOS', '#eef4ef', '#0a7a3c', 2], ['موبائل مارٹ', 'MOBILE MART', '#10246b', '#ffd43a', 3],
  ['کراچی بریانی', 'KARACHI BIRYANI', '#d9820f', '#5a0d05', 5], ['رنگین کلاتھ ہاؤس', 'RANGEEN CLOTH HOUSE', '#7a1650', '#ffe2f0', 4],
  ['استاد ٹیلرز', 'USTAD TAILORS', '#1d1d22', '#f2c14e', 4], ['بجلی الیکٹرک', 'BIJLI ELECTRIC', '#f0c818', '#a81410', 3],
  ['سمندر سوئیٹس', 'SAMANDAR SWEETS', '#0f7f8c', '#ffffff', 1], ['نیا کتاب گھر', 'NAYA KITAB GHAR', '#f4ead2', '#7a2a12', 7],
  ['ستارہ جیولرز', 'SITARA JEWELLERS', '#2a0f3d', '#f6d77a', 1], ['تازہ جوس', 'TAZA JUICE CORNER', '#e4541b', '#fff6d0', 5],
  ['روشن آپٹیکل', 'ROSHAN OPTICAL', '#e9eef5', '#123f8f', 6], ['شاہی کباب', 'SHAHI KABAB', '#5c0f10', '#ffc34d', 5],
  ['نووا نیٹ کیفے', 'NOVA NET CAFE', '#071a2c', '#3df0c8', 6], ['گلستان ٹریولز', 'GULISTAN TRAVELS', '#1b77b8', '#ffffff', 6],
  ['فوٹو اسٹیٹ', 'PHOTOSTATE & PRINT', '#f7f3e2', '#b3141c', 7], ['علی ہارڈویئر', 'ALI HARDWARE', '#26408c', '#ffe14d', 7],
  ['پھول والا', 'PHOOL WALA', '#236b2c', '#ffd9e6', 0], ['چپل گھر', 'CHAPPAL GHAR', '#c73a62', '#ffffff', 4],
  ['زیبا بیوٹی پارلر', 'ZEBA BEAUTY PARLOUR', '#f3c9dc', '#8a1250', 6], ['سلمان ہیئر سیلون', 'SALMAN HAIR SALOON', '#12343b', '#ffffff', 6],
  ['قلفی کارنر', 'KULFI CORNER', '#f8e8bd', '#c2385a', 1], ['گیم زون', 'GAME ZONE', '#160b33', '#ff57d0', 3],
  ['چاند چائے ڈھابہ', 'CHAAND CHAI DHABA', '#0b4a3a', '#ffd666', 5], ['ایمرجنسی', 'EMERGENCY', '#b80f16', '#ffffff', 2],
  ['پرنٹنگ پریس', 'CITY PRINTING PRESS', '#e8e2d0', '#1c2f6e', 7], ['ڈینٹل کلینک', 'DENTAL CLINIC', '#d8eef4', '#0b5f86', 2],
  ['کوچنگ سینٹر', 'BRIGHT COACHING CENTRE', '#f2d21b', '#16306e', 6], ['کرائے کے لیے خالی', 'TO LET', '#f5f1e4', '#b01818', 0],
  ['چائے خانہ', '', '#0a0610', '#c25bff', 5], ['او پی ڈی', 'OPD', '#f4faf6', '#0a7a3c', 2],
];

function wallBase(p, tone = '#e6e2da') { p.rect(0, 0, 256, 256, tone); }
const STATES = [ // glass top, glass bottom, glow top, glow bottom
  ['#8a8aa0', '#3a4454', .16, .05], ['#5d6272', '#2c333e', .08, .02], ['#ffc878', '#e8923c', .85, .6], ['#f0a552', '#c9742c', .6, .42],
  ['#5c94e6', '#223f8a', .55, .3], ['#dff0e4', '#9fc4b8', .75, .5], ['#76798c', '#2a323d', .13, .02], ['#8a5426', '#4a2a14', .3, .16]];

function pane(p, x, y, w, h, s, r) {
  const S = STATES[s]; p.grad(x, y, w, h, S[0], S[1], S[2], S[3]);
  if (s === 0 || s === 6) { p.a.globalAlpha = .5; p.poly([[x + w * .1, y], [x + w * .45, y], [x + w * .2, y + h], [x - 0, y + h], [x, y + h * .3]], '#b9a8a8', .2); p.a.globalAlpha = 1; }
  if (s === 1) for (let i = 0; i < w; i += 9) p.rect(x + i, y, 5, h * .96, i % 2 ? '#6d5f58' : '#584a48');
  if (s === 3) { for (let i = 0; i < w * .32; i += 7) { p.rect(x + i, y, 4, h, '#a8542a', .28); p.rect(x + w - i - 5, y, 4, h, '#a8542a', .28); } }
  if (s === 2) { p.rect(x + w * .12, y + h * .45, w * .2, h * .55, '#7a4522', .15); p.circ(x + w * .62, y + h * .13, w * .05, '#fff2cc', 1); p.rect(x + w * .55, y + h * .7, w * .4, h * .3, '#8a4a22', .2); }
  if (s === 4) { p.rect(x + w * .3, y + h * .5, w * .4, h * .22, '#cfe4ff', .95); p.rect(x, y + h * .8, w, h * .2, '#0c1430', .05); }
  if (s === 5) { p.rect(x + w * .1, y + h * .1, w * .5, h * .035, '#ffffff', 1); p.rect(x + w * .66, y + h * .5, w * .26, h * .5, '#58706c', .2); }
  if (s === 7) p.rect(x + w * .4, y, w * .6, h, '#3a2010', .06);
}
function reveal(p, x, y, w, h) { p.shade(x - 5, y - 6, w + 10, 6, .4); p.rect(x - 5, y + h + 1, w + 10, 7, '#c9c4b8'); p.shade(x - 5, y + h + 8, w + 10, 4, .35); }
function drip(p, x, y, w, r, n = 7) { for (let i = 0; i < n; i++) { const X = x + r() * w, L = 20 + r() * 60; p.a.fillStyle = `rgba(50,36,26,${.08 + r() * .14})`; p.a.fillRect(X, y, 2 + r() * 5, L); } }

function facadeCells(p, r) {
  for (let s = 0; s < 8; s++) {
    const C = (row, fn) => p.cell(s * 256, row * 256, 256, 256, fn);
    C(0, () => { wallBase(p); const x = 50, y = 58, w = 156, h = 122; reveal(p, x, y, w, h); p.rect(x, y, w, h, '#6f6a62');
      pane(p, x + 5, y + 5, 71, h - 10, s, r); pane(p, x + 80, y + 5, 71, h - 10, s === 6 ? 7 : s, r);
      p.rect(x + 75, y, 6, h, '#8d8980'); for (let i = 1; i < 8; i++) p.rect(x + i * w / 8, y, 2, h, '#2b2724'); for (let i = 1; i < 5; i++) p.rect(x, y + i * h / 5, w, 2, '#2b2724'); drip(p, x, y + h + 10, w, r); });
    C(1, () => { wallBase(p); const x = 34, y = 50, w = 188, h = 116; reveal(p, x, y, w, h); p.rect(x, y, w, h, '#4d3a2a');
      for (let i = 0; i < 3; i++) { const X = x + 5 + i * 61; pane(p, X, y + 30, 56, h - 35, (i === 2 && s === 2) ? 3 : s, r); pane(p, X, y + 5, 56, 21, s === 5 ? 5 : s ? 1 : 0, r); }
      if (s % 3 === 1) { p.rect(x + 5, y + 30, 56, h - 35, '#3f6a56'); for (let i = 0; i < 12; i++) p.shade(x + 9, y + 34 + i * 6.4, 48, 2, .5); }
      drip(p, x, y + h + 10, w, r); });
    C(2, () => { p.grad(0, 0, 256, 256, '#b5aea4', '#d6d0c5'); p.rect(40, 62, 74, 194, '#54432f'); pane(p, 46, 68, 62, 100, s, r); p.rect(46, 174, 62, 78, s % 2 ? '#6b4a30' : '#46604f');
      p.shade(52, 182, 50, 62, .22); p.rect(136, 70, 84, 96, '#5d5850'); pane(p, 141, 75, 74, 86, s === 2 ? 3 : s, r);
      for (let i = 1; i < 6; i++) p.rect(136 + i * 14, 70, 2, 96, '#2a2622'); p.rect(119, 48, 14, 8, '#fff0c8', s > 1 && s !== 6 ? .9 : 0); });
    C(3, () => { stone(p, r); arch(p, 66, 34, 124, 196, '#a8926b'); arch(p, 74, 42, 108, 188, '#38281c');
      p.both((k) => { k.save(); k.beginPath(); k.moveTo(80, 224); k.lineTo(80, 100); k.arc(128, 100, 48, Math.PI, 0); k.lineTo(176, 224); k.clip(); });
      pane(p, 80, 50, 96, 174, s, r); p.both(k => k.restore());
      p.rect(126, 52, 5, 172, '#4a3220'); p.rect(80, 98, 96, 5, '#4a3220'); for (let i = 1; i < 6; i++) p.line(128, 100, 128 + Math.cos(Math.PI * i / 6) * 48, 100 - Math.sin(Math.PI * i / 6) * 48, 3, '#4a3220');
      const sh = s % 2 ? '#3f6b58' : '#5a4630'; for (const X of [60, 170]) { p.rect(X, 104, 26, 122, sh); for (let i = 0; i < 17; i++) p.shade(X + 3, 108 + i * 7, 20, 2.5, .5); }
      p.rect(52, 230, 152, 9, '#cdb88f'); p.shade(52, 239, 152, 5, .4); });
    C(4, () => { p.rect(0, 0, 256, 256, '#d2d0cb'); p.rect(0, 62, 256, 134, '#30343a'); for (let i = 0; i < 3; i++) { const q = s > 1 && s !== 6 ? [s, s, r() < .4 ? 0 : s][i] : (s === 6 && i === 1 ? 5 : s);
      const S = STATES[q === 2 ? 5 : q]; p.grad(4 + i * 84, 66, 80, 126, S[0], S[1], S[2] * .8, S[3] * .8); if (q === 1) for (let j = 0; j < 14; j++) p.shade(4 + i * 84, 66 + j * 9, 80, 3, .35); if (q > 1 && q !== 6) { p.rect(12 + i * 84, 76, 60, 5, '#ffffff', 1); p.rect(4 + i * 84, 162, 80, 30, '#3c4a4c', .15); } }
      p.shade(0, 196, 256, 7, .4); p.rect(0, 52, 256, 10, '#b7b5b0'); });
    C(5, () => { const lit = s > 1 && s !== 6; p.rect(0, 0, 256, 256, '#20303b'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const on = lit && (j === 1 || s < 4), S = STATES[s === 4 ? 5 : s];
      p.grad(3 + i * 128, j * 150 + 4, 122, j ? 98 : 142, on ? S[0] : j ? '#5f7488' : '#8f93a8', on ? S[1] : j ? '#33485a' : '#5f7488', on ? S[2] * .75 : j ? .1 : .18, on ? S[3] * .75 : j ? .05 : .1); if (on) p.rect(16 + i * 128, j * 150 + 16, 90, 6, '#fff', 1); }
      p.rect(0, 0, 256, 4, '#8b9296'); });
    C(6, () => { p.rect(0, 0, 256, 256, '#f1f2ee'); p.rect(0, 212, 256, 24, '#3f8f6c'); const x = 36, y = 56, w = 184, h = 112; p.shade(x - 4, y - 5, w + 8, 5, .35); p.rect(x, y, w, h, '#c3c9c6');
      for (let i = 0; i < 3; i++) { const q = s === 4 ? 5 : s === 3 ? 5 : s; pane(p, x + 4 + i * 60, y + 4, 56, h - 8, (i + s) % 3 === 0 && q > 1 ? 1 : q, r); }
      p.rect(x - 4, y + h, w + 8, 6, '#dadcd6'); drip(p, x, y + h + 6, w, r, 4); });
  }
  const C = (i, fn) => p.cell(i * 256, 7 * 256, 256, 256, fn);
  C(0, () => wallBase(p));
  for (const k of [1, 2]) C(k, () => { wallBase(p); p.rect(96, 60, 60, 54, '#6a645c'); if (k === 2) p.grad(101, 65, 50, 44, '#ffe3a6', '#d9a35a', .7, .5); else p.rect(101, 65, 50, 44, '#161c22'); for (let i = 0; i < 6; i++) p.rect(101, 70 + i * 7.5, 50, 2, '#8f8a80'); drip(p, 90, 116, 70, r, 9); });
  C(3, () => stone(p, r));
  C(4, () => { p.rect(0, 0, 256, 256, '#a9a69f'); for (let i = 0; i < 4; i++) p.shade(0, i * 64, 256, 2, .25); for (let i = 0; i < 2; i++) p.shade(i * 128, 0, 2, 256, .22); for (let i = 0; i < 60; i++) p.shade(r() * 256, r() * 256, r() * 30, r() * 12, .07); });
  C(5, () => { p.rect(0, 0, 256, 256, '#8d877c'); for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const k = r(); p.rect(i * 32 + (j % 2) * 16 + 1.5, j * 16 + 1.5, 29, 13, k < .3 ? '#93887a' : k < .6 ? '#a09483' : '#857b6e'); } });
  C(6, () => { p.rect(0, 0, 256, 256, '#cfc9bf'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.rect(i * 64 + 1, j * 64 + 1, 62, 62, ['#d8d3ca', '#cdc7bc', '#d3cec6'][r() * 3 | 0]); });
  C(7, () => { p.rect(0, 0, 256, 256, '#9b9184'); for (let i = 0; i < 90; i++) { p.a.fillStyle = `rgba(${r() < .5 ? '40,34,30' : '190,180,165'},.08)`; p.a.beginPath(); p.a.ellipse(r() * 256, r() * 256, 6 + r() * 40, 4 + r() * 22, r() * 3, 0, 7); p.a.fill(); } });
}
function stone(p, r) { p.rect(0, 0, 256, 256, '#b8a27a'); for (let j = 0; j < 8; j++) { let x = -r() * 60; while (x < 256) { const w = 40 + r() * 50; p.rect(x + 1, j * 32 + 1, w - 2, 30, ['#d3bd92', '#c9b184', '#dcc79e', '#c2a97c'][r() * 4 | 0]); x += w; } } }
function arch(p, x, y, w, h, c, g = 0) { p.both((k, i) => { k.fillStyle = i ? Painter.g(g) : c; k.beginPath(); k.moveTo(x, y + h); k.lineTo(x, y + w / 2); k.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); k.lineTo(x + w, y + h); k.fill(); }); }

const GOODS = ['#d8302a', '#f0b323', '#2f7fd0', '#38a04a', '#f4f1e8', '#e46fa0', '#7a3fb0', '#e87820', '#1f3f7a', '#c9d64a'];
function shops(p, r) {
  const shelf = (x, y, w, h, rows, pal, gl = .5) => { for (let j = 0; j < rows; j++) { const H = h / rows, Y = y + j * H; let X = x; while (X < x + w - 8) { const W = 9 + r() * 16, K = H * (.5 + r() * .32); p.rect(X, Y + H - K - 5, Math.min(W, x + w - X), K, pal[r() * pal.length | 0], gl * (.75 + r() * .35)); p.rect(X + 2, Y + H - K * .6 - 5, Math.max(2, W - 5), K * .2, '#fff6e0', gl); X += W + 1.5; } p.rect(x, Y + H - 5, w, 5, '#8a7356', .25); } };
  for (let i = 0; i < 8; i++) p.cell(2048 + (i % 4) * 512, (i >> 2) * 512, 512, 512, () => {
    const cool = [0, 1, 0, 1, 1, 0, 1, 0][i]; p.grad(0, 0, 512, 512, cool ? '#e6f0ec' : '#ffdf9e', cool ? '#9fb0ab' : '#b87a3c', .8, .45);
    p.rect(60, 14, 392, 11, '#ffffff', 1);
    if (i === 0) { shelf(14, 50, 484, 260, 5, GOODS); p.rect(40, 390, 432, 122, '#7a5434', .15); shelf(60, 330, 200, 60, 1, GOODS, .7); p.rect(330, 340, 60, 50, '#ddd', .5); for (let k = 0; k < 14; k++) p.rect(20 + k * 35, 26, 18, 40 + r() * 20, GOODS[k % 10], .55); }
    if (i === 1) { shelf(20, 50, 472, 150, 3, ['#e6a24a', '#f4d28a', '#c9742e', '#fff0cc', '#e8c25a'], .7); p.rect(20, 300, 472, 190, '#caa26a', .3); p.grad(34, 314, 444, 110, '#fff6d8', '#ffdf9a', 1, .8); for (let k = 0; k < 40; k++) p.circ(50 + (k % 14) * 32, 345 + (k / 14 | 0) * 28, 11, ['#e8a030', '#fff2d0', '#a5522a', '#7cba4a'][r() * 4 | 0], .7); }
    if (i === 2) { shelf(14, 50, 484, 250, 7, ['#ffffff', '#dfeef8', '#5aa7d8', '#4fb584', '#f2d5d5', '#fff'], .7); p.rect(20, 360, 472, 152, '#f4f8f6', .5); p.rect(20, 372, 472, 14, '#1f9a55', .6); p.text('+', 256, 440, 110, '#1f9a55', .7); }
    if (i === 3) { for (let a = 0; a < 9; a++) for (let b = 0; b < 3; b++) { p.rect(22 + a * 53, 50 + b * 80, 44, 66, '#1a1e28', .1); p.grad(26 + a * 53, 55 + b * 80, 36, 54, ['#52b8ff', '#ff6fb4', '#7dffb0', '#ffd45a'][r() * 4 | 0], '#2446a8', .9, .5); } p.rect(16, 330, 480, 180, '#d4dde4', .3); p.grad(26, 342, 460, 70, '#ffffff', '#b8d8f0', 1, .7); }
    if (i === 4) { for (let j = 0; j < 7; j++) for (let k = 0; k < 6; k++) p.rect(16 + k * 81, 44 + j * 42, 77, 38, `hsl(${r() * 360},${50 + r() * 30}%,${40 + r() * 25}%)`, .5); for (let k = 0; k < 6; k++) p.grad(20 + k * 82, 350, 66, 162, `hsl(${r() * 360},65%,55%)`, `hsl(${r() * 360},55%,30%)`, .5, .25); }
    if (i === 5) { p.rect(0, 40, 512, 170, '#d9e4d4', .55); for (let a = 0; a < 16; a++) for (let b = 0; b < 5; b++) p.rect(a * 32 + 1, 40 + b * 34 + 1, 30, 32, (a + b) % 2 ? '#f2efe0' : '#7fb89a', .5); p.rect(190, 60, 134, 100, '#1c2a22', .1); for (let k = 0; k < 4; k++) { p.rect(200, 74 + k * 21, 60 + r() * 22, 6, '#ffe9a8', .8); p.rect(296, 74 + k * 21, 20, 6, '#fff', .8); }
      for (let k = 0; k < 4; k++) { const X = 78 + k * 118; p.circ(X, 330, 48, '#9a9ea2', .35, 40); p.circ(X - 14, 322, 20, '#d8dcde', .5, 26); p.circ(X, 296, 40, '#6e7276', .3, 10); p.circ(X, 292, 34, k % 2 ? '#e8b04a' : '#b8601e', .6, 7); } p.grad(10, 344, 492, 168, '#c2c8ca', '#6a7074', .4, .15); for (let k = 0; k < 8; k++) p.shade(10 + k * 62, 352, 2, 160, .35); p.rect(10, 340, 492, 8, '#e8ecee', .6); }
    if (i === 6) { p.rect(0, 256, 512, 256, '#8d9a98', .3); for (let k = 0; k < 3; k++) { const X = 24 + k * 160; p.rect(X, 80, 144, 160, '#fff7e0', 1); p.grad(X + 8, 88, 128, 144, '#b4d2d8', '#5f7f88', .5, .35); p.circ(X + 72, 165, 20, '#4a3428', .2, 25); p.rect(X + 40, 188, 64, 44, '#33485a', .2); p.rect(X, 240, 144, 14, '#5a4030', .3); for (let q = 0; q < 6; q++) p.rect(X + 8 + q * 22, 222, 9, 18, GOODS[r() * 10 | 0], .6);
      p.poly([[X + 44, 270], [X + 100, 270], [X + 106, 372], [X + 38, 372]], '#26201f', .12); p.rect(X + 24, 330, 96, 16, '#3a302c', .15); p.rect(X + 64, 372, 16, 70, '#9a9ea2', .3); p.circ(X + 72, 446, 34, '#6a6e72', .25, 8); } }
    if (i === 7) { shelf(14, 46, 484, 300, 6, ['#a33a2a', '#2a4c8a', '#e6dcc0', '#2f6e4a', '#c9983a', '#5a2f5e'], .5); p.rect(30, 400, 452, 112, '#6e4a2e', .2); for (let k = 0; k < 9; k++) p.rect(44 + k * 48, 380 - r() * 26, 38, 30, GOODS[r() * 10 | 0], .5); }
    if (i !== 6) { const X = [300, 130, 200, 360, 250, 256, 0, 330][i], S = ['#3f5a6e', '#e8e0cc', '#f4f8f6', '#2a2c38', '#6e4a3a', '#d8d0bc', '', '#54684a'][i], base = [388, 300, 360, 330, 345, 300, 0, 398][i]; // shopkeeper behind the counter
      p.poly([[X - 40, base], [X - 36, base - 72], [X - 16, base - 90], [X + 16, base - 90], [X + 36, base - 72], [X + 40, base]], S, .35); p.rect(X - 8, base - 100, 16, 16, '#8a5a3c', .3); p.circ(X, base - 116, 17, '#9a6846', .35, 22); p.poly([[X - 18, base - 116], [X - 17, base - 136], [X, base - 143], [X + 17, base - 136], [X + 18, base - 116], [X + 12, base - 128], [X - 12, base - 128]], '#1c1412', .1); }
    p.a.fillStyle = 'rgba(20,10,6,.35)'; p.a.fillRect(0, 0, 10, 512); p.a.fillRect(502, 0, 10, 512);
  });
  // doors and shutters
  const D = (i, fn) => p.cell(2048 + i * 256, 1024, 256, 256, fn);
  const slats = c => { p.rect(0, 0, 256, 256, c); for (let j = 0; j < 22; j++) { p.a.fillStyle = 'rgba(255,255,255,.16)'; p.a.fillRect(0, j * 11, 256, 3); p.shade(0, j * 11 + 8, 256, 3, .35); } p.rect(0, 244, 256, 12, '#5a5a5a'); p.rect(112, 226, 32, 10, '#2a2a2a'); };
  D(0, () => { slats('#c3c6c6'); for (let k = 0; k < 14; k++) { p.a.fillStyle = 'rgba(120,64,30,.2)'; p.a.fillRect(r() * 256, 150 + r() * 60, 8 + r() * 26, 100); } });
  D(1, () => { slats('#c9c9c2'); p.a.globalAlpha = .75; p.text('ٹو لیٹ', 128, 90, 60, '#b0201c'); p.text('0300-ZERO', 128, 150, 30, '#1c3f8f'); p.a.globalAlpha = 1; });
  D(2, () => { slats('#b9c4c8'); p.a.globalAlpha = .8; p.rect(40, 54, 176, 100, '#f2e9d2'); p.text('چاند چائے', 128, 92, 50, '#a3201c'); p.text('BEST TEA', 128, 134, 24, '#0d5c36'); p.a.globalAlpha = 1; p.shade(20, 200, 90, 40, .2); });
  D(3, () => { p.rect(0, 0, 256, 256, '#cbbfa6'); p.rect(30, 26, 196, 230, '#3c2c1e'); p.grad(40, 36, 176, 34, '#ffe0a0', '#e0a85a', .9, .7); for (const X of [40, 131]) { p.rect(X, 78, 85, 178, '#5f4128'); p.shade(X + 12, 92, 61, 62, .35); p.shade(X + 12, 168, 61, 76, .35); } p.circ(121, 172, 4, '#d8b04a'); });
  D(4, () => { p.rect(0, 0, 256, 256, '#d6d2c8'); p.rect(26, 20, 204, 236, '#2a2f33'); p.grad(32, 26, 192, 230, '#f7e8c4', '#a08258', .75, .4); p.rect(60, 70, 60, 110, '#8a6a48', .35); p.rect(32, 200, 192, 56, '#6a5640', .2); for (let i = 0; i < 13; i++) p.rect(32 + i * 16, 26, 4, 230, '#23292c'); for (const Y of [80, 150, 214]) p.rect(28, Y, 200, 5, '#23292c'); });
  D(5, () => { p.rect(0, 0, 256, 256, '#3a4046'); for (const X of [8, 132]) { p.grad(X, 10, 116, 246, '#fff3d8', '#c9a778', .9, .5); p.rect(X + 14, 40, 88, 60, '#d8c39a', .5); p.rect(X + 6, 190, 104, 66, '#8f7350', .3); } p.rect(112, 130, 5, 60, '#d8d8d8', .3); p.rect(139, 130, 5, 60, '#d8d8d8', .3); });
  D(6, () => { p.rect(0, 0, 256, 256, '#c8d2d0'); for (const X of [8, 132]) { p.grad(X, 10, 116, 246, '#f2fff8', '#a8d0c2', 1, .6); p.rect(X + 10, 120, 96, 9, '#1f8f58', .5); p.rect(X + 22, 180, 74, 76, '#7fa89a', .35); } p.rect(125, 0, 6, 256, '#70807c'); });
  D(7, () => { p.rect(0, 0, 256, 256, '#4c5a52'); for (let i = 0; i < 9; i++) p.shade(i * 30, 0, 4, 256, .4); p.rect(0, 100, 256, 8, '#38443e'); p.rect(0, 180, 256, 8, '#38443e'); p.poly([[128, 118], [150, 142], [128, 166], [106, 142]], '#b89a4a'); });
}

function signs(p, r) {
  SIGNS.forEach(([u, e, bg, fg], i) => p.cell(2048 + (i % 4) * 512, 1280 + (i >> 2) * 96, 512, 96, () => {
    const light = parseInt(bg.slice(1, 3), 16) > 180 && parseInt(bg.slice(3, 5), 16) > 150;
    const bl = light ? .42 : .5, tg = light ? .12 : 1; p.rect(0, 0, 512, 96, bg, bl); p.a.fillStyle = 'rgba(0,0,0,.14)'; p.a.fillRect(0, 74, 512, 22);
    p.both((k, j) => { k.strokeStyle = j ? '#aaa' : fg; k.lineWidth = 4; k.strokeRect(5, 5, 502, 86); });
    if (i === 30) { p.text(u, 256, 46, 78, fg, 1, { halo: '#ff4df0' }); return; }
    if (i % 3 === 0) { p.text(u, 496, 44, 54, fg, tg, { align: 'right', max: 196 }); p.text(e, 18, 52, 30, fg, tg, { align: 'left', max: 246 }); }
    else if (i % 3 === 1) { p.text(u, 256, 32, 50, fg, tg, { max: 470 }); p.text(e, 256, 74, 24, fg, tg, { max: 470 }); }
    else { p.circ(48, 48, 32, fg, tg); p.text(e[0] || '', 48, 51, 44, bg, .4); p.text(u, 495, 34, 46, fg, tg, { align: 'right', max: 390 }); p.text(e, 495, 74, 22, fg, tg, { align: 'right', max: 390 }); }
  }));
  const V = [['ہوٹل', 'HOTEL', '#8c1414', '#fff0c0'], ['کلینک', 'CLINIC', '#e9f5ee', '#0a7a3c'], ['موبائل', 'MOBILE', '#0c1d5e', '#58e0ff'], ['ٹیلر', 'TAILOR', '#17171c', '#ffc94a'], ['کیفے', 'CAFE', '#0b3b34', '#7dffd2'], ['کتابیں', 'BOOKS', '#f1e4c4', '#8a2410'], ['سینما', 'CINEMA', '#1a0620', '#ff4f8a'], ['بریانی', 'BIRYANI', '#d8780c', '#fff3cf']];
  V.forEach(([u, e, bg, fg], i) => p.cell(2048 + i * 128, 2048, 128, 512, () => { p.rect(0, 0, 128, 512, bg, .5); p.both((k, j) => { k.strokeStyle = j ? '#ddd' : fg; k.lineWidth = 5; k.strokeRect(6, 6, 116, 500); }); p.text(u, 64, 62, 58, fg, 1, { max: 106 }); const H = 370 / e.length; [...e].forEach((c, j) => p.text(c, 64, 126 + H * (j + .5), Math.min(62, H * .92), fg, 1)); }));
  const B = [['نووا بینک', 'NOVA BANK', '#071d33', '#8fe6ff'], ['سٹی ہسپتال', 'CITY HOSPITAL', '#f6faf7', '#0b7a40'], ['نووا یونیورسٹی', 'NOVA UNIVERSITY', '#4a3420', '#ffe3a6'], ['نووا ٹاکیز', 'NOVA TALKIES', '#2a0618', '#ffcf5a']];
  B.forEach(([u, e, bg, fg], i) => p.cell(2048, 2560 + i * 128, 1024, 128, () => { p.rect(0, 0, 1024, 128, bg, i === 1 ? .6 : .3); p.text(e, 30, 69, 78, fg, 1, { align: 'left', max: 640 }); p.text(u, 994, 54, 88, fg, 1, { align: 'right', max: 300 }); }));
}

function boards(p, r) {
  // hand painted cinema hoarding: generic hero, heroine, villain, motorbike and fire. No real people.
  p.cell(0, 2048, 1024, 512, () => {
    p.grad(0, 0, 1024, 512, '#f2a21c', '#a8141c', .5, .35); for (let i = 0; i < 26; i++) p.poly([[560, 300], [560 + Math.cos(i * .2418) * 900, 300 + Math.sin(i * .2418) * 900], [560 + Math.cos(i * .2418 + .11) * 900, 300 + Math.sin(i * .2418 + .11) * 900]], '#ffd24a', .5);
    const rg = (x, y, R, cs, g) => p.both((k, i) => { const q = k.createRadialGradient(x - R * .45, y - R * .4, R * .1, x, y, R * 1.25); cs.forEach((c, j) => q.addColorStop(j / (cs.length - 1), i ? Painter.g(g * (1 - j * .22)) : c)); k.fillStyle = q; });
    const shape = f => p.both(k => { k.beginPath(); f(k); k.fill(); });
    // masked villain looming behind, purple hood
    rg(905, 190, 190, ['#6a3aa8', '#3a1a68', '#12061f'], .5); shape(k => { k.moveTo(700, 512); k.bezierCurveTo(740, 330, 740, 40, 905, 26); k.bezierCurveTo(1050, 40, 1060, 330, 1090, 512); });
    p.circ(908, 200, 92, '#0c0514', .1, 122); rg(908, 205, 90, ['#ffffff', '#d8d4e4', '#7a7090'], .7); shape(k => { k.moveTo(836, 150); k.quadraticCurveTo(908, 96, 980, 150); k.bezierCurveTo(986, 240, 950, 310, 908, 326); k.bezierCurveTo(866, 310, 830, 240, 836, 150); });
    for (const q of [-1, 1]) p.poly([[908 + q * 14, 200], [908 + q * 56, 180], [908 + q * 52, 206], [908 + q * 24, 216]], '#0a0410', 0); p.line(880, 276, 936, 276, 5, '#8a80a0', .3);
    // hero, three quarter lit, dark glasses, leather jacket
    rg(690, 420, 190, ['#3a4a5e', '#1a2230', '#07090e'], .4); shape(k => { k.moveTo(490, 512); k.bezierCurveTo(510, 400, 590, 372, 640, 350); k.lineTo(750, 350); k.bezierCurveTo(810, 376, 880, 410, 900, 512); }); p.poly([[640, 352], [696, 440], [750, 352]], '#e8e0cc', .5); p.poly([[628, 356], [600, 420], [680, 470]], '#2a3648', .35); p.poly([[762, 356], [800, 420], [712, 470]], '#141a24', .2);
    rg(690, 220, 120, ['#f4bc84', '#c87a44', '#6a2e18'], .65); shape(k => { k.moveTo(606, 170); k.bezierCurveTo(600, 90, 784, 90, 780, 170); k.bezierCurveTo(780, 260, 760, 300, 728, 336); k.quadraticCurveTo(696, 356, 664, 336); k.bezierCurveTo(630, 304, 608, 260, 606, 170); }); p.rect(660, 330, 72, 40, '#8a4826', .45);
    p.both((k, i) => { k.fillStyle = i ? '#151515' : '#17100e'; k.beginPath(); k.moveTo(598, 200); k.bezierCurveTo(570, 60, 700, 30, 740, 58); k.bezierCurveTo(810, 60, 810, 140, 788, 200); k.bezierCurveTo(780, 150, 760, 130, 720, 126); k.bezierCurveTo(670, 140, 630, 130, 612, 160); k.fill(); });
    p.poly([[614, 186], [684, 190], [678, 226], [640, 232], [620, 220]], '#0a0c12', .05); p.poly([[702, 190], [774, 186], [768, 220], [746, 232], [708, 226]], '#0a0c12', .05); p.line(614, 188, 774, 188, 6, '#1a1a1e', .05); p.poly([[624, 192], [650, 194], [632, 218]], '#ff9a4a', .8); p.poly([[712, 194], [738, 194], [720, 216]], '#ff9a4a', .8);
    p.poly([[692, 226], [708, 262], [684, 266]], '#8a4422', .4); p.poly([[652, 284], [694, 272], [736, 284], [728, 294], [694, 284], [660, 294]], '#1c120e', .1); p.poly([[668, 304], [694, 298], [720, 304], [694, 314]], '#8a3a2a', .4);
    // heroine with a teal dupatta
    rg(520, 400, 130, ['#38c4a8', '#0f7a6a', '#063a34'], .5); shape(k => { k.moveTo(395, 512); k.bezierCurveTo(400, 400, 420, 260, 520, 246); k.bezierCurveTo(622, 260, 632, 400, 650, 512); }); p.circ(520, 338, 58, '#1c0f10', .1, 76); rg(520, 350, 54, ['#ffd2a4', '#dc9260', '#8a4628'], .65); shape(k => k.ellipse(520, 352, 48, 62, 0, 0, 7));
    for (const q of [-1, 1]) { p.poly([[520 + q * 8, 344], [520 + q * 22, 336], [520 + q * 38, 343], [520 + q * 22, 350]], '#fff4ea', .5); p.circ(520 + q * 23, 343, 6, '#20100a', .05); p.line(520 + q * 8, 328, 520 + q * 38, 326, 4, '#20100a', .05); } p.poly([[521, 346], [528, 372], [514, 374]], '#b86a42', .4); p.poly([[502, 390], [520, 384], [538, 390], [520, 400]], '#c41c34', .6);
    for (let i = 0; i < 30; i++) { const x = 330 + r() * 694, h = 20 + r() * 60; p.poly([[x - 26, 512], [x, 512 - h], [x + 26, 512]], ['#ff7a18', '#ffd23a', '#e0301a'][i % 3], .7); }
    p.a.save(); p.text('شہر کا راز', 250, 150, 150, '#fff2b0', 1, { max: 430, halo: '#5a0505' }); p.text('SHEHER KA RAAZ', 250, 300, 58, '#fff', 1, { max: 420, halo: '#5a0505' }); p.text('NOW SHOWING  •  روزانہ 4 شو', 250, 372, 32, '#ffe27a', 1, { max: 420 }); p.a.restore();
  });
  p.cell(1024, 2048, 1024, 512, () => { p.grad(0, 0, 1024, 512, '#0a5f4c', '#042a26', .5, .35); p.circ(800, 270, 150, '#e8e2d2', .6); p.circ(800, 262, 118, '#a85a24', .5); p.circ(800, 262, 100, '#c9793a', .6); p.rect(935, 220, 60, 90, '#e8e2d2', .6); p.rect(935, 240, 38, 50, '#0a4f42', .4); p.text('کڑک چائے', 330, 170, 150, '#ffd76a', 1, { max: 520 }); p.text('KARAK CHAI  •  ASLI MAZA', 330, 330, 50, '#fff', 1, { max: 540 }); p.text('CHAAND TEA', 330, 420, 40, '#ffd76a', .9); });
  p.cell(0, 2560, 1024, 512, () => { p.grad(0, 0, 1024, 512, '#1b2f9c', '#6a1fb0', .5, .5, true); for (let i = 0; i < 9; i++) p.ring(780, 256, 40 + i * 38, 5, '#6fd4ff', .6); p.circ(780, 256, 34, '#fff', 1); p.text('NOVA 5G', 300, 180, 130, '#fff', 1, { max: 540 }); p.text('پورے شہر میں تیز ترین', 300, 330, 74, '#9ff0ff', 1, { max: 560 }); });
  p.cell(1024, 2560, 1024, 512, () => { p.rect(0, 0, 1024, 512, '#efe6cf', .32); p.rect(0, 390, 1024, 122, '#b81a1c', .4); p.poly([[640, 390], [640, 180], [760, 90], [880, 180], [880, 390]], '#d8a552', .35); p.rect(890, 230, 100, 160, '#7fa0b0', .35); for (let i = 0; i < 12; i++) p.rect(662 + (i % 4) * 52, 200 + (i / 4 | 0) * 60, 34, 40, '#5a4630', .2); p.text('گلشن ہائٹس', 310, 140, 120, '#7a1414', .7, { max: 540 }); p.text('2 & 3 BED FLATS', 310, 280, 62, '#1c2f5e', .7, { max: 540 }); p.text('BOOKING OPEN  •  بکنگ جاری ہے', 512, 452, 60, '#fff', .8, { max: 960 }); });
}

function extras(p, r) {
  p.cell(3072, 2048, 512, 512, () => { p.grad(0, 0, 512, 512, '#5a2f96', '#241440', .6, .4); for (let i = 0; i < 6; i++) p.rect(i * 90, 0, 3, 512, '#2a1a44', .2);
    for (const [x, y, w, h] of [[150, 130, 120, 80], [280, 120, 130, 88], [150, 222, 120, 78], [280, 220, 130, 80], [60, 180, 80, 60]]) { p.rect(x - 4, y - 4, w + 8, h + 8, '#05060a', 0); p.grad(x, y, w, h, '#062414', '#04140c', .6, .4); for (let j = 6; j < h - 6; j += 8) p.rect(x + 6, y + j, w * (.2 + r() * .65), 3, r() < .85 ? '#39ff9a' : '#ff4df0', 1); }
    p.rect(120, 330, 330, 14, '#3a2a22', .2); p.rect(130, 344, 10, 168, '#241a18', .1); p.rect(430, 344, 10, 168, '#241a18', .1); p.rect(250, 300, 80, 150, '#0a0a10', 0); p.circ(290, 280, 34, '#0a0a10', 0);
    for (const X of [14, 440]) { p.rect(X, 60, 58, 260, '#0b0d14', .05); for (let j = 0; j < 20; j++) for (let k = 0; k < 4; k++) p.rect(X + 7 + k * 12, 70 + j * 12, 6, 3, r() < .6 ? '#38ff8c' : r() < .5 ? '#a24dff' : '#1a2030', r() < .7 ? 1 : 0); }
    p.rect(40, 30, 432, 8, '#c05cff', 1); });
  p.cell(3584, 2048, 512, 512, () => { p.grad(0, 0, 512, 512, '#ffd58a', '#a8642c', .85, .45); for (let a = 0; a < 16; a++) for (let b = 0; b < 6; b++) p.rect(a * 32 + 1, 250 + b * 32 + 1, 30, 30, (a + b) % 2 ? '#2f8f82' : '#f0e4c4', .45);
    p.rect(26, 60, 200, 150, '#7a1c16', .4); p.text('مینو', 126, 84, 40, '#ffe08a', .9); ['چائے  80', 'پراٹھا  60', 'انڈا  70', 'لسی  120'].forEach((s, i) => p.text(s, 126, 118 + i * 25, 27, '#fff', .8)); for (let j = 0; j < 3; j++) { p.rect(260, 92 + j * 50, 230, 6, '#6a4626', .3); for (let k = 0; k < 9; k++) p.rect(268 + k * 25, 60 + j * 50, 15, 32, ['#e8e4d8', '#c9942e', '#a83a24', '#4a8a5a'][r() * 4 | 0], .55); }
    p.rect(0, 420, 512, 92, '#6a3a1c', .25); for (let k = 0; k < 3; k++) { p.circ(100 + k * 90, 400, 34, '#b8bcc0', .4, 30); p.rect(90 + k * 90, 360, 20, 14, '#8a8e92', .3); p.circ(100 + k * 90, 438, 22, '#ff8a2a', .9, 6); } p.rect(390, 270, 56, 150, '#33506a', .25); p.circ(418, 252, 24, '#8a5a3a', .3); p.rect(300, 12, 160, 10, '#fff', 1); });
  for (let i = 0; i < 4; i++) p.cell(3072 + i * 256, 2560, 256, 256, () => { p.rect(0, 0, 256, 256, ['#8a8078', '#7c7a80', '#948672', '#777068'][i]); const n = [8, 10, 7, 9][i]; for (let a = 0; a < n; a++) for (let b = 0; b < 6; b++) { const w = 256 / n, k = r(); const c = k < .8 ? [k < .4 ? '#5a5f6c' : '#474b57', .04] : k < .92 ? ['#ffbe6a', .7] : k < .95 ? ['#d8efe2', .7] : ['#6fa0ea', .55]; p.rect(a * w + w * .22, b * 42.6 + 11, w * [.56, .7, .44, .8][i], [21, 16, 25, 14][i], c[0], c[1]); } });
  const K = (i, fn) => p.cell(3072 + (i % 8) * 128, 2816 + (i >> 3) * 128, 128, 128, fn);
  K(0, () => { p.rect(0, 0, 128, 128, '#d4d2ca'); p.circ(52, 64, 44, '#2c2e30'); for (let i = 1; i < 5; i++) p.ring(52, 64, i * 10, 2, '#9a9a94'); p.rect(104, 12, 16, 104, '#bdbbb2'); p.shade(0, 118, 128, 10, .3); });
  K(1, () => { p.rect(0, 0, 128, 128, '#c9b184'); p.circ(64, 64, 58, '#5a4020'); p.circ(64, 64, 52, '#fff3cf', .95); for (let i = 0; i < 12; i++) p.line(64 + Math.sin(i * .5236) * 40, 64 - Math.cos(i * .5236) * 40, 64 + Math.sin(i * .5236) * 48, 64 - Math.cos(i * .5236) * 48, 5, '#1a120a'); p.line(64, 64, 40, 52, 7, '#1a120a'); p.line(64, 64, 64, 24, 5, '#1a120a'); });
  K(2, () => { p.rect(0, 0, 128, 128, '#f4f8f5', .5); p.circ(64, 64, 58, '#0f9a50', .9); p.circ(64, 64, 49, '#f8fffa', .9); p.rect(36, 32, 16, 64, '#0f9a50', .8); p.rect(76, 32, 16, 64, '#0f9a50', .8); p.rect(36, 56, 56, 16, '#0f9a50', .8); });
  K(3, () => p.rect(0, 0, 128, 128, '#ffffff', 1));
  K(4, () => { p.rect(0, 0, 128, 128, '#6b4a2f'); for (let i = 0; i < 8; i++) { p.rect(i * 16 + 1, 0, 14, 128, ['#7a5636', '#6a4729', '#845f3d'][i % 3]); for (let j = 0; j < 5; j++) p.shade(i * 16 + 2 + r() * 11, r() * 100, 1.5, 28, .25); } });
  K(5, () => { for (let i = 0; i < 16; i++) p.grad(i * 8, 0, 8, 128, '#b8b6b0', '#8f8d88', 0, 0, true); for (let i = 0; i < 10; i++) { p.a.fillStyle = 'rgba(130,66,30,.25)'; p.a.fillRect(r() * 128, r() * 90, 10 + r() * 20, 40); } });
  [['#b8332a', '#eadfc8'], ['#2a7a4a', '#eadfc8'], ['#2a5a9a', '#e8e4d8']].forEach((c, k) => K(6 + k, () => { for (let i = 0; i < 8; i++) p.rect(i * 16, 0, 16, 128, c[i % 2], .05); p.shade(0, 104, 128, 24, .15); }));
  K(9, () => p.rect(0, 0, 128, 128, '#ffffff'));
  K(10, () => { p.rect(0, 0, 128, 128, '#3a3c40'); for (let i = 0; i < 16; i++) p.shade(0, i * 8, 128, 3, .3); });
  K(11, () => { p.rect(0, 0, 128, 128, '#c8ccd0'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.grad(i * 32 + 2, j * 32 + 2, 28, 28, '#1c3566', '#0e1c3a'); });
  K(12, () => { p.rect(0, 0, 128, 128, '#e8d8b0', .3); p.rect(8, 8, 112, 70, '#a8241c', .4); p.text('راز', 64, 42, 56, '#ffe48a', .9); p.text('4 SHOWS', 64, 100, 22, '#222', .1); });
  K(13, () => { p.grad(0, 0, 128, 128, '#152a6a', '#0a1030', .4, .3); for (const [x, c] of [[46, '#b04dff'], [64, '#7dffb0'], [82, '#ff5a8a']]) p.ring(x, 48, 24, 6, c, .9); p.text('CIRCLE', 64, 104, 26, '#7dffb0', .9); });
  K(14, () => { p.rect(0, 0, 128, 128, '#1c2a24'); for (let i = 0; i < 9; i++) { p.line(i * 16, 0, i * 16, 128, 4, '#5a7a68'); } p.line(0, 30, 128, 30, 6, '#5a7a68'); p.line(0, 100, 128, 100, 6, '#5a7a68'); });
  K(15, () => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.rect(i * 32 + 1, j * 32 + 1, 30, 30, (i + j) % 2 ? '#cdbb98' : '#a89474', .22); });
}

export function makeCityTexture(renderer) {
  const p = new Painter(AW, AH), r = rng(4711); p.a.fillStyle = '#d8d4cc'; p.a.fillRect(0, 0, AW, AH);
  facadeCells(p, r); shops(p, r); signs(p, r); boards(p, r); extras(p, r);
  const A = p.a.getImageData(0, 0, AW, AH).data, G = p.m.getImageData(0, 0, AW, AH).data;
  let s = 12345;
  for (let i = 0; i < A.length; i += 4) { s = (Math.imul(s, 1103515245) + 12345) | 0; const n = ((s >>> 16) & 15) - 7; if (A[i] < 250) { A[i] += n; A[i + 1] += n; A[i + 2] += n; } A[i + 3] = G[i]; }
  p.a.canvas.width = p.m.canvas.width = 1; // free 100 MB of canvas memory
  return tex(new Uint8Array(A.buffer), AW, AH, renderer, true);
}
function tex(data, w, h, renderer, srgb) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // GPU copy is enough
  return t;
}
// tiling value noise, r: vertical streaks, g: blotches
export function makeGrime(renderer) {
  const N = 256, r = rng(99), d = new Uint8Array(N * N * 4);
  const layer = (nx, ny) => { const g = new Float32Array(nx * ny).map(() => r()); return (x, y) => { const X = x / N * nx, Y = y / N * ny, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (m, n) => g[(n % ny) * nx + m % nx]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const s1 = layer(64, 6), s2 = layer(128, 12), s3 = layer(20, 4), b1 = layer(8, 8), b2 = layer(24, 24), b3 = layer(80, 80);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = 255 * (s1(x, y) * .4 + s2(x, y) * .25 + s3(x, y) * .35); d[i + 1] = 255 * (b1(x, y) * .5 + b2(x, y) * .3 + b3(x, y) * .2); d[i + 3] = 255; }
  const t = tex(d, N, N, renderer, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export const D = { bars: 0, ornate: 1, grille: 2, jaali: 3, kurta: 4, shirts: 5, sheet: 6, mixed: 7, tangle: 8, baluster: 9, truss: 10, plant: 11, wire: 12, bush: 13, mesh: 14, rebar: 15 };
export const uvD = i => { const x = (i % 4) * 256, y = (i >> 2) * 256, q = 1024; return [(x + 2) / q, (y + 2) / q, (x + 254) / q, (y + 254) / q]; };
export function makeDetail(renderer) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const k = c.getContext('2d', { willReadFrequently: true }), r = rng(77);
  const L = (w, col, ...p) => { k.strokeStyle = col; k.lineWidth = w; k.lineCap = 'butt'; k.beginPath(); p.forEach((q, i) => i ? k.lineTo(...q) : k.moveTo(...q)); k.stroke(); };
  const cell = (i, f) => { k.save(); k.beginPath(); k.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); k.clip(); k.translate((i % 4) * 256, (i >> 2) * 256); f(); k.restore(); };
  cell(0, () => { for (let i = 0; i <= 16; i++) L(5, '#fff', [i * 16, 0], [i * 16, 256]); L(22, '#fff', [0, 11], [256, 11]); L(16, '#fff', [0, 240], [256, 240]); });
  cell(1, () => { L(22, '#fff', [0, 11], [256, 11]); L(16, '#fff', [0, 240], [256, 240]); for (let i = 0; i <= 4; i++) L(7, '#fff', [i * 64, 0], [i * 64, 256]); k.lineWidth = 7; k.strokeStyle = '#fff'; for (let i = 0; i < 4; i++) { k.beginPath(); k.ellipse(i * 64 + 32, 128, 24, 92, 0, 0, 7); k.stroke(); k.beginPath(); k.arc(i * 64 + 32, 128, 17, 0, 7); k.stroke(); } });
  cell(2, () => { for (let i = -8; i < 9; i++) { L(4, '#fff', [i * 32, 0], [i * 32 + 256, 256]); L(4, '#fff', [i * 32 + 256, 0], [i * 32, 256]); } L(12, '#fff', [0, 6], [256, 6]); L(12, '#fff', [0, 250], [256, 250]); L(10, '#fff', [0, 100], [256, 100]); L(10, '#fff', [4, 0], [4, 256]); L(10, '#fff', [128, 0], [128, 256]); L(10, '#fff', [252, 0], [252, 256]); });
  cell(3, () => { k.fillStyle = '#fff'; k.fillRect(0, 0, 256, 256); k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { k.beginPath(); k.arc(i * 32 + 16, j * 32 + 16, 11, 0, 7); k.fill(); } });
  const cloth = (x, y, w, h, col) => { k.fillStyle = col; k.beginPath(); k.moveTo(x, y); k.lineTo(x + w, y); k.lineTo(x + w - 2, y + h); k.quadraticCurveTo(x + w * .6, y + h - 10, x + w * .4, y + h); k.lineTo(x + 3, y + h - 6); k.fill(); k.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 1; i < 4; i++) k.fillRect(x + w * i / 4, y, w * .06, h - 12); };
  const line = () => L(4, '#ddd', [0, 6], [256, 6]);
  cell(4, () => { line(); for (const [x, col] of [[8, '#e8e4da'], [92, '#7fb0c4'], [176, '#c9b48a']]) { cloth(x + 14, 6, 46, 200, col); cloth(x, 10, 74, 44, col); } });
  cell(5, () => { line(); [['#c4392e', 8], ['#f0f0ea', 66], ['#2f5a9a', 128], ['#e2b13a', 190]].forEach(([col, x]) => { cloth(x + 8, 6, 38, 100, col); cloth(x, 8, 54, 34, col); }); });
  cell(6, () => { line(); cloth(6, 6, 150, 170, '#d8a8b4'); for (let i = 0; i < 6; i++) { k.fillStyle = 'rgba(140,40,70,.5)'; k.fillRect(8, 22 + i * 24, 146, 7); } cloth(166, 6, 80, 120, '#8fb8a0'); });
  cell(7, () => { line(); cloth(4, 6, 40, 84, '#3a3f56'); cloth(50, 6, 70, 190, '#e0762a'); cloth(126, 6, 30, 60, '#eee'); cloth(162, 6, 86, 140, '#6a3f8a'); });
  cell(8, () => { for (let i = 0; i < 16; i++) { k.strokeStyle = ['#16161a', '#24242a', '#3a2020', '#101014'][i % 4]; k.lineWidth = 4 + r() * 3; k.beginPath(); k.moveTo(0, 40 + r() * 60); k.bezierCurveTo(80, 90 + r() * 150, 170, 60 + r() * 180, 256, 40 + r() * 60); k.stroke(); } });
  cell(9, () => { k.fillStyle = '#fff'; k.fillRect(0, 0, 256, 34); k.fillRect(0, 222, 256, 34); for (let i = 0; i < 5; i++) { const x = i * 51 + 25; k.beginPath(); k.ellipse(x, 165, 17, 48, 0, 0, 7); k.ellipse(x, 80, 10, 50, 0, 0, 7); k.fill(); } });
  cell(10, () => { L(9, '#fff', [0, 5], [256, 5]); L(9, '#fff', [0, 251], [256, 251]); for (let i = 0; i < 4; i++) { L(9, '#fff', [i * 64, 0], [i * 64, 256]); L(6, '#fff', [i * 64, 0], [i * 64 + 64, 256]); } L(9, '#fff', [252, 0], [252, 256]); });
  const leaf = (n, y0, y1, cols) => { for (let i = 0; i < n; i++) { k.fillStyle = cols[r() * cols.length | 0]; k.beginPath(); k.ellipse(20 + r() * 216, y0 + r() * (y1 - y0), 7 + r() * 12, 4 + r() * 6, r() * 3, 0, 7); k.fill(); } };
  cell(11, () => { leaf(150, 20, 190, ['#3f6a34', '#5a8a44', '#2f5228', '#6f9a4a']); k.fillStyle = '#a2542e'; for (const x of [20, 100, 180]) { k.fillRect(x, 190, 58, 66); } });
  cell(12, () => { k.strokeStyle = '#141418'; k.lineWidth = 5; for (let i = 0; i < 3; i++) { k.beginPath(); k.moveTo(0, 20 + i * 14); k.quadraticCurveTo(128, 150 + i * 60, 256, 20 + i * 14); k.stroke(); } });
  cell(13, () => { leaf(170, 14, 242, ['#3f6a34', '#2f5228', '#5a8a44']); leaf(120, 14, 242, ['#d0306a', '#e8508a', '#b0205a']); });
  cell(14, () => { for (let i = -8; i < 9; i++) { L(5, '#fff', [i * 32, 0], [i * 32 + 256, 256]); L(5, '#fff', [i * 32 + 256, 0], [i * 32, 256]); } });
  cell(15, () => { for (let i = 0; i < 9; i++) L(6, '#6a3a22', [14 + i * 28, 256], [14 + i * 28 + (r() - .5) * 26, 40 + r() * 90]); });
  const im = k.getImageData(0, 0, 1024, 1024).data; // bleed cell average into empty texels so mipmaps have no black fringe
  for (let q = 0; q < 16; q++) { const X = (q % 4) * 256, Y = (q >> 2) * 256; let R = 0, G = 0, B = 0, n = 0; const it = f => { for (let y = Y; y < Y + 256; y++) for (let x = X; x < X + 256; x++) f((y * 1024 + x) * 4); };
    it(i => { if (im[i + 3] > 128) { R += im[i]; G += im[i + 1]; B += im[i + 2]; n++; } }); it(i => { if (im[i + 3] < 128) { im[i] = R / n; im[i + 1] = G / n; im[i + 2] = B / n; } }); }
  return tex(new Uint8Array(im.buffer), 1024, 1024, renderer, true);
}
