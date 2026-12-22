import { build } from 'esbuild'; import { pathToFileURL } from 'url';
const out = process.argv[2];
await build({ stdin: { contents: `export * from './src/street/vehicles.js'; export {neem,palm,shrub} from './src/street/trees.js'; export {chamferBox} from './src/street/kit.js';`, resolveDir: process.cwd() }, bundle: true, format: 'esm', platform: 'node', outfile: out });
const m = await import(pathToFileURL(out).href), n = g => g ? g.attributes.position.count/3 : 0;
for (const t of ['hatch','sedan','van','rickshaw','bike','minibus']) { const a = performance.now(), v = m.buildVehicle(t, {}); console.log(t, n(v.surf), 'wheels', v.wheels.length*n(m.wheelGeometry(m.wheelKind(v.wheels[0]))), (performance.now()-a).toFixed(0)+'ms'); }
for (const [k, f] of [['neem',()=>m.neem(1)],['palm',()=>m.palm(5)],['boug',()=>m.shrub(8,'boug')],['pot',()=>m.shrub(10,'pot')]]) { const a = performance.now(), v = f(); console.log(k, n(v.wood), n(v.leaf), (performance.now()-a).toFixed(0)+'ms'); }
console.log('cbox', n(m.chamferBox(1,1,1,.1)));
await build({ stdin: { contents: `export { buildProps } from './src/street/props.js';`, resolveDir: process.cwd() }, bundle: true, format: 'esm', platform: 'node', outfile: out });
const { buildProps } = await import(pathToFileURL(out).href + '?2'); const by = {}, uses = new Map(); let tot = 0;
import fs from 'fs'; const src = fs.readFileSync(out, 'utf8').split('\n');
const b = { add(g) { const t = (g.index ? g.index.count : g.attributes.position.count)/3; tot += t; const L = new Error().stack.split('\n').slice(2, 6).map(l => +(l.match(/p\.mjs[^:]*:(\d+)/) || [])[1]).filter(Boolean), k = L.find(n => !/^  const put|b\.add\(k\.geo/.test(src[n-1])) || L[0]; by[k] = (by[k] || 0) + t; } };
buildProps({ colliders: [], lamps: [], scene: { add() {} } }, b, { surf: 1, art: 2 });
console.log('props', tot); for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(v, src[k-1].trim().slice(0, 110));
