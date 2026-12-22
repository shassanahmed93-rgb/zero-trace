// Six vehicles on two one-way lanes round the block, left-hand traffic. They queue, stop at red and brake for the player.
import * as THREE from 'three';
import { buildVehicle, wheelGeometry, wheelKind } from './vehicles.js';
// closed rounded rectangle; dir=1: +x along the +z side, then -z, -x, +z (block on the left). out = [x,z,heading]
export function ringPath(cx, cz, hx, hz, r, dir = 1) {
  const a = 2*(hx - r), c = 2*(hz - r), q = Math.PI/2*r, len = 2*(a + c) + 4*q, seg = [a, q, c, q, a, q, c, q];
  const at = (s, out) => {
    s = ((s % len) + len) % len; if (dir < 0) s = len - s; let i = 0; while (i < 7 && s > seg[i]) s -= seg[i++];
    const X = hx - r, Z = hz - r, t = s / r; let x, z, h;
    if (i === 0) { x = -X + s; z = hz; h = Math.PI/2; } else if (i === 1) { x = X + Math.sin(t)*r; z = Z + Math.cos(t)*r; h = Math.PI/2 + t; }
    else if (i === 2) { x = hx; z = Z - s; h = Math.PI; } else if (i === 3) { x = X + Math.cos(t)*r; z = -Z - Math.sin(t)*r; h = Math.PI + t; }
    else if (i === 4) { x = X - s; z = -hz; h = -Math.PI/2; } else if (i === 5) { x = -X - Math.sin(t)*r; z = -Z - Math.cos(t)*r; h = -Math.PI/2 + t; }
    else if (i === 6) { x = -hx; z = -Z + s; h = 0; } else { x = -X - Math.cos(t)*r; z = Z + Math.sin(t)*r; h = t; }
    out[0] = cx + x; out[1] = cz + z; out[2] = dir < 0 ? h + Math.PI : h; return out;
  };
  // distance along the path where each corner begins (4 values, in junction order SE, NE, NW, SW)
  const e = [a, a+q+c, 2*a+2*q+c, 2*a+3*q+2*c];
  const corners = dir > 0 ? e : e.map(s => len - s - q);
  return { len, at, corners };
}
const CYCLE = 24, GREEN = 15, AMBER = 2.2;
const phase = (j, t) => { const p = (t + j*6) % CYCLE; return p < GREEN ? 2 : p < GREEN + AMBER ? 1 : 0; };  // 2 green 1 amber 0 red
export function buildTraffic(ctx, M, lens) {
  const lanes = [ringPath(0, 0, 64.1, 44.1, 6, 1), ringPath(0, 0, 69.9, 49.9, 11.8, -1)];
  const spec = [[0, 95, 'sedan', { color: 0xb9bdbf }, 7.2], [0, 200, 'rickshaw', { color: 0x0f7040, variant: 0, driver: true }, 6], [0, 300, 'hatch', { color: 0x8f2020 }, 7],
    [1, 40, 'minibus', { color: 0xa3161c }, 5.6], [1, 190, 'rickshaw', { color: 0x174a8c, variant: 1, driver: true }, 6], [1, 315, 'van', { color: 0xe2e2dc }, 6.6]];
  const kinds = {}, list = spec.map(([lane, s, type, o, v0], id) => {
    const v = buildVehicle(type, { ...o, lit: true }), g = new THREE.Group(); g.name = 'traffic:' + type;
    for (const [geo, mat] of [[v.surf, M.surf], [v.art, M.art]]) if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = mat === M.surf; m.receiveShadow = true; g.add(m); }
    ctx.scene.add(g);
    const n = type === 'minibus' ? 4 : type === 'rickshaw' ? 2 : 3, r = v.wid/2 + .08, cols = []; for (let i = 0; i < n; i++) { const c = { x: 0, z: 0, r }; cols.push(c); ctx.dynamicColliders.push(c); }
    const wheels = v.wheels.map(w => { const k = wheelKind(w); return { ...w, k, i: (kinds[k] = (kinds[k] || 0) + 1) - 1 }; });
    return { id, type, lane, s, v: v0, v0, half: v.len/2, wid: v.wid, base: v.len*.31, x: 0, z: 0, h: 0, pitch: 0, roll: 0, spin: 0, g, wheels, cols, blocked: 0 };
  });
  const inst = {}; for (const k in kinds) { const m = inst[k] = new THREE.InstancedMesh(wheelGeometry(k), M.surfInst, kinds[k]); m.frustumCulled = false; m.castShadow = true; m.name = 'traffic:wheels'; ctx.scene.add(m); }
  // signal lamps
  const lm = new THREE.InstancedMesh(new THREE.CircleGeometry(.1, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), lens.length), M4 = new THREE.Matrix4(), W = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion();
  const ON = [[1, .06, .03], [1, .55, .05], [.1, 1, .45]].map(c => new THREE.Color(...c)), OFF = [[.07, .008, .006], [.06, .035, .005], [.006, .05, .025]].map(c => new THREE.Color(...c));
  lens.forEach((l, i) => { lm.setMatrixAt(i, M4.makeRotationY(l.h).setPosition(l.x, l.y, l.z)); lm.setColorAt(i, OFF[l.i]); }); lm.frustumCulled = false; lm.name = 'signals'; ctx.scene.add(lm);
  const last = [-1, -1, -1, -1], a = [0, 0, 0], f = [0, 0, 0], STOP = 4.4;
  const place = (c, dt, k) => {
    const L = lanes[c.lane]; L.at(c.s + c.base, f); L.at(c.s - c.base, a);
    c.x = (f[0] + a[0])/2; c.z = (f[1] + a[1])/2; const h = Math.atan2(f[0] - a[0], f[1] - a[1]); let dh = h - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); c.h = h;
    let st = f[2] - h; st = Math.atan2(Math.sin(st), Math.cos(st)); const e = 1 - Math.exp(-6*dt);
    c.pitch += (k*.009 - c.pitch)*e; c.roll += ((dt ? dh/dt : 0)*c.v*.012 - c.roll)*e; c.spin += c.v*dt;
    c.g.position.set(c.x, 0, c.z); c.g.rotation.set(-c.pitch, h, c.roll, 'YXZ');
    W.makeRotationY(h).setPosition(c.x, 0, c.z);
    for (const w of c.wheels) { Q.setFromEuler(E.set((c.spin / w.r) % 6.28318 * (w.x < 0 ? -1 : 1), (w.steer ? st : 0) + (w.x < 0 ? Math.PI : 0), 0, 'YXZ')); M4.compose(P.set(w.x, w.y, w.z), Q, S.set(w.w, w.r, w.r)).premultiply(W); inst[w.k].setMatrixAt(w.i, M4); }
    const n = c.cols.length, sx = Math.sin(h), cz = Math.cos(h); for (let i = 0; i < n; i++) { const d = (i/(n-1)*2 - 1)*(c.half - c.cols[i].r + .1); c.cols[i].x = c.x + sx*d; c.cols[i].z = c.z + cz*d; }
  };
  list.forEach(c => place(c, 0, 0));
  const update = (dt, t) => {
    if (!(dt > 0)) return;   // the first rAF stamp can lie before boot ended
    let dirty = false; for (let j = 0; j < 4; j++) { const p = phase(j, t); if (p !== last[j]) { last[j] = p; dirty = true; } }
    if (dirty) { for (let i = 0; i < lens.length; i++) { const l = lens[i]; lm.setColorAt(i, last[l.j] === 2 - l.i ? ON[l.i] : OFF[l.i]); } lm.instanceColor.needsUpdate = true; }
    const pl = ctx.player && ctx.player.pos;
    for (const c of list) {
      const L = lanes[c.lane]; let gap = 60;
      for (const o of list) if (o !== c && o.lane === c.lane) { const d = ((o.s - c.s) % L.len + L.len) % L.len - o.half - c.half - 1.6; if (d < gap) gap = d; }
      for (let j = 0; j < 4; j++) { if (last[j] === 2) continue; const d = ((L.corners[j] - STOP - c.s) % L.len + L.len) % L.len - c.half; if (d > -.4 && d < 30 && (last[j] === 0 || d > c.v*c.v/7)) gap = Math.min(gap, d); }
      if (pl) for (let d = 0; d < 20; d += 1) { L.at(c.s + c.half + d, f); const dx = pl.x - f[0], dz = pl.z - f[1], w = c.wid/2 + .95; if (dx*dx + dz*dz < w*w) { gap = Math.min(gap, d - 1.8); break; } }
      const e = c.lane ? 11.8 : 6; let vmax = c.v0; for (let j = 0; j < 4; j++) { const d = ((c.s - L.corners[j] + 6) % L.len + L.len) % L.len; if (d < 6 + e*1.57) vmax = Math.min(vmax, c.lane ? 5 : 3.8); }
      const want = gap <= 0 ? 0 : Math.min(vmax, Math.sqrt(2*2.6*gap)), dv = Math.max(-9*dt, Math.min(1.9*dt, want - c.v)); c.v = Math.max(0, c.v + dv); c.s += c.v*dt; place(c, dt, dt ? dv/dt : 0);
    }
    for (const k in inst) inst[k].instanceMatrix.needsUpdate = true;
  };
  return { update, lanes, vehicles: list };
}
