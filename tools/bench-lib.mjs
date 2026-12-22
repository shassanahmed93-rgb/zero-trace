// Shared by bench and audit: build, open headless Chrome on the real GPU, stop the page's own frame loop.
import puppeteer from 'puppeteer-core'; import path from 'path'; import os from 'os'; import fs from 'fs'; import { pathToFileURL, fileURLToPath } from 'url'; import { build } from 'esbuild';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function open(tag, hash = '', profile = false, size = { width: 1366, height: 768 }) {
  for (let i = 1; ; i++) try { return await openOnce(tag, hash, profile, size); }
  catch (e) { if (i >= 4) throw e; console.log(`start failed (${String(e.message).split('\n').slice(0, 2).join(' ')}), somebody may be mid-edit: retry in 15 s`); await wait(15000); }
}
// Readable build of the game with a stopwatch round every buildX(ctx) in main.js. fileAt(line) names the source file.
async function timedBundle(tag) {
  const stopwatch = { name: 'stopwatch', setup(b) { b.onLoad({ filter: /src[\\/]main\.js$/ }, a => ({ contents: '/* main */' + fs.readFileSync(a.path, 'utf8').replace(/\b(build[A-Z]\w*)\(ctx\)/g, (m, f) => `(window.MODT ||= []).push(['${f}', performance.now()]) && ((r) => (MODT.at(-1).push(performance.now()), r))(${f}(ctx))`), loader: 'js' })); } };
  const r = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', write: false, target: 'es2022', loader: { '.webp': 'dataurl' }, logLevel: 'error', plugins: [stopwatch] });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); let h = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace('/*CSS*/', () => fs.readFileSync(path.join(root, 'src/style.css'), 'utf8')); const off = h.slice(0, h.indexOf('/*JS*/')).split('\n').length - 1;
  const html = path.join(root, 'shots', tag + '.html'); fs.writeFileSync(html, h.replace('/*JS*/', () => js));
  const marks = []; js.split('\n').forEach((l, i) => { const m = l.match(/^\s*\/\/ ((?:src|node_modules)\/\S+)/); if (m) marks.push([i + off, m[1]]); });
  return { html, fileAt: line => { let f = 'main'; for (const [i, n] of marks) { if (i > line) break; f = n; } return f.replace(/^node_modules\/three\/.*/, 'three'); } };
}
async function openOnce(tag, hash, profile, size) {
  const { html, fileAt } = await timedBundle(tag);
  // Own browser profile per tool, so that Chrome's shader cache makes the second run start fast. --cold empties it first.
  const userDataDir = path.join(os.tmpdir(), 'zero-trace-' + tag); if (process.argv.includes('--cold')) fs.rmSync(userDataDir, { recursive: true, force: true });
  const browser = await puppeteer.launch({ userDataDir, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 240000,
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--no-first-run', '--disable-gpu-watchdog', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--enable-webgl-developer-extensions'], defaultViewport: size });
  try {
    const page = await browser.newPage(); let ready = false;
    page.on('console', m => { if (m.type() === 'error' && !/VALIDATE_STATUS/.test(m.text())) console.log('[error]', m.text().slice(0, 400)); });
    const crash = new Promise((_, no) => page.on('pageerror', e => { if (ready) console.log('[pageerror]', e.stack || e.message); else no(e); })); crash.catch(() => {});
    // time the browser spends waiting for each shader program (first query after linking blocks until it is built)
    await page.evaluateOnNewDocument(() => {
      Error.stackTraceLimit = 40; const G = WebGL2RenderingContext.prototype, L = window.SHADERS = [], done = new WeakSet(), log = G.getProgramInfoLog;
      G.getProgramInfoLog = function (p) {
        if (done.has(p)) return log.call(this, p); done.add(p);
        const stack = new Error().stack, t = performance.now(), r = log.call(this, p), parts = (this.getAttachedShaders(p) || []).map(s => this.getShaderSource(s)), src = parts.join('');
        const d = [...src.matchAll(/#define (USE_\w+|NUM_\w+ [1-9]\d*)/g)].map(m => m[1]);
        L.push({ stack, parts, ms: performance.now() - t, at: t, name: (src.match(/#define SHADER_NAME (.*)/) || [])[1] || '?', type: (src.match(/#define SHADER_TYPE (.*)/) || [])[1] || '?', defs: [...new Set(d)].join(' '), len: src.length, hint: (src.match(/void main\(\)\s*\{\s*([^;]{0,60})/g) || []).pop() || '' }); return r;
      };
    });
    let cdp; if (profile) { cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
    const t0 = Date.now();
    await Promise.race([crash, (async () => {
      await page.goto(pathToFileURL(html).href + '#ride=1' + hash, { timeout: 100000 });
      await page.waitForFunction('window.ZT&&window.ZT.ready&&ZT.mods.perf.warmMs>0', { timeout: 60000 });
    })()]);
    ready = true; await alive(page);
    const loadMs = await page.evaluate(() => ZT.mods.perf.firstFrame), startup = await report(page, cdp, fileAt); await wait(800);
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; ZT.ctx.manual = true; });
    await wait(200);
    return { browser, page, loadMs, startup };
  } catch (e) { await browser.close().catch(() => {}); throw e; }
}
// A lost WebGL context draws nothing and would make every test pass, so stop loudly instead.
export async function alive(page) {
  if (await page.evaluate(() => ZT.ctx.renderer.getContext().isContextLost())) throw new Error('WebGL context lost (GPU reset or too many tabs): run again');
}
export const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : (process.argv[i + 1] ?? true); };
// Where the start-up time goes: modules, shaders with the source function that asked for them, and the costliest functions.
async function report(page, cdp, fileAt) {
  const d = await page.evaluate(() => ({ mods: window.MODT || [], shaders: SHADERS, first: ZT.mods.perf.firstFrame, warm: ZT.mods.perf.warmMs }));
  const own = st => { const l = st.split('\n').slice(1).map(x => x.match(/at (?:new )?(\S+) .*?:(\d+):\d+\)?$/)).filter(Boolean).map(m => [m[1], fileAt(+m[2] - 1)]).filter(e => e[1] !== 'three' && e[1] !== 'main'); return l.length ? `${l[0][1]} ${l.slice(0, 3).map(e => e[0]).join(' < ')}` : '?'; };
  const out = { mods: d.mods.map(([n, a, b]) => ({ name: n, ms: (b ?? a) - a, at: a, shaders: d.shaders.filter(s => s.at >= a && s.at < b).reduce((x, s) => x + s.ms, 0) })), warm: d.warm, first: d.first, shaders: d.shaders.map(s => ({ ...s, from: own(s.stack), stack: 0 })), hot: [] };
  out.waitSum = out.shaders.reduce((a, b) => a + b.ms, 0);
  if (cdp) {
    const { profile: p } = await cdp.send('Profiler.stop'), by = new Map(p.nodes.map(n => [n.id, n])), up = new Map(), sum = new Map(); p.nodes.forEach(n => (n.children || []).forEach(k => up.set(k, n.id)));
    p.samples.forEach((id, i) => { const dt = p.timeDeltas[i] / 1000, seen = new Set(); for (let q = id; q; q = up.get(q)) { const f = by.get(q).callFrame, file = f.url ? fileAt(f.lineNumber) : ''; if (!file.startsWith('src/')) continue; const k = `${file} ${f.functionName || 'line ' + f.lineNumber}`; if (!seen.has(k)) { seen.add(k); sum.set(k, (sum.get(k) || 0) + dt); } } });
    out.hot = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 30);
  }
  return out;
}
// Builds every shader program alone in an empty page with an empty cache: the true cost of each one, without queueing.
export async function shaderLab(shaders) {
  const userDataDir = path.join(os.tmpdir(), 'zero-trace-lab-' + Date.now());
  const browser = await puppeteer.launch({ userDataDir, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 240000, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--no-first-run', '--disable-gpu-watchdog'] });
  try {
    const page = await browser.newPage(), out = [];
    await page.evaluate(() => { window.gl = document.createElement('canvas').getContext('webgl2'); for (const e of gl.getSupportedExtensions()) gl.getExtension(e); });
    for (const s of shaders) out.push({ ...s, parts: 0, ms: await page.evaluate(parts => {
      const t = performance.now(), p = gl.createProgram(); parts.forEach((src, i) => { const h = gl.createShader(/gl_Position\s*=/.test(src) ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); });
      gl.linkProgram(p); gl.getProgramParameter(p, gl.LINK_STATUS); return performance.now() - t;
    }, s.parts) });
    return out;
  } finally { await browser.close(); fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
}
