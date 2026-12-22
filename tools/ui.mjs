// Screens of the story/hack UI, reached through hash jumps.
export default async ({ page, shot }) => {
  const url = page.url().split('#')[0]; const wait = ms => new Promise(r => setTimeout(r, ms));
  const at = async (h, n, ms = 1300) => { await page.goto('about:blank'); await page.goto(url + '#' + h); await page.waitForFunction('window.ZT&&ZT.ctx.state.ready'); await wait(ms); await shot('ui-' + n); };
  await at('x=1', 'title', 2000);
  await at('start=opening', 'opening'); for (let i = 0; i < 6; i++) { await page.keyboard.press('Space'); await wait(120); } await wait(900); await shot('ui-opening2');
  await at('start=hideout', 'hideout'); await page.keyboard.press('Space'); await wait(1200); await shot('ui-talk');
  for (const l of ['hospital', 'bank', 'university']) await at('start=' + l + '&hack=1', l);
  await page.evaluate(() => ZT.mods.game.choice(ZT.mods.game.LEVELS[1])); await page.keyboard.press('ArrowRight'); await wait(400); await shot('ui-choice');
  await at('start=ending', 'end', 500);
};
