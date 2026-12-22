// Three puzzles on one 2D canvas (logical 900x560). Arrow keys + Space only, H = one hint.
const W = 900, H = 560, G = '#3dffa2', A = '#ffc531', R = '#ff4d5e', INK = '#0b1220', DIM = '#2a3a55', TXT = '#d9e6f7';
const F = (g, s, b) => { g.font = `${b ? '600 ' : ''}${s}px "Cascadia Mono",Consolas,monospace`; };
const rr = (g, x, y, w, h, r = 8) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];

class Route {
  help = 'Arrow: tile chuno    SPACE: ghumao    H: hint';
  constructor(o) {
    this.o = o; this.c = 8; this.r = 5; this.cx = 1; this.cy = 2; this.k = Array.from({ length: 40 }, () => ({ s: 0, rot: 0, a: 0, icu: false }));
    // self-avoiding path from left edge to right edge
    const at = (x, y) => this.k[y * 8 + x]; this.at = at; let path;
    for (let tries = 0; ; tries++) { let x = 0, y = 2; path = [[x, y]]; const seen = new Set(['0,2']);
      while (x < 7) { const m = [[1, 0], [0, 1], [0, -1], [1, 0]].map(d => [x + d[0], y + d[1]]).filter(([a, b]) => b >= 0 && b < 5 && !seen.has(a + ',' + b)); if (!m.length) break; [x, y] = m[Math.random() * m.length | 0]; seen.add(x + ',' + y); path.push([x, y]); }
      if (x === 7 && path.length >= 13 && path.length < 20) break; if (tries > 3000) break; }
    this.path = path; this.ey = path.at(-1)[1];
    path.forEach(([x, y], i) => { const p = i ? path[i - 1] : [-1, y], n = i < path.length - 1 ? path[i + 1] : [8, y]; const d = q => D.findIndex(v => v[0] === q[0] - x && v[1] === q[1] - y); const a = d(p), b = d(n); at(x, y).sol = (1 << a) | (1 << b); at(x, y).s = at(x, y).sol; });
    const free = this.k.filter(q => !q.s); free.sort(() => Math.random() - .5); free.slice(0, 4).forEach(q => q.icu = true);
    for (const q of this.k) if (!q.s && !q.icu) q.s = [3, 5, 3, 7][Math.random() * 4 | 0];
    for (const q of this.k) { if (!q.icu) { const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) q.s = this.turn(q.s); } }
    this.flow();
  }
  turn(s) { return ((s << 1) | (s >> 3)) & 15; }
  key(c) {
    if (this.won) return;
    if (c === 'ArrowLeft') this.cx = Math.max(0, this.cx - 1); if (c === 'ArrowRight') this.cx = Math.min(7, this.cx + 1);
    if (c === 'ArrowUp') this.cy = Math.max(0, this.cy - 1); if (c === 'ArrowDown') this.cy = Math.min(4, this.cy + 1);
    if (c.startsWith('Arrow')) this.o.sfx('move');
    if (c === 'Space') { const q = this.at(this.cx, this.cy); if (q.icu) { this.o.sfx('bad'); this.o.trace(8); this.o.say('ICU ki line! Haath hatao!'); return; } q.s = this.turn(q.s); q.a = -Math.PI / 2; this.o.sfx('turn'); this.flow(); }
  }
  hint() { let n = 0; for (const [x, y] of this.path) { const q = this.at(x, y); if (q.s !== q.sol && n < 4) { q.s = q.sol; q.a = -1.5; n++; } } this.flow(); }
  flow() {
    this.lit = new Map(); const q = [[0, 2, 0]]; if (!(this.at(0, 2).s & 8)) { this.win = false; return; } this.lit.set(16, 0);
    while (q.length) { const [x, y, d] = q.shift(), s = this.at(x, y).s; for (let i = 0; i < 4; i++) if (s & (1 << i)) { const a = x + D[i][0], b = y + D[i][1]; if (a === 8 && b === this.ey) { this.win = true; continue; } if (a < 0 || a > 7 || b < 0 || b > 4) continue; const o = this.at(a, b), key = b * 8 + a; if (!o.icu && (o.s & (1 << ((i + 2) % 4))) && !this.lit.has(key)) { this.lit.set(key, d + 1); q.push([a, b, d + 1]); } } }
    if (this.win && !this.won) { this.won = true; this.o.win(); }
  }
  update(dt) { for (const q of this.k) q.a *= Math.exp(-dt * 16); }
  draw(g, t) {
    const S = 88, X = 98, Y = 60;
    const pipe = (q, on) => { g.strokeStyle = on ? G : '#7f96bf'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 4; i++) if (q.s & (1 << i)) { g.moveTo(0, 0); g.lineTo(D[i][0] * S * .46, D[i][1] * S * .46); } g.stroke(); if (on) { g.strokeStyle = '#eafff4'; g.lineWidth = 3; g.setLineDash([8, 12]); g.lineDashOffset = -t * 60; g.stroke(); g.setLineDash([]); } };
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { const q = this.at(x, y), on = this.lit?.has(y * 8 + x), px = X + x * S, py = Y + y * S;
      g.fillStyle = q.icu ? '#34141d' : on ? '#0f2c26' : '#1a2740'; rr(g, px + 3, py + 3, S - 6, S - 6); g.fill();
      if (q.icu) { g.strokeStyle = R; g.lineWidth = 3; g.beginPath(); const f = (t * 1.2) % 1; for (let i = 0; i <= 30; i++) { const u = i / 30, v = u > .4 && u < .6 ? Math.sin((u - .4) * 31) * 18 : 0; g.lineTo(px + 14 + u * (S - 28), py + S / 2 - 6 - v * (Math.abs(u - f) < .5 ? 1 : .6)); } g.stroke(); F(g, 14, 1); g.fillStyle = R; g.textAlign = 'center'; g.fillText('ICU', px + S / 2, py + S - 16); }
      else { g.save(); g.translate(px + S / 2, py + S / 2); g.rotate(q.a); pipe(q, on); g.restore(); }
      if (x === this.cx && y === this.cy) { g.strokeStyle = '#fff'; g.lineWidth = 3; rr(g, px + 2, py + 2, S - 4, S - 4); g.stroke(); } }
    const node = (x, y, s, on) => { g.fillStyle = on ? G : DIM; rr(g, x, y, 66, 52); g.fill(); g.fillStyle = on ? INK : TXT; F(g, 14, 1); g.textAlign = 'center'; g.fillText(s, x + 33, y + 31); };
    node(26, Y + 2 * S + 18, 'AYAN', true); node(X + 8 * S + 6, Y + this.ey * S + 18, 'SERVER', this.won);
  }
}

class Cipher {
  help = 'Upar/neeche: nishaan    Daayen/baayen: khaana    SPACE: koshish karo    H: hint';
  constructor(o) { this.o = o; this.code = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5).slice(0, 4); this.cur = [0, 0, 0, 0]; this.i = 0; this.rows = []; this.max = 7; this.known = []; this.an = 1; }
  key(c) {
    if (this.won) return; const n = c === 'ArrowUp' ? 5 : c === 'ArrowDown' ? 1 : 0;
    if (n) { this.cur[this.i] = (this.cur[this.i] + n) % 6; this.o.sfx('turn'); }
    if (c === 'ArrowLeft') { this.i = (this.i + 3) % 4; this.o.sfx('move'); } if (c === 'ArrowRight') { this.i = (this.i + 1) % 4; this.o.sfx('move'); }
    if (c === 'Space') { if (new Set(this.cur).size < 4) { this.o.sfx('bad'); this.o.say('Har nishaan sirf ek baar aata hai.'); return; }
      const m = this.cur.map((v, i) => v === this.code[i] ? 2 : this.code.includes(v) ? 1 : 0); this.rows.push({ v: [...this.cur], m }); this.an = 0;
      if (m.every(v => v === 2)) { this.won = true; this.o.win(); } else { this.o.sfx('bad'); this.o.trace(7); if (this.rows.length >= this.max) this.o.fail('Vault lock ho gaya. Code badal gaya hai.'); else this.o.say(m.filter(v => v === 2).length + ' sahi jagah, ' + m.filter(v => v === 1).length + ' ghalat jagah.'); } }
  }
  hint() { const i = [0, 1, 2, 3].find(i => !this.known[i] && !this.rows.some(r => r.m[i] === 2)) ?? 0; this.known[i] = true; this.cur[i] = this.code[i]; this.i = i; }
  update(dt) { this.an = Math.min(1, this.an + dt * 3); }
  glyph(g, v, x, y, s, col) { g.strokeStyle = col; g.lineWidth = s * .11; g.lineJoin = g.lineCap = 'round'; g.beginPath(); const P = [[[0, -1], [.9, .7], [-.9, .7], [0, -1]], [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8], [-.8, -.8]], [[0, -1], [.8, 0], [0, 1], [-.8, 0], [0, -1]], [[-.8, -.8], [.8, .8], null, [.8, -.8], [-.8, .8]], null, [[-.9, .4], [-.3, -.6], [.3, .4], [.9, -.6]]][v]; if (!P) g.arc(x, y, s * .42, 0, 7); else { let m = 1; for (const p of P) { if (!p) { m = 1; continue; } m ? g.moveTo(x + p[0] * s * .5, y + p[1] * s * .5) : g.lineTo(x + p[0] * s * .5, y + p[1] * s * .5); m = 0; } } g.stroke(); }
  draw(g, t) {
    // vault wheel
    g.save(); g.translate(250, 270); const op = this.won ? 1 : 0; g.fillStyle = '#152238'; g.beginPath(); g.arc(0, 0, 205, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = this.won ? G : '#33486c'; g.stroke();
    g.rotate(op ? t * 1.6 : Math.sin(t * .4) * .06 + this.rows.length * .5); g.strokeStyle = '#4a6594'; g.lineWidth = 10; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(120, 0); g.lineTo(180, 0); g.stroke(); } g.restore();
    for (let i = 0; i < 4; i++) { const x = 100 + i * 78, y = 214, s = i === this.i; g.fillStyle = s ? '#1d3558' : '#0d1626'; rr(g, x, y, 68, 100); g.fill(); g.strokeStyle = this.known[i] ? G : s ? '#fff' : DIM; g.lineWidth = s ? 3 : 2; g.stroke(); this.glyph(g, this.cur[i], x + 34, y + 50, 40, TXT); if (s) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 24, y - 10); g.lineTo(x + 34, y - 21); g.lineTo(x + 44, y - 10); g.moveTo(x + 24, y + 110); g.lineTo(x + 34, y + 121); g.lineTo(x + 44, y + 110); g.fill(); } }
    F(g, 17, 1); g.textAlign = 'left'; g.fillStyle = TXT; g.fillText(`Koshishein: ${this.rows.length}/${this.max}`, 520, 40);
    for (let r = 0; r < this.max; r++) for (let i = 0; i < 4; i++) { const x = 520 + i * 74, y = 58 + r * 66, w = this.rows[r]; const last = r === this.rows.length - 1, sh = w && (!last || this.an > i * .22); g.fillStyle = !sh ? '#18243b' : [DIM, '#8a6410', '#11734c'][w.m[i]]; rr(g, x, y, 64, 56); g.fill(); if (w) { this.glyph(g, w.v[i], x + 32, y + 27, 26, '#fff'); if (sh && w.m[i]) { g.fillStyle = w.m[i] === 2 ? G : A; g.fillRect(x + 8, y + 49, w.m[i] === 2 ? 48 : 22, 4); } } }
  }
}

class Race {
  help = 'Arrow: daurao    SPACE: Razor ko jam karo    H: hint (Razor ko 5 second rok do)';
  constructor(o) {
    this.o = o; this.c = 17; this.r = 10; this.w = new Set(); const add = (x, y) => this.w.add(y * 17 + x);
    for (const [x, y, l, v] of [[2, 1, 3, 0], [7, 1, 3, 0], [12, 1, 3, 0], [2, 8, 3, 0], [7, 8, 3, 0], [12, 8, 3, 0], [3, 3, 4, 1], [13, 3, 4, 1], [6, 3, 2, 1], [6, 5, 2, 1], [10, 3, 2, 1], [10, 5, 2, 1]]) for (let i = 0; i < l; i++) add(x + (v ? 0 : i), y + (v ? i : 0));
    this.w.delete(5 * 17 + 6); this.w.delete(4 * 17 + 10);
    this.me = { x: 0, y: 5, px: 0, py: 5, cd: 0, n: 0, stun: 0 }; this.ai = { x: 16, y: 5, px: 16, py: 5, cd: 1, n: 0, stun: 1 }; this.pk = []; this.jam = 0; this.fx = []; this.goal = 8; this.sw = [{ y: 2, o: 0 }, { y: 7, o: 9 }]; for (let i = 0; i < 4; i++) this.spawn();
  }
  spawn() { for (let i = 0; i < 300; i++) { const x = Math.random() * 17 | 0, y = Math.random() * 10 | 0; const d = p => Math.abs(p.x - x) + Math.abs(p.y - y); if (!this.w.has(y * 17 + x) && !this.pk.some(p => p.x === x && p.y === y) && d(this.me) > 3 && d(this.ai) > 3 && Math.abs(d(this.me) - d(this.ai)) < 9) { this.pk.push({ x, y, b: 0 }); return; } } }
  ok(x, y) { return x >= 0 && x < 17 && y >= 0 && y < 10 && !this.w.has(y * 17 + x); }
  key(c) { if (this.won) return; if (c === 'Space') { if (this.jam <= 0) { this.jam = 9; this.ai.stun = 2.2; this.o.sfx('ghost'); this.o.say('Oye! Mera screen freeze kyun hua?!'); } else this.o.sfx('bad'); } if (c.startsWith('Arrow')) { this.dir = c; this.me.cd = Math.min(this.me.cd, .02); } }
  hint() { this.ai.stun = 5; }
  path(a) { const pr = new Map([[a.y * 17 + a.x, null]]), q = [[a.x, a.y]]; while (q.length) { const [x, y] = q.shift(); if (this.pk.some(p => p.x === x && p.y === y)) { let k = y * 17 + x, l = k; while (pr.get(k) !== null) { l = k; k = pr.get(k); } return [l % 17, l / 17 | 0]; } for (const d of D) { const nx = x + d[0], ny = y + d[1], k = ny * 17 + nx; if (this.ok(nx, ny) && !pr.has(k)) { pr.set(k, y * 17 + x); q.push([nx, ny]); } } } return null; }
  take(p) { const i = this.pk.findIndex(k => k.x === p.x && k.y === p.y); if (i < 0) return; this.pk.splice(i, 1); p.n++; this.fx.push({ x: p.x, y: p.y, t: 0, c: p === this.me ? G : A }); this.spawn(); this.o.sfx(p === this.me ? 'get' : 'lose'); if (p === this.me && p.n >= this.goal) { this.won = true; this.o.win(); } else if (p === this.ai && p.n >= this.goal) this.o.fail('Razor jeet gaya. Dobara?'); else if (p === this.ai && p.n % 3 === 0) this.o.say('Itna slow? Zara tum se tez thi.'); }
  sx(s, t) { const v = (t * 4 + s.o) % 32; return v < 16 ? v : 32 - v; }
  update(dt, t, keys) {
    this.t = t; if (this.won) return; this.jam -= dt; for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < .6); for (const p of this.pk) p.b = Math.min(1, p.b + dt * 4);
    const m = this.me, a = this.ai; m.stun -= dt; a.stun -= dt; m.cd -= dt; a.cd -= dt;
    const V = { ArrowUp: D[0], ArrowRight: D[1], ArrowDown: D[2], ArrowLeft: D[3] }; let d = this.dir && V[this.dir]; const held = Object.keys(V).filter(k => keys[k]);
    if (!d && held.length) d = V[held.at(-1)]; if (d && m.cd <= 0 && m.stun <= 0) { if (!this.ok(m.x + d[0], m.y + d[1])) d = held.map(k => V[k]).find(v => this.ok(m.x + v[0], m.y + v[1])); if (d) { m.x += d[0]; m.y += d[1]; m.cd = .115; this.take(m); } this.dir = null; }
    if (a.cd <= 0 && a.stun <= 0) { const n = this.path(a); if (n) { [a.x, a.y] = n; this.take(a); } a.cd = .31; }
    for (const p of [m, a]) { const k = 1 - Math.exp(-dt * 22); p.px += (p.x - p.px) * k; p.py += (p.y - p.py) * k; }
    for (const s of this.sw) if (m.y === s.y && Math.abs(this.sx(s, t) - m.px) < .7 && m.stun < -.8) { m.stun = .7; this.o.trace(9); this.o.sfx('bad'); this.o.say('Firewall ne pakar liya!'); }
  }
  draw(g, t) {
    const S = 48, X = 42, Y = 62; g.fillStyle = '#0c1525'; rr(g, X - 6, Y - 6, 17 * S + 12, 10 * S + 12); g.fill(); g.strokeStyle = '#16233a'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= 17; x++) { g.moveTo(X + x * S, Y); g.lineTo(X + x * S, Y + 480); } for (let y = 0; y <= 10; y++) { g.moveTo(X, Y + y * S); g.lineTo(X + 816, Y + y * S); } g.stroke();
    for (const k of this.w) { g.fillStyle = '#263a5c'; rr(g, X + k % 17 * S + 2, Y + (k / 17 | 0) * S + 2, S - 4, S - 4, 5); g.fill(); g.fillStyle = '#3b5686'; g.fillRect(X + k % 17 * S + 8, Y + (k / 17 | 0) * S + 9, S - 16, 4); }
    for (const s of this.sw) { const x = X + (this.sx(s, t) + .5) * S, y = Y + (s.y + .5) * S; g.fillStyle = 'rgba(255,77,94,.14)'; g.fillRect(X, y - S / 2 + 2, 816, S - 4); g.fillStyle = R; rr(g, x - 7, y - 21, 14, 42, 5); g.fill(); }
    for (const p of this.pk) { const x = X + (p.x + .5) * S, y = Y + (p.y + .5) * S, s = (11 + Math.sin(t * 5 + p.x) * 2) * p.b; g.save(); g.translate(x, y); g.rotate(t * 1.5); g.fillStyle = '#45e6e0'; g.fillRect(-s, -s, 2 * s, 2 * s); g.fillStyle = '#e4fffe'; g.fillRect(-s * .4, -s * .4, s * .8, s * .8); g.restore(); }
    for (const f of this.fx) { g.globalAlpha = 1 - f.t / .6; g.strokeStyle = f.c; g.lineWidth = 4; g.beginPath(); g.arc(X + (f.x + .5) * S, Y + (f.y + .5) * S, 12 + f.t * 70, 0, 7); g.stroke(); g.globalAlpha = 1; }
    const bod = (p, c, l) => { const x = X + (p.px + .5) * S, y = Y + (p.py + .5) * S; g.globalAlpha = p.stun > 0 ? .45 + .3 * Math.sin(t * 30) : 1; g.fillStyle = c; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.fillStyle = INK; F(g, 18, 1); g.textAlign = 'center'; g.fillText(l, x, y + 6); g.globalAlpha = 1; };
    bod(this.ai, A, 'R'); bod(this.me, G, 'G');
    const bar = (x, n, c, l, al) => { F(g, 17, 1); g.textAlign = al; g.fillStyle = c; g.fillText(l, al === 'left' ? x : x, 22); for (let i = 0; i < 8; i++) { g.fillStyle = i < n ? c : DIM; g.fillRect(al === 'left' ? x + i * 30 : x - 24 - i * 30, 32, 24, 11); } };
    bar(42, this.me.n, G, 'GHOST ' + this.me.n + '/8', 'left'); bar(858, this.ai.n, A, 'RAZOR ' + this.ai.n + '/8', 'right');
    F(g, 16, 1); g.textAlign = 'center'; g.fillStyle = this.jam <= 0 ? G : '#7f93b5'; g.fillText(this.jam <= 0 ? 'SPACE: JAM tayyar' : 'JAM ' + Math.ceil(this.jam) + 's', 450, 38);
  }
}
export const HACKS = { route: Route, cipher: Cipher, race: Race };
export const HACK_W = W, HACK_H = H;
