// Boot + frame loop. Integrator owns this file.
import * as THREE from 'three';
import { buildGround } from './ground.js';
import { buildBuildings } from './buildings.js';
import { buildYard } from './yard.js';
import { buildStreet } from './street.js';
import { buildLight } from './light.js';
import { buildPlayer } from './player.js';
import { buildPerf } from './perf.js';
import { buildGame } from './game.js';

const params = new URLSearchParams(location.search + '&' + location.hash.slice(1));
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 600);
camera.position.set(-50, 6, 47);

const keys = Object.create(null);
const listeners = {};
const ctx = {
  scene, camera, renderer, params, keys,
  colliders: [],        // static, {x0,x1,z0,z1} axis aligned; or {x,z,r} circle
  dynamicColliders: [], // moving things, same shapes, mutated in place
  lamps: [],            // {x,y,z,color} light fittings pushed by street.js, used by light.js for glow + pools
  state: { mode: 'ride', trace: 0, ghost: 0, target: null, paused: false }, // mode: title|scene|ride|hack
  on(e, f) { (listeners[e] ||= []).push(f); }, emit(e, d) { (listeners[e] || []).forEach(f => f(d)); },
  quality: { level: 2, shadows: true, rain: 1 },  // perf.js changes this and emits 'quality'
  debugCam: null,
};
const GAMEKEYS = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
addEventListener('keydown', e => { if (GAMEKEYS.includes(e.code)) e.preventDefault(); if (!e.repeat) { keys[e.code] = true; ctx.emit('key', e.code); } });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

buildGround(ctx);
const mods = {};
mods.buildings = buildBuildings(ctx);
buildYard(ctx);
mods.street = buildStreet(ctx);
mods.light = buildLight(ctx);
mods.player = ctx.player = buildPlayer(ctx);
mods.perf = buildPerf(ctx);
mods.game = buildGame(ctx);

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let last = performance.now(), t = 0;
export function step(dt) {
  t += dt;
  if (!ctx.state.paused) for (const k of ['street','player','buildings','light']) mods[k].update?.(dt, t);
  mods.game.update?.(dt, t);
  if (ctx.debugCam) { camera.position.set(...ctx.debugCam.pos); camera.lookAt(...ctx.debugCam.at); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, Math.min((now - last) / 1000, 0.25)); last = now;
  if (!ctx.manual) step(Math.min(raw, 0.05));
  if (!ctx.state.hide3d) renderer.render(scene, camera);
  mods.perf.update?.(raw, t);
}
// Test hooks: ZT.cam([x,y,z],[x,y,z]) / ZT.cam(null); ZT.run(seconds) steps the sim without drawing.
window.ZT = { THREE, ctx, mods, cam(pos, at) { ctx.debugCam = pos ? { pos, at } : null; }, run(s, dt = 1/60) { for (let i = 0; i < s / dt; i++) step(dt); } };
requestAnimationFrame(frame);
window.ZT.ready = true;
