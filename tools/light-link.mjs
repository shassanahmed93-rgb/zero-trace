// link time of each of this area's programs, one at a time, nothing else on the page: node tools/light-link.mjs (after light-bench)
import puppeteer from 'puppeteer-core'; import { pathToFileURL } from 'url';
const o = { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] };
let b = await puppeteer.launch(o), p = await b.newPage(); await p.goto(pathToFileURL('shots/light-bench.html').href, { timeout: 120000 }); await p.waitForFunction('window.R&&R.done', { timeout: 60000 });
const src = await p.evaluate(() => SRC); await b.close(); b = await puppeteer.launch(o); p = await b.newPage();
console.log(await p.evaluate(src => { const g = document.createElement('canvas').getContext('webgl2'), out = []; g.getExtension('EXT_color_buffer_float');
  for (let rep = 0; rep < 2; rep++) for (const [v, f] of src) { const q = g.createProgram(), t = performance.now(), u = `\n// ${rep}\nfloat zz${rep}(){ return ${rep}.${rep}; }\n`; for (const [k, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f + u]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); g.attachShader(q, h); } g.linkProgram(q); const ok = g.getProgramParameter(q, g.LINK_STATUS); out.push(rep + ' ' + (performance.now() - t | 0) + ' ms ' + ok + ' ' + f.length + ' ' + f.replace(/\s+/g, ' ').slice(-60)); }
  return out.join('\n'); }, src)); await b.close();
