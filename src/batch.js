// Static geometry batcher: everything that never moves goes through here.
// b.add(geometry, material, matrix|null, color|null). Merged per material and per 60 m cell so culling still works.
// finish(parent, { cast, receive, far }): far = metres after which the batch is not drawn (small props only).
// Output is indexed: vertices that repeat inside a face are stored once (lossless, looks identical).
import * as THREE from 'three';
const CELL = 60, WIN = 6;                     // WIN = how many earlier vertices are searched for an exact twin
const _c = new THREE.Color(), _v = new THREE.Vector3(), _nm = new THREE.Matrix3();
const IDENT = new THREE.Matrix4(), UNIT = new THREE.BoxGeometry(1,1,1);
// Attribute values as a tightly packed Float32Array (no copy when it already is one).
function plain(a) {
  if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array) return a.array;
  const s = a.itemSize, out = new Float32Array(a.count*s);
  for (let i=0;i<a.count;i++) for (let k=0;k<s;k++) out[i*s+k] = a.getComponent(i,k);
  return out;
}
export const batches = [];                    // every finished batch mesh; perf.js distance-culls these

export class Batcher {
  constructor(name) { this.name = name; this.bins = new Map(); }
  add(geo, mat, matrix, color) {
    const p = geo.attributes.position, uv = geo.attributes.uv, col = geo.attributes.color;
    let nor = geo.attributes.normal;
    if (!nor) { const t = geo.index ? geo.toNonIndexed() : geo.clone(); t.computeVertexNormals(); return this.add(t, mat, matrix, color); }
    const n = p.count, cs = col ? col.itemSize : 3;
    const pos = new Float32Array(n*3), nrm = new Float32Array(n*3), tex = new Float32Array(n*2), rgb = new Float32Array(n*cs);
    if (matrix) _nm.getNormalMatrix(matrix);
    if (!col) _c.set(color ?? 0xffffff);
    let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity;
    const pa = plain(p), na = plain(nor), ua = uv && plain(uv), ca = col && plain(col);
    const e = (matrix || IDENT).elements, k = _nm.elements; if (!matrix) _nm.identity();
    for (let i=0;i<n;i++) {
      const j = i*3, x = pa[j], y = pa[j+1], z = pa[j+2];
      const wx = pos[j] = e[0]*x + e[4]*y + e[8]*z + e[12]; pos[j+1] = e[1]*x + e[5]*y + e[9]*z + e[13]; const wz = pos[j+2] = e[2]*x + e[6]*y + e[10]*z + e[14];
      if (wx<x0) x0=wx; if (wx>x1) x1=wx; if (wz<z0) z0=wz; if (wz>z1) z1=wz;
      const a = na[j], b = na[j+1], c = na[j+2];
      let nx = k[0]*a + k[3]*b + k[6]*c, ny = k[1]*a + k[4]*b + k[7]*c, nz = k[2]*a + k[5]*b + k[8]*c;
      if (matrix) { const l = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1; nx/=l; ny/=l; nz/=l; }
      nrm[j]=nx; nrm[j+1]=ny; nrm[j+2]=nz;
      if (!ca) { rgb[j]=_c.r; rgb[j+1]=_c.g; rgb[j+2]=_c.b; }
    }
    if (ua) tex.set(ua.length === n*2 ? ua : ua.subarray(0, n*2));
    if (ca) rgb.set(ca.length === n*cs ? ca : ca.subarray(0, n*cs));
    let idx;
    if (geo.index) idx = Uint32Array.from(geo.index.array);
    else idx = weld(n, pos, nrm, tex, rgb, cs);
    const nv = geo.index ? n : idx.unique;
    const key = mat.uuid + '|' + cs + '|' + Math.floor((x0+x1)/2/CELL+.5) + '|' + Math.floor((z0+z1)/2/CELL+.5);
    let bin = this.bins.get(key);
    if (!bin) this.bins.set(key, bin = { mat, cs, nv: 0, ni: 0, list: [] });
    bin.nv += nv; bin.ni += idx.length;
    bin.list.push({ pos, nrm, tex, rgb, idx, nv });
    return this;
  }
  // convenience: axis aligned box, centre (x,y,z), size (w,h,d)
  box(mat, x,y,z, w,h,d, color, ry=0) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z);
    if (!(w > 0 && h > 0 && d > 0)) return this.add(new THREE.BoxGeometry(w,h,d), mat, m, color);
    return this.add(UNIT, mat, m.scale(_v.set(w,h,d)), color);
  }
  finish(parent, { cast=true, receive=true, far=0 }={}) {
    const out = [];
    for (const { mat, cs, nv, ni, list } of this.bins.values()) {
      const pos = new Float32Array(nv*3), nrm = new Float32Array(nv*3), tex = new Float32Array(nv*2), rgb = new Float32Array(nv*cs);
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let v = 0, q = 0;
      for (const g of list) {
        const m = g.nv;                       // welded parts keep their unique vertices at the front
        pos.set(g.pos.subarray(0,m*3), v*3); nrm.set(g.nrm.subarray(0,m*3), v*3); tex.set(g.tex.subarray(0,m*2), v*2); rgb.set(g.rgb.subarray(0,m*cs), v*cs);
        for (let i=0;i<g.idx.length;i++) idx[q++] = g.idx[i] + v;
        v += m;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm,3));
      geo.setAttribute('uv', new THREE.BufferAttribute(tex,2)); geo.setAttribute('color', new THREE.BufferAttribute(rgb,cs));
      geo.setIndex(new THREE.BufferAttribute(idx,1));
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'batch:' + this.name; mat.vertexColors = true;
      mesh.castShadow = cast && !mat.transparent; mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false; mesh.userData.far = far;
      parent.add(mesh); out.push(mesh); batches.push(mesh);
    }
    this.bins.clear(); return out;
  }
}

// Triangle soup -> index. Only exact twins among the last WIN unique vertices are shared: O(n), and lossless.
function weld(n, P, N, T, C, cs) {
  const idx = new Uint32Array(n); let u = 0;
  for (let i=0;i<n;i++) {
    const a = i*3, x = P[a], y = P[a+1], z = P[a+2]; let hit = -1;
    for (let j=u-1, end=Math.max(0,u-WIN); j>=end; j--) {
      const b = j*3;
      if (P[b]!==x || P[b+1]!==y || P[b+2]!==z || N[b]!==N[a] || N[b+1]!==N[a+1] || N[b+2]!==N[a+2] || T[j*2]!==T[i*2] || T[j*2+1]!==T[i*2+1]) continue;
      let same = true; for (let k=0;k<cs;k++) if (C[j*cs+k] !== C[i*cs+k]) { same = false; break; }
      if (same) { hit = j; break; }
    }
    if (hit < 0) {
      hit = u++;
      if (hit !== i) { const b = hit*3; P[b]=x; P[b+1]=y; P[b+2]=z; N[b]=N[a]; N[b+1]=N[a+1]; N[b+2]=N[a+2]; T[hit*2]=T[i*2]; T[hit*2+1]=T[i*2+1]; for (let k=0;k<cs;k++) C[hit*cs+k]=C[i*cs+k]; }
    }
    idx[i] = hit;
  }
  idx.unique = u; return idx;
}
