// Parked vehicles: one instanced mesh per type and detail level. Those within NEAR metres of the camera get the full model.
import * as THREE from 'three';
import { parkedGeometry } from './vehicles.js';
const NEAR = 30;
export function buildFleet(ctx, M, list) {
  const sets = {}, c = new THREE.Color();
  for (const v of list) (sets[v.type] ||= { L: [], m: [] }).L.push(v);
  for (const t in sets) { const s = sets[t]; for (const lite of [false, true]) { const m = new THREE.InstancedMesh(parkedGeometry(t, lite), M.surfInst, s.L.length); m.setColorAt(0, c); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = 'street:parked-' + t + (lite ? '-far' : ''); ctx.scene.add(m); s.m.push(m); }
    for (const v of s.L) { v.x = v.m.elements[12]; v.z = v.m.elements[14]; v.near = null; v.c = new THREE.Color(v.color); } }
  let wait = 0, lx = 1e9, lz = 0;
  const sort = () => { const p = ctx.camera.position; lx = p.x; lz = p.z;
    for (const t in sets) { const s = sets[t]; let dirty = false;
      for (const v of s.L) { const dx = v.x - p.x, dz = v.z - p.z, r = v.near ? NEAR + 3 : NEAR, n = dx*dx + dz*dz + p.y*p.y < r*r; if (n !== v.near) { v.near = n; dirty = true; } }
      if (!dirty) continue; s.m[0].count = s.m[1].count = 0;
      for (const v of s.L) { const m = s.m[v.near ? 0 : 1], i = m.count++; m.setMatrixAt(i, v.m); m.setColorAt(i, v.c); }
      for (const m of s.m) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } } };
  sort();
  return { update(dt) { const p = ctx.camera.position; if ((wait -= dt) > 0 && Math.abs(p.x - lx) + Math.abs(p.z - lz) < 4) return; wait = .15; sort(); } };
}
