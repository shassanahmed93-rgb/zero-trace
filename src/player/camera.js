// Chase camera. Yaw and distance springs live in the fixed-step sim, so here everything is rigid to the drawn bike: no jitter.
import * as THREE from 'three';
import { rayBoxes } from './collide.js';
import { clamp } from './physics.js';
const look = new THREE.Vector3();
const nz = (t, a) => Math.sin(t * 7.3 + a) * .5 + Math.sin(t * 12.1 + a * 2.3) * .32 + Math.sin(t * 19.7 + a * 4.1) * .18;
export class ChaseCam {
  constructor(ctx, sim) { this.ctx = ctx; this.sim = sim; this.soft = 9; this.fov = 62; this.enabled = true; this.dyn = []; this.y = null; }
  snap() { this.soft = 9; this.fov = 62; this.y = null; }
  update(dt, t, r) {                                      // r = interpolated state
    if (!this.enabled) return;
    const cam = this.ctx.camera, sp = clamp(r.v, 0, 31), a = r.camH, bx = -Math.sin(a), bz = -Math.cos(a);
    const want = 3.75 + r.camD;
    // pull in when a building is between the bike and the camera: hard limit plus a smoothed early warning
    const dyn = this.dyn, D = this.ctx.dynamicColliders; dyn.length = 0; for (let i = 0; i < D.length; i++) { const c = D[i]; if (c.r === undefined && Math.max(c.x1 - c.x0, c.z1 - c.z0) > 6.5) dyn.push(c); }
    const big = this.sim.grid.big; let hard = rayBoxes(big, r.x, r.z, bx, bz, want, .38), warn = rayBoxes(big, r.x, r.z, bx, bz, want, .8);
    if (dyn.length) { hard = Math.min(hard, rayBoxes(dyn, r.x, r.z, bx, bz, want, .3)); warn = Math.min(warn, hard); }
    if (warn < .5) warn = hard;                           // riding right beside a wall must not zoom in
    const goal = Math.min(hard, Math.max(warn, .9)); this.soft += (goal - this.soft) * (1 - Math.exp(-dt * (goal < this.soft ? 14 : 2.6))); if (this.soft > want) this.soft = want;
    const d = Math.max(.35, Math.min(this.soft, hard)), near = 1 - clamp((d - 1) / 2.6, 0, 1);
    if (this.y === null) this.y = r.y; this.y += (r.y - this.y) * (1 - Math.exp(-dt * 9));   // curbs do not kick the camera
    let px = r.x + bx * d, pz = r.z + bz * d, py = this.y + 2.02 + near * .75 + sp * .006;
    const rx = -Math.cos(a), rz = Math.sin(a), side = -r.look * 1.1 * (1 - near); // look > 0 = turning left
    const ahead = 2.4 + sp * .12, la = a + r.look; look.set(r.x + Math.sin(la) * ahead, this.y + 1.18 - near * .25, r.z + Math.cos(la) * ahead);
    const reduce = this.ctx.state.reduceMotion ? 0 : 1, k = clamp((sp - 16) / 14, 0, 1), sh = (k * k * .035 + r.trauma * r.trauma * .22) * reduce;
    px += rx * side * .25 + rx * nz(t, 1) * sh; pz += rz * side * .25 + rz * nz(t, 1) * sh; py += nz(t, 5) * sh;
    cam.position.set(px, py, pz); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(clamp(r.lean, -.8, .8) * .07 + nz(t, 9) * sh * .35);
    const f = 60 + clamp(sp / 23, 0, 1) ** 1.6 * 13 + r.ghost * 9; this.fov += (f - this.fov) * (1 - Math.exp(-dt * 6));
    if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
