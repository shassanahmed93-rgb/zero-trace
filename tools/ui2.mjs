export default async ({ page, shot }) => { const url = page.url().split('#')[0], wait = ms => new Promise(r => setTimeout(r, ms));
  const at = async h => { await page.goto('about:blank'); await page.goto(url + '#' + h); await page.waitForFunction('window.ZT&&ZT.ctx.state.ready'); await wait(1000); };
  await at('start=hideout'); await page.keyboard.press('Space'); await wait(900); await shot('talk');
  await at('start=hospital&hack=1'); await page.keyboard.press('KeyH'); await wait(300); await shot('route');
  await page.evaluate(() => ZT.mods.game.choice(ZT.mods.game.LEVELS[1])); await page.keyboard.press('ArrowRight'); await wait(900); await shot('choice'); };
