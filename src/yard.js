// The two courtyards behind the plots: walls to the alley with painted art, tin sheds, a gully cricket pitch. Integrator.
import * as THREE from 'three';
import { Batcher } from './batch.js';
import { CURB_H, rng } from './layout.js';
const A = 2048, REG = { plaster: [0, 0, 512, 512], tin: [512, 0, 512, 512], gate: [1024, 0, 512, 512], concrete: [1536, 0, 512, 256], house: [1536, 256, 512, 256], art0: [0, 512, 1024, 384], art1: [1024, 512, 1024, 384], art2: [0, 896, 1024, 384], pitch: [1024, 896, 1024, 384] };
const paint = r => {
  const c = document.createElement('canvas'); c.width = A; c.height = 1280; const g = c.getContext('2d');
  const noise = (k, base, n, spots) => { const [x, y, w, h] = REG[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h); for (let i = 0; i < n; i++) { const s = 4 + r() * spots; const px = x + r() * w, py = y + r() * h, dk = r() > .5, q = g.createRadialGradient(px, py, 0, px, py, s); q.addColorStop(0, dk ? 'rgba(26,18,12,.16)' : 'rgba(255,255,255,.13)'); q.addColorStop(1, dk ? 'rgba(26,18,12,0)' : 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(px, py, s, 0, 7); g.fill(); } return [x, y, w, h]; };
  const drips = (x, y, w, h, n) => { for (let i = 0; i < n; i++) { const px = x + r() * w, l = h * (.15 + r() * .5), q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(30,22,16,.35)'); q.addColorStop(1, 'rgba(30,22,16,0)'); g.fillStyle = q; g.fillRect(px, y, 3 + r() * 14, l); } };
  let [x, y, w, h] = noise('plaster', '#cfc3ae', 260, 60); drips(x, y, w, h, 26); g.fillStyle = 'rgba(70,48,34,.35)'; g.fillRect(x, y + h - 60, w, 60); g.restore();
  [x, y, w, h] = noise('tin', '#a9a7a2', 150, 50); for (let i = 0; i < 32; i++) { const q = g.createLinearGradient(x + i * 16, 0, x + i * 16 + 16, 0); q.addColorStop(0, 'rgba(0,0,0,.4)'); q.addColorStop(.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = q; g.fillRect(x + i * 16, y, 16, h); } for (let i = 0; i < 30; i++) { g.globalAlpha = .1 + r() * .3; g.fillStyle = '#7a3d1c'; g.fillRect(x + r() * w, y + r() * h, 10 + r() * 90, 6 + r() * 60); } g.restore();
  [x, y, w, h] = noise('gate', '#3f6b62', 120, 40); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 8; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); for (const s of [0, 1]) { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 5; const gx = x + 36 + s * 256; g.strokeRect(gx, y + 40, 184, 180); g.strokeRect(gx, y + 270, 184, 190); g.beginPath(); g.moveTo(gx + 92, y + 60); g.lineTo(gx + 164, y + 130); g.lineTo(gx + 92, y + 200); g.lineTo(gx + 20, y + 130); g.closePath(); g.stroke(); } g.restore();
  [x, y, w, h] = noise('concrete', '#968c7e', 300, 70); g.restore();
  [x, y, w, h] = noise('house', '#d9cfbd', 160, 40); drips(x, y, w, h, 14); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = '#5c4c3d'; g.fillRect(x + 28 + i * 124, y + 34 + j * 112, 68, 62); g.fillStyle = (i * 3 + j) % 4 === 1 ? '#ffc873' : '#1c222e'; g.fillRect(x + 34 + i * 124, y + 40 + j * 112, 56, 50); g.fillStyle = '#5c4c3d'; g.fillRect(x + 60 + i * 124, y + 40 + j * 112, 4, 50); } g.restore();
  const wall = k => { const v = REG[k]; g.save(); g.beginPath(); g.rect(...v); g.clip(); return v; };
  const glow = (s, px, py, f, col, lw = 12) => { g.font = f; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#0c0d12'; g.lineWidth = lw + 12; g.strokeText(s, px, py); g.fillStyle = col; g.fillText(s, px, py); };
  [x, y, w, h] = wall('art0', '#c8bba6'); g.save(); g.translate(x + 512, y + 215); g.rotate(-.05); glow('GHOST', 0, 40, '900 210px Impact,Arial Black,Arial', '#3dffa2'); g.restore(); g.fillStyle = 'rgba(61,255,162,.75)'; for (let i = 0; i < 9; i++) g.fillRect(x + 250 + i * 62 + r() * 20, y + 255, 7, 30 + r() * 70); g.restore();
  [x, y, w, h] = wall('art1', '#b9c4bd'); g.fillStyle = '#5b2a91'; g.beginPath(); g.arc(x + 210, y + 200, 150, 0, 7); g.fill(); g.fillStyle = '#efeaf6'; g.beginPath(); g.ellipse(x + 210, y + 200, 82, 112, 0, 0, 7); g.fill(); g.fillStyle = '#5b2a91'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + 210 + s * 36, y + 180, 24, 11, s * .3, 0, 7); g.fill(); } glow('سچ کہاں ہے؟', x + 680, y + 235, '120px "Urdu Typesetting","Segoe UI",Arial', '#ffd23e', 6); g.restore();
  [x, y, w, h] = wall('art2', '#d2b59a'); g.fillStyle = '#e9e4d6'; for (let i = 0; i < 7; i++) { g.save(); g.translate(x + 90 + i * 140, y + 200 + r() * 40); g.rotate((r() - .5) * .16); g.fillStyle = ['#e9e4d6', '#d84c3a', '#2f6fb0', '#e8b23a'][i % 4]; g.fillRect(-52, -80, 104, 150); g.fillStyle = i % 4 ? '#fff' : '#222'; g.fillRect(-38, -60, 76, 58); for (let j = 0; j < 4; j++) g.fillRect(-38, 12 + j * 13, 40 + r() * 36, 6); g.restore(); } g.restore();
  [x, y, w, h] = noise('pitch', '#a5906e', 300, 60); g.strokeStyle = 'rgba(245,240,225,.85)'; g.lineWidth = 9; for (const q of [110, 914]) { g.beginPath(); g.moveTo(x + q, y + 40); g.lineTo(x + q, y + 344); g.stroke(); } g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
export function buildYard(ctx) {
  const r = rng(77), b = new Batcher('yard'), mat = new THREE.MeshStandardMaterial({ map: paint(r), roughness: .9 }), aMat = mat.clone(), art = new Batcher('yardart'); aMat.alphaTest = .4;
  const uv = (g, k) => { const [x, y, w, h] = REG[k], a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, (x + 3 + a.getX(i) * (w - 6)) / A, 1 - (y + h - 3 - a.getY(i) * (h - 6)) / 1280); return g; };
  const box = (k, x, y, z, w, h, d, c = 0xffffff, ry = 0, rx = 0) => b.add(uv(new THREE.BoxGeometry(w, h, d), k), mat, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z), c);
  const col = (x, z, w, d) => ctx.colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  // walls on the alley: [side, z0, z1, tint, pic]
  for (const [s, z0, z1, tint, pic] of [[-1, -20, -3, 0xe8dcc4, 'art1'], [-1, 3, 20, 0xd9cdb8, 'art0'], [1, -20, -9, 0xc9d4cc, 'art2'], [1, 9, 20, 0xe2cdb4, null]]) {
    const n = Math.round((z1 - z0) / 3), l = (z1 - z0) / n, x = s * 5.35;
    for (let i = 0; i < n; i++) box('plaster', x, 1.4, z0 + l * (i + .5), .3, 2.8, l, tint);
    box('concrete', x, 2.87, (z0 + z1) / 2, .46, .14, z1 - z0); col(x, (z0 + z1) / 2, .5, z1 - z0);
    if (pic) art.add(uv(new THREE.PlaneGeometry(6.6, 2.4), pic), aMat, new THREE.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(x - s * .19, 1.42, (z0 + z1) / 2), 0xffffff);
  }
  box('gate', -5.35, 1.4, 0, .12, 2.7, 5.9); col(-5.35, 0, .5, 6); for (const z of [-3.1, 3.1]) box('concrete', -5.35, 1.6, z, .5, 3.2, .5);
  // sheds: x, z, w, d, h, wall tint, roof tint
  for (const [x, z, w, d, h, c, q] of [[-34.5, -14.5, 10, 9, 3.6, 0xd8b69a, 0xb9c6cc], [-24, -16, 9, 6.5, 3, 0xbccabf, 0xc99a7c], [-35.5, 13, 8, 12, 4.2, 0xd6cba6, 0xaeb8bf], [-23.5, 16.4, 12, 6, 3.1, 0xc7b0a0, 0xc2c6c4], [33.5, -14.5, 11, 9, 3.8, 0xc3cdd2, 0xb98f74], [34.5, 13.5, 9, 11, 3.4, 0xddc9a4, 0xb5bfc4], [18, 15, 14, 6, 3, 0xcdbba9, 0xa9b6bb]]) {
    box('plaster', x, CURB_H + h / 2 - .05, z, w, h, d, c); const n = 3; for (let i = 0; i < n; i++) box('tin', x - w / 2 + (i + .5) * w / n, CURB_H + h + .2 + (i % 2) * .05, z, w / n + .16, .08, d + .7, q, 0, .05);
    const f = x < 0 ? 1 : -1; box('gate', x + f * (w / 2 + .05), CURB_H + 1.15, z, .1, 2.3, 2.2, 0xd0d8d0); for (let i = 0; i < 4; i++) box('concrete', x + (r() - .5) * w * .8, CURB_H + h + .62, z + (r() - .5) * d * .6, .5, .24, .36, 0xb0a090, r());
    col(x, z, w, d);
  }
  // cricket pitch: strip, crate wickets, tyre stack
  b.add(uv(new THREE.PlaneGeometry(15, 3.2).rotateX(-Math.PI / 2), 'pitch'), mat, new THREE.Matrix4().makeTranslation(-17, CURB_H + .035, 2), 0xffffff);
  for (const x of [-23.4, -10.6]) for (let i = 0; i < 3; i++) box('gate', x, CURB_H + .36, 1.78 + i * .22, .05, .72, .05, 0xffe0b0);
  for (let i = 0; i < 22; i++) { const e = i % 2, x = e ? 25.5 + r() * 4 : -28 + r() * 20, z = e ? -7 + r() * 14 : (r() > .5 ? 9 : -10) + r() * 2; const s = .4 + r() * .4; box('plaster', x, CURB_H + s * .4, z, s, s * .8, s * 1.2, [0xd9a06a, 0xc4cfc6, 0xe0d2b0][i % 3], r() * 3); }
  // low houses between the block and the skyline, so there is no wasteland seen from above
  const TINT = [0xd8c3a4, 0xc7b39c, 0xb9c4c0, 0xd2a98c, 0xcfcab8, 0xa9b7bf];
  const house = (x, z) => { const w = 7 + r() * 5, d = 7 + r() * 5, h = 4 + r() * 8 | 0, c = TINT[r() * 6 | 0]; box('house', x, h / 2, z, w, h, d, c); box('concrete', x, h + .12, z, w + .3, .26, d + .3, 0xb8ab9c); if (r() > .4) box('plaster', x + (r() - .5) * w * .5, h + 1.2, z + (r() - .5) * d * .5, 2.6, 2.2, 2.6, c); if (r() > .5) box('tin', x - w * .25, h + .8, z + d * .2, 1.3, 1.3, 1.3, 0x6f8ea8); };
  for (let z = -106; z <= 106; z += 11.5) for (const s of [-1, 1]) for (const q of [111, 123]) if (Math.abs(Math.abs(z) - 47) > 13) house(s * (q + r() * 2), z + r());
  for (let x = -95; x <= 95; x += 12) for (const s of [-1, 1]) if (Math.abs(Math.abs(x) - 67) > 13) house(x + r(), s * (93 + r() * 2)), house(x + r(), s * (105 + r() * 2));
  b.finish(ctx.scene, { cast: false }); art.finish(ctx.scene, { cast: false });
}
