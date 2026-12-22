// Evening light, haze, weather. API on ctx: weather.set({rain,dusk}, seconds), ghostTint(v), makeBlob(w,l), refreshShadows(), refreshLamps().
import * as THREE from 'three';
import { U, SUN, fogSun, packExposure, toDisplay } from './light/shared.js';
import { buildSky } from './light/sky.js';
import { buildLamps } from './light/lamps.js';
import { buildRain } from './light/rain.js';

// Palette keys along dusk (linear colours): golden, last light, blue hour.
const K = [
  { d: 0,  top: [.085,.17,.36], mid: [.42,.37,.42], horA: [.40,.35,.45], horS: [1.55,.78,.32], sun: [1,.66,.36, 10.5], lit: [1.7,.86,.42], dark: [.30,.255,.33], fac: [.13,.105,.10], night: .30, ex: .90, env: 1 },
  { d: .5, top: [.030,.055,.16], mid: [.19,.145,.25], horA: [.165,.135,.25], horS: [1.0,.36,.13], sun: [1,.44,.17, 5.6], lit: [1.05,.34,.16], dark: [.105,.085,.15], fac: [.055,.043,.052], night: .85, ex: 1.08, env: 1.15 },
  { d: 1,  top: [.005,.010,.034], mid: [.018,.025,.066], horA: [.038,.040,.085], horS: [.105,.060,.080], sun: [.42,.55,1, .16], lit: [.060,.038,.062], dark: [.014,.017,.036], fac: [.012,.012,.018], night: 1.25, ex: 1.25, env: 1.6 },
];
export function buildLight(ctx) {
  const { scene, renderer } = ctx;
  renderer.toneMapping = THREE.CustomToneMapping;            // = ACES + grade, see light/shared.js
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  scene.background = null; scene.fog = new THREE.FogExp2(0xffffff, .0045);

  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.position.copy(SUN).multiplyScalar(220); sun.name = 'sun';
  const sc = sun.shadow, cam = sc.camera; sun.castShadow = true;
  cam.left = -99; cam.right = 99; cam.bottom = -25; cam.top = 84; cam.near = 108; cam.far = 380; cam.updateProjectionMatrix();
  const max = renderer.capabilities.maxTextureSize; sc.mapSize.set(Math.min(4096, max), 2048); sc.radius = 1.25; sc.bias = -.0004; sc.normalBias = .10;
  scene.add(sun, sun.target); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  const fill = new THREE.PointLight(0xffffff, 0, 13, 1.6); fill.name = 'lampFill'; scene.add(fill);     // borrows the colour of nearby lamps, follows the player

  const sky = buildSky(ctx), lamps = buildLamps(ctx), rain = buildRain(ctx);

  const cur = { rain: .25, dusk: .35 }, from = { ...cur }, to = { ...cur }; let tt = 1, dur = 1, ghost = 0, dirty = true, envDusk = -9, envWait = 0, shadowIn = 2, lampCount = -1, nm = -1;
  const col = {}, tmp = new THREE.Color(), fa = { x: 0, y: 0, z: 0 }; for (const k of ['top', 'mid', 'horA', 'horS', 'lit', 'dark', 'fac']) col[k] = U[{ top: 'uTop', mid: 'uMid', horA: 'uHorA', horS: 'uHorS', lit: 'uLit', dark: 'uDark', fac: 'uFacade' }[k]].value;
  const L = (a, b, k) => a + (b - a) * k; let env = 1;
  function palette() {
    const d = cur.dusk, i = d < .5 ? 0 : 1, A = K[i], B = K[i + 1], k = (d - A.d) / (B.d - A.d);
    for (const n in col) col[n].setRGB(L(A[n][0], B[n][0], k), L(A[n][1], B[n][1], k), L(A[n][2], B[n][2], k));
    sun.color.setRGB(L(A.sun[0], B.sun[0], k), L(A.sun[1], B.sun[1], k), L(A.sun[2], B.sun[2], k)); sun.intensity = L(A.sun[3], B.sun[3], k) * (1 - .8 * ghost) * (1 - .25 * cur.rain);
    U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity * .55);
    U.uNight.value = L(A.night, B.night, k) * (1 - .25 * ghost);
    const ex = L(A.ex, B.ex, k) * (1 - .12 * ghost); renderer.toneMappingExposure = packExposure(ex, ghost);
    U.uFogD.value = scene.fog.density = .0044 + .0016 * cur.rain + .0022 * ghost;
    toDisplay(col.horA, ex, ghost, fa); U.uFogA.value.copy(fa); scene.fog.color.setRGB(fa.x, fa.y, fa.z, THREE.SRGBColorSpace);
    toDisplay(col.horS, ex, ghost, fogSun); U.uFogS.value.copy(fogSun);
    U.uLvl.value = .600 - .040 * cur.rain; env = L(A.env, B.env, k);
  }
  function night() { const a = ctx.nightMaterials; if (!a) return; const k = .45 + .65 * U.uNight.value; for (let i = 0; i < a.length; i++) a[i].mat.emissiveIntensity = a[i].base * k; nm = a.length; }
  function applyRain() { U.uRain.value = cur.rain; rain.set(cur.rain * (ctx.quality.rain ?? 1)); }
  ctx.weather = {
    get rain() { return cur.rain; }, get dusk() { return cur.dusk; },
    set(o, seconds = 0) { from.rain = cur.rain; from.dusk = cur.dusk; to.rain = o.rain ?? to.rain; to.dusk = o.dusk ?? to.dusk; to.rain = Math.min(1, Math.max(0, to.rain)); to.dusk = Math.min(1, Math.max(0, to.dusk)); dur = Math.max(seconds, .001); tt = 0; },
  };
  ctx.ghostTint = v => { v = Math.min(1, Math.max(0, v)); if (Math.abs(v - ghost) > .004 || (v !== ghost && (v === 0 || v === 1))) { ghost = v; dirty = true; } };
  ctx.refreshShadows = () => { shadowIn = 1; }; ctx.refreshLamps = () => { lampCount = -1; };
  ctx.on('quality', () => { if (sun.castShadow !== !!ctx.quality.shadows) { sun.castShadow = !!ctx.quality.shadows; shadowIn = 1; } applyRain(); });

  // start-up: maps, environment and lamps now, then let the driver compile everything in the background while the rest is built
  ctx.bakeGroundMaps?.(); palette(); applyRain(); sky.bakeEnv(); envDusk = cur.dusk; lampCount = ctx.lamps.length; lamps.rebuild(); scene.environmentIntensity = env;
  renderer.compile(scene, ctx.camera);
  let flashAt = 55, flashT = 9; const pc = new THREE.Color();
  return {
    sun, sky,
    update(dt, t) {
      dt = Math.min(Math.max(dt, 0), .25); U.uTime.value = t % 1000;
      if (tt < 1) { tt = Math.min(1, tt + dt / dur); const k = tt * tt * (3 - 2 * tt); cur.rain = L(from.rain, to.rain, k); cur.dusk = L(from.dusk, to.dusk, k); dirty = true; applyRain(); }
      if (dirty || nm !== (ctx.nightMaterials?.length ?? -1)) { if (dirty) palette(); night(); dirty = false; }
      envWait -= dt; const de = Math.abs(cur.dusk - envDusk);
      if (de > .12 || (de > .002 && tt >= 1 && envWait < 0)) { sky.bakeEnv(); envDusk = cur.dusk; envWait = .5; }
      scene.environmentIntensity = env;
      if (lampCount !== ctx.lamps.length) { lampCount = ctx.lamps.length; lamps.rebuild(); }
      if (shadowIn > 0 && --shadowIn === 0) renderer.shadowMap.needsUpdate = true;
      const p = ctx.player?.pos ?? ctx.player?.position ?? null, q = p && !ctx.debugCam ? p : ctx.camera.position;
      lamps.sample(q.x, 2, q.z, pc); const m = Math.max(pc.r, pc.g, pc.b, 1e-3); fill.position.set(q.x, 4.2, q.z);
      pc.multiplyScalar(1 / m); fill.color.lerp(pc, Math.min(1, dt * 4)); fill.intensity += (Math.min(m, 1.6) * 9 * U.uNight.value - fill.intensity) * Math.min(1, dt * 4);
      // a far, soft lightning glow every minute or two
      if (t > flashAt) { flashAt = t + 60 + (t * 7.3) % 70; flashT = 0; const a = (t * 1.7) % 4.4 - .7; U.uFlashDir.value.set(Math.cos(a), .16, Math.sin(a)).normalize(); }
      flashT += dt; U.uFlash.value = flashT < 1.6 ? (Math.exp(-flashT * 5) + .6 * Math.exp(-Math.abs(flashT - .5) * 9)) * cur.rain * 1.6 : 0;
    },
  };
}
