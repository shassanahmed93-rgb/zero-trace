// Small modelling kit: collects primitives into one geometry with colour + (roughness,k) in uv. See materials.js.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { region } from './atlas.js';
export const PAINT = 'paint';                      // colour placeholder, replaced by recolor()
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = new THREE.Color(), UP = V(0, 1, 0);
export const mat4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
function put(ca, ua, i, c, r, k) {
  if (c === PAINT) { ca[i*3] = -1; ca[i*3+1] = 1; ca[i*3+2] = 1; } else { col.set(c); ca[i*3] = col.r; ca[i*3+1] = col.g; ca[i*3+2] = col.b; }
  ua[i*2] = r; ua[i*2+1] = k;
}
export class Kit {
  constructor() { this.parts = []; }
  // f(triIndex) may return [c,r,k] per triangle
  add(geo, m, c = 0xffffff, r = .7, k = 0, f = null) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const n = g.attributes.position.count, ca = new Float32Array(n*3), ua = new Float32Array(n*2);
    for (let i = 0; i < n; i++) { const p = f ? f((i/3)|0) : null; p ? put(ca, ua, i, p[0], p[1], p[2] || 0) : put(ca, ua, i, c, r, k); }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.setAttribute('uv', new THREE.BufferAttribute(ua, 2));
    this.parts.push(g); return this;
  }
  box(x, y, z, w, h, d, c, r, k, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), mat4(x, y, z, ry, rx, rz), c, r, k); }
  cbox(x, y, z, w, h, d, c, r, k, ry = 0, rx = 0, rz = 0, b = .03) { return this.add(Math.min(w, h, d) < .075 ? new THREE.BoxGeometry(w, h, d) : chamferBox(w, h, d, b), mat4(x, y, z, ry, rx, rz), c, r, k); }
  cyl(x, y, z, r0, r1, h, c, r, k, seg = 8, ry = 0, rx = 0, rz = 0, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), mat4(x, y, z, ry, rx, rz), c, r, k); }
  ball(x, y, z, sx, sy, sz, c, r, k, a = 7, b = 5, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.SphereGeometry(1, a, b), mat4(x, y, z, ry, rx, rz, sx, sy, sz), c, r, k); }
  rod(a, b, rad, c, r, k, seg = 4, rad2 = rad) {   // straight bar between two points
    const p = V(...a), q = V(...b), d = q.clone().sub(p), L = d.length();
    const m = new THREE.Matrix4().compose(p.add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(rad2, rad, L, seg, 1, rad < .05), m, c, r, k);
  }
  pipe(pts, rad, c, r, k, seg = 5, n = Math.ceil(pts.length * 1.8)) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, rad, seg, false), null, c, r, k);
  }
  loft(rings, paint, o = {}) { return this.add(...loftGeo(rings, paint, o)); }
  merge(kit, m) { for (const g of kit.parts) { const q = g.clone(); if (m) q.applyMatrix4(m); this.parts.push(q); } return this; }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = [g]; return g; }
}
// Same calls, far fewer triangles: small parts vanish or become boxes. Used for the far version of a vehicle.
export class LiteKit extends Kit {
  box(x, y, z, w, h, d, ...a) { return Math.max(w*h, h*d, w*d) < .012 ? this : super.box(x, y, z, w, h, d, ...a); }
  cbox(x, y, z, w, h, d, c, r, k, ry, rx, rz) { return this.box(x, y, z, w, h, d, c, r, k, ry, rx, rz); }
  ball(x, y, z, sx, sy, sz, c, r, k) { return this.box(x, y, z, sx*1.6, sy*1.6, sz*1.6, c, r, k); }
  cyl(x, y, z, r0, r1, h, c, r, k, seg, ry, rx, rz) { return super.cyl(x, y, z, r0, r1, h, c, r, k, 5, ry, rx, rz, true); }
  rod(a, b, rad, c, r, k) { return rad < .015 ? this : super.rod(a, b, rad, c, r, k, 3); }
  pipe(p, rad, c, r, k) { return rad < .015 ? this : super.pipe(p, rad, c, r, k, 3, 4); }
}
// rings: arrays of [x,y,z], equal length, closed loops. paint(i,j) -> [c,r,k] or null (skip face).
export function loftGeo(rings, paint, { closed = true, cap0 = null, cap1 = null, crease = .7 } = {}) {
  const pos = [], tags = [], n = rings[0].length, N = closed ? n : n - 1;
  const area = (a, b, c) => { const e = V(...b).sub(V(...a)), f = V(...c).sub(V(...a)); return e.cross(f).lengthSq() > 1e-12; };
  const tri = (a, b, c, t) => { if (area(a, b, c)) { pos.push(...a, ...b, ...c); tags.push(t); } };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) {
    const t = paint(i, j); if (!t) continue; const a = rings[i], b = rings[i+1], q = (j + 1) % n;
    tri(a[j], a[q], b[q], t); tri(a[j], b[q], b[j], t);
  }
  const cap = (r, t, flip) => { const c = [0, 0, 0]; r.forEach(p => { for (let i = 0; i < 3; i++) c[i] += p[i] / n; });
    for (let j = 0; j < n; j++) { const q = (j + 1) % n; flip ? tri(c, r[q], r[j], t) : tri(c, r[j], r[q], t); } };
  if (cap0) cap(rings[0], cap0, true); if (cap1) cap(rings[rings.length-1], cap1, false);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // orientation check: flip when the loft winds inward
  let vol = 0; for (let i = 0; i < pos.length; i += 9) vol += V(pos[i], pos[i+1], pos[i+2]).dot(V(pos[i+3], pos[i+4], pos[i+5]).cross(V(pos[i+6], pos[i+7], pos[i+8])));
  if (vol < 0) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i+3+k]; p[i+3+k] = p[i+6+k]; p[i+6+k] = t; } }
  g = toCreasedNormals(g, crease);
  return [g, null, 0, 0, 0, i => tags[i]];
}
const _cb = new Map();
export function chamferBox(w, h, d, b = .03) {
  const key = [w, h, d, b].join(); if (_cb.has(key)) return _cb.get(key);
  b = Math.min(b, w*.45, h*.45, d*.45);
  const ring = (z, s) => { const x = w/2 - s, y = h/2 - s, e = b * .6; return [[x-e,-y,z],[x,-y+e,z],[x,y-e,z],[x-e,y,z],[-x+e,y,z],[-x,y-e,z],[-x,-y+e,z],[-x+e,-y,z]]; };
  const g = loftGeo([ring(-d/2, b*.7), ring(-d/2+b, 0), ring(d/2-b, 0), ring(d/2, b*.7)], () => [0, 0, 0], { cap0: [0,0,0], cap1: [0,0,0], crease: .95 })[0];
  _cb.set(key, g); return g;
}
export function recolor(geo, color) {
  const g = geo.clone(), a = g.attributes.color.array; col.set(color);
  for (let i = 0; i < a.length; i += 3) if (a[i] < 0) { a[i] = col.r; a[i+1] = col.g; a[i+2] = col.b; }
  return g;
}
// flat textured quad facing +z, centred. glow>0 = self lit
export function panel(name, w, h, m, glow = 0, tint = 0xffffff) {
  const [u0, v0, u1, v1] = region(name), g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  return artColor(m ? g.applyMatrix4(m) : g, glow, tint);
}
export function artColor(g, glow = 0, tint = 0xffffff) {
  const n = g.attributes.position.count, a = new Float32Array(n*3); col.set(tint);
  for (let i = 0; i < n; i++) { a[i*3] = glow ? 1 + glow : col.r; a[i*3+1] = glow ? 1 : col.g; a[i*3+2] = glow ? 1 : col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const mergeArt = list => list.length ? mergeGeometries(list) : null;
