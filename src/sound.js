// Small synth: UI/hack effects + a quiet dark pulse. Shares ctx.audio with the bike when it exists.
export function makeSound(ctx) {
  let ac, out, mus, step = 0, next = 0;
  const start = () => {
    if (ac) return;
    ac = ctx.audio?.ac || new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = .3; mus.connect(out); next = ac.currentTime + .1;
  };
  const tone = (f, d, { type = 'triangle', v = .12, to = f, at = 0, dst = out } = {}) => {
    if (!ac) return;
    const t = Math.max(ac.currentTime, at), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(dst || out); o.start(t); o.stop(t + d + .02);
  };
  const S = {
    move: () => tone(520, .05, { v: .05 }), turn: () => tone(300, .09, { to: 460, v: .1 }),
    bad: () => tone(170, .22, { type: 'sawtooth', to: 90, v: .1 }),
    get: () => { tone(660, .1); tone(990, .14, { at: ac?.currentTime + .06 }); },
    lose: () => tone(330, .12, { to: 240, v: .07 }), ghost: () => tone(140, .5, { to: 900, v: .1 }),
    type: () => tone(900 + Math.random() * 200, .02, { type: 'square', v: .012 }), next: () => tone(440, .07, { to: 660, v: .07 }),
    win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, .35, { at: ac?.currentTime + i * .09, v: .11 })),
    alarm: () => tone(620, .3, { type: 'square', to: 470, v: .06 }),
  };
  const N = [55, 55, 65.4, 55, 49, 49, 58.3, 65.4];
  return {
    start,
    play(k) { if (ac && !ctx.state.muted) S[k]?.(); },
    update() {
      if (!ac) return;
      out.gain.value = ctx.state.muted ? 0 : .5;
      if (next < ac.currentTime - .5) next = ac.currentTime + .05;
      while (next < ac.currentTime + .15) {
        const b = N[(step >> 3) % 8];
        if (step % 2 === 0) tone(b, .24, { type: 'sawtooth', v: step % 8 ? .05 : .1, at: next, dst: mus });
        if (step % 8 === 4) tone(b * 6, .5, { v: .035, at: next, dst: mus });
        if (step % 16 === 14) tone(b * 8, .4, { v: .03, at: next, dst: mus });
        next += .19; step++;
      }
    },
  };
}
