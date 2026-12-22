// Bike physics. No three.js in here, so it can be tested in plain node.
// Fixed 120 Hz steps. Positive steer / yaw / lean = LEFT (heading grows to the left).
import { groundY, BARRIER } from '../layout.js';
import { ColliderGrid, hit } from './collide.js';
export const H = 1 / 120;
export const T = {
  vmax: 23.4, accel: 9.5, ghostMax: 31.5, ghostAccel: 26, brake: 15, revMax: 3.6, revAccel: 5,
  rMin: 2.7, latAcc: 17, latGhost: 20,           // turning radius = rMin + v^2/latAcc
  grip: 9, gripSkid: 3.2, r: 0.42, axle: 0.56,
  ghostTime: 4, ghostCharge: 9,
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export { clamp, wrap };
export class BikeSim {
  constructor(ctx) {
    this.ctx = ctx; this.grid = new ColliderGrid(ctx.colliders); this.acc = 0; this.alpha = 0;
    this.out = { nx: 0, nz: 0, d: 0 }; this.dynP = new Float64Array(512); this.dynV = new Float64Array(512); this.dynN = 0;
    this.S = {}; this.P = {};                      // current and previous state, interpolated for drawing
    this.onCrash = null; this.crashCool = 0; this.reset(0, 0, 0);
  }
  reset(x, z, h) {
    const y = groundY(x, z);
    Object.assign(this.S, { x, z, h, vx: 0, vz: 0, v: 0, lat: 0, steer: 0, yaw: 0, lean: 0, leanV: 0, pitch: 0, pitchV: 0,
      y, yV: 0, yf: y, yr: y, slope: 0, slopeV: 0, roll: 0, foot: 1, skid: 0, thr: 0, brk: 0, acc: 0, bar: 0, ghost: 0, camH: h, camHV: 0, camD: 0, look: 0, trauma: 0 });
    Object.assign(this.P, this.S); this.acc = 0; this.alpha = 0; this.revWait = 0;
    this.gActive = false; this.gCharge = 1; this.contact = false; this.jam = this.unjam = this.jamN = this.cSide = 0; this.unjamDir = this.jamDir = 1; this.jamT = 9;
  }
  startGhost() { if (this.gActive || this.gCharge < 1) return false; this.gActive = true; return true; }
  // inp: {up,down,left,right} booleans, ride: false = coast to a stop
  advance(dt, inp, ride) {
    this.grid.sync();
    if (!(dt > 0)) return 0;
    const D = this.ctx.dynamicColliders, n = Math.min(D.length, 256);
    for (let i = 0; i < n; i++) {                    // velocity of moving things, from how far they moved this frame
      const c = D[i], cx = c.r !== undefined ? c.x : (c.x0 + c.x1) / 2, cz = c.r !== undefined ? c.z : (c.z0 + c.z1) / 2, k = i * 2;
      const vx = (cx - this.dynP[k]) / dt, vz = (cz - this.dynP[k + 1]) / dt, ok = i < this.dynN && vx * vx + vz * vz < 900;
      this.dynV[k] = ok ? vx : 0; this.dynV[k + 1] = ok ? vz : 0; this.dynP[k] = cx; this.dynP[k + 1] = cz;
    }
    this.dynN = n;
    this.acc = Math.min(this.acc + dt, 0.25); let steps = 0;
    while (this.acc >= H - 1e-9) { Object.assign(this.P, this.S); this.step(inp, ride); this.acc -= H; steps++; }
    this.alpha = clamp(this.acc / H, 0, 1); return steps;
  }
  step(inp, ride) {
    const s = this.S, G = this.gActive;
    // ---- ghost timer
    if (G) { this.gCharge -= H / T.ghostTime; if (this.gCharge <= 0) { this.gCharge = 0; this.gActive = false; } }
    else this.gCharge = Math.min(1, this.gCharge + H / T.ghostCharge);
    if (this.gActive && !ride) this.gActive = false;
    s.ghost += ((this.gActive ? 1 : 0) - s.ghost) * (1 - Math.exp(-H * (this.gActive ? 9 : 3.5)));
    if (s.ghost < 0.002 && !this.gActive) s.ghost = 0;
    // ---- input
    let up = ride && inp.up, dn = ride && inp.down; const st = ride ? (inp.left ? 1 : 0) - (inp.right ? 1 : 0) : 0;
    s.thr += ((up || this.gActive && !dn ? 1 : 0) - s.thr) * (1 - Math.exp(-H * 12));
    // ramp in slower than out, and reversing direction is quick
    const back = st === 0 || st * s.steer < 0; s.steer += clamp(st - s.steer, -H * (back ? 7.5 : 4.6), H * (back ? 7.5 : 4.6));
    // jammed: throttle held against something for half a second -> roll back and swing the nose to the free side
    if (up && !dn && this.contact && Math.abs(s.v) < 0.9) this.jam += H; else if (!this.contact) this.jam = Math.max(0, this.jam - H * 0.7);
    if (this.jam > 0.5 && !(this.unjam > 0)) { this.unjam = 0.8; this.jam = 0; this.unjamDir = st || (this.cSide > 0 ? 1 : -1); this.jamN = this.jamT < 4 ? this.jamN + 1 : 0; this.jamT = 0; if (this.jamN > 1 && !st) this.unjamDir = this.jamDir; this.jamDir = this.unjamDir; }
    this.jamT += H; const uj = this.unjam > 0 && up; this.unjam -= H; if (uj) { up = false; dn = true; this.revWait = 0; }
    const sn = Math.sin(s.h), cs = Math.cos(s.h);
    let v = s.vx * sn + s.vz * cs, lat = s.vx * cs - s.vz * sn;      // lat > 0 = sliding to the left
    const v0 = v, av = Math.abs(v);
    // ---- drive
    const vmax = this.gActive ? T.ghostMax : T.vmax, acc = this.gActive ? T.ghostAccel : T.accel;
    let braking = 0;
    if (dn) {
      if (v > 0.15) { v = Math.max(0, v - T.brake * H); braking = 1; this.revWait = 0.22; }
      else if ((this.revWait -= H) <= 0) v = Math.max(-T.revMax, v - T.revAccel * H); else v = 0;
    } else if (up || this.gActive) {
      if (v < 0) v = Math.min(0, v + T.brake * H) + 0.02;
      else if (v < vmax) v += acc * (1 - Math.pow(v / vmax, 1.7)) * H * (0.45 + 0.55 * s.thr);
      else v -= (3 + (v - vmax) * 0.5) * H;
      this.revWait = 0;
    } else {
      const drag = (ride ? 1.1 + 0.075 * av : 4.5 + 0.2 * av) * H; v = av <= drag ? 0 : v - Math.sign(v) * drag; this.revWait = 0;
    }
    // full lock at speed scrubs speed, so holding a key through a corner tightens the turn by itself
    const as = Math.abs(s.steer); v -= 10 * as * as * clamp((v - 9.5) / 7, 0, 1.3) * (1 - 0.6 * s.ghost) * H;
    s.brk = braking; s.acc += ((v - v0) / H - s.acc) * (1 - Math.exp(-H * 14));
    // ---- skid
    const wantSkid = braking && as > 0.35 && v > 7 ? 1 : 0; s.skid += (wantSkid - s.skid) * (1 - Math.exp(-H * (wantSkid ? 10 : 4.5)));
    // ---- turning
    const la = T.latAcc + (T.latGhost - T.latAcc) * s.ghost;
    let yaw = s.steer * v / (T.rMin + v * v / la) * (1 + 0.3 * s.skid);
    if (up && Math.abs(v) < 2) yaw += s.steer * 0.9 * (1 - Math.abs(v) / 2);        // paddle the bike round when nearly stopped
    if (uj) yaw = this.unjamDir * 1.5;
    if (st === 0 && as < 0.05 && v > 4) {                                           // tiny help to run straight along the street grid
      const q = Math.PI / 2, e = wrap(Math.round(s.h / q) * q - s.h); if (Math.abs(e) < 0.42) yaw += clamp(e * 2.2, -0.4, 0.4);
    }
    s.yaw += (yaw - s.yaw) * (1 - Math.exp(-H * 16));
    s.h += s.yaw * H;
    lat *= Math.exp(-H * (T.grip + (T.gripSkid - T.grip) * s.skid));
    if (v === 0 && Math.abs(lat) < 0.02) lat = 0;
    // re-project so the bike drifts out a little when the heading turns
    s.vx = v * sn + lat * cs; s.vz = v * cs - lat * sn;
    s.x += s.vx * H; s.z += s.vz * H;
    this.collide(s);
    const lx = BARRIER.x - 1.9, lz = BARRIER.z - 1.9;                                         // last resort world edge
    if (s.x > lx || s.x < -lx) { s.x = clamp(s.x, -lx, lx); s.vx = 0; } if (s.z > lz || s.z < -lz) { s.z = clamp(s.z, -lz, lz); s.vz = 0; }
    if (!isFinite(s.x + s.z + s.h + s.vx + s.vz)) { const p = this.P; this.reset(isFinite(p.x) ? p.x : 0, isFinite(p.z) ? p.z : 47, isFinite(p.h) ? p.h : 0); return; }
    const s2 = Math.sin(s.h), c2 = Math.cos(s.h); s.v = s.vx * s2 + s.vz * c2; s.lat = s.vx * c2 - s.vz * s2;
    this.body(s);
  }
  collide(s) {
    const o = this.out, D = this.ctx.dynamicColliders; this.contact = false; this.crashCool -= H; let touched = false;
    for (let pass = 0; pass < 3; pass++) {
      let any = false;
      for (let e = 1; e >= -1; e -= 2) {
        const sn = Math.sin(s.h), cs = Math.cos(s.h), ox = sn * T.axle * e, oz = cs * T.axle * e;
        const L = this.grid.at(s.x + ox, s.z + oz);
        if (L) for (let i = 0; i < L.length; i++) if (hit(L[i], s.x + ox, s.z + oz, T.r, o)) { this.respond(s, o, e, 0, 0, !touched); any = touched = true; }
        for (let i = 0; i < this.dynN; i++) if (hit(D[i], s.x + ox, s.z + oz, T.r, o)) { this.respond(s, o, e, this.dynV[i * 2], this.dynV[i * 2 + 1], !touched); any = touched = true; }
      }
      if (!any) break;
    }
    this.contact = touched;
  }
  respond(s, o, end, cvx, cvz, turn) {
    s.x += o.nx * o.d; s.z += o.nz * o.d; if (end > 0) this.cSide = o.nx * Math.cos(s.h) - o.nz * Math.sin(s.h);
    const vn = (s.vx - cvx) * o.nx + (s.vz - cvz) * o.nz;
    if (vn < 0) {
      const imp = -vn, e = imp > 2.5 ? 0.22 : 0, j = Math.min(imp * (1 + e), imp + 2.2);
      s.vx += o.nx * j; s.vz += o.nz * j;
      if (imp > 2.2 && this.crashCool <= 0) { this.crashCool = 0.3; s.trauma = Math.min(1, s.trauma + imp / 16); if (this.onCrash) this.onCrash(Math.min(1, imp / 16)); }
    }
    // swing the nose along the wall (never past parallel, never fast), so a scrape becomes a slide
    if (turn) {
      const sn = Math.sin(s.h) * end, cs = Math.cos(s.h) * end, into = -(sn * o.nx + cs * o.nz), side = cs * o.nx - sn * o.nz;   // side > 0: wall normal is to this end's left
      if (into > 0.02 && into < 0.97) { const w = (side > 0 ? 1 : -1) * clamp(into * 5, 0, 3) * clamp(Math.abs(s.v) * 0.4 + 0.25, 0, 1); s.h += w * H; }
    }
  }
  body(s) {
    // lean: what the turn needs, reached through a spring (this is what makes it feel like two wheels)
    const need = Math.atan(s.v * s.yaw / 9.81), idle = s.foot * 0.09;
    const tl = clamp(need * 0.9, -0.7, 0.7) + idle; s.leanV += ((tl - s.lean) * 95 - s.leanV * 15.5) * H; s.lean += s.leanV * H;
    const tb = clamp(s.v * s.v < 1 ? s.steer * 0.5 : Math.atan(1.3 * s.yaw / Math.max(2, Math.abs(s.v))) * Math.sign(s.v || 1), -0.5, 0.5) - clamp(s.leanV * 0.055, -0.14, 0.14) * clamp(Math.abs(s.v) / 8, 0, 1);
    s.bar += (tb - s.bar) * (1 - Math.exp(-H * 22));
    s.foot += ((Math.abs(s.v) < 1.1 ? 1 : 0) - s.foot) * (1 - Math.exp(-H * 9));
    // wheels follow the ground quickly, body floats on them
    const sn = Math.sin(s.h) * 0.65, cs = Math.cos(s.h) * 0.65, k = 1 - Math.exp(-H * 34);
    const gf = ramp(s.x + sn, s.z + cs), gr = ramp(s.x - sn, s.z - cs); s.yf += (gf - s.yf) * k; s.yr += (gr - s.yr) * k;
    const ty = (s.yf + s.yr) / 2, ts = Math.atan2(s.yr - s.yf, 1.3);
    s.yV += ((ty - s.y) * 420 - s.yV * 22) * H; s.y += s.yV * H;
    s.slopeV += ((ts - s.slope) * 420 - s.slopeV * 24) * H; s.slope += s.slopeV * H;
    const tp = clamp(-s.acc * 0.0052, -0.05, 0.085); s.pitchV += ((tp - s.pitch) * 130 - s.pitchV * 13) * H; s.pitch += s.pitchV * H;
    s.trauma = Math.max(0, s.trauma - H * 1.6);
    // camera yaw follows the heading like a damped spring with a speed limit; reversing never flips it
    const e = wrap(s.h - s.camH), wc = 6.2; s.camHV += (e * wc * wc - s.camHV * 2 * wc) * H; s.camHV = clamp(s.camHV, -2.6, 2.6); s.camH += s.camHV * H;
    s.look += (clamp(s.yaw * 0.16, -0.22, 0.22) - s.look) * (1 - Math.exp(-H * 4));
    s.camD += (clamp(s.acc * 0.045, -0.55, 0.6) + clamp(s.v, 0, 31) * 0.035 - s.camD) * (1 - Math.exp(-H * 3.2));
  }
}
function ramp(x, z) { const d = 0.1; return (groundY(x - d, z - d) + groundY(x + d, z - d) + groundY(x - d, z + d) + groundY(x + d, z + d)) / 4; }
