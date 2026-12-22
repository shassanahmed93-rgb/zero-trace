// Glow atlas (black = no glow). v 0.25..1 = circuit print of the hoodie; bottom left = dash screen; bottom right = plate.
import * as THREE from 'three';
export function circuitTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.lineJoin = 'round';
  const X = x => (x + .235) / .47 * S, Yy = y => S - (.25 + (y - .9) / .54 * .745) * S;      // metres on the back -> pixels (x to the viewer's right)
  const line = (pts, w, a) => { for (const [k, b] of [[3.2, .16], [1, 1]]) { g.strokeStyle = `rgba(255,255,255,${a * b})`; g.lineWidth = w * k; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Yy(y)) : g.moveTo(X(x), Yy(y))); g.stroke(); } };
  const node = (x, y, r, a = 1) => { g.fillStyle = `rgba(255,255,255,${a * .2})`; g.beginPath(); g.arc(X(x), Yy(y), r * 2.1, 0, 7); g.fill(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 4; g.fillStyle = '#000'; g.beginPath(); g.arc(X(x), Yy(y), r, 0, 7); g.fill(); g.stroke(); };
  const cy = 1.262;
  for (const s of [-1, 1]) { // mirrored traces leaving the chip
    const t = [[[.045, cy + .024], [.078, cy + .024], [.115, cy + .062], [.115, cy + .11], [.15, cy + .135]], [[.045, cy + .008], [.095, cy + .008], [.148, cy + .056], [.182, cy + .056]], [[.045, cy - .008], [.12, cy - .008], [.15, cy - .036], [.2, cy - .036]], [[.045, cy - .024], [.08, cy - .024], [.112, cy - .056], [.112, cy - .11], [.15, cy - .15], [.15, cy - .27]],
      [[.024, cy + .042], [.024, cy + .078], [.062, cy + .112], [.062, cy + .15]], [[.024, cy - .042], [.024, cy - .08], [.062, cy - .118], [.062, cy - .2], [.09, cy - .228], [.09, cy - .31]], [[.17, cy - .06], [.17, cy - .1], [.21, cy - .14]]];
    t.forEach((p, i) => { line(p.map(([x, y]) => [x * s, y]), i % 3 === 2 ? 5 : 7, i % 3 === 1 ? .6 : 1); const e = p[p.length - 1]; node(e[0] * s, e[1], 9, .95); });
  }
  line([[0, cy + .042], [0, cy + .15]], 7, 1); line([[0, cy - .042], [0, cy - .3]], 7, .8); node(0, cy + .15, 9);
  // the chip: hexagon with a ghost
  const hex = r => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(X(Math.cos(a) * r), Yy(cy + Math.sin(a) * r)); } g.closePath(); };
  hex(.056); g.fillStyle = '#000'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 26; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
  { const x = X(0), y = Yy(cy), r = 44; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 12, r, Math.PI, 0); g.lineTo(x + r, y + 50); for (let i = 0; i < 6; i++) g.lineTo(x + r - (i + 1) * r / 3, y + (i & 1 ? 50 : 32)); g.closePath(); g.fill(); g.fillStyle = '#000'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 17, y - 10, 9, 14, 0, 0, 7); g.fill(); } }
  g.fillStyle = '#000'; g.fillRect(0, S * .75, S, S * .25);
  // plate and dash
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '700 108px Consolas,monospace'; g.fillText('GH-0ST', S * .75, S * .885); g.font = '600 38px Consolas,monospace'; g.fillText('NOVA CITY', S * .75, S * .805); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; g.strokeRect(S * .53, S * .77, S * .44, S * .205);
  g.strokeRect(S * .03, S * .775, S * .44, S * .2); g.font = '700 90px Consolas,monospace'; g.fillText('125', S * .17, S * .87); for (let i = 0; i < 9; i++) g.fillRect(S * (.29 + i * .018), S * (.95 - i * .014), S * .012, S * (.01 + i * .014));
  g.clearRect(0, S - 8, 8, 8); g.fillStyle = '#000'; g.fillRect(0, S - 10, 10, 10);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
