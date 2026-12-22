// Success rate of flat-out and moderate laps for riders with different reaction times.
import { BikeSim, wrap } from '../src/player/physics.js'; import { PLOTS } from '../src/layout.js';
const walls = PLOTS.map(({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 })), lap = [[50, 45, 8], [66, 30, 8], [66, -30, 9], [50, -45, 9], [-50, -45, 9], [-65, -30, 9], [-65, 30, 9], [-50, 45, 9], [-40, 45, 9]];
for (const dir of [1, -1]) for (const lim of [12, 16, 99]) { let clean = 0, n = 0, tt = 0; const hits = [];
  for (let react = .1; react <= .32; react += .02) for (let ph = 0; ph < 6; ph++) { const b = new BikeSim({ colliders: walls, dynamicColliders: [] }); let h = 0; b.onCrash = () => { h++; hits.push(Math.round(b.S.x) + ',' + Math.round(b.S.z)); }; b.reset(-40 * dir, 45, dir * Math.PI / 2);
    let i = 0, w = ph / 30, t = 0; const k = {}; while (i < lap.length && t < 90) { if ((w -= 1 / 60) <= 0) { w = react; const x = lap[i][0] * dir, z = lap[i][1]; if (Math.hypot(x - b.S.x, z - b.S.z) < lap[i][2] || (Math.hypot(x - b.S.x, z - b.S.z) < 18 && (x - b.S.x) * Math.sin(b.S.h) + (z - b.S.z) * Math.cos(b.S.h) < 3)) i++; else { const e = wrap(Math.atan2(x - b.S.x, z - b.S.z) - b.S.h - b.S.yaw * .15); k.left = e > .1; k.right = e < -.1; k.up = b.S.v < lim; k.down = b.S.v > lim + 2; } } b.advance(1 / 60, k, true); t += 1 / 60; }
    n++; tt += t; if (!h && i === lap.length) clean++; }
  console.log(dir > 0 ? 'left ' : 'right', 'limit', lim, 'clean', clean + '/' + n, 'mean', (tt / n).toFixed(1) + 's', hits.slice(0, 6).join(' ')); }
