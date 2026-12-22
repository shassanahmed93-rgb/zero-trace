// node tools/bench-adapt.mjs : feeds made-up frame times to perf.js and prints every quality change.
// Checks: settles on slow machines, never flaps, ignores hitches, gives up on a 30 Hz display.
import puppeteer from 'puppeteer-core'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url'; import fs from 'fs'; import { build } from 'esbuild';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// only perf.js with an empty scene, so it does not depend on the rest of the game
const src = `import * as THREE from 'three'; import { buildPerf } from './src/perf.js';
  const renderer = new THREE.WebGLRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), hear = [];
  const ctx = { renderer, scene, camera, params: new URLSearchParams(location.hash.slice(1)), quality: { level: 2 }, on(e, f) { hear.push(f); }, emit() { hear.forEach(f => f()); } };
  window.ZT = { ctx, mods: { perf: buildPerf(ctx) }, ready: true };`;
const js = (await build({ stdin: { contents: src, resolveDir: root }, bundle: true, format: 'iife', write: false, target: 'es2022' })).outputFiles[0].text;
const html = path.join(root, 'shots', 'bench-adapt.html'); fs.writeFileSync(html, '<body><script>' + js.replace(/<\/script/g, '<\\/script') + '</script>');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'], defaultViewport: { width: 320, height: 180 } });
const COST = [1, .78, .62, .5, .36, .28];
const cases = {
  'fast laptop 16.7 ms, a hitch every 5 s': { gpu: 9, hitch: true, max: 0 },
  'slow GPU 26 ms': { gpu: 26, max: 4 },
  'very slow GPU 55 ms': { gpu: 55, max: 7 },
  'borderline 17.5 ms +- 2': { gpu: 17.5, noise: 2, max: 5 },
  '30 Hz display': { gpu: 9, cap: 33.3, max: 6 },
  '120 Hz display, slow first 20 s': { gpu: 8, cap: 8.3, slowUntil: 20, max: 11 },
};
let failed = 0;
try {
  for (const [name, c] of Object.entries(cases)) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(html).href + '#adapt=1&ride=1'); await page.waitForFunction('window.ZT&&ZT.ready');
    const log = await page.evaluate((c, COST) => {
      const { ctx, mods } = ZT, p = mods.perf, out = []; let t = 0, last = p.rung, seed = 1;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
      while (t < 240) {
        const cap = c.cap || 16.67; let ms = (c.slowUntil > t ? 26 : c.gpu) * COST[p.rung] + (c.noise || 0) * 2 * rnd();
        ms = Math.max(cap, ms); if (c.hitch && Math.floor(t / 5) !== Math.floor((t + ms / 1000) / 5)) ms = 180;
        p.update(ms / 1000, t); t += ms / 1000; ctx.renderer.render(ctx.scene, ctx.camera);
        if (p.rung !== last) { last = p.rung; out.push(`${t.toFixed(1)}s>${last}`); }
      }
      return out;
    }, c, COST);
    const ok = log.length <= c.max; if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + ': ' + (log.join('  ') || 'no change')); await page.close();
  }
} finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
