// Living character art: breathing, slice glitches, hologram scan, colour particles. Vex is drawn in code.
import ayan from '../assets/ayan.webp'; import ayan2 from '../assets/ayan2.webp'; import zara from '../assets/zara.webp';
import mira from '../assets/mira.webp'; import kabir from '../assets/kabir.webp'; import razor from '../assets/razor.webp';
import { CAST } from './story.js';
const SRC = { ayan, ayan2, zara, mira, kabir, razor };
export const IMG = {};
export function loadArt() {
  IMG.vex = drawVex();
  return Promise.all(Object.entries(SRC).map(([k, s]) => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = s; IMG[k] = i; })));
}
function drawVex() {
  const c = document.createElement('canvas'); c.width = 500; c.height = 800; const g = c.getContext('2d');
  let r = g.createRadialGradient(250, 300, 20, 250, 340, 470); r.addColorStop(0, '#3a1c66'); r.addColorStop(.55, '#150d2b'); r.addColorStop(1, '#06060d'); g.fillStyle = r; g.fillRect(0, 0, 500, 800);
  // code rain + ring
  g.font = '15px Consolas,monospace'; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(176,107,255,${rnd() * .3})`; g.fillText(rnd() > .5 ? '1' : '0', (rnd() * 34 | 0) * 15, rnd() * 800); }
  g.strokeStyle = 'rgba(190,130,255,.55)'; g.lineWidth = 2; for (const [R, d] of [[205, []], [218, [3, 12]], [190, [60, 14]]]) { g.setLineDash(d); g.beginPath(); g.arc(250, 235, R, 0, 7); g.stroke(); } g.setLineDash([]);
  const P = (d, f, st, lw = 3) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (st) { g.strokeStyle = st; g.lineWidth = lw; g.stroke(p); } };
  const lg = (x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach((v, i) => q.addColorStop(i / (st.length - 1), v)); return q; };
  // coat
  P('M250 330 C190 335 120 372 88 430 C62 520 52 660 40 800 L460 800 C448 660 438 520 412 430 C380 372 310 335 250 330Z', lg(60, 350, 440, 780, '#4a2a80', '#2c1953', '#160d2c'), '#0a0615', 4);
  P('M118 440 C104 560 100 680 96 800 M382 440 C396 560 400 680 404 800', null, '#120a24', 5);
  P('M150 400 C190 470 215 640 222 800 L278 800 C285 640 310 470 350 400 L250 470Z', '#0d0a16', '#07050d', 3);
  P('M250 470 L250 800', null, '#6d3fc0', 2);
  for (const x of [214, 286]) { P(`M${x} 440 C${x - 4} 500 ${x + 5} 540 ${x} 596`, null, '#d9c8ff', 5); P(`M${x - 4} 596 h8 v22 h-8z`, '#8d86a5'); }
  // folds
  for (const d of ['M70 560 C96 540 110 500 116 462', 'M62 660 C90 640 104 610 108 580', 'M430 560 C404 540 390 500 384 462', 'M438 660 C410 640 396 610 392 580']) P(d, null, 'rgba(160,110,240,.35)', 4);
  // glowing circuit seams
  g.shadowColor = '#b06bff'; g.shadowBlur = 16; for (const d of ['M150 520 v60 l24 24 v90', 'M350 520 v60 l-24 24 v90', 'M168 420 l-26 30 v40', 'M332 420 l26 30 v40']) P(d, null, '#c892ff', 3); g.shadowBlur = 0;
  // hood
  P('M250 82 C160 82 124 165 126 250 C127 320 160 372 250 420 C340 372 373 320 374 250 C376 165 340 82 250 82Z', lg(130, 80, 370, 400, '#6a3fb0', '#3a2170', '#1d1138'), '#0a0615', 5);
  P('M250 122 C190 122 164 178 164 246 C164 318 196 362 250 390 C304 362 336 318 336 246 C336 178 310 122 250 122Z', '#07050c');
  P('M146 190 C150 140 180 104 226 94', null, 'rgba(214,180,255,.6)', 4);
  // mask
  P('M250 158 C206 158 186 196 187 244 C188 300 214 350 250 370 C286 350 312 300 313 244 C314 196 294 158 250 158Z', lg(190, 160, 315, 360, '#ffffff', '#e8e4f2', '#9d93bb'), '#2a2340', 3);
  P('M250 158 C286 158 312 196 313 244 C312 300 286 350 250 370 C268 320 272 220 250 158Z', 'rgba(70,45,120,.28)');
  g.shadowColor = '#a64dff'; g.shadowBlur = 22;
  P('M203 246 C216 232 232 236 240 254 C226 260 212 258 203 246Z M297 246 C284 232 268 236 260 254 C274 260 288 258 297 246Z', '#c98aff'); P('M212 247 h20 M268 247 h20', null, '#fff', 3); g.shadowBlur = 0;
  P('M226 322 C240 330 260 330 274 322', null, '#54496f', 3); P('M250 262 l-7 34 h14', null, 'rgba(84,73,111,.6)', 2);
  P('M283 170 l-9 26 l12 14 l-8 24', null, '#6b5f8a', 2);
  P('M225 262 v44 M275 262 v44', null, 'rgba(150,80,240,.75)', 3);
  g.fillStyle = lg(0, 620, 0, 800, 'rgba(6,6,13,0)', 'rgba(6,6,13,.9)'); g.fillRect(0, 620, 500, 180);
  return c;
}
export class Portrait {
  // full = whole body, otherwise waist-up
  constructor(id, { full = false, w = 460, h = 640 } = {}) {
    this.el = document.createElement('canvas'); this.el.className = 'portrait'; this.el.width = w; this.el.height = h; this.g = this.el.getContext('2d');
    this.full = full; this.born = -1; this.glitch = 0; this.talk = 0; this.dim = 0; this.set(id);
    this.p = Array.from({ length: 26 }, (_, i) => ({ x: (i * 0.618) % 1, s: .03 + (i % 5) * .02, o: (i * .37) % 1, r: 1 + i % 3 }));
  }
  set(id) { if (id === this.id) return; this.id = id; this.born = -1; this.glitch = 1; this.el.style.setProperty('--c', CAST[id].color); }
  draw(t) {
    const { g, el } = this, W = el.width, H = el.height, c = CAST[this.id], im = c.img && IMG[c.img];
    if (this.born < 0) this.born = t; const age = Math.min(1, (t - this.born) / .55);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (Math.random() < .003) this.glitch = .3; this.glitch *= .86;
    if (!im) return this.drawSignal(t, W, H, c);
    const iw = im.width, ih = im.height, sh = this.full ? ih : ih * .56, sw = Math.min(iw, sh * W / H), sx = (iw - sw) / 2, k = H / sh, dw = sw * k, dx = (W - dw) / 2;
    const N = 64, sl = sh / N, dl = H / N, br = Math.sin(t * 1.7) * 2.2, vis = 1 - age;
    for (let i = 0; i < N; i++) {
      const v = i / N; if (v < vis - .02) continue;
      let ox = Math.sin(t * .8 + v * 2.2) * 1.4 * (1 - v);
      if (this.glitch > .08) { const n = Math.sin(i * 12.9898 + Math.floor(t * 24) * 78.2) * 43758.5; const f = n - Math.floor(n); if (f > .72) ox += (f - .86) * 260 * this.glitch; }
      g.drawImage(im, sx, i * sl, sw, sl, dx + ox, i * dl + br * (1 - v), dw, dl + 1.2);
    }
    if (age < 1) { g.fillStyle = c.color; g.globalAlpha = .9; g.fillRect(0, vis * H, W, 3); g.globalAlpha = .18; g.fillRect(0, vis * H, W, 46); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'lighter';
    if (c.holo) { g.fillStyle = 'rgba(30,150,160,.16)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(80,190,200,.45)'; for (let y = (t * 30) % 5; y < H; y += 5) g.fillRect(0, y, W, 2); g.globalCompositeOperation = 'lighter'; const y = (t * .22 % 1) * H; g.fillStyle = 'rgba(120,255,250,.14)'; g.fillRect(0, y, W, 34); }
    g.fillStyle = c.color;
    for (const p of this.p) { const y = 1 - ((t * p.s + p.o) % 1); g.globalAlpha = Math.sin(y * Math.PI) * .75; g.fillRect((p.x + Math.sin(t + p.o * 9) * .02) * W, y * H, p.r, p.r * 2.4); }
    if (this.talk > .02) { const n = 28, bw = 5, x0 = W / 2 - n * bw / 2; g.globalAlpha = .8 * this.talk; for (let i = 0; i < n; i++) { const h = (4 + 24 * Math.abs(Math.sin(t * 11 + i * 1.7) * Math.sin(t * 5 + i * .6))) * Math.sin(i / n * Math.PI); g.fillRect(x0 + i * bw, H - 46 - h / 2, 3, h); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; this.talk *= .94;
  }
  drawSignal(t, W, H, c) { // no picture: a badge or an unknown signal
    const g = this.g, cx = W / 2, cy = H * .42; g.strokeStyle = g.fillStyle = c.color; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.globalAlpha = .7 - i * .15; g.beginPath(); const a = t * (i % 2 ? -.5 : .4) + i; g.arc(cx, cy, 78 + i * 26, a, a + 4.4 - i * .5); g.stroke(); }
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (this.id === 'sara') { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 40 : 58; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.globalAlpha = .9; g.fill(); g.globalAlpha = 1; g.fillStyle = '#0a1226'; g.font = 'bold 26px Bahnschrift,Arial'; g.fillText('SM', cx, cy + 2); }
    else { g.font = 'bold 82px Consolas,monospace'; g.fillText(this.id === 'sys' ? '>_' : '?', cx + (Math.random() < .06 ? 9 : 0), cy + 4); }
    g.beginPath(); for (let x = 30; x < W - 30; x += 4) { const y = H * .8 + Math.sin(x * .09 + t * 9) * Math.sin(x * .021 + t * 2) * (6 + 34 * this.talk); x === 30 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); this.talk *= .95;
  }
}
