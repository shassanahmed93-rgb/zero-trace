// All sound is synthesised. Starts on the first key press (browser rule).
import { clamp } from './physics.js';
export function buildAudio(ctx) {
  let A = null; const VOL = .32;
  const noiseBuf = ac => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let s = 12345, l = 0; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; const w = s / 1073741823 - 1; l = l * .6 + w * .4; d[i] = l; } return b; };
  function start() {
    if (A) { if (A.ac.state === 'suspended') A.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let ac, master;
    try { if (ctx.audio) ({ ac, master } = ctx.audio); else { ac = new AC(); master = ac.createGain(); master.gain.value = ctx.state.muted ? 0 : VOL; const cmp = ac.createDynamicsCompressor(); master.connect(cmp); cmp.connect(ac.destination); ctx.audio = { ac, master }; } } catch { return; }
    const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, buf = noiseBuf(ac);
    const noise = (type, f, q, to) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(to); s.start(); return b; };
    // single-cylinder engine: two detuned saws and a sub through a low pass, chopped by the firing rate
    const eng = G(0, master), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 1.2; const chop = G(.7, eng); lp.connect(chop);
    const osc = (type, v) => { const o = ac.createOscillator(); o.type = type; o.connect(G(v, lp)); o.start(); return o; }, o1 = osc('sawtooth', .5), o2 = osc('square', .22), o3 = osc('triangle', .7);
    const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.connect(G(.3, chop.gain)); lfo.start();
    const wind = G(0, master), wf = noise('bandpass', 500, .5, wind), skid = G(0, master); noise('bandpass', 1500, 2.5, skid); const wet = G(0, master); noise('highpass', 2600, .4, wet);
    A = { ac, master, eng, lp, o1, o2, o3, lfo, wind, wf, skid, wet, buf, gear: 0, rpm: .15 };
  }
  addEventListener('keydown', start, { once: false, passive: true });
  function burst(type, f0, f1, dur, vol, q = 1) {
    if (!A || ctx.state.muted) return; const { ac, master, buf } = A, n = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, n); b.frequency.exponentialRampToValueAtTime(f1, n + dur);
    g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(vol, n + Math.min(.03, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, n + dur); s.connect(b); b.connect(g); g.connect(master); s.start(n, .1, dur + .1);
  }
  function tone(type, f0, f1, dur, vol) { if (!A || ctx.state.muted) return; const { ac, master } = A, n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + dur); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.0001, n + dur); o.connect(g); g.connect(master); o.start(n); o.stop(n + dur); }
  const GEARS = [0, 6.5, 11.5, 17, 40];
  return {
    crash(k) { burst('lowpass', 900 * (.5 + k), 90, .35, .5 + k * .5); tone('sine', 120, 38, .3, .5 + k * .4); if (k > .3) burst('bandpass', 3200, 1700, .22, .25 * k, 6); },
    ghost() { burst('bandpass', 250, 4200, .8, .7, 1.4); tone('sawtooth', 70, 520, .7, .12); tone('sine', 1760, 220, 1.1, .1); },
    ghostEnd() { burst('bandpass', 3000, 260, .6, .35, 1.4); tone('sine', 520, 130, .5, .1); },
    update(dt, r, ride) {
      if (!A) return; const n = A.ac.currentTime, v = Math.abs(r.v), P = (p, x, k = .05) => p.setTargetAtTime(x, n, k);
      P(A.master.gain, ctx.state.muted ? 0 : ctx.state.paused ? VOL * .25 : VOL, .08);
      let g = A.gear; if (v > GEARS[g + 1] && g < 3) A.gear++; else if (g > 0 && v < GEARS[g] - 1.4) A.gear--; g = A.gear;      // gap between up and down shifts
      const lo = GEARS[g] * .55, rpm = .16 + clamp((v - lo) / ((g === 3 ? 30 : GEARS[g + 1]) - lo), 0, 1.1) * .84 + r.thr * .05; A.rpm += (rpm - A.rpm) * (1 - Math.exp(-dt * 11));
      const f = 26 + A.rpm * 92; P(A.o1.frequency, f, .02); P(A.o2.frequency, f * 1.006, .02); P(A.o3.frequency, f * .5, .02); P(A.lfo.frequency, f * .5, .02); P(A.lp.frequency, 260 + A.rpm * 900 + r.thr * 800 + r.ghost * 600);
      P(A.eng.gain, (ride ? .2 : .12) + r.thr * .17 + A.rpm * .07); P(A.wind.gain, clamp((v - 6) / 24, 0, 1) ** 1.7 * .5); P(A.wf.frequency, 350 + v * 32); P(A.skid.gain, r.skid * clamp(v / 10, 0, 1) * .4); P(A.wet.gain, clamp(v / 24, 0, 1) * .055);
    },
  };
}
