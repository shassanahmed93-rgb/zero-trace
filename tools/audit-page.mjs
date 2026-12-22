// Runs inside the page (bundled by audit.mjs). Works on world-space triangles of the live scene.
import { BLOCK, OUT, EXT, BARRIER, ALLEY, PLOTS, STOPS, SPAWN, ROAD_X, ROAD_Z, groundY } from '../src/layout.js';
const { THREE, ctx } = ZT, { scene, camera, renderer } = ctx;
const SKIP = /rain\b|sky|cloud|glow|halo|birds?\b|kites?\b|moon|\bsun\b|\bstars?\b|splash|smoke|steam|beam|marker|beacon/i;
const R = .4;                                   // bike radius for the flood fill
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const S = [];                                   // sources: one per mesh
let nT = 0, P, UV, SRC, COMP, COL;              // triangles
let C = [];                                     // components {s, x0..z1, t0, t1, inst}
let ORDER;                                      // triangle indices sorted by component
const nameOf = o => { let q = o; while (q && !q.name) q = q.parent; const m = [].concat(o.material)[0]; return (q?.name || o.type) + '/' + (m.name || m.type.replace('Mesh', '').replace('Material', '') + '#' + m.id); };
const seen = o => { for (let q = o; q; q = q.parent) if (!q.visible && !q.userData.far) return false; return true; };
const plotAt = (x, z) => PLOTS.find(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)?.id;
const where = (x, z) => plotAt(x, z) ? 'plot ' + plotAt(x, z) : onRoad(x, z) ? 'road' : Math.abs(x) < ALLEY.x && Math.abs(z) < BLOCK.z ? 'alley' : 'sidewalk/yard';
const onRoad = (x, z) => groundY(x, z) === 0 && Math.abs(x) < EXT.x && Math.abs(z) < EXT.z;

function snapshot() { const m = new Map(); scene.updateMatrixWorld(); scene.traverse(o => { if (o.isMesh) m.set(o, [o.matrixWorld.elements.slice(), o.isInstancedMesh ? o.instanceMatrix.array.slice() : null]); }); return m; }

export function collect() {
  const a = snapshot(); ZT.run(3); const b = snapshot();
  const M = new THREE.Matrix4(), I = new THREE.Matrix4(), v = new THREE.Vector3(); let cap = 0;
  const list = [];
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position || !seen(o)) return;
    const m = [].concat(o.material)[0], name = nameOf(o);
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const fx = SKIP.test(name) || m.blending === THREE.AdditiveBlending || (m.side === THREE.BackSide && g.boundingSphere.radius > 100) || (!o.frustumCulled && g.boundingSphere.radius > 150);
    const e = a.get(o), f = b.get(o), moved = !e || e[0].some((x, i) => Math.abs(x - f[0][i]) > 1e-4);
    const s = { o, m, name, fx, moved, batch: name.startsWith('batch:'), ground: /ground|road|walk|pave/i.test(name.split('/')[0]), decal: m.transparent && !m.depthWrite, id: S.length };
    S.push(s); if (fx) return;
    const n = (g.index ? g.index.count : g.attributes.position.count) / 3 | 0, k = o.isInstancedMesh ? o.count : 1;
    s.instMoved = i => o.isInstancedMesh && e && e[1].length === f[1].length && [0, 5, 10, 12, 13, 14].some(j => Math.abs(e[1][i * 16 + j] - f[1][i * 16 + j]) > 1e-4);
    list.push([s, n, k]); cap += n * k;
  });
  P = new Float32Array(cap * 9); UV = new Float32Array(cap * 6); SRC = new Uint16Array(cap); COMP = new Int32Array(cap); COL = new Uint32Array(cap);
  for (const [s, n, k] of list) {
    const g = s.o.geometry, pa = g.attributes.position, uv = g.attributes.uv, ca = s.m.vertexColors ? g.attributes.color : null, ix = g.index?.array;
    let local = null;                                                  // connected pieces of a batch
    if (s.batch) {
      const N = pa.count, par = new Int32Array(N).map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, at = new Map();
      for (let i = 0; i < N; i++) { const key = (Math.round(pa.getX(i) * 500) + 65536) * 17179869184 + (Math.round(pa.getY(i) * 500) + 65536) * 131072 + Math.round(pa.getZ(i) * 500) + 65536; const j = at.get(key); if (j === undefined) at.set(key, i); else par[find(i)] = find(j); }
      for (let t = 0; t < n; t++) { const q = j => find(ix ? ix[t * 3 + j] : t * 3 + j), x = q(0); par[q(1)] = x; par[q(2)] = x; }
      const ids = new Map(); local = t => { const f0 = find(ix ? ix[t * 3] : t * 3); let c = ids.get(f0); if (c === undefined) ids.set(f0, c = newComp(s, -1)); return c; };
    }
    for (let i = 0; i < k; i++) {
      M.copy(s.o.matrixWorld); if (s.o.isInstancedMesh) { s.o.getMatrixAt(i, I); M.multiply(I); }
      if (Math.abs(M.determinant()) < 1e-9) continue;                  // instances parked at scale 0
      const one = local ? -1 : newComp(s, s.o.isInstancedMesh ? i : -1);
      if (one >= 0) C[one].moved = s.moved || s.instMoved(i);
      for (let t = 0; t < n; t++) {
        const c = local ? local(t) : one, K = C[c]; let cr = 0, cg = 0, cb = 0;
        for (let j = 0; j < 3; j++) {
          const q = ix ? ix[t * 3 + j] : t * 3 + j; v.fromBufferAttribute(pa, q).applyMatrix4(M);
          P[nT * 9 + j * 3] = v.x; P[nT * 9 + j * 3 + 1] = v.y; P[nT * 9 + j * 3 + 2] = v.z;
          if (uv) { UV[nT * 6 + j * 2] = uv.getX(q); UV[nT * 6 + j * 2 + 1] = uv.getY(q); }
          if (ca) { cr += ca.getX(q); cg += ca.getY(q); cb += ca.getZ(q); }
          if (v.x < K.x0) K.x0 = v.x; if (v.x > K.x1) K.x1 = v.x; if (v.y < K.y0) K.y0 = v.y; if (v.y > K.y1) K.y1 = v.y; if (v.z < K.z0) K.z0 = v.z; if (v.z > K.z1) K.z1 = v.z;
        }
        COL[nT] = ca ? (Math.min(1023, cr * 85) | 0) << 20 | (Math.min(1023, cg * 85) | 0) << 10 | Math.min(1023, cb * 85) | 0 : 0;
        SRC[nT] = s.id; COMP[nT] = c; K.n++; nT++;
      }
    }
  }
  let o = 0; for (const c of C) { c.t0 = c.t1 = o; o += c.n; }
  ORDER = new Uint32Array(nT); for (let t = 0; t < nT; t++) ORDER[C[COMP[t]].t1++] = t;
  return { meshes: S.length, tris: nT, comps: C.length, skipped: S.filter(s => s.fx).map(s => s.name).slice(0, 20), colliders: ctx.colliders.length, dynamic: ctx.dynamicColliders.length };
}
function newComp(s, inst) { C.push({ s, inst, n: 0, moved: s.moved, x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9 }); return C.length - 1; }

// ---------- (a) z-fighting ----------
function clipArea(A, B) {                       // overlap of two 2D triangles, returns [area, cx, cy]
  let poly = A; const s = Math.sign((B[1][0] - B[0][0]) * (B[2][1] - B[0][1]) - (B[1][1] - B[0][1]) * (B[2][0] - B[0][0]));
  for (let e = 0; e < 3 && poly.length; e++) {
    const p = B[e], q = B[(e + 1) % 3], side = w => s * ((q[0] - p[0]) * (w[1] - p[1]) - (q[1] - p[1]) * (w[0] - p[0])), out = [];
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = side(a), db = side(b); if (da >= 0) out.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const u = da / (da - db); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } }
    poly = out;
  }
  let ar = 0, cx = 0, cy = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; ar += a[0] * b[1] - b[0] * a[1]; cx += a[0]; cy += a[1]; }
  return [Math.abs(ar) / 2, cx / poly.length, cy / poly.length];
}
export function zfight() {
  const N = new Float32Array(nT * 4), bins = new Map();
  for (let t = 0; t < nT; t++) {
    const i = t * 9, ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz); if (l < .004) continue;  // under 20 cm2
    if (C[COMP[t]].moved && C[COMP[t]].inst > 0) continue;            // one moving instance of a kind is enough
    nx /= l; ny /= l; nz /= l; if (ny < -.9 && P[i + 1] < .5) continue; // undersides on the ground
    const d = nx * P[i] + ny * P[i + 1] + nz * P[i + 2]; N[t * 4] = nx; N[t * 4 + 1] = ny; N[t * 4 + 2] = nz; N[t * 4 + 3] = d;
    let s = 1; if (S[SRC[t]].m.side === THREE.DoubleSide && (nx < -.001 || (Math.abs(nx) < .001 && (ny < -.001 || (Math.abs(ny) < .001 && nz < 0))))) s = -1; // both faces fight: fold to one side
    const q = Math.round(nx * s * 64 + 64) * 40000 + Math.round(ny * s * 64 + 64) * 200 + Math.round(nz * s * 64 + 64), key = q * 65536 + Math.floor(d * s / .02) + 32768;
    const a = bins.get(key); if (a) a.push(t); else bins.set(key, [t]);
  }
  const found = new Map(), done = new Set(); let harmless = 0;
  const test = (list, list2) => {
    const t0 = list[0], ax = Math.abs(N[t0 * 4]), ay = Math.abs(N[t0 * 4 + 1]), az = Math.abs(N[t0 * 4 + 2]), [U, V] = ay >= ax && ay >= az ? [0, 2] : ax >= az ? [2, 1] : [0, 1], G = 2;
    const cells = new Map(), box = t => { const i = t * 9; return [Math.min(P[i + U], P[i + 3 + U], P[i + 6 + U]), Math.max(P[i + U], P[i + 3 + U], P[i + 6 + U]), Math.min(P[i + V], P[i + 3 + V], P[i + 6 + V]), Math.max(P[i + V], P[i + 3 + V], P[i + 6 + V])]; };
    const each = (b, f) => { for (let i = Math.floor(b[0] / G); i <= Math.floor(b[1] / G); i++) for (let j = Math.floor(b[2] / G); j <= Math.floor(b[3] / G); j++) f((i + 4096) * 8192 + j + 4096); };
    const boxes = new Map();
    for (const t of list) { const b = box(t); boxes.set(t, b); each(b, k => { const a = cells.get(k); if (a) a.push(t); else cells.set(k, [t]); }); }
    const tri = t => { const i = t * 9; return [[P[i + U], P[i + V]], [P[i + 3 + U], P[i + 3 + V]], [P[i + 6 + U], P[i + 6 + V]]]; };
    const pair = (a, b) => {
      if (a === b || (COMP[a] === COMP[b] && C[COMP[a]].s.batch && SRC[a] === SRC[b] && COL[a] === COL[b] && !S[SRC[a]].m.map)) return;
      const A = S[SRC[a]], B = S[SRC[b]], ba = boxes.get(a), bb = boxes.get(b) || box(b);
      if (ba[0] >= bb[1] || bb[0] >= ba[1] || ba[2] >= bb[3] || bb[2] >= ba[3]) return;
      const dot = N[a * 4] * N[b * 4] + N[a * 4 + 1] * N[b * 4 + 1] + N[a * 4 + 2] * N[b * 4 + 2];
      if (Math.abs(dot) < .9999 || (dot < 0 && !(A.m.side === 2 && B.m.side === 2) && !((A.m.side === 2) !== (B.m.side === 2)))) return;
      if ((A.m.polygonOffset || B.m.polygonOffset) && (A.m.polygonOffsetFactor !== B.m.polygonOffsetFactor || A.m.polygonOffsetUnits !== B.m.polygonOffsetUnits || A.m.polygonOffset !== B.m.polygonOffset)) return;
      if ((!A.m.depthWrite && !B.m.depthWrite) || !A.m.depthTest || !B.m.depthTest) return;
      const key = a < b ? a * nT + b : b * nT + a; if (done.has(key)) return; done.add(key);
      const [area, u, v] = clipArea(tri(a), tri(b)); if (!(area > .0015)) return;
      const c = [0, 0, 0], n = N.subarray(a * 4, a * 4 + 4); c[U] = u; c[V] = v; const W = 3 - U - V; c[W] = (n[3] - n[U] * u - n[V] * v) / n[W];
      const m = N.subarray(b * 4, b * 4 + 4), sep = Math.abs(m[0] * c[0] + m[1] * c[1] + m[2] * c[2] - m[3]); if (sep > .02) return;
      if (A.m === B.m && COL[a] === COL[b]) {                         // same paint: only a texture can differ
        if (!A.m.map) { harmless++; return; }
        const w = t => { const i = t * 9, x0 = P[i + U], y0 = P[i + V], x1 = P[i + 3 + U] - x0, y1 = P[i + 3 + V] - y0, x2 = P[i + 6 + U] - x0, y2 = P[i + 6 + V] - y0, D = x1 * y2 - x2 * y1, p = ((u - x0) * y2 - x2 * (v - y0)) / D, q = (x1 * (v - y0) - (u - x0) * y1) / D, k = t * 6; return [UV[k] + (UV[k + 2] - UV[k]) * p + (UV[k + 4] - UV[k]) * q, UV[k + 1] + (UV[k + 3] - UV[k + 1]) * p + (UV[k + 5] - UV[k + 1]) * q]; };
        const p = w(a), q = w(b); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .004) { harmless++; return; }
      }
      const names = [A.name, B.name].sort(), id = names.join(' x ') + '|' + Math.round(c[0] / 3) + '|' + Math.round(c[1] / 3) + '|' + Math.round(c[2] / 3);
      const f = found.get(id); if (f) { f.area += area; f.sep = Math.min(f.sep, sep); if (area > f.big) { f.big = area; f.p = c; f.n = [n[0], n[1], n[2]]; } }
      else found.set(id, { names, ids: [A.id, B.id], area, big: area, sep, p: c, n: [n[0], n[1], n[2]], both: A.m.side === 2 || B.m.side === 2 });
    };
    for (const t of list2) each(box(t), k => { const a = cells.get(k); if (a) for (let i = 0; i < a.length; i++) pair(a[i], t); });
  };
  for (const [key, list] of bins) { if (list.length > 1) test(list, list); const up = bins.get(key + 1); if (up) test(list, up); }
  const out = [...found.values()].sort((a, b) => (a.sep > .004) - (b.sep > .004) || b.area - a.area);
  visible(out.slice(0, 400)); ZF = out;
  return { harmless, total: out.length, list: out.map(f => ({ names: f.names, area: r3(f.area), sepMm: r1(f.sep * 1000), p: f.p.map(r2), n: f.n.map(r2), seen: f.seen || '-', where: where(f.p[0], f.p[2]) })) };
}

// ---------- ID pictures: every mesh in its own flat colour ----------
let ZF = [], idOn = null; const small = new THREE.WebGLRenderTarget(9, 9), big = new THREE.WebGLRenderTarget(1366, 768), idCam = new THREE.PerspectiveCamera(.4, 1, .3, 600);
function idMode(on) {
  if (on === !!idOn) return;
  if (!on) { for (const f of idOn) f(); idOn = null; return; }
  idOn = []; const byObj = new Map(S.map(s => [s.o, s]));
  scene.traverse(o => {
    if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return;
    const s = byObj.get(o), mat = o.material, mask = o.layers.mask, ic = o.instanceColor, vis = o.visible, cs = o.castShadow;
    idOn.push(() => { o.material = mat; o.layers.mask = mask; if (o.isInstancedMesh) o.instanceColor = ic; o.visible = vis; o.castShadow = cs; });
    if (o.userData.far) o.visible = true; o.castShadow = false;
    if (!s || s.fx) { o.layers.mask = 0; return; }
    const m = s.idMat ||= new THREE.MeshBasicMaterial({ side: s.m.side, fog: false, toneMapped: false, polygonOffset: s.m.polygonOffset, polygonOffsetFactor: s.m.polygonOffsetFactor, polygonOffsetUnits: s.m.polygonOffsetUnits, depthWrite: true });
    m.color.setRGB(((s.id + 1) & 255) / 255, ((s.id + 1) >> 8) / 255, 0); o.material = m; if (ic) o.instanceColor = null;
  });
  const bg = scene.background, env = scene.environment, fog = scene.fog; scene.background = null; scene.environment = null; scene.fog = null;
  const col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); renderer.setClearColor(0, 1); const en = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  idOn.push(() => { scene.background = bg; scene.environment = env; scene.fog = fog; renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = en; });
}
function idShot(cam, rt) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); const px = new Uint8Array(rt.width * rt.height * 4); renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px); renderer.setRenderTarget(null); return px; }
const EYES = [];
for (let x = -96; x <= 96; x += 8) for (const z of [-ROAD_Z, ROAD_Z]) EYES.push([x, 1.9, z]);
for (let z = -76; z <= 76; z += 8) for (const x of [-ROAD_X, ROAD_X, 0]) if (x || Math.abs(z) < 40) EYES.push([x, 1.9, z]);
function visible(list) {
  idMode(true); idCam.near = .3; idCam.updateProjectionMatrix();
  for (const f of list) {
    const dot = e => (e[0] - f.p[0]) * f.n[0] + (e[1] - f.p[1]) * f.n[1] + (e[2] - f.p[2]) * f.n[2], d = e => Math.hypot(e[0] - f.p[0], e[1] - f.p[1], e[2] - f.p[2]);
    const eyes = EYES.filter(e => { const a = dot(e), l = d(e); return l > 1.2 && (f.both ? Math.abs(a) : a) > .06 * l; }).sort((a, b) => d(a) - d(b)).filter((e, i) => i < 4 || i === 8 || i === 14).map(e => ['street', e]);
    if (f.n[1] > .3) eyes.push(['above', [f.p[0] + 22, f.p[1] + 60, f.p[2] + 26]]);
    for (const [tag, e] of eyes) {
      idCam.position.set(...e); idCam.up.set(0, 1, .001); idCam.lookAt(...f.p); const px = idShot(idCam, small); let k = 0;
      for (let i = 0; i < 81; i++) { const id = px[i * 4] + px[i * 4 + 1] * 256 - 1; if (id === f.ids[0] || id === f.ids[1]) k++; }
      if (k > 30) { f.seen = tag; break; }
    }
  }
  idMode(false);
}

// ---------- flicker: same view twice, 1 mm apart ----------
export function flicker() {
  const W = 1366, H = 768, gl = renderer.getContext(), views = [], out = [], cam = camera.clone(), keep = renderer.getPixelRatio(); renderer.setPixelRatio(1);
  for (const s of [-1, 1]) for (const u of [-50, -10, 30]) { views.push([[u, 2.2, s * 47], [u + 20, 3.5, s * 52]], [[u, 2.2, s * 47], [u - 20, 3.5, s * 40]]); }
  for (const s of [-1, 1]) for (const u of [-25, 20]) views.push([[s * 67, 2.2, u], [s * 74, 3.5, u + 20]], [[s * 67, 2.2, u], [s * 60, 3.5, u - 20]]);
  views.push([[0, 2, 38], [0, 2, 0]], [[0, 2, -38], [1, 3, 0]], [[-90, 90, 110], [0, 0, 0]], [[90, 80, -100], [0, 0, 0]], [[0, 190, 1], [0, 0, 0]]);
  const A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), shot = to => { renderer.render(scene, camera); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, to); }, ray = new THREE.Raycaster(), right = new THREE.Vector3();
  let aliasing = 0;
  views.forEach(([p, at], vi) => {
    idMode(false); camera.position.set(...p); camera.lookAt(...at); camera.updateMatrixWorld(); shot(A);
    right.setFromMatrixColumn(camera.matrixWorld, 0); camera.position.addScaledVector(right, .001); camera.position.y += .0005; shot(B);
    const tw = Math.ceil(W / 8), th = Math.ceil(H / 8), T = new Uint8Array(tw * th);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 60) T[(y >> 3) * tw + (x >> 3)]++; }
    const hot = []; for (let i = 0; i < T.length; i++) if (T[i] >= 10) { const st = [i], cl = []; T[i] = 0; while (st.length) { const k = st.pop(); cl.push(k); for (const d of [1, -1, tw, -tw, tw + 1, tw - 1, -tw + 1, -tw - 1]) if (T[k + d] >= 6) { T[k + d] = 0; st.push(k + d); } } hot.push(cl); }
    if (!hot.length) return;
    idMode(true); cam.copy(camera); const b = idShot(cam, big); cam.position.addScaledVector(right, -.001); cam.position.y -= .0005; const a = idShot(cam, big);
    hot.sort((x, y) => y.length - x.length);
    for (const cl of hot.slice(0, 12)) {
      const pairs = new Map(); let hit = null;
      for (const k of cl) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const X = (k % tw) * 8 + x, Y = (k / tw | 0) * 8 + y; if (X >= W || Y >= H) continue; const i = (Y * W + X) * 4, p = a[i] + a[i + 1] * 256 - 1, q = b[i] + b[i + 1] * 256 - 1; if (p !== q && p >= 0 && q >= 0) { const key = [p, q].sort((m, n) => m - n).join(); pairs.set(key, (pairs.get(key) || 0) + 1); hit ||= [X, Y]; } }
      const top = [...pairs].sort((m, n) => n[1] - m[1])[0], mid = hit || [(cl[0] % tw) * 8 + 4, (cl[0] / tw | 0) * 8 + 4];
      const c = a[(mid[1] * W + mid[0]) * 4] + a[(mid[1] * W + mid[0]) * 4 + 1] * 256 - 1, objs = (top ? top[0].split(',') : [c]).map(i => S[i]).filter(Boolean);
      ray.setFromCamera(new THREE.Vector2(mid[0] / W * 2 - 1, mid[1] / H * 2 - 1), cam); const h = ray.intersectObjects(objs.map(s => s.o), false)[0];
      // two layers inside one mesh have the same ID colour, so look them up in the geometric test
      const same = h && ZF.some(f => f.names.includes(objs[0]?.name) && Math.hypot(f.p[0] - h.point.x, f.p[1] - h.point.y, f.p[2] - h.point.z) < 1.5 + Math.sqrt(f.area));
      const fighting = (top && top[1] >= 6 * Math.sqrt(cl.length)) || same; if (!fighting) aliasing++;
      out.push({ view: vi, eye: p, pixel: [mid[0], H - mid[1]], tiles: cl.length, kind: fighting ? 'z-fight' : 'shading', names: objs.map(s => s.name), at: h ? h.point.toArray().map(r2) : null });
    }
  });
  idMode(false); renderer.setPixelRatio(keep);
  return { views: views.length, list: out.sort((a, b) => (a.kind > b.kind) - (a.kind < b.kind) || b.tiles - a.tiles), aliasing };
}

// ---------- (b) floating and sunken ----------
const _a = new THREE.Vector3(), _q = new THREE.Vector3(), _tri = new THREE.Triangle(), _ray = new THREE.Ray(), _d = new THREE.Vector3();
function trisIn(c, b, lim) { const out = []; for (let k = c.t0; k < c.t1; k++) { const t = ORDER[k], i = t * 9; if (Math.max(P[i], P[i + 3], P[i + 6]) < b[0] || Math.min(P[i], P[i + 3], P[i + 6]) > b[1] || Math.max(P[i + 1], P[i + 4], P[i + 7]) < b[2] || Math.min(P[i + 1], P[i + 4], P[i + 7]) > b[3] || Math.max(P[i + 2], P[i + 5], P[i + 8]) < b[4] || Math.min(P[i + 2], P[i + 5], P[i + 8]) > b[5]) continue; out.push(t); if (out.length >= lim) break; } return out; }
function touch(A, B, tol) {
  const b = [Math.max(A.x0, B.x0) - tol, Math.min(A.x1, B.x1) + tol, Math.max(A.y0, B.y0) - tol, Math.min(A.y1, B.y1) + tol, Math.max(A.z0, B.z0) - tol, Math.min(A.z1, B.z1) + tol];
  if (b[0] > b[1] || b[2] > b[3] || b[4] > b[5]) return false;
  const ta = trisIn(A, b, 400), tb = trisIn(B, b, 400); if (!ta.length || !tb.length) return false;
  const half = (X, Y) => {
    for (const t of Y) {
      const i = t * 9; _tri.a.fromArray(P, i); _tri.b.fromArray(P, i + 3); _tri.c.fromArray(P, i + 6);
      for (const u of X) { const j = u * 9; for (let k = 0; k < 3; k++) {
        _a.fromArray(P, j + k * 3); if (_a.x > b[0] && _a.x < b[1] && _a.y > b[2] && _a.y < b[3] && _a.z > b[4] && _a.z < b[5] && _tri.closestPointToPoint(_a, _q).distanceToSquared(_a) < tol * tol) return true;
        _d.fromArray(P, j + (k + 1) % 3 * 3).sub(_a); const l = _d.length(); if (l < 1e-5) continue; _ray.origin.copy(_a); _ray.direction.copy(_d).divideScalar(l);
        const h = _ray.intersectTriangle(_tri.a, _tri.b, _tri.c, false, _q); if (h && h.distanceTo(_a) <= l + tol) return true;
      } }
    } return false;
  };
  return half(ta, tb) || half(tb, ta);
}
export function floating() {
  const G = 3, grid = new Map(), cellsOf = (c, f) => { for (let i = Math.floor((c.x0 - .11) / G); i <= Math.floor((c.x1 + .11) / G); i++) for (let j = Math.floor((c.z0 - .11) / G); j <= Math.floor((c.z1 + .11) / G); j++) f((i + 1000) * 2000 + j + 1000); };
  const L = C.filter(c => c.n && !c.s.decal), queue = [], sunken = [];
  for (const c of L) {
    cellsOf(c, k => { const a = grid.get(k); if (a) a.push(c); else grid.set(k, [c]); });
    let gap = 1e9, low = 0;
    if (c.y0 < .6) for (let k = c.t0; k < c.t1; k++) for (let j = 0; j < 3; j++) { const i = ORDER[k] * 9 + j * 3, g = P[i + 1] - groundY(P[i], P[i + 2]); if (g < gap) gap = g; }
    c.gap = c.y0 < .6 ? gap : c.y0 - groundY((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2);
    if (c.s.ground || gap <= .05) { c.ok = true; queue.push(c); }
    const w = Math.max(c.x1 - c.x0, c.z1 - c.z0), h = c.y1 - c.y0;
    if (!c.s.ground && gap < -.05 && w < 6 && h < 3.5 && !plotAt((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)) sunken.push(c);
  }
  const met = new Set();
  while (queue.length) { const c = queue.pop(), near = new Set(); cellsOf(c, k => { for (const d of grid.get(k)) if (!d.ok) near.add(d); }); for (const d of near) if (touch(c, d, .1)) { d.ok = true; queue.push(d); } }
  const group = new Map(), add = (c, kind) => { const key = c.s.name + '|' + kind; const g = group.get(key) || { name: c.s.name, kind, count: 0, moving: !!c.moved, ex: [] }; g.count++; g.ex.push([r1((c.x0 + c.x1) / 2), r1(c.y0), r1((c.z0 + c.z1) / 2), r2(c.gap), `${r1(c.x1 - c.x0)}x${r1(c.y1 - c.y0)}x${r1(c.z1 - c.z0)}`, where((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)]); group.set(key, g); };
  // report only the lowest piece of a floating stack: a piece that touches a lower floating piece is a follow-up
  const F = L.filter(c => !c.ok).sort((a, b) => a.y0 - b.y0); for (const c of F) { if (c.follow) continue; if (!(c.moved && c.gap > 2)) add(c, c.gap < 5 ? 'floating' : 'floating high up'); const st = [c]; c.follow = true; while (st.length) { const e = st.pop(); cellsOf(e, k => { for (const d of grid.get(k)) if (!d.ok && !d.follow && touch(e, d, .1)) { d.follow = true; st.push(d); } }); } }
  for (const c of sunken) add(c, 'sunken');
  const rank = { floating: 0, sunken: 1, 'floating high up': 2 };
  return [...group.values()].map(g => ({ ...g, ex: g.ex.sort((a, b) => Math.abs(b[3]) - Math.abs(a[3])).slice(0, 8) })).sort((a, b) => rank[a.kind] - rank[b.kind] || b.count - a.count);
}

// ---------- (c) and (e) grid checks ----------
const Q = .25, X0 = -112, Z0 = -92, GW = 896, GH = 736, cellX = i => X0 + (i + .5) * Q, cellZ = j => Z0 + (j + .5) * Q;
const inside = (c, x, z, r) => { if (c.r !== undefined) return Math.hypot(x - c.x, z - c.z) < c.r + r; const dx = Math.max(Math.min(c.x0, c.x1) - x, 0, x - Math.max(c.x0, c.x1)), dz = Math.max(Math.min(c.z0, c.z1) - z, 0, z - Math.max(c.z0, c.z1)); return dx * dx + dz * dz < r * r || (dx === 0 && dz === 0); };
const cBox = c => c.r !== undefined ? [c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r] : [Math.min(c.x0, c.x1), Math.max(c.x0, c.x1), Math.min(c.z0, c.z1), Math.max(c.z0, c.z1)];
let OCC, TOP, REACH;
function eachCell(b, pad, f) { for (let i = Math.max(0, Math.floor((b[0] - pad - X0) / Q)); i <= Math.min(GW - 1, Math.floor((b[1] + pad - X0) / Q)); i++) for (let j = Math.max(0, Math.floor((b[2] - pad - Z0) / Q)); j <= Math.min(GH - 1, Math.floor((b[3] + pad - Z0) / Q)); j++) f(i, j, j * GW + i); }
export function flood() {
  const wall = new Uint8Array(GW * GH); REACH = new Uint8Array(GW * GH);
  for (const c of ctx.colliders) eachCell(cBox(c), R, (i, j, k) => { if (inside(c, cellX(i), cellZ(j), R)) wall[k] = 1; });
  const idx = (x, z) => Math.floor((z - Z0) / Q) * GW + Math.floor((x - X0) / Q), st = [idx(SPAWN.x, SPAWN.z)], leaks = []; const spawnBlocked = !!wall[st[0]]; REACH[st[0]] = 1; let n = 0;
  while (st.length) { const k = st.pop(), i = k % GW, j = k / GW | 0; n++; if (i === 0 || j === 0 || i === GW - 1 || j === GH - 1) continue; for (const d of [1, -1, GW, -GW]) if (!wall[k + d] && !REACH[k + d]) { REACH[k + d] = 1; st.push(k + d); } }
  // where does it get past the containers or out of the map? list the gaps on the limit lines
  const line = (cells, name) => { let run = null; for (const [x, z] of [...cells, [NaN, NaN]]) { const on = x === x && REACH[idx(x, z)]; if (on) { run ||= { name, from: [r2(x), r2(z)], n: 0 }; run.to = [r2(x), r2(z)]; run.n++; } else if (run) { leaks.push({ name: run.name, from: run.from, to: run.to, width: r2(run.n * Q) }); run = null; } } };
  const xs = [], zs = []; for (let x = -109.9; x < 110; x += Q) xs.push(x); for (let z = -89.9; z < 90; z += Q) zs.push(z);
  line(zs.map(z => [BARRIER.x + 2.5, z]), 'east limit'); line(zs.map(z => [-BARRIER.x - 2.5, z]), 'west limit'); line(xs.map(x => [x, BARRIER.z + 2.5]), 'south limit'); line(xs.map(x => [x, -BARRIER.z - 2.5]), 'north limit');
  const plots = PLOTS.map(p => { let a = 0; let ex; eachCell([p.x0 + .8, p.x1 - .8, p.z0 + .8, p.z1 - .8], 0, (i, j, k) => { if (REACH[k]) { a++; ex ||= [r1(cellX(i)), r1(cellZ(j))]; } }); return { id: p.id, m2: r1(a * Q * Q), ex }; }).filter(p => p.m2 > 1);
  const yard = { m2: 0, ex: null }; eachCell([-40, 40, -20, 20], 0, (i, j, k) => { const x = cellX(i), z = cellZ(j); if (REACH[k] && Math.abs(x) > ALLEY.x + 1 && !plotAt(x, z)) { yard.m2 += Q * Q; yard.ex ||= [r1(x), r1(z)]; } });
  const stops = Object.entries(STOPS).map(([id, s]) => { let best = 99; eachCell([s.x, s.x, s.z, s.z], 6, (i, j, k) => { if (REACH[k]) best = Math.min(best, Math.hypot(cellX(i) - s.x, cellZ(j) - s.z)); }); return { id, ok: best < .5, nearest: r1(best) }; });
  return { spawnBlocked, reachedM2: Math.round(n * Q * Q), stops, leaks, plots, yard: { m2: r1(yard.m2), ex: yard.ex } };
}
export function roadway() {
  OCC = new Int32Array(GW * GH).fill(-1); TOP = new Float32Array(GW * GH); const lo = .2, hi = 3;
  for (let t = 0; t < nT; t++) {
    const s = S[SRC[t]], c = C[COMP[t]]; if (s.ground || s.decal || c.moved) continue; const i = t * 9, y0 = Math.min(P[i + 1], P[i + 4], P[i + 7]), y1 = Math.max(P[i + 1], P[i + 4], P[i + 7]);
    const g = groundY((P[i] + P[i + 3] + P[i + 6]) / 3, (P[i + 2] + P[i + 5] + P[i + 8]) / 3); if (y1 < g + lo || y0 > hi) continue;
    if (Math.max(P[i], P[i + 3], P[i + 6]) < X0 || Math.min(P[i], P[i + 3], P[i + 6]) > -X0 || Math.max(P[i + 2], P[i + 5], P[i + 8]) < Z0 || Math.min(P[i + 2], P[i + 5], P[i + 8]) > -Z0) continue;
    const e = (a, b) => Math.hypot(P[i + a] - P[i + b], P[i + a + 1] - P[i + b + 1], P[i + a + 2] - P[i + b + 2]), n = Math.min(400, Math.max(1, Math.ceil(Math.max(e(0, 3), e(3, 6), e(6, 0)) / .2)));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, w = 1 - u - v, y = P[i + 1] * w + P[i + 4] * u + P[i + 7] * v; if (y < g + lo || y > hi) continue; const x = P[i] * w + P[i + 3] * u + P[i + 6] * v, z = P[i + 2] * w + P[i + 5] * u + P[i + 8] * v, ix = Math.floor((x - X0) / Q), iz = Math.floor((z - Z0) / Q); if (ix < 0 || iz < 0 || ix >= GW || iz >= GH) continue; const k = iz * GW + ix; if (OCC[k] < 0 || y - g > TOP[k]) { OCC[k] = SRC[t]; TOP[k] = y - g; } }
  }
  const mark = new Uint8Array(GW * GH), through = [];
  for (let k = 0; k < mark.length; k++) if (OCC[k] >= 0 && REACH[k] && !mark[k]) { const st = [k], names = new Map(); mark[k] = 1; let n = 0, sx = 0, sz = 0, top = 0; while (st.length) { const c = st.pop(); n++; sx += cellX(c % GW); sz += cellZ(c / GW | 0); top = Math.max(top, TOP[c]); const nm = S[OCC[c]].name; names.set(nm, (names.get(nm) || 0) + 1); for (const d of [1, -1, GW, -GW, GW + 1, GW - 1, 1 - GW, -1 - GW]) if (OCC[c + d] >= 0 && REACH[c + d] && !mark[c + d]) { mark[c + d] = 1; st.push(c + d); } } if (n > 1) through.push({ p: [r1(sx / n), r1(sz / n)], cells: n, top: r2(top), names: [...names].sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]), where: where(sx / n, sz / n) }); }
  const ghosts = [], blockers = [];
  ctx.colliders.forEach((c, i) => {
    const b = cBox(c), x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2, size = `${r1(b[1] - b[0])}x${r1(b[3] - b[2])}`; let hit = 0, road = 0, all = 0;
    eachCell(b, .15, (p, q, k) => { all++; if (OCC[k] >= 0) hit++; if (onRoad(cellX(p), cellZ(q)) && Math.abs(cellX(p)) < BARRIER.x - 1 && Math.abs(cellZ(q)) < BARRIER.z - 1) road++; });
    if (!hit && road) ghosts.push({ i, p: [r1(x), r1(z)], size, name: c.name || c.tag || '' });
    for (const [id, s] of Object.entries(STOPS)) { const dx = Math.max(b[0] - s.x, 0, s.x - b[1]), dz = Math.max(b[2] - s.z, 0, s.z - b[3]), d = c.r !== undefined ? Math.hypot(x - s.x, z - s.z) - c.r : Math.hypot(dx, dz); if (d < 6 && !(id === 'hideout' && Math.abs(dx) >= ALLEY.x - .6)) blockers.push({ stop: id, dist: r1(d), p: [r1(x), r1(z)], size }); }
    if (inside(c, SPAWN.x, SPAWN.z, 2.5)) blockers.push({ stop: 'SPAWN', dist: 0, p: [r1(x), r1(z)], size });
  });
  return { through: through.sort((a, b) => (b.where === 'road') - (a.where === 'road') || b.top - a.top), ghosts, blockers };
}

// ---------- (d) vehicles through each other ----------
export function vehicles(seconds) {
  const D = ctx.dynamicColliders, out = new Map(), near = (a, b) => { if (a.r !== undefined && b.r !== undefined) return a.r + b.r - Math.hypot(a.x - b.x, a.z - b.z); if (a.r !== undefined) return near(b, a); if (b.r !== undefined) { const B = cBox(a), dx = Math.max(B[0] - b.x, 0, b.x - B[1]), dz = Math.max(B[2] - b.z, 0, b.z - B[3]); return b.r - Math.hypot(dx, dz); } const A = cBox(a), B = cBox(b); return Math.min(A[1] - B[0], B[1] - A[0], A[3] - B[2], B[3] - A[2]); };
  const vehicle = c => { const b = cBox(c), w = Math.max(b[1] - b[0], b[3] - b[2]); return w > .9 && w < 14; }, stat = ctx.colliders.filter(vehicle);
  const note = (key, a, b, d, t) => { const e = out.get(key); const A = cBox(a); if (e) { if (d > e.depth) { e.depth = d; e.at = [r1((A[0] + A[1]) / 2), r1((A[2] + A[3]) / 2)]; e.t = t; } e.time += .1; } else out.set(key, { pair: key, depth: d, t, time: .1, at: [r1((A[0] + A[1]) / 2), r1((A[2] + A[3]) / 2)] }); };
  let far = 0;
  for (let t = 0; t < seconds; t += .1) {
    ZT.run(.1, 1 / 30);
    for (let i = 0; i < D.length; i++) { const a = D[i]; if (!vehicle(a)) continue; const c = cBox(a); if (!isFinite(c[0])) far++; for (let j = i + 1; j < D.length; j++) if (vehicle(D[j])) { const d = near(a, D[j]); if (d > .15) note(`moving ${i} x moving ${j}`, a, D[j], d, r1(t)); } for (let j = 0; j < stat.length; j++) { const d = near(a, stat[j]); if (d > .15) note(`moving ${i} x static ${JSON.stringify(cBox(stat[j]).map(r1))}`, a, stat[j], d, r1(t)); } }
  }
  const parked = []; for (let i = 0; i < stat.length; i++) for (let j = i + 1; j < stat.length; j++) { const d = near(stat[i], stat[j]), b = cBox(stat[i]), x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2; if (d > .15 && !plotAt(x, z)) parked.push({ at: [r1(x), r1(z)], depth: r2(d), a: cBox(stat[i]).map(r1), b: cBox(stat[j]).map(r1) }); }
  return { moving: D.filter(vehicle).length, statics: stat.length, nan: far, overlaps: [...out.values()].map(e => ({ ...e, depth: r2(e.depth), time: r1(e.time) })).sort((a, b) => b.depth - a.depth), parked };
}

// ---------- planted mistakes, to prove that the finder works ----------
export function plant() {
  const add = (n, w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, y, z); m.name = 'PLANT ' + n; scene.add(m); return m; };
  add('zfight a', 4, 3, 4, -30, 1.5, 47, 0xff2222); add('zfight b', 4, 3, 4, -28, 1.6, 47.0005, 0x22ff22);
  add('floating', 1, 1, 1, -20, 1.2, 38, 0xffffff); add('sunken', 1, 1, 1, -15, .2, 38, 0xffffff); add('no collider', 1, 2, 1, 20, 1, 47, 0xffffff);
  ctx.colliders.push({ x0: 35, x1: 36, z0: 46, z1: 47 }, { x: -6, z: 47, r: .5 }); ctx.dynamicColliders.push({ x0: -30, x1: -26, z0: -48, z1: -46 }, { x0: -27, x1: -23, z0: -48, z1: -46 });
}
