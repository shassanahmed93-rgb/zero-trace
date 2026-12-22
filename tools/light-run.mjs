// node tools/shot.mjs <tag> [script.mjs]
// Builds to shots/<tag>.html, opens it in headless Chrome (real GPU), prints console errors.
// Without a script: takes 4 standard shots shots/<tag>-*.png. With one: calls its default export ({page, shot, tag}).
import puppeteer from 'puppeteer-core'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url'; import { bundle } from './build.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tag = process.argv[2] || 'x', script = process.argv[3];
const html = await bundle(path.join(root, 'shots', tag + '.html'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1366, height: 768 } });
try {
  const page = await browser.newPage();
  page.on('console', m => { if (['error', 'warn'].includes(m.type())) console.log('[' + m.type() + ']', m.text().slice(0, 600)); });
  page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
  await page.evaluateOnNewDocument(() => { const P = WebGL2RenderingContext.prototype, src = new WeakMap(), a = P.attachShader; let cur = null;
    P.attachShader = function (p, s) { src.set(p, (this.getShaderSource(s) || '')); return a.call(this, p, s); }; const U = P.useProgram; P.useProgram = function (p) { cur = p; return U.call(this, p); };
    for (const n of ['getProgramInfoLog', 'getProgramParameter', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels', 'getActiveUniform', 'compileShader', 'linkProgram', 'getParameter','clientWaitSync','finish','texImage2D','generateMipmap']) { const g = P[n]; P[n] = function (...x) { const t = performance.now(), r = g.apply(this, x), d = performance.now() - t; if (d > 250) { const q = src.get(x[0]) || src.get(cur) || ''; console.warn('SLOW', n, d | 0, 'ms at', t | 0, q.length, (q.match(/#define SHADER_NAME (\w+)/) || [])[1], q.replace(/\s+/g, ' ').slice(-70)); } return r; }; } });
  await page.goto(pathToFileURL(html).href + '#debug=1&ride=1', { timeout: 120000 });
  await page.waitForFunction('window.ZT&&window.ZT.ready', { timeout: 60000 });
  await new Promise(r => setTimeout(r, 1200));
  const shot = async (name, pos, at) => {
    if (pos) await page.evaluate((p, a) => ZT.cam(p, a), pos, at);
    await new Promise(r => setTimeout(r, 250));
    const f = path.join(root, 'shots', `${tag}-${name}.png`); await page.screenshot({ path: f }); console.log(f);
  };
  if (script) await (await import(pathToFileURL(path.resolve(script)).href)).default({ page, shot, tag });
  else {
    await shot('street', [-50, 2.2, 47], [0, 5, 47]);
    await shot('corner', [66, 3, 46], [40, 7, 10]);
    await shot('above', [-90, 90, 110], [0, 0, 0]);
    await shot('top', [0, 190, 1], [0, 0, 0]);
  }
  console.log('ready at', await page.evaluate(() => performance.now() | 0)); console.log('info', await page.evaluate(() => { const i = ZT.ctx.renderer.info; const g = ZT.ctx.renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return JSON.stringify({ calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, gpu: e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) }); }));
} finally { await browser.close(); }
