// close-ups of the parked bike, then a riding pose
export default async ({ page, shot }) => {
  await page.evaluate(() => { const { THREE, ctx } = ZT; ctx.manual = true; if (location.hash.includes('studio') || !ctx.scene.children.some(o => o.isLight)) { ctx.scene.background = new THREE.Color(0x3b3a52); ctx.scene.add(new THREE.HemisphereLight(0x8a90c8, 0x4a3a30, 1.6)); const d = new THREE.DirectionalLight(0xffa060, 3); d.position.set(-30, 14, 20); ctx.scene.add(d); } console.warn(JSON.stringify(ZT.mods.player.stats())); });
  const at = async (n, off, look, set) => { const c = await page.evaluate((o, l, s) => { const p = ZT.mods.player; if (s) eval(s); ZT.run(.02); const h = p.heading, S = Math.sin(h), C = Math.cos(h), f = ([x, y, z]) => [p.pos.x + C * x + S * z, p.pos.y + y, p.pos.z - S * x + C * z]; return [f(o), f(l)]; }, off, look, set); await page.evaluate((a, b) => { ZT.cam(a, b); ZT.run(.001, .001); }, ...c); await shot(n); };
  await at('back', [0.5, 1.6, -2.3], [0, 1.0, 0], "p.reset(-20,47,Math.PI/2); ZT.run(1)");
  await at('side', [2.7, 1.2, 0.1], [0, .85, 0]);
  await at('right', [-2.5, 1.1, -.9], [0, .8, 0]);
  await at('head', [.25, 2.0, -1.25], [0, 1.5, 0]);
  await at('front', [0.7, 1.4, 2.4], [0, 1.0, 0]);
  await at('face', [0.25, 1.7, 1.15], [0, 1.5, 0]);
  await at('ride', [1.6, 1.5, -2.2], [0, .95, 0], "p.reset(-40,47,Math.PI/2); ZT.ctx.keys.ArrowUp=true; ZT.run(2); ZT.ctx.keys.ArrowLeft=true; ZT.run(.5); ZT.ctx.keys.ArrowLeft=false;");
  await page.evaluate(() => { const p = ZT.mods.player, K = ZT.ctx.keys; ZT.cam(null); p.reset(-40, 45, Math.PI / 2); K.ArrowUp = true; ZT.run(2.5); }); await shot('chase');
  await page.evaluate(() => { const K = ZT.ctx.keys; K.Space = true; ZT.run(.7); K.Space = false; }); await shot('ghost');
};
