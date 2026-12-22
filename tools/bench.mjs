// node tools/bench.mjs [--level 2|1|0|all] [--frames 50] [--nocost]
// Rides a fixed camera round the block and times every frame until the GPU is done (sim + draw + GPU, one after the other).
// --load: only the start-up, once with an empty shader cache (first visit) and once with a full one, with a function profile.
// The real game overlaps CPU and GPU work, so it runs a little faster than these numbers.
import { open, arg, alive, shaderLab } from './bench-lib.mjs';
const t0 = Date.now(), levels = arg('level', '2') === 'all' ? [2, 1, 0] : [+arg('level', '2')], frames = +arg('frames', 50);
const f = (x, n = 1) => x.toFixed(n).padStart(7);
function startupReport(s, title, many) {
  console.log(`${title}: page open to first 3D frame ${(s.first / 1000).toFixed(1)} s (target 4 s)`);
  const sh = s.shaders.reduce((a, b) => a + b.ms, 0), sum = s.mods.reduce((a, b) => a + b.ms, 0);
  for (const m of s.mods) console.log(`  ${f(m.ms, 0)} ms  ${m.name.padEnd(16)}${m.shaders > 20 ? ` of which waiting for shaders ${m.shaders.toFixed(0)}` : ''}`);
  console.log(`  ${f(s.warm, 0)} ms  first frame + shader warm-up\n  ${f(s.first - s.warm - sum, 0)} ms  page, script parsing, WebGL start, waiting\n  ${s.shaders.length} shader programs, ${sh.toFixed(0)} ms of waiting. Slowest:`);
  for (const x of [...s.shaders].sort((a, b) => b.ms - a.ms).slice(0, many ? 12 : 5)) console.log(`  ${f(x.ms, 0)} ms  ${x.type} ${x.name}  asked by ${x.from}`);
  if (s.hot.length) { console.log('  costliest functions, including what they call:'); for (const [k, v] of s.hot) console.log(`  ${f(v, 0)} ms  ${k}`); }
}
if (process.argv.includes('--load')) {
  process.argv.push('--cold'); const a = await open('bench', '', true); startupReport(a.startup, 'FIRST VISIT (empty shader cache)', true); await a.browser.close();
  const lab = (await shaderLab(a.startup.shaders)).sort((x, y) => y.ms - x.ms); console.log(`\nEVERY SHADER BUILT ALONE: ${lab.length} programs, ${(lab.reduce((x, y) => x + y.ms, 0) / 1000).toFixed(1)} s one after the other`);
  for (const x of lab.slice(0, 16)) console.log(`  ${f(x.ms, 0)} ms  ${x.type} ${x.name}  asked by ${x.from}  ${x.defs.slice(0, 90)}`);
  process.argv.pop(); await new Promise(r => setTimeout(r, 1000)); const b = await open('bench', '', true); startupReport(b.startup, '\nLATER VISITS (cached shaders)', true); await b.browser.close(); process.exit(0);
}
const { browser, page, startup } = await open('bench');
try {
  await page.evaluate(() => {
    const { ctx, THREE } = ZT, { renderer, scene, camera } = ctx, gl = renderer.getContext(), px = new Uint8Array(4);
    // [name, from, to, look offset]; the camera sits at bike height behind the rider
    const SEG = [
      ['south road', [-62, 2.6, 49], [62, 2.6, 49], [12, -.4, 0]], ['SE corner', [60, 2.6, 49], [69, 2.6, 40], [8, 0, -9]],
      ['east road', [69, 2.6, 42], [69, 2.6, -42], [0, -.4, -12]], ['NE corner', [69, 2.6, -40], [60, 2.6, -49], [-9, 0, -8]],
      ['north road', [62, 2.6, -49], [-62, 2.6, -49], [-12, -.4, 0]], ['west road', [-69, 2.6, -42], [-69, 2.6, 42], [0, -.4, 12]],
      ['alley', [0, 2.4, 44], [0, 2.4, -38], [0, -.2, -12]], ['above', [-90, 70, 95], [90, 70, 95], [0, -70, -95]],
    ];
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const draw = () => { renderer.render(scene, camera); sync(); };
    window.BENCH = {
      SEG, draw,
      async ride(k, n) {
        const [name, a, b, o] = SEG[k], out = [], sim = [], cpu = []; let calls = 0, tris = 0, maxC = 0, maxT = 0;
        for (let i = -3; i < n; i++) {
          const u = Math.max(0, i) / (n - 1), p = a.map((v, j) => v + (b[j] - v) * u);
          ZT.cam(p, p.map((v, j) => v + o[j]));
          const t = performance.now(); ZT.run(1 / 60); const t1 = performance.now(); renderer.render(scene, camera); const t2 = performance.now(); sync(); const t3 = performance.now();
          if (i >= 0) { out.push(t3 - t); sim.push(t1 - t); cpu.push(t2 - t1); const r = renderer.info.render; calls += r.calls; tris += r.triangles; maxC = Math.max(maxC, r.calls); maxT = Math.max(maxT, r.triangles); }
          if (i % 25 === 0) await new Promise(r => setTimeout(r));
        }
        return { name, out, sim, cpu, calls: calls / n, tris: tris / n, maxC, maxT };
      },
      // what each mesh group costs: same view with and without it, taken in turns so that outside load cancels out
      async cost(budgetMs) {
        const groups = new Map(), end = performance.now() + budgetMs;
        scene.traverse(o => {
          if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
          let q = o; while (q && !q.name) q = q.parent;
          const m = [].concat(o.material)[0], key = `${q?.name || o.type} / ${m.name || m.type + '#' + m.id}`;
          const g = o.geometry, n = o.isSprite ? 2 : (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
          const e = groups.get(key) || { key, list: [], tris: 0 }; e.list.push(o); e.tris += n; groups.set(key, e);
        });
        const views = [[[-50, 2.6, 49], [0, 3, 47]], [[69, 2.6, 38], [68, 3, -20]], [[40, 2.6, -49], [-20, 4, -50]]];
        const med = a => a.sort((x, y) => x - y)[a.length >> 1];
        const list = [...groups.values()].sort((a, b) => b.tris - a.tris), res = new Map(list.map(e => [e.key, []]));
const once = () => { const t = performance.now(); draw(); return performance.now() - t; };
        const ab = (off, on, into) => { let a, b; if (into.length & 1) { a = once(); off(); b = once(); on(); } else { off(); b = once(); on(); a = once(); } into.push(a - b); };
        const extra = { 'shadow map redraw': [], '15 % fewer pixels each way': [] }; let rounds = 0;
        while (performance.now() < end) {
          const v = views[rounds++ % views.length]; ZT.cam(...v); ZT.run(1 / 60);
          ab(() => renderer.shadowMap.autoUpdate = false, () => renderer.shadowMap.autoUpdate = true, extra['shadow map redraw']);
          const pr = renderer.getPixelRatio(); draw(); renderer.setPixelRatio(pr * .85); draw(); const t = performance.now(); draw(); const a = performance.now() - t; renderer.setPixelRatio(pr); draw(); const t1 = performance.now(); draw(); extra['15 % fewer pixels each way'].push(performance.now() - t1 - a);
          for (const e of list) { const was = e.list.map(o => o.layers.mask); ab(() => e.list.forEach(o => o.layers.mask = 0), () => e.list.forEach((o, i) => o.layers.mask = was[i]), res.get(e.key)); if (performance.now() > end) break; }
          await new Promise(r => setTimeout(r));
        }
        return { rounds, extra: Object.entries(extra).map(([k, v]) => [k, med(v)]), groups: list.map(e => ({ key: e.key, meshes: e.list.length, tris: e.tris, ms: res.get(e.key).length ? med(res.get(e.key)) : null })) };
      },
    };
  });
  const nseg = await page.evaluate(() => BENCH.SEG.length);
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
  startupReport(startup, 'START-UP');
  for (const level of levels) {
    await page.evaluate(l => ZT.mods.perf.setLevel(l), level);
    console.log(`\nquality ${level}, 1366x768         median    p95   worst  | sim   submit | calls  max |  tris k  max`);
    const all = []; await alive(page);
    for (let k = 0; k < nseg; k++) {
      const r = await page.evaluate((k, n) => BENCH.ride(k, n), k, frames);
      if (r.name !== 'above') all.push(...r.out);
      console.log(`  ${r.name.padEnd(22)} ${f(q(r.out, .5))}${f(q(r.out, .95))}${f(Math.max(...r.out))}  |${f(q(r.sim, .5), 2)}${f(q(r.cpu, .5))} |${f(r.calls, 0)}${String(r.maxC).padStart(5)} |${f(r.tris / 1e3, 0)}${f(r.maxT / 1e3, 0)}`);
    }
    console.log(`  ${'STREET TOTAL'.padEnd(22)} ${f(q(all, .5))}${f(q(all, .95))}${f(Math.max(...all))}   = about ${(1000 / q(all, .5)).toFixed(0)} fps median, ${(1000 / q(all, .95)).toFixed(0)} fps at p95`);
  }
  if (!arg('nocost', false)) {
    await page.evaluate(() => ZT.mods.perf.setLevel(2));
    const c = await page.evaluate(ms => BENCH.cost(ms), Math.max(6000, 54000 - (Date.now() - t0)));
    console.log(`\nms saved by leaving a thing out (median of ${c.rounds} rounds over 3 street views)`);
    for (const [k, v] of c.extra) console.log(`  ${f(v, 2)} ms  ${k}`);
    c.groups.sort((a, b) => (b.ms ?? -9) - (a.ms ?? -9));
    for (const g of c.groups.slice(0, 22)) console.log(`  ${g.ms === null ? '      ?' : f(g.ms, 2)} ms  ${String(g.meshes).padStart(4)} meshes ${f(g.tris / 1e3, 1)}k tris  ${g.key}`);
  }
  await alive(page);
  const info = await page.evaluate(() => ({ programs: ZT.ctx.renderer.info.programs.length, geos: ZT.ctx.renderer.info.memory.geometries, tex: ZT.ctx.renderer.info.memory.textures }));
  console.log(`\nshader programs ${info.programs}, geometries ${info.geos}, textures ${info.tex}; took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally { await browser.close(); }
