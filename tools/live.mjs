// Tests a hosted copy with real keys: node tools/live.mjs <url>
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'], defaultViewport: { width: 1366, height: 768 } });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('error', e.message)); await p.goto(process.argv[2], { timeout: 60000 }); await p.waitForFunction('window.ZT&&ZT.ctx.state.ready', { timeout: 60000 });
  for (let i = 0; i < 40 && await p.evaluate(() => ZT.ctx.state.mode !== 'ride'); i++) { await p.keyboard.press('Space'); await new Promise(r => setTimeout(r, 250)); }
  await p.keyboard.down('ArrowUp'); await new Promise(r => setTimeout(r, 1500)); console.log(p.url(), await p.evaluate(() => ZT.ctx.state.mode + ', speed ' + ZT.ctx.player.speed.toFixed(1))); await p.screenshot({ path: 'shots/live.png' }); } finally { await b.close(); }
