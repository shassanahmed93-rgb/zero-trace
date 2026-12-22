// Speed: shader and texture warm-up, far culling, adaptive quality, debug HUD. Owner: speed agent.
// Quality ladder: each rung is [level, share of the base pixel ratio]. perf changes ctx.quality and emits 'quality'.
// Flags: #q=0|1|2 locks a level, #adapt=0 switches adapting off, #adapt=1 forces it on under automation, #debug=1 or F3 = HUD.
import * as THREE from 'three';
import { batches } from './batch.js';
import { buildHud } from './perf/hud.js';
const RUNGS = [[2,1],[2,.85],[1,.85],[1,.72],[0,.72],[0,.6]];
const RAIN = [.35,.7,1], FARSCALE = [.6,.8,1];
const SLOW = 18.6, WIN = 45;                  // ms: below about 54 fps we give something up. WIN = frames per decision
const _p = new THREE.Vector3();

export function buildPerf(ctx) {
  const { renderer, scene, camera, quality, params } = ctx;
  const base = renderer.getPixelRatio();
  const locked = params.get('q') !== null;
  const adapt = !locked && params.get('adapt') !== '0' && (!navigator.webdriver || params.get('adapt') === '1');
  let rung = locked ? Math.max(0, RUNGS.findIndex(r => r[0] === +params.get('q'))) : 0;
  let pending = -1, warmed = false, unseen = 0, lowDone = false, inside = false;

  function setLevel(level) {
    quality.level = level; quality.shadows = level > 0; quality.rain = RAIN[level];
    ctx.emit('quality', quality);
  }
  function apply(i) {
    const was = quality.level; rung = i;
    renderer.setPixelRatio(base * RUNGS[i][1]);
    if (RUNGS[i][0] !== was) setLevel(RUNGS[i][0]);
  }

  // Compile every shader and upload every texture and buffer before the first visible frame,
  // so the first corner does not hitch. Call again after adding new materials.
  function warm() {
    const t0 = performance.now(), keep = quality.level, hidden = [], culled = [];
    renderer.compile(scene, camera);
    const seen = new Set();
    scene.traverse(o => {
      if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
      if (!o.visible && !o.isLight) { hidden.push(o); }
      for (const m of o.material ? [].concat(o.material) : []) if (!seen.has(m)) {
        seen.add(m);
        for (const k in m) { const x = m[k]; if (x && x.isTexture && !x.isRenderTargetTexture && x.image) renderer.initTexture(x); }
        for (const k in m.uniforms || {}) { const x = m.uniforms[k].value; if (x && x.isTexture && !x.isRenderTargetTexture && x.image) renderer.initTexture(x); }
      }
    });
    // only batches hidden by distance are switched on for the upload pass; hidden characters keep their state
    const far = hidden.filter(o => o.userData.far); far.forEach(o => { o.visible = true; });
    draw.call(renderer, scene, camera);
    far.forEach(o => { o.visible = false; }); culled.forEach(o => { o.frustumCulled = true; });
    api.warmMs = performance.now() - t0;
  }

  // Level 0 has no shadows, which needs its own shaders. Start building them a few seconds in; the driver does it in the
  // background, so a later step down does not hitch.
  function warmLow() {
    const keep = quality.level; if (keep === 0) return;
    try { setLevel(0); renderer.compile(scene, camera); } catch (e) { console.warn('warm-up', e); } finally { setLevel(keep); }
  }

  // Batches finished with { far } (small props) are not drawn beyond that distance. Sorting batches near-first was
  // measured too (tools/bench.mjs views): no gain on Intel UHD, so three's own order by material stays.
  function farCull() {
    const far = FARSCALE[quality.level]; camera.getWorldPosition(_p);
    for (let i = 0; i < batches.length; i++) {
      const b = batches[i], f = b.userData.far; if (!f) continue;
      const s = b.geometry.boundingSphere, d = s.center.distanceTo(_p) - s.radius;
      b.visible = d < (b.visible ? f * far + 4 : f * far);     // 4 m of slack stops popping back and forth
    }
  }

  // The canvas is cleared when its size changes, so quality changes are applied right before a draw, never after one.
  const draw = renderer.render;
  renderer.render = function (s, c) {
    if (inside || s !== scene || c !== camera || renderer.getRenderTarget()) return draw.call(renderer, s, c);
    inside = true;
    try {
      if (!warmed) { warmed = true; warm(); grace = 4; api.firstFrame = performance.now(); }
      if (pending >= 0) { apply(pending); pending = -1; }
      farCull(); draw.call(renderer, s, c);
    } finally { inside = false; }
  };

  // ---- adaptive quality ----
  const win = new Float32Array(WIN), sorted = new Float32Array(WIN);
  let n = 0, slowRow = 0, grace = 2, bad = 0, good = 0, fails = 0, upAt = -1, clock = 0, median = 16.7, startMs = 0, frozen = false;
  const reset = s => { n = 0; bad = good = 0; grace = Math.max(grace, s); };
  document.addEventListener('visibilitychange', () => reset(1));
  addEventListener('focus', () => reset(.5));
  addEventListener('resize', () => reset(.5));
  function go(i) { if (i === rung) return; pending = i; n = 0; bad = good = 0; grace = 1; }

  function decide() {
    sorted.set(win); sorted.sort(); median = sorted[WIN >> 1];
    const p80 = sorted[Math.floor(WIN * .8)];
    if (!adapt || frozen) return;
    if (median > SLOW) {
      good = 0;
      if (++bad < 2) return;                                   // two slow windows in a row, about 1.5 s
      if (upAt >= 0 && clock - upAt < 20) fails++;             // the last step up was a mistake
      upAt = -1;
      if (rung === 0) startMs = median;
      if (rung < RUNGS.length - 1) go(Math.min(RUNGS.length - 1, rung + (median > 30 ? 2 : 1)));
      else if (startMs && median > startMs * .92) { frozen = true; go(2); } // cheaper pictures did not help: the limit is the display or the CPU
    } else if (rung > 0 && p80 < SLOW) {
      bad = 0; good++;
      const room = median < 11;                                // a 120 Hz screen shows real headroom, a 60 Hz one can only be tried
      if (good >= (room ? 4 : 36) * (1 + fails) && fails < (room ? 3 : 1)) { upAt = clock; go(rung - 1); }
    } else bad = 0;
  }

  const hud = buildHud(ctx, () => `q${quality.level} x${renderer.getPixelRatio().toFixed(2)}${frozen ? ' fixed' : ''}`);
  if (params.get('debug') === '1') hud.toggle();
  addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); if (!e.repeat) hud.toggle(); } });

  // Chrome can drop the GPU (driver reset, very slow first shader build). The baked ground and sky live only on the GPU,
  // so start again: shaders are cached by then. At most once a minute, to avoid a reload loop.
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    if (navigator.webdriver) return;
    let was = 0; try { was = +sessionStorage.getItem('zt-gpu') || 0; sessionStorage.setItem('zt-gpu', Date.now()); } catch { return; }
    if (Date.now() - was > 60000) location.reload();
  });

  const api = {
    warm, warmMs: 0, firstFrame: 0, batches,
    get rung() { return rung; }, get median() { return median; }, get frozen() { return frozen; },
    lock(i) { frozen = true; pending = i; },                   // tests: fix a rung
    setLevel(l) { frozen = true; pending = RUNGS.findIndex(r => r[0] === l); },
    update(raw) {
      hud.frame(raw);
      // the title and story screens hide the 3D view: use that time to warm up, once the screen itself has been painted
      if (!warmed && ++unseen > 2) { warmed = true; warm(); grace = 4; api.firstFrame = performance.now(); return; }
      if (document.hidden) return;
      clock += raw;
      if (adapt && !lowDone && clock > 5) { lowDone = true; warmLow(); grace = Math.max(grace, 1.5); return; }
      if (grace > 0) { grace -= raw; return; }
      const ms = raw * 1000;
      if (ms > 100) { if (++slowRow < 4) return; } else slowRow = 0; // a lone hitch is not a trend
      win[n++] = ms; if (n === WIN) { n = 0; decide(); }
    },
  };
  if (locked) pending = rung;
  return api;
}
