export default async ({ page, shot }) => { const url = page.url().split('#')[0], wait = ms => new Promise(r => setTimeout(r, ms));
  const at = async (h, w = 1500) => { await page.goto('about:blank'); await page.goto(url + '#' + h, { timeout: 60000 }); await page.waitForFunction('window.ZT&&ZT.ctx.state.ready', { timeout: 60000 }); await wait(w); };
  await at('x=1', 2500); await shot('title');
  await at('start=hospital'); await page.evaluate(() => { ZT.ctx.player.reset(69, 26, Math.PI); ZT.ctx.player.sim.S.vz = -17; }); await wait(250); await shot('stop');
  await page.evaluate(() => { const p = ZT.ctx.player; ZT.ctx.state.target = 'hospital'; p.reset(-30, 49, Math.PI / 2); }); await wait(900); await shot('hud');
  await at('start=university', 7500); await page.evaluate(() => ZT.ctx.player.reset(14, -48.5, -Math.PI / 2)); await wait(900); await shot('night');
  await at('ride=1'); await page.evaluate(() => ZT.ctx.player.reset(.5, 16, Math.PI)); await wait(900); await shot('vex'); };
