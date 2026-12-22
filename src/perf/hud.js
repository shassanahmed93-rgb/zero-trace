// Small frame counter: fps, 1% low, draw calls, triangles, quality rung.
const N = 600;
export function buildHud(ctx, quality) {
  const ms = new Float32Array(N), tmp = new Float32Array(N);
  let el = null, on = false, i = 0, count = 0, since = 0;
  function toggle() {
    on = !on;
    if (!el) {
      el = document.createElement('pre'); el.id = 'perf-hud';
      el.style.cssText = 'position:fixed;left:6px;top:6px;margin:0;padding:3px 7px;z-index:99;pointer-events:none;font:11px/1.35 Consolas,monospace;color:#9dffb0;background:#0009;border-radius:3px';
      document.body.appendChild(el);
    }
    el.style.display = on ? 'block' : 'none';
  }
  return { toggle, frame(raw) {
    if (!on || document.hidden) return;
    ms[i] = raw * 1000; i = (i + 1) % N; if (count < N) count++;
    since += raw; if (since < .5) return; since = 0;
    let sum = 0, k = Math.min(60, count); for (let j = 1; j <= k; j++) sum += ms[(i - j + N) % N];
    tmp.fill(0); tmp.set(count < N ? ms.subarray(0, count) : ms); tmp.sort();
    const low = tmp[N - 1 - Math.floor(count * .01)], r = ctx.renderer.info.render;
    el.textContent = `${(1000 * k / sum).toFixed(0)} fps  1% low ${(1000 / low).toFixed(0)}\n${r.calls} calls  ${(r.triangles / 1000).toFixed(0)}k tris\n${quality()}`;
  } };
}
