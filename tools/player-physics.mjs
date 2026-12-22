// node tools/player-physics.mjs : physics only, plain node, building footprints as walls.
import { BikeSim, wrap, T } from '../src/player/physics.js'; import { PLOTS, SPAWN, BARRIER } from '../src/layout.js';
const walls = PLOTS.map(({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 }));
for (const s of [-1, 1]) for (const t of [-1, 1]) { walls.push({ x0: s * BARRIER.x - 1, x1: s * BARRIER.x + 1, z0: t * 47 - 7, z1: t * 47 + 7 }); walls.push({ x0: t * 67 - 7, x1: t * 67 + 7, z0: s * BARRIER.z - 1, z1: s * BARRIER.z + 1 }); }
const mk = (x, z, h, dyn = []) => { const c = { colliders: walls, dynamicColliders: dyn }; const b = new BikeSim(c); b.hits = []; b.onCrash = k => b.hits.push(+k.toFixed(2)); b.reset(x, z, h); return b; };
let fail = 0; const ok = (n, c, info) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + n, info ?? ''); };
// A clumsy human: reacts late (0.2 s), only full key presses, dead zone.
export function rider(pts, { cruise = 99, react = 0.2, loop = false, near = 9 } = {}) {
  let i = 0, wait = 0; const inp = {};
  return { inp, get done() { return i >= pts.length; }, think(S, dt) {
    if ((wait -= dt) > 0) return; wait = react;
    if (i < pts.length && Math.hypot(pts[i][0] - S.x, pts[i][1] - S.z) < (pts[i][2] ?? near)) i++;
    if (i >= pts.length) { if (loop) i = 0; else { inp.up = inp.left = inp.right = false; return; } }
    const e = wrap(Math.atan2(pts[i][0] - S.x, pts[i][1] - S.z) - S.h - S.yaw * 0.15);
    inp.left = e > 0.1; inp.right = e < -0.1; const lim = pts[i][3] ?? cruise; inp.up = S.v < lim; inp.down = S.v > lim + 2;
  } };
}
if (process.argv[1].endsWith('player-physics.mjs')) {
  { const b = mk(-90, 47, Math.PI / 2); let t = 0, t15; while (t < 6) { b.advance(1 / 60, { up: true }, true); t += 1 / 60; if (!t15 && b.S.v > 15) t15 = t; } ok('top speed', b.S.v > 21 && b.S.v < 23.5, { v: b.S.v.toFixed(1), t15: t15?.toFixed(2) });
    b.S.x = -40; let g = 0; b.startGhost(); for (t = 0; t < 3; t += 1 / 60) { b.advance(1 / 60, { up: true }, true); g = Math.max(g, b.S.v); } ok('ghost speed', g > 28.5 && g < 31.5, g.toFixed(1));
    const x = b.S.x; t = 0; while (b.S.v > .1 && t < 9) { b.advance(1 / 60, { down: true }, true); t += 1 / 60; } }
  for (const vv of [5, 8, 11, 15, 22]) { const b = mk(0, 47, 0); b.ctx.colliders = []; b.grid.list = []; b.grid.n = -1; b.S.vz = vv; const x0 = b.S.x, z0 = b.S.z; let t = 0; while (b.S.h < Math.PI / 2 && t < 6) { b.advance(1 / 60, { left: true, up: b.S.v < vv }, true); t += 1 / 60; } console.log('  90deg at', vv, 'm/s: out', (b.S.x - x0).toFixed(1), 'fwd', (b.S.z - z0).toFixed(1), 'time', t.toFixed(2), 'exit', b.S.v.toFixed(1), 'lean', (b.S.lean * 57).toFixed(0)); }
  const lap = [[50, 45, 8], [66, 30, 8], [66, -30, 9], [50, -45, 9], [-50, -45, 9], [-65, -30, 9], [-65, 30, 9], [-50, 45, 9], [-40, 45, 9]];
  for (const cr of [12, 17, 99]) { const b = mk(SPAWN.x, SPAWN.z, SPAWN.h), r = rider(lap, { cruise: cr }); let t = 0; while (!r.done && t < 90) { r.think(b.S, 1 / 60); b.advance(1 / 60, r.inp, true); t += 1 / 60; } ok('lap, cruise ' + cr, r.done && !b.hits.length, { t: t.toFixed(1), hits: b.hits }); }
  { const b = mk(-40, 44, Math.PI / 2), r = rider([[-9, 44, 5, 10], [0, 34, 5, 9], [0, -30, 6, 15], [8, -44, 7, 9], [40, -44, 8]]); let t = 0; while (!r.done && t < 40) { r.think(b.S, 1 / 60); b.advance(1 / 60, r.inp, true); t += 1 / 60; } ok('alley pass', r.done && !b.hits.length, { t: t.toFixed(1), hits: b.hits }); }
  { const b = mk(-40, 45, 0); b.S.vz = 20; let h0 = b.S.h, mz = 0, dh = 0; for (let t = 0; t < 2; t += 1 / 60) { b.advance(1 / 60, { up: true }, true); mz = Math.max(mz, b.S.z); if (t < 1.2) dh = Math.max(dh, Math.abs(b.S.h - h0)); } const z = b.S.z; ok('head-on', b.hits.length >= 1 && mz < 58 && dh < 0.1, { hits: b.hits, z: z.toFixed(2), h: b.S.h.toFixed(2) });
    for (let t = 0; t < 1.5; t += 1 / 60) b.advance(1 / 60, { down: true }, true); ok('backs out', b.S.z < z - 1.2, b.S.z.toFixed(2)); for (let t = 0; t < 4; t += 1 / 60) b.advance(1 / 60, { up: true, left: t < 2.2 }, true); ok('drives away', b.S.v > 8, b.S.v.toFixed(1)); }
  { const b = mk(-45, 48, Math.PI / 2 - 0.35); b.S.vx = 15 * Math.sin(b.S.h); b.S.vz = 15 * Math.cos(b.S.h); let wild = 0; for (let t = 0; t < 4; t += 1 / 60) { b.advance(1 / 60, { up: true }, true); wild = Math.max(wild, Math.abs(b.S.h - b.P.h) * 120); } ok('scrape 20deg', b.S.v > 9 && wild < 4 && b.S.x > -10, { v: b.S.v.toFixed(1), h: b.S.h.toFixed(2), wild: wild.toFixed(1), hits: b.hits, x: b.S.x.toFixed(0) }); }
  { let bad = 0, stuck = 0; let a = 7; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; const dyn = [{ x0: 0, x1: 4, z0: 46, z1: 48 }, { x: 65, z: 0, r: 1 }]; const b = mk(-40, 44, Math.PI / 2, dyn); let inp = {}, lx = 0, lz = 0;
    for (let f = 0; f < 60 * 1200; f++) { if (f % 20 === 0) inp = { up: rnd() < .8, down: rnd() < .15, left: rnd() < .35, right: rnd() < .35 }; if (rnd() < .002) b.startGhost(); const tt = f / 60; dyn[0].x0 = Math.sin(tt * .3) * 50; dyn[0].x1 = dyn[0].x0 + 4; dyn[1].z = Math.sin(tt * .4) * 40;
      const px = b.S.x, pz = b.S.z; b.advance(1 / 60, inp, true); if (!isFinite(b.S.x + b.S.h + b.S.lean) || Math.abs(b.S.h - b.P.h) * 120 > 8) bad++; for (const w of walls) if (b.S.x > w.x0 && b.S.x < w.x1 && b.S.z > w.z0 && b.S.z < w.z1) bad++;
      if (f % 1800 === 0) { if (Math.hypot(b.S.x - lx, b.S.z - lz) < 1) { stuck++; console.log("   stuck", b.S.x.toFixed(1), b.S.z.toFixed(1), b.S.h.toFixed(2), b.S.v.toFixed(2)); } lx = b.S.x; lz = b.S.z; } } ok('20 min monkey', !bad && stuck < 2, { bad, stuck, crashes: b.hits.length }); }
  { const run = fps => { const b = mk(-40, 44, Math.PI / 2); for (let f = 0; f < 14 * fps; f++) { const t = Math.floor(f / fps * 30 + 1e-6) / 30; b.advance(1 / fps, { up: t < 11, left: (t > 4.2 && t < 5.6) || (t > 9 && t < 9.5), right: t > 7 && t < 7.4, down: t > 12 }, true); } return b.S; }; const p = run(30), q = run(144), r = run(60); ok('30 vs 144 fps', Math.hypot(p.x - q.x, p.z - q.z) < 1, { d: Math.hypot(p.x - q.x, p.z - q.z).toFixed(3), d60: Math.hypot(p.x - r.x, p.z - r.z).toFixed(3), at: [p.x.toFixed(1), p.z.toFixed(1)] }); }
  console.log(fail ? fail + ' FAILED' : 'all good');
}
