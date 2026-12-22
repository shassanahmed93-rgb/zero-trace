// Buildings only: other areas stubbed (STUB=street,light,... to choose). node tools/buildings-iso.mjs [views via V=a,b]
import { build } from 'esbuild'; import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { pathToFileURL } from 'url';
const stub = (process.env.STUB ?? 'street,light,player,perf,game').split(',').filter(Boolean);
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false, target: 'es2022', loader: { '.webp': 'dataurl' }, logLevel: 'error', plugins: [{ name: 's', setup(b) { b.onLoad({ filter: new RegExp('src.(' + (stub.join('|') || 'zzz') + ')\\.js$') }, a => { const n = a.path.match(/(\w+)\.js$/)[1], N = n[0].toUpperCase() + n.slice(1); return { contents: `export function build${N}(){return {update(){}}}` }; }); } }] });
const h = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => '').replace('/*JS*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')); fs.writeFileSync('shots/buildings-iso.html', h);
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'], defaultViewport: { width: 1366, height: 768 }, protocolTimeout: 120000 });
try { const page = await br.newPage(); page.on('console', m => ['error', 'warn'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 900))); page.on('pageerror', e => console.log('[pageerror]', (e.stack || e.message).slice(0, 1500)));
  const t = Date.now(); await page.goto(pathToFileURL('shots/buildings-iso.html').href + '#debug=1&ride=1', { timeout: 100000, waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.ZT&&window.ZT.ready', { timeout: 60000 }); console.log('ready ms', Date.now() - t);
  const shot = async (n, p, a) => { await page.evaluate((p, a) => ZT.cam(p, a), p, a); await new Promise(r => setTimeout(r, 300)); await page.screenshot({ path: `shots/buildings-${n}.jpg`, type: 'jpeg', quality: 88 }); console.log(n); };
  await (await import('./buildings-look.mjs')).default({ page, shot });
} finally { await br.close(); }
