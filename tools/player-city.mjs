import rides from './player-rides.mjs';
export default async ({ page, shot }) => {
  const S = async (n, f) => { await page.evaluate(f); await shot(n); };
  await page.evaluate(() => { ZT.ctx.manual = true; ZT.ctx.state.mode = 'ride'; ZT.cam(null); });
  await S('c1', () => { const p = ZT.mods.player, K = ZT.ctx.keys; p.reset(-55, 44, Math.PI / 2); K.ArrowUp = true; ZT.run(2.6); });
  await S('c2', () => { const K = ZT.ctx.keys; K.ArrowLeft = true; ZT.run(.7); });
  await S('c3', () => { const p = ZT.mods.player, K = ZT.ctx.keys; K.ArrowLeft = false; p.reset(-40, 44, Math.PI / 2); ZT.run(1.5); K.Space = true; ZT.run(1); K.Space = false; });
  await S('c4', () => { const p = ZT.mods.player, K = ZT.ctx.keys; p.reset(0, 20, Math.PI); K.ArrowUp = true; ZT.run(1.2); K.ArrowUp = false; K.ArrowDown = true; ZT.run(.25); });
  await S('c5', () => { const K = ZT.ctx.keys; K.ArrowDown = false; const p = ZT.mods.player; p.reset(-44, 44, Math.PI / 2); ZT.run(1); });
  await S('c6', () => { const p = ZT.mods.player; p.reset(-30, 45, Math.PI / 2); ZT.run(1); ZT.cam([-31.5, 2.3, 45.5], [-30, 1.45, 45]); ZT.run(.02); });
  await page.evaluate(() => { ZT.cam(null); });
  await rides({ page, shot });
};
