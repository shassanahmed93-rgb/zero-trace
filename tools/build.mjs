// node tools/build.mjs [outfile]  -> one self-contained html
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// UI_ONLY=1 replaces the 3D area modules with empty ones: quick checks of story, HUD and puzzles.
const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /src[\\/](ground|buildings|street|light|perf|player)\.js$/ }, a => { const n = path.basename(a.path, '.js'); return { contents: `export function build${n[0].toUpperCase() + n.slice(1)}() { return { pos: { x: -40, y: 0, z: 44 }, heading: 1.57, speed: 0, ghost: { charge: 1 }, reset() {}, update() {} }; }` }; }); } };
export async function bundle(out = path.join(root, 'zero-trace.html')) {
  const r = await build({ entryPoints: [root + '/src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', loader: { '.webp': 'dataurl' }, logLevel: 'error', plugins: process.env.UI_ONLY ? [stub] : [] });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  let h = fs.readFileSync(root + '/src/index.html', 'utf8');
  h = h.replace('/*CSS*/', () => fs.readFileSync(root + '/src/style.css', 'utf8')).replace('/*JS*/', () => js);
  fs.writeFileSync(out, h); return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const o = await bundle(process.argv[2]); console.log(o, (fs.statSync(o).size / 1024 | 0) + ' KB'); }
