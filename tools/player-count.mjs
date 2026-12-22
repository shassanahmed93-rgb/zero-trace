// triangle budget per Kit.add call, plain node
import { Kit } from '../src/player/kit.js'; import * as b from '../src/player/bike.js'; import { buildRider } from '../src/player/rider.js';
const add = Kit.prototype.add; const by = new Map(); Kit.prototype.add = function (g, o) { const n = (g.index ? g.index.count : g.attributes.position.count) / 3, l = new Error().stack.split('\n').slice(2, 4).map(s => s.match(/(\w+\.js:\d+)/)?.[1]).join('<'); by.set(l, (by.get(l) || 0) + n); return add.call(this, g, o); };
const rep = (n, f) => { by.clear(); f(); const s = [...by].sort((a, b) => b[1] - a[1]); console.log(n, s.reduce((t, e) => t + e[1], 0), s.slice(0, 14).map(e => e[0] + ' ' + e[1]).join(' | ')); };
rep('frame', () => b.frame()); rep('front', () => b.front()); rep('wheel', () => b.wheel(true)); rep('rider', () => buildRider({})); rep('lowF', () => b.frame(true)); rep('lowB', () => b.front(true)); const r = buildRider({}); rep('lowR', () => r.lowGeo());
