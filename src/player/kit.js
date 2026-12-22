// Small modelling kit: collects parts with per-vertex colour + surface data into ONE buffer geometry (one draw call).
// aMat = roughness, metalness, glow.  aFx = tail-light channel (0/1), cloth/hair flutter.
import * as THREE from 'three';
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Kit {
  constructor(skinned) { this.pos = []; this.nor = []; this.col = []; this.mat = []; this.fx = []; this.uv = []; this.idx = []; this.si = skinned ? [] : null; this.sw = skinned ? [] : null; }
  // o: {m, c colour|fn(p,n), r rough, k metal, e glow, ch, fl flutter|fn(p), bone index | skin fn(p,ringT)->[a,wa,b], uv fn(p,n)->[u,v]}
  add(geo, o = {}) {
    const P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.ringT, base = this.pos.length / 3, m = o.m;
    if (m) _nm.getNormalMatrix(m);
    const flip = m && m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      _p.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i); if (m) { _p.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      this.pos.push(_p.x, _p.y, _p.z); this.nor.push(_n.x, _n.y, _n.z);
      const c = typeof o.c === 'function' ? o.c(_p, _n) : o.c; _c.set(c ?? 0x222222); this.col.push(_c.r, _c.g, _c.b);
      const e = typeof o.e === 'function' ? o.e(_p, _n) : o.e; this.mat.push(o.r ?? .6, o.k ?? 0, e ?? 0);
      this.fx.push(o.ch ?? 0, typeof o.fl === 'function' ? o.fl(_p) : o.fl ?? 0);
      const u = o.uv ? o.uv(_p, _n) : null; this.uv.push(u ? u[0] : .002, u ? u[1] : .002);
      if (this.si) { const s = o.skin ? o.skin(_p, T ? T.getX(i) : 0) : null; if (s) { this.si.push(s[0], s[2], 0, 0); this.sw.push(s[1], 1 - s[1], 0, 0); } else { this.si.push(o.bone ?? 0, 0, 0, 0); this.sw.push(1, 0, 0, 0); } }
    }
    const I = geo.index, n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; flip ? this.idx.push(base + a, base + c, base + b) : this.idx.push(base + a, base + b, base + c); }
    geo.dispose(); return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('aMat', this.mat, 3); f('aFx', this.fx, 2); f('uv', this.uv, 2);
    if (this.si) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); }
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
// Smooth closed tube through sections. s: [[x,y,z, rx, rz, power?], ...]; side = direction of rx. Ends are rounded off.
export function loft(s, { seg = 10, sub = 2, side = [1, 0, 0], cap = .55, bump = null } = {}) {
  const n = s.length, rows = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sub; j++) {
    const t = j / sub, a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(n - 1, i + 2)], q = [];
    for (let k = 0; k < 6; k++) q.push(cr(a[k] ?? 2, b[k] ?? 2, c[k] ?? 2, d[k] ?? 2, t)); q[3] = Math.max(q[3], .001); q[4] = Math.max(q[4], .001); q.push((i + t) / (n - 1)); rows.push(q);
  }
  { const e = s[n - 1]; rows.push([e[0], e[1], e[2], e[3], e[4], e[5] ?? 2, 1]); }
  if (cap) { // two extra rings per end make a dome
    const dome = (r0, r1) => { const d = V(r0[0] - r1[0], r0[1] - r1[1], r0[2] - r1[2]).normalize().multiplyScalar(Math.min(r0[3], r0[4]) * cap), o = [];
      for (const [f, k] of seg <= 8 ? [[.75, .66], [1, .02]] : [[.6, .8], [.93, .38], [1, .02]]) o.push([r0[0] + d.x * f, r0[1] + d.y * f, r0[2] + d.z * f, r0[3] * k, r0[4] * k, r0[5], r0[6]]); return o; };
    const A = dome(rows[0], rows[1]).reverse(), B = dome(rows[rows.length - 1], rows[rows.length - 2]); rows.unshift(...A); rows.push(...B);
  }
  const R = rows.length, pos = [], idx = [], rt = [], T = V(0, 0, 0), S = V(...side), F = V(0, 0, 0), X = V(0, 0, 0);
  for (let i = 0; i < R; i++) {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(R - 1, i + 1)], r = rows[i]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    X.copy(S).addScaledVector(T, -S.dot(T)).normalize(); F.crossVectors(X, T).normalize();
    for (let j = 0; j < seg; j++) {
      const an = j / seg * Math.PI * 2, c = Math.cos(an), d = Math.sin(an), p = 2 / r[5]; let x = Math.sign(c) * Math.pow(Math.abs(c), p) * r[3], z = Math.sign(d) * Math.pow(Math.abs(d), p) * r[4];
      if (bump) { const k = 1 + bump(r[6], an); x *= k; z *= k; }
      pos.push(r[0] + X.x * x + F.x * z, r[1] + X.y * x + F.y * z, r[2] + X.z * x + F.z * z); rt.push(r[6]);
      if (i < R - 1) { const q = i * seg + j, w = i * seg + (j + 1) % seg; idx.push(q, q + seg, w, w, q + seg, w + seg); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ringT', new THREE.Float32BufferAttribute(rt, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// round pipe through points, constant radius
export function pipe(pts, r, seg = 6, sub = 2) { return loft(pts.map(p => [...p, r, r]), { seg, sub, side: Math.abs(pts[0][0] - pts[pts.length - 1][0]) > .15 ? [0, 0, 1] : [1, 0, 0], cap: .3 }); }
// box with rounded corners (superellipsoid-like), centred
export function rbox(w, h, d, seg = 3, r = .25) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), P = g.attributes.position, R = Math.min(w, h, d) * r, a = [w / 2 - R, h / 2 - R, d / 2 - R];
  g.deleteAttribute('uv'); const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)], q = [w / 2, h / 2, d / 2].map((H, k) => { // push inner loops of vertices to the corner radius
      const s = p[k] / H; return Math.abs(s) > .99 ? Math.sign(s) * H : s === 0 ? 0 : Math.sign(s) * a[k] * (seg === 2 ? 0 : 1); });
    const c = q.map((v, k) => Math.max(-a[k], Math.min(a[k], v))), n = V(q[0] - c[0], q[1] - c[1], q[2] - c[2]); if (n.lengthSq() < 1e-12) n.set(N.getX(i), N.getY(i), N.getZ(i)); n.normalize();
    P.setXYZ(i, c[0] + n.x * R, c[1] + n.y * R, c[2] + n.z * R); N.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
export const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
