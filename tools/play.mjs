// Full playthrough with real inputs only: title -> opening -> hideout -> 3 missions -> ending.
// Logs crashes, stuck spots, busts, NaN, camera inside walls. Env: PICK=save|obey|mix  SHOTS=1
export default async ({ page, shot }) => {
  const url = page.url().split('#')[0]; await page.goto('about:blank'); await page.goto(url + '#play=1');
  await page.waitForFunction('window.ZT&&ZT.ctx.state.ready', { timeout: 60000 });
  await page.evaluate(PICK => {
    const { ctx, mods } = ZT, g = mods.game, R = window.R = { log: [], crash: 0, stuck: 0, camIn: 0, maxSpeed: 0, bust: 0, done: false, scr: [] }; ctx.manual = true;
    const inside = (p, m) => ctx.colliders.find(c => 'x0' in c && p.x > c.x0 + m && p.x < c.x1 - m && p.z > c.z0 + m && p.z < c.z1 - m && c.x1 - c.x0 > 6 && c.z1 - c.z0 > 6);
    ctx.on('crash', s => { if (s > .15) { R.crash++; const p = ctx.player.pos; R.log.push('crash ' + (+s).toFixed(2) + ' @' + p.x.toFixed(1) + ',' + p.z.toFixed(1)); } });
    let T = 0, still = 0, cool = 0, lastRoot, n = 0; const press = c => ctx.emit('key', c), K = ctx.keys;
    const WP = { hideout: [[-8, 44], [0, 38], [0, 0]], hospital: [[0, -36], [6, -44], [58, -46], [68, -38], [69.5, 4]], bank: [[69, 38], [58, 48], [-6, 49.5]], university: [[-58, 49], [-68, 38], [-68, -38], [-58, -48], [0, -49.5]] }; let route, wi;
    const drive = dt => { const p = ctx.player, tg = ctx.state.target; if (!tg) return; if (route !== tg) { route = tg; wi = 0; R.log.push('ride to ' + tg + ' t=' + T.toFixed(0)); }
      const w = WP[tg], q = w[Math.min(wi, w.length - 1)], dx = q[0] - p.pos.x, dz = q[1] - p.pos.z, d = Math.hypot(dx, dz), last = wi >= w.length - 1; if (!last && d < 6) wi++;
      let e = Math.atan2(dx, dz) - p.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); const v = p.speed; const next = w[wi + 1], want = last ? Math.max(4, Math.min(18, d * .55)) : Math.max(8, Math.min(18, d * .55)) * (Math.abs(e) > .6 ? .5 : 1);
      if (cool > 0) { cool -= dt; K.ArrowUp = false; K.ArrowDown = true; K.ArrowLeft = K.ArrowRight = false; return; }
      K.ArrowUp = v < want; K.ArrowDown = v > want + 2; K.ArrowLeft = e > .05; K.ArrowRight = e < -.05; K.Space = ctx.state.trace > 25 && p.ghost?.charge > .95;
      if (Math.abs(v) < .6) { still += dt; if (still > 2) { R.stuck++; still = 0; cool = 1.3; R.log.push('stuck @' + p.pos.x.toFixed(1) + ',' + p.pos.z.toFixed(1)); } } else still = 0;
      R.maxSpeed = Math.max(R.maxSpeed, v); if (!isFinite(p.pos.x + p.heading + ctx.camera.position.x)) throw Error('NaN'); if (inside(ctx.camera.position, .2)) R.camIn++; };
    window.tick = secs => { for (let i = 0; i < secs * 60 && !R.done; i++) { const dt = 1 / 60; T += dt; n++; const v = g.view, cls = v?.root.className.trim() || ''; if (v && v.root !== lastRoot) { lastRoot = v.root; R.scr.push(cls); if (v.root.textContent.includes('Bike roko')) R.bust++; }
      if (ctx.state.mode === 'ride' && !v) drive(dt); else if (v) { for (const k in K) K[k] = false;
        if (cls.startsWith('end')) { R.done = true; R.end = v.root.querySelector('h1').textContent; R.S = { ...g.S, met: g.S.met.size }; }
        else if (cls.startsWith('hack')) { const h = v.puzzle; if (n % 8 === 0 && !h.won) { if (h.path && h.k) { const b = h.path.find(([x, y]) => h.at(x, y).s !== h.at(x, y).sol); if (b) press(h.cx < b[0] ? 'ArrowRight' : h.cx > b[0] ? 'ArrowLeft' : h.cy < b[1] ? 'ArrowDown' : h.cy > b[1] ? 'ArrowUp' : 'Space'); }
            else if (h.code) { if (h.cur[h.i] !== h.code[h.i]) press('ArrowDown'); else if (h.cur.join() === h.code.join()) press('Space'); else press('ArrowRight'); }
            else { const s = h.path(h.me); if (s) press(s[0] > h.me.x ? 'ArrowRight' : s[0] < h.me.x ? 'ArrowLeft' : s[1] > h.me.y ? 'ArrowDown' : 'ArrowUp'); } } }
        else if (cls.startsWith('choice')) { if (n % 20 === 0) { const s = PICK === 'save' || (PICK === 'mix' && g.S.level === 1); press(s ? 'ArrowRight' : 'ArrowLeft'); press('Space'); } }
        else if (n % 12 === 0) press('Space'); }
      const ps = ctx.state.paused; if (ps) { g.update(dt, T); } else { mods.street.update?.(dt, T); mods.player.update?.(dt, T); mods.light.update?.(dt, T); g.update(dt, T); } } return R.done; };
  }, process.env.PICK || 'mix');
  const t0 = Date.now(); let done = false, k = 0;
  while (!done && Date.now() - t0 < 50000) { done = await page.evaluate(() => tick(4)); if (process.env.SHOTS && await page.evaluate(() => ZT.ctx.state.mode === 'ride' && !ZT.mods.game.view)) { await shot('ride' + String(k).padStart(2, '0')); } k++; }
  console.log(JSON.stringify(await page.evaluate(() => { const { log, scr, ...r } = R; return { ...r, log, screens: scr.length }; }), null, 1));
};
