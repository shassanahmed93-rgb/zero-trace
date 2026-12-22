// Raw triangle emitter + "Face" helper: u = metres to the right as seen from outside, y up, o = metres out from the wall.
import * as THREE from 'three';
import { FLAT } from './atlas.js';
const cache = new Map(), tmp = new THREE.Color();
export function C(hex, k = 1) { const key = hex + '|' + k; let c = cache.get(key); if (!c) { tmp.set(hex); c = [tmp.r * k, tmp.g * k, tmp.b * k]; cache.set(key, c); } return c; }
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Axis-aligned faces that land on an earlier face with the same facing are lifted 6 mm per layer: no z-fighting.
const planes = new Map(), GAP = .006;
function lift(P, N) {
  const ax = Math.abs(N[0]) > .9999 ? 0 : Math.abs(N[1]) > .9999 ? 1 : Math.abs(N[2]) > .9999 ? 2 : -1; if (ax < 0) return 0;
  const i = (ax + 1) % 3, j = (ax + 2) % 3, a = v => v.reduce((x, y) => Math.min(x, y)), b = v => v.reduce((x, y) => Math.max(x, y));
  const I = P.map(q => q[i]), J = P.map(q => q[j]), i0 = a(I), i1 = b(I), j0 = a(J), j1 = b(J), sg = N[ax] > 0 ? 1 : -1; let up = 0;
  for (let k = 0; k < 6; k++) {
    const o = P[0][ax] + sg * up, key = Math.round(o / .005); let hit = false;
    for (let d = -1; d <= 1 && !hit; d++) for (const r of planes.get(ax + '|' + sg + '|' + (key + d)) || []) if (Math.abs(r[4] - o) < GAP * .8 && Math.min(i1, r[1]) - Math.max(i0, r[0]) > .012 && Math.min(j1, r[3]) - Math.max(j0, r[2]) > .012) { hit = true; break; }
    if (!hit) break; up += GAP;
  }
  const o = P[0][ax] + sg * up, key = ax + '|' + sg + '|' + Math.round(o / .005); let l = planes.get(key); if (!l) planes.set(key, l = []); l.push([i0, i1, j0, j1, o]);
  return up;
}
export const forgetPlanes = () => planes.clear();

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  get tris() { return this.p.length / 9; }
  v(P, N, u, v, c) { this.p.push(P[0], P[1], P[2]); this.n.push(N[0], N[1], N[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); }
  // corners counter-clockwise from outside: bottom-left, bottom-right, top-right, top-left
  quad(a, b, c, d, col, uv = FLAT, colB = col) {
    const x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; const N = [nx / l, ny / l, nz / l];
    const up = lift([a, b, c, d], N); if (up) [a, b, c, d] = [a, b, c, d].map(q => [q[0] + N[0] * up, q[1] + N[1] * up, q[2] + N[2] * up]);
    const [u0, v0, u1, v1] = uv;
    this.v(a, N, u0, v1, colB); this.v(b, N, u1, v1, colB); this.v(c, N, u1, v0, col);
    this.v(a, N, u0, v1, colB); this.v(c, N, u1, v0, col); this.v(d, N, u0, v0, col);
  }
  // full box; faces: string of sides to skip (e.g. 'b' bottom)
  box(x0, x1, y0, y1, z0, z1, col, uv = FLAT, skip = 'b', uvTop = FLAT) {
    const q = (s, ...a) => skip.includes(s) || this.quad(...a);
    q('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, uv); q('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, uv);
    q('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, uv); q('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, uv);
    q('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, uvTop); q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, FLAT);
  }
  // surface of revolution, profile [[r,y],...] bottom to top, smooth
  lathe(x, z, prof, seg, col, a0 = 0, a1 = Math.PI * 2, uv = null) {
    const nr = prof.map((q, i) => { const A = prof[Math.max(0, i - 1)], B = prof[Math.min(prof.length - 1, i + 1)], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let j = 0; j < seg; j++) {
      const t0 = a0 + (a1 - a0) * j / seg, t1 = a0 + (a1 - a0) * (j + 1) / seg, s0 = Math.sin(t0), c0 = Math.cos(t0), s1 = Math.sin(t1), c1 = Math.cos(t1);
      for (let i = 0; i < prof.length - 1; i++) {
        const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], n0 = nr[i], n1 = nr[i + 1];
        const V = (r, y, s, c, n, U, W) => this.v([x + s * r, y, z + c * r], [s * n[0], n[1], c * n[0]], uv ? uv[0] + (uv[2] - uv[0]) * U : FLAT[0], uv ? uv[3] + (uv[1] - uv[3]) * W : FLAT[1], col);
        const w0 = i / (prof.length - 1), w1 = (i + 1) / (prof.length - 1), u0 = j / seg, u1 = (j + 1) / seg;
        if (r0 > 1e-4) { V(r0, y0, s0, c0, n0, u0, w0); V(r0, y0, s1, c1, n0, u1, w0); V(r1, y1, s1, c1, n1, u1, w1); }
        if (r1 > 1e-4) { V(r0, y0, s0, c0, n0, u0, w0); V(r1, y1, s1, c1, n1, u1, w1); V(r1, y1, s0, c0, n1, u0, w1); }
      }
    }
  }
  rod(a, b, r, col) { // thin 3-sided strut between two points
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); d.forEach((_, i) => d[i] /= l);
    const h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]], m = Math.hypot(...x); x.forEach((_, i) => x[i] /= m);
    const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
    const P = (o, k) => { const s = Math.sin(k * 2.0944) * r, c = Math.cos(k * 2.0944) * r; return [o[0] + x[0] * c + y[0] * s, o[1] + x[1] * c + y[1] * s, o[2] + x[2] * c + y[2] * s]; };
    for (let k = 0; k < 3; k++) this.quad(P(a, k), P(a, k + 1), P(b, k + 1), P(b, k), col);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
    A('position', this.p, 3); A('normal', this.n, 3); A('uv', this.u, 2); A('color', this.c, 3); return g;
  }
}

export class Face {
  constructor(rect, dir) {
    const { x0, x1, z0, z1 } = rect; this.dir = dir;
    const T = { '+z': [x0, z1, 0, 1, x1 - x0], '-z': [x1, z0, 0, -1, x1 - x0], '+x': [x1, z1, 1, 0, z1 - z0], '-x': [x0, z0, -1, 0, z1 - z0] }[dir];
    [this.x, this.z, this.nx, this.nz, this.w] = T; this.rx = this.nz; this.rz = -this.nx;
  }
  at(u, y, o = 0) { return [this.x + this.rx * u + this.nx * o, y, this.z + this.rz * u + this.nz * o]; }
  quad(g, u0, u1, y0, y1, o, col, uv, colB) { g.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), col, uv, colB); }
  // box standing proud of the wall between o0 (wall side) and o1 (street side); back face omitted
  box(g, u0, u1, y0, y1, o0, o1, col, uv = FLAT, { side = FLAT, back = false, top = true, bottom = true } = {}) {
    const P = (u, y, o) => this.at(u, y, o);
    g.quad(P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1), col, uv);
    g.quad(P(u0, y0, o0), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o0), col, side); g.quad(P(u1, y0, o1), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), col, side);
    if (top) g.quad(P(u0, y1, o1), P(u1, y1, o1), P(u1, y1, o0), P(u0, y1, o0), col);
    if (bottom) g.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1), col);
    if (back) g.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), col, uv);
  }
  // grid of cells roughly cw x ch metres, pick(i,j) -> uv | [uv,col] | null
  grid(g, u0, u1, y0, y1, o, nu, nv, col, pick) {
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const uv = pick(i, j); if (!uv) continue; const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, c = y0 + (y1 - y0) * j / nv, d = y0 + (y1 - y0) * (j + 1) / nv;
      this.quad(g, a, b, c, d, o, col, uv);
    }
  }
}
export const flip = uv => [uv[2], uv[1], uv[0], uv[3]];
