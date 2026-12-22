// node tools/audit.mjs [--selftest] [--max 25] [--json file]
// Bug finder over the live scene: z-fighting, flicker, floating and sunken props, things in the road, invisible walls,
// vehicles driving through each other, unreachable stops, gaps in the world edge.
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { open, root, arg, alive } from './bench-lib.mjs';
const T0 = Date.now(), max = +arg('max', 25), self = process.argv.includes('--selftest');
const js = (await build({ entryPoints: [path.join(root, 'tools/audit-page.mjs')], bundle: true, format: 'iife', globalName: 'AUDIT', write: false, target: 'es2022' })).outputFiles[0].text;
const { browser, page } = await open('audit');
const all = {}, run = async (name, ...a) => { const t = Date.now(); all[name] = await page.evaluate((n, a) => AUDIT[n](...a), name, a); if (name === 'flicker' || name === 'zfight') await alive(page); console.error(`  (${name} ${((Date.now() - t) / 1000).toFixed(1)} s)`); return all[name]; };
const head = s => console.log('\n== ' + s), rows = (l, f) => { l.slice(0, max).forEach(x => console.log('  ' + f(x))); if (l.length > max) console.log(`  ... and ${l.length - max} more`); if (!l.length) console.log('  none'); };
try {
  await page.evaluate(js + ';window.AUDIT=AUDIT');
  await page.evaluate(() => ZT.mods.perf.setLevel(2));
  if (self) await page.evaluate(() => AUDIT.plant());
  const c = await run('collect'); console.log(`scene: ${c.meshes} meshes, ${c.tris} triangles, ${c.comps} separate pieces, ${c.colliders} colliders, ${c.dynamic} moving colliders\nskipped as effects: ${c.skipped.join(', ') || 'none'}`);
  const z = await run('zfight'), bad = z.list.filter(f => f.seen !== '-'), hid = z.list.length - bad.length;
  const line = f => `${f.names.join(' x ')}  ${f.sepMm} mm apart, ${f.area} m2 at [${f.p}] normal [${f.n}] ${f.where}, seen from ${f.seen}`;
  head(`(a) z-fighting under 4 mm, visible: ${bad.filter(f => f.sepMm < 4).length}`); rows(bad.filter(f => f.sepMm < 4), line);
  head(`(a) close layers 4-20 mm, visible (can shimmer far away): ${bad.filter(f => f.sepMm >= 4).length}; hidden or not on camera: ${hid}; same paint, harmless: ${z.harmless}`); rows(bad.filter(f => f.sepMm >= 4), line);
  const k = await run('flicker'); head(`(a) flicker with a 1 mm camera shift, ${k.views} views: ${k.list.filter(f => f.kind === 'z-fight').length} z-fight clusters, ${k.aliasing} shading clusters`); rows(k.list, f => `${f.kind}  ${f.names.join(' x ')}  at [${f.at}] (view from [${f.eye}], pixel ${f.pixel}, ${f.tiles} tiles)`);
  const fl = await run('floating'); head('(b) floating and sunken: [x, lowest y, z, gap to ground, size, where]'); rows(fl, g => `${g.kind}  ${g.name}: ${g.count}${g.moving ? ' (moving)' : ''}\n      ` + g.ex.slice(0, 5).map(e => JSON.stringify(e)).join('\n      '));
  const e = await run('flood'), r = await run('roadway');
  head(`(c) solid geometry the bike rides through: ${r.through.length}`); rows(r.through, t => `${t.where} [${t.p}] ${t.names.join(' + ')}, ${t.cells} cells of 25 cm, up to ${t.top} m high`);
  head(`(c) invisible walls on the road (collider without geometry): ${r.ghosts.length}`); rows(r.ghosts, g => `collider ${g.i} ${g.name} at [${g.p}] size ${g.size}`);
  head(`(c) colliders within 6 m of a stop or on the spawn: ${r.blockers.length}`); rows(r.blockers, b => `${b.stop}: ${b.dist} m away, collider at [${b.p}] size ${b.size}`);
  head(`(e) reach: ${e.reachedM2} m2 reachable${e.spawnBlocked ? '   SPAWN IS INSIDE A COLLIDER' : ''}`); rows(e.stops, s => `${s.id}: ${s.ok ? 'reachable' : 'NOT REACHABLE, nearest ' + s.nearest + ' m'}`);
  head(`(e) leaks out of the world: ${e.leaks.length}`); rows(e.leaks, l => `${l.name}: gap from [${l.from}] to [${l.to}], ${l.width} m wide`);
  head('(e) bike can get inside plots'); rows([...e.plots, ...(e.yard.m2 > 1 ? [{ id: 'inner yard', ...e.yard }] : [])], p => `${p.id}: ${p.m2} m2, for example [${p.ex}]`);
  const v = await run('vehicles', 60); head(`(d) vehicles over 60 s (${v.moving} moving, ${v.statics} static): ${v.overlaps.length} overlaps, ${v.parked.length} static pairs`); rows(v.overlaps, o => `${o.pair}: ${o.depth} m deep at [${o.at}], t=${o.t} s, lasts ${o.time} s`); rows(v.parked, o => `static pair at [${o.at}] ${o.depth} m deep: ${JSON.stringify(o.a)} ${JSON.stringify(o.b)}`);
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(all, null, 1));
  console.log(`\ntook ${((Date.now() - T0) / 1000).toFixed(0)} s`);
} finally { await browser.close(); }
