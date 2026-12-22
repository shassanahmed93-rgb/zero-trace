export default async ({ page, shot }) => {
  await page.evaluate(() => { ZT.ctx.manual = true; ZT.run(4); });
  for (const [k, p, a] of [['f1', [-34, 2.2, 47], [-10, 2, 42]], ['f2', [30, 1.7, -46.5], [5, 2.5, -41]], ['f3', [80, 2.4, 47], [99, 2.6, 47]], ['f4', [0, 1.7, 38], [0, 3, 10]], ['f5', [-66, 3, 20], [-64, 2, -20]], ['f6', [-45, 38, 75], [-5, 0, 40]]]) { await page.evaluate((p, a) => { ZT.cam(p, a); ZT.run(.05); }, p, a); await shot(k); console.log(k, await page.evaluate(() => ZT.ctx.renderer.info.render.calls + ' calls ' + ZT.ctx.renderer.info.render.triangles)); }
};
