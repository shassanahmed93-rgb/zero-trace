// Ayan on his bike. Physics in player/physics.js (fixed 120 Hz), drawing here from the interpolated state.
import * as THREE from 'three';
import { SPAWN } from './layout.js';
import { BikeSim, clamp, wrap } from './player/physics.js';
import { ChaseCam } from './player/camera.js';
import { bikeMaterial, U } from './player/material.js';
import { circuitTexture } from './player/circuit.js';
import * as bike from './player/bike.js';
import { buildRider } from './player/rider.js';
import { groundGlow, beam, spray, speedLines, afterImages } from './player/fx.js';
import { buildAudio } from './player/audio.js';
export function buildPlayer(ctx) {
  const { scene } = ctx, sim = new BikeSim(ctx), cam = new ChaseCam(ctx, sim), audio = buildAudio(ctx);
  // ---------- model: group (yaw) > lean (roll about the tyre contact) > chassis (bounce, pitch) > parts
  const group = new THREE.Group(), lean = new THREE.Group(), chassis = new THREE.Group(), steer = new THREE.Group(), forkW = new THREE.Group(); group.name = 'player';
  const mat = bikeMaterial(circuitTexture()), mk = (k, cast = true) => { const m = new THREE.Mesh(k.build(), mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m; };
  const S = bike.STEER, body = mk(bike.frame()), bars = mk(bike.front()), wf = mk(bike.wheel(true)), wr = mk(bike.wheel(false)), rider = buildRider(mat); rider.mesh.castShadow = rider.mesh.receiveShadow = true;
  bars.position.copy(S).negate(); forkW.position.set(0, bike.WHEEL_R - S.y, bike.ZF - S.z); forkW.add(wf); steer.position.copy(S); steer.add(bars, forkW); wr.position.set(0, bike.WHEEL_R, bike.ZR);
  const cone = beam(); cone.position.set(0, .9 - S.y, .56 - S.z); cone.rotation.x = .1; steer.add(cone);
  chassis.add(body, steer, wr, rider.mesh); lean.add(chassis); group.add(lean); scene.add(group);
  const glow = groundGlow(scene), wet = spray(scene, ctx), lines = speedLines(scene);
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), trail = afterImages(scene, [[bike.frame(true).build()], [bike.front(true).build()], [bike.wheel(true, true).build(), T(0, bike.WHEEL_R, bike.ZF)], [bike.wheel(false, true).build(), T(0, bike.WHEEL_R, bike.ZR)], [rider.lowGeo()]]);
  // ---------- state
  const ghost = { active: false, charge: 1 }, r = {}, inp = { up: false, down: false, left: false, right: false }, axis = new THREE.Vector3(0, Math.cos(bike.RAKE), -Math.sin(bike.RAKE)), pt = { roll: 0, twist: 0, crouch: 0, yaw: 0 };
  let spinF = 0, spinR = 0, brake = 1, wind = 0, prevSpace = false, queued = false, blocked = false, wasActive = false, lastTint = -1;
  ctx.on('key', c => { if (c !== 'Space') return; if (ctx.state.mode === 'ride' && !ctx.state.paused) queued = true; else blocked = true; });
  sim.onCrash = k => { audio.crash(k); ctx.emit('crash', k); };
  const player = {
    pos: new THREE.Vector3(), heading: 0, speed: 0, group, ghost, sim, cam, wet: 1,
    reset(x, z, h) { sim.reset(x, z, h); cam.snap(); trail.clear(); wet.clear(); ghost.active = wasActive = false; queued = false; U.uGhost.value = ctx.state.ghost = 0; draw(1e-4, U.uTime.value); },
    update,
  };
  function update(dt, t) {
    dt = dt > 0 ? Math.min(dt, .1) : 0;                                            // the very first rAF stamp can be older than boot: never step backwards
    const K = ctx.keys, ride = ctx.state.mode === 'ride';
    inp.up = !!K.ArrowUp; inp.down = !!K.ArrowDown; inp.left = !!K.ArrowLeft; inp.right = !!K.ArrowRight;
    const sp = !!K.Space; if (!ride && sp) blocked = true;                       // the press that closed a dialogue must not fire the ghost
    if (ride && !blocked && (queued || (sp && !prevSpace)) && sim.startGhost()) { audio.ghost(); ctx.emit('ghost', true); }
    if (!sp) blocked = false; prevSpace = sp; queued = false;
    sim.advance(dt, inp, ride); draw(dt, t, ride);
  }
  function draw(dt, t, ride = true) {
    const a = sim.alpha, P = sim.P, N = sim.S; for (const k in N) r[k] = P[k] + (N[k] - P[k]) * a;
    const v = r.v, av = Math.abs(v), g = r.ghost, gy = (r.yf + r.yr) / 2;
    if (wasActive && !sim.gActive) { audio.ghostEnd(); ctx.emit('ghost', false); } wasActive = sim.gActive;
    ghost.active = sim.gActive; ghost.charge = sim.gCharge; ctx.state.ghost = g; if (Math.abs(g - lastTint) > .002 || (g === 0 && lastTint !== 0)) { ctx.ghostTint?.(g); lastTint = g; }
    player.pos.set(r.x, gy, r.z); player.heading = wrap(r.h); player.speed = v;
    // ---- shader inputs
    U.uTime.value = t % 1000; U.uGhost.value = g; brake += ((r.brk > .5 ? 6.5 : 1.15) - brake) * (1 - Math.exp(-dt * 25)); U.uBrake.value = brake; wind += (clamp(av / 24, 0, 1.2) - wind) * (1 - Math.exp(-dt * 4)); U.uWind.value = wind; U.uEnv.value = scene.environment ? .45 : 1;
    // ---- bike
    group.position.copy(player.pos); group.rotation.y = r.h; lean.rotation.z = -r.lean; chassis.position.y = r.y - gy; chassis.rotation.x = r.slope + r.pitch;
    const tilt = r.slope + r.pitch, base = r.y - gy; // wheels stay on the road while the body moves
    wr.position.y = bike.WHEEL_R + clamp(r.yr - gy - base - .65 * tilt, -.07, .07); forkW.position.y = bike.WHEEL_R - S.y + clamp(r.yf - gy - base + .65 * tilt, -.07, .07);
    spinF = (spinF + v * dt / bike.WHEEL_R) % (Math.PI * 2); spinR = (spinR + v * dt / bike.WHEEL_R * (r.brk > .5 ? 1 - r.skid : 1)) % (Math.PI * 2); wf.rotation.x = spinF; wr.rotation.x = spinR;
    steer.quaternion.setFromAxisAngle(axis, r.bar);
    // ---- rider: shifts into the turn, tucks at speed, looks where he goes
    const e = 1 - Math.exp(-dt * 7), o = rider.o; pt.roll += (-r.lean * .16 - pt.roll) * e; pt.twist += (clamp(r.bar * .25 + r.yaw * .05, -.16, .16) - pt.twist) * e; pt.crouch += (clamp((av - 9) / 20, 0, 1) * .2 + clamp(r.acc * .004, -.06, .05) - pt.crouch) * e; pt.yaw += (clamp(r.yaw * .32 + r.steer * .16, -.62, .62) - pt.yaw) * e;
    const idle = r.foot; o.bar = r.bar; o.crouch = pt.crouch - idle * .05; o.roll = pt.roll + idle * .02; o.twist = pt.twist; o.headYaw = pt.yaw + idle * Math.sin(t * .37) * .22 * (Math.abs(r.steer) < .1 ? 1 : 0); o.headPitch = pt.crouch * .25 + idle * (.05 + Math.sin(t * .53) * .04); o.headRoll = r.lean * .45; o.foot = r.foot * r.foot * (3 - 2 * r.foot); o.lean = r.lean; o.baseY = base; o.dy = clamp((gy - r.y) * .35 + Math.sin(t * 31) * .0012 * (av > 1 ? 1 : .5), -.03, .03); o.breathe = Math.sin(t * 1.9);
    rider.pose(o);
    // ---- effects
    glow.update(r, r.bar); wet.update(dt, r); trail.update(dt, (group.updateMatrixWorld(true), chassis.matrixWorld), sim.gActive && av > 6, r.vx, r.vz);
    lines.set(Math.max(clamp((av - 18) / 6, 0, 1) * .55, g * clamp(av / 24, 0, 1))); cone.visible = ctx.quality.level > 0;
    cam.update(dt, t, r); audio.update(dt, r, ride);
  }
  player.stats = () => { let tris = 0, calls = 0; const c = m => { if (m.geometry && m.visible) { calls++; const i = m.geometry.index; tris += (i ? i.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : m.geometry.instanceCount && isFinite(m.geometry.instanceCount) ? m.geometry.instanceCount : 1); } }; group.traverse(c); [glow.mesh, wet.mesh, lines.mesh, trail.mesh].forEach(c); return { calls, tris: Math.round(tris), rider: rider.mesh.geometry.index.count / 3, frame: body.geometry.index.count / 3, bars: bars.geometry.index.count / 3, wheel: wf.geometry.index.count / 3, trail: trail.tris * 5 }; };
  player.reset(SPAWN.x, SPAWN.z, SPAWN.h);
  return player;
}
