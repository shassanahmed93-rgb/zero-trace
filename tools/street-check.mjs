// Invariants: traffic never overlaps parked things, people or itself; stops, spawn and alley stay clear; walkers clear of props.
export default async ({ page }) => console.log(await page.evaluate(() => {
  const { ctx } = ZT, S = ZT.mods.street, C = ctx.colliders, D = ctx.dynamicColliders, bad = {}, hit = (k, v) => { (bad[k] ||= []).push(v); }; ctx.manual = true;
  const gap = (c, o) => o.r !== undefined ? Math.hypot(c.x - o.x, c.z - o.z) - o.r : Math.hypot(Math.max(o.x0 - c.x, 0, c.x - o.x1), Math.max(o.z0 - c.z, 0, c.z - o.z1));
  for (const [n, p, r] of [['hideout',{x:0,z:0},4.4],['hospital',{x:69.5,z:4},6],['bank',{x:-6,z:49.5},6],['uni',{x:0,z:-49.5},6],['spawn',{x:-40,z:44},3]]) for (const o of C) { const g = gap(p, o); if (g < r - .01) hit('stop ' + n, [g.toFixed(2), JSON.stringify(o)]); }
  for (let z = -40; z <= 40; z += .5) { let l = -5, r = 5; for (const o of C) { const x0 = o.x0 ?? o.x - o.r, x1 = o.x1 ?? o.x + o.r, z0 = o.z0 ?? o.z - o.r, z1 = o.z1 ?? o.z + o.r; if (z < z0 - .5 || z > z1 + .5 || x1 < -5 || x0 > 5) continue; if (x0 + x1 < 0) l = Math.max(l, x1); else r = Math.min(r, x0); } if (r - l < 5) hit('alley', [z, r - l]); }
  // barrier leak: every 0.5 m over the 22 m must be covered
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let a = 36.2; a < 58; a += .5) if (!C.some(o => gap({ x: s*98, z: t*a }, o) <= .3)) hit('leakX', [s, t, a]);
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let a = 56.2; a < 78; a += .5) if (!C.some(o => gap({ x: t*a, z: s*78 }, o) <= .3)) hit('leakZ', [s, t, a]);
  const V = S.vehicles, P = S.people, seen = new Set(); let minVV = 9, minVC = 9, minPC = 9, minPP = 9, stuck = 0; const dist = V.map(() => 0), s0 = V.map(v => v.s), maxTilt = [0, 0]; let nan = false;
  const run = (sec, f) => { for (let i = 0; i < sec*30; i++) { ZT.run(1/30, 1/30); if (f) f(i/30); if (i % 3) continue;
    for (const v of V) { maxTilt[0] = Math.max(maxTilt[0], Math.abs(v.roll)); maxTilt[1] = Math.max(maxTilt[1], Math.abs(v.pitch)); if (!(v.x === v.x)) nan = true; for (const c of v.cols) { for (const o of C) { const g = gap(c, o) - c.r; if (g < minVC) minVC = g; if (g < 0 && !seen.has(v.id + JSON.stringify(o))) { seen.add(v.id + JSON.stringify(o)); hit('traffic-static', [v.type, o]); } } for (const w of V) if (w !== v) for (const q of w.cols) minVV = Math.min(minVV, gap(c, q) - c.r); } }
    for (const p of P) { for (const o of C) { const g = gap(p.col, o) - .3; if (p.walk && g < minPC) minPC = g; if (p.walk && g < 0 && !seen.has(p.s0 + JSON.stringify(o))) { seen.add(p.s0 + JSON.stringify(o)); hit('walker-prop', [p.p, +p.x.toFixed(1), +p.z.toFixed(1), o]); } } for (const q of P) if (q !== p) { const g = Math.hypot(p.x - q.x, p.z - q.z) - .6; if (g < minPP) { minPP = g; if (g < 0) hit('people', [p.p, q.p, +p.x.toFixed(1), +p.z.toFixed(1)]); } } } } };
  run(200); const laps = V.map((v, i) => +((v.s - s0[i]) / 200).toFixed(1));
  // player standing in each lane
  const real = ctx.player, out = []; for (const [x, z] of [[-40, 44.1], [69.5, 4], [0, -49.9], [64.1, 0], [62, 42.4]]) { ctx.player = { pos: { x, z } }; let m = 99; run(45, () => { for (const v of V) for (const c of v.cols) m = Math.min(m, Math.hypot(c.x - x, c.z - z) - c.r); }); out.push(+m.toFixed(2)); } ctx.player = real;
  for (const k in bad) bad[k] = bad[k].slice(0, 6);
  return JSON.stringify({ colliders: C.length, dyn: D.length, lamps: ctx.lamps.length, minVV, minVC, minPC, minPP, avgSpeed: laps, playerGap: out, maxTilt, nan, bad }, null, 1); }));
