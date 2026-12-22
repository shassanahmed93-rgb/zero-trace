// Scripted rides through the real game loop, pressing ctx.keys. Works with shot.mjs (real city) and player-lite.mjs (boxes).
export default async ({ page }) => {
  const out = await page.evaluate(() => {
    const { ctx, mods } = ZT, p = mods.player, K = ctx.keys, S = p.sim.S, res = []; ctx.manual = true; ctx.state.mode = 'ride';
    let hits = [], bad = 0, camIn = 0, camJump = 0, lc = null; ctx.on('crash', k => hits.push([+k.toFixed(2), Math.round(p.pos.x), Math.round(p.pos.z)]));
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), up = o => { for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']) K[k] = !!o[k.replace('Arrow', '')]; };
    const watch = dt => { const c = ctx.camera.position; if (![p.pos.x, p.pos.z, p.heading, p.speed, c.x, c.y, c.z, ctx.camera.fov].every(isFinite)) bad++;
      for (const b of p.sim.grid.big) if (c.x > b.x0 && c.x < b.x1 && c.z > b.z0 && c.z < b.z1) { camIn++; break; }
      if (lc) { const v = Math.hypot(c.x - lc[0], c.z - lc[1]) / dt; camJump = Math.max(camJump, v); } lc = [c.x, c.z]; };
    const go = (sec, o, dt = 1 / 60) => { up(o); for (let i = 0; i < Math.round(sec / dt); i++) { ZT.run(dt * .999, dt); watch(dt); } };
    const start = (x, z, h) => { up({}); p.reset(x, z, h); hits = []; lc = null; camJump = 0; };
    const route = (pts, max, loop) => { let i = 0, t = 0, w = 0; while (i < pts.length && t < max) { if ((w -= 1 / 60) <= 0) { w = .2; const [x, z, near = 9, lim = 99] = pts[i]; if (Math.hypot(x - S.x, z - S.z) < near || (Math.hypot(x - S.x, z - S.z) < 18 && (x - S.x) * Math.sin(S.h) + (z - S.z) * Math.cos(S.h) < 3)) { i++; continue; } const e = wrap(Math.atan2(x - S.x, z - S.z) - S.h - S.yaw * .15); up({ Up: S.v < lim, Down: S.v > lim + 2, Left: e > .1, Right: e < -.1 }); } ZT.run(1 / 60 * .999); watch(1 / 60); t += 1 / 60; } return [i === pts.length, +t.toFixed(1)]; };
    const rec = (n, v) => res.push(n + ': ' + JSON.stringify(v));
    rec('colliders', [ctx.colliders.length, ctx.dynamicColliders.length]);
    const lap = [[57, 46.5, 5], [66, 37, 6], [66, -36, 6], [57, -46, 6], [-57, -46, 6], [-66, -37, 6], [-66, 36, 6], [-57, 46, 6], [-40, 45, 9]], dyn = ctx.dynamicColliders.splice(0);
    start(-40, 45, Math.PI / 2); rec('lap flat out', { done: route(lap, 90), hits, camJump: Math.round(camJump) });
    start(-40, 45, Math.PI / 2); for (const lim of [11, 14]) { start(-40, 45, Math.PI / 2); rec('lap ' + lim + ' m/s', { done: route(lap.map(q => [q[0], q[1], q[2], lim]), 90), hits }); }
    rec('near 59,38', ctx.colliders.filter(c => c.r !== undefined ? Math.hypot(c.x - 59, c.z - 38) < 4 : c.x0 < 62 && c.x1 > 56.5 && c.z0 < 41 && c.z1 > 36.5));
    start(-40, 44, Math.PI / 2); rec('alley', { done: route([[-9, 44, 5, 10], [0, 34, 5, 9], [0, -30, 6, 13], [8, -44, 7, 9], [40, -44, 8]], 40), hits, camJump: Math.round(camJump) });
    start(-10, 45, 0); S.vz = 18; let zmax = 0; for (let i = 0; i < 20; i++) { go(.1, { Up: 1 }); zmax = Math.max(zmax, S.z); } rec('head-on bank', { zmax: +zmax.toFixed(2), hits, turned: +(S.h).toFixed(2), end: +S.v.toFixed(1) }); const z0 = S.z; go(1.5, { Down: 1 }); rec('  reverse', +(z0 - S.z).toFixed(1));
    start(-45, 49, Math.PI / 2 - .35); S.vx = 15 * Math.sin(S.h); S.vz = 15 * Math.cos(S.h); go(3, { Up: 1 }); rec('scrape', { v: +S.v.toFixed(1), h: +S.h.toFixed(2), x: Math.round(S.x), hits });
    const path = fps => { start(-40, 44, Math.PI / 2); for (let i = 0; i < 12 * fps; i++) { const t = Math.floor(i / fps * 30 + 1e-6) / 30; up({ Up: t < 11, Left: (t > 4.2 && t < 5.6) || (t > 9 && t < 9.5), Right: t > 7 && t < 7.4, Down: t > 11.3, Space: t > 6 && t < 6.2 }); ZT.run(1 / fps * .999, 1 / fps); } return [p.pos.x, p.pos.z, p.heading]; }; const a = path(30), b = path(144); rec('30 vs 144 fps metres apart', +Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(3));
    start(-50, 47, Math.PI / 2); go(1, { Up: 1 }); let vm = 0, gm = 0; go(.05, { Up: 1, Space: 1 }); for (let i = 0; i < 46; i++) { go(.1, { Up: S.x < 60 }); vm = Math.max(vm, S.v); gm = Math.max(gm, ctx.state.ghost); } const c0 = p.ghost.charge; go(1, {}); const gz = ctx.state.ghost; go(8.6, {}); rec('ghost', { vmax: +vm.toFixed(1), peak: +gm.toFixed(2), chargeAfter: +c0.toFixed(2), eased: +gz.toFixed(3), recharged: p.ghost.charge });
    start(-50, 47, Math.PI / 2); go(3, { Up: 1 }); ctx.state.mode = 'scene'; go(4, { Up: 1, Space: 1 }); const v1 = S.v; ctx.state.mode = 'ride'; go(.1, { Space: 1 }); rec('scene mode', { stopped: v1, heldSpaceFires: p.ghost.active });
    ctx.dynamicColliders.push(...dyn); up({}); rec('NaN frames', bad); rec('frames with camera in a building', camIn);
    start(-40, 44, Math.PI / 2); up({ Up: 1 }); let T = performance.now(); for (let i = 0; i < 600; i++) p.update(1 / 60, i / 60); rec('update ms', +((performance.now() - T) / 600).toFixed(3)); up({});
    rec('stats', p.stats()); return res; });
  out.forEach(l => console.log(l));
};
