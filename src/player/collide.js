// Collision grid: static colliders are inserted once into 8 m cells (rebuilt only if the list grows).
const CELL = 8, PAD = 1, OFF = 64;               // cells cover +-512 m
export class ColliderGrid {
  constructor(list) { this.list = list; this.n = -1; this.cells = new Map(); this.big = []; }
  sync() {
    if (this.n === this.list.length) return;
    this.n = this.list.length; this.cells.clear(); this.big.length = 0;
    for (const c of this.list) {
      const circ = c.r !== undefined;
      const x0 = circ ? c.x - c.r : Math.min(c.x0, c.x1), x1 = circ ? c.x + c.r : Math.max(c.x0, c.x1);
      const z0 = circ ? c.z - c.r : Math.min(c.z0, c.z1), z1 = circ ? c.z + c.r : Math.max(c.z0, c.z1);
      if (!(isFinite(x0) && isFinite(x1) && isFinite(z0) && isFinite(z1))) continue;
      if (!circ && Math.max(x1 - x0, z1 - z0) > 5.5 && !(c.h < 2.2)) this.big.push(c);   // things that can hide the camera
      for (let i = Math.floor((x0 - PAD) / CELL); i <= Math.floor((x1 + PAD) / CELL); i++)
        for (let j = Math.floor((z0 - PAD) / CELL); j <= Math.floor((z1 + PAD) / CELL); j++) {
          const k = (i + OFF) * 256 + j + OFF; let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(c);
        }
    }
  }
  at(x, z) { return this.cells.get((Math.floor(x / CELL) + OFF) * 256 + Math.floor(z / CELL) + OFF); }
}
// Circle (x,z,r) against one collider. Writes the push-out into out {nx,nz,d}; returns true when touching.
export function hit(c, x, z, r, out) {
  if (c.r !== undefined) {
    const dx = x - c.x, dz = z - c.z, R = r + c.r, d2 = dx * dx + dz * dz;
    if (d2 >= R * R) return false;
    const d = Math.sqrt(d2);
    if (d < 1e-5) { out.nx = 1; out.nz = 0; out.d = R; } else { out.nx = dx / d; out.nz = dz / d; out.d = R - d; }
    return true;
  }
  const x0 = c.x0 < c.x1 ? c.x0 : c.x1, x1 = c.x0 < c.x1 ? c.x1 : c.x0, z0 = c.z0 < c.z1 ? c.z0 : c.z1, z1 = c.z0 < c.z1 ? c.z1 : c.z0;
  if (x <= x0 - r || x >= x1 + r || z <= z0 - r || z >= z1 + r) return false;
  const px = x < x0 ? x0 : x > x1 ? x1 : x, pz = z < z0 ? z0 : z > z1 ? z1 : z;
  const dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
  if (d2 > 1e-10) { if (d2 >= r * r) return false; const d = Math.sqrt(d2); out.nx = dx / d; out.nz = dz / d; out.d = r - d; return true; }
  // centre is inside: leave by the nearest face
  const a = x - x0, b = x1 - x, e = z - z0, f = z1 - z, m = Math.min(a, b, e, f);
  out.nx = m === a ? -1 : m === b ? 1 : 0; out.nz = out.nx ? 0 : m === e ? -1 : 1; out.d = m + r;
  return true;
}
// Distance along the ray (ox,oz)+(dx,dz)*s, s in 0..len, to the first box grown by pad. Returns len when clear.
export function rayBoxes(list, ox, oz, dx, dz, len, pad) {
  let best = len;
  for (let i = 0; i < list.length; i++) {
    const c = list[i]; if (c.r !== undefined) continue;
    const x0 = Math.min(c.x0, c.x1) - pad, x1 = Math.max(c.x0, c.x1) + pad, z0 = Math.min(c.z0, c.z1) - pad, z1 = Math.max(c.z0, c.z1) + pad;
    let t0 = 0, t1 = best;
    if (Math.abs(dx) < 1e-6) { if (ox < x0 || ox > x1) continue; }
    else { let a = (x0 - ox) / dx, b = (x1 - ox) / dx; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-6) { if (oz < z0 || oz > z1) continue; }
    else { let a = (z0 - oz) / dz, b = (z1 - oz) / dz; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (t0 < best) best = t0;
  }
  return best;
}
