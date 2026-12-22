// One 2048 canvas atlas with every painted thing on the street: bus art, rickshaw backs, plates, boards, billboards.
import * as THREE from 'three';
import { rng } from '../layout.js';
const S = 2048, UR = '"Urdu Typesetting","Noto Nastaliq Urdu","Segoe UI",Arial', EN = '"Arial Black","Segoe UI",Arial';
const REG = {
  busSide: [0,0,1536,230], busBand: [0,236,1536,66], amb: [1552,0,480,110], ambBack: [1552,120,200,110], busRoute: [1770,120,260,100],
  s0:[0,320,248,248], s1:[256,320,248,248], s2:[512,320,248,248], s3:[768,320,248,248], s4:[1024,320,248,248], s5:[1280,320,248,248], s6:[1536,320,248,248], s7:[1792,320,248,248],
  bb0:[0,592,760,376], bb1:[768,592,760,376], bb2:[0,976,760,376], bb3:[768,976,760,376],
  busRear:[1544,592,500,500], busCrown:[1544,1104,500,240],
  r0:[0,1376,300,240], r1:[310,1376,300,240], r2:[620,1376,300,240], chai:[936,1376,540,110], fruit:[936,1500,540,110], juice:[1490,1376,540,110], paan:[1490,1500,540,110],
  c0:[0,1648,500,120], c1:[512,1648,500,120], c2:[1024,1648,500,120], c3:[1536,1648,500,120],
  man:[0,1790,180,180], warn:[200,1790,400,90], keep:[620,1790,400,90],
};
for (let i = 0; i < 12; i++) REG['p' + i] = [i*140, 1984, 132, 56];
export function region(n) { const [x, y, w, h] = REG[n], e = 1.5; return [(x+e)/S, 1-(y+h-e)/S, (x+w-e)/S, 1-(y+e)/S]; }
let tex;
export function atlasTexture() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d'));
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
function draw(g) {
  const R = rng(77);
  const at = (n, f) => { const [x, y, w, h] = REG[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const text = (t, x, y, s, c, o = {}) => { g.save(); g.font = `${o.w || 700} ${s}px ${o.en ? EN : UR}`; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.direction = o.en ? 'ltr' : 'rtl';
    const mw = g.measureText(t).width, k = o.max && mw > o.max ? o.max / mw : 1; g.translate(x, y); g.scale(k, k);
    if (o.s) { g.lineJoin = 'round'; g.lineWidth = o.sw || 6; g.strokeStyle = o.s; g.strokeText(t, 0, 0); } g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };
  const flower = (x, y, r, a, b, n = 8) => { for (let k = 0; k < 2; k++) { g.fillStyle = k ? b : a; const q = k ? r*.62 : r; for (let i = 0; i < n; i++) { const t = i/n*6.283 + k*.4; g.beginPath(); g.ellipse(x + Math.cos(t)*q*.55, y + Math.sin(t)*q*.55, q*.48, q*.27, t, 0, 7); g.fill(); } } g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x, y, r*.2, 0, 7); g.fill(); };
  const leaf = (x, y, l, t, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(t)*l/2, y + Math.sin(t)*l/2, l/2, l*.2, t, 0, 7); g.fill(); };
  const diamonds = (y, h, w, cs) => { const n = Math.round(w / h), q = w / n; for (let i = 0; i < n; i++) { fill(cs[i % cs.length], i*q, y, q+1, h); g.fillStyle = cs[(i+1) % cs.length]; g.beginPath(); g.moveTo(i*q+q/2, y+2); g.lineTo(i*q+q-2, y+h/2); g.lineTo(i*q+q/2, y+h-2); g.lineTo(i*q+2, y+h/2); g.fill(); } };
  const scallop = (y, r, w, c, d = 1) => { g.fillStyle = c; for (let x = r; x < w + r; x += r*2) { g.beginPath(); g.arc(x, y, r, 0, Math.PI, d < 0); g.fill(); } };
  const wear = (w, h, n = 60) => { for (let i = 0; i < n; i++) { const a = R(); g.fillStyle = a < .5 ? `rgba(40,28,18,${.05+R()*.14})` : `rgba(230,220,200,${.03+R()*.08})`; g.fillRect(R()*w, R()*h, 1 + R()*3, 3 + R()*h*.3); } const q = g.createLinearGradient(0, h*.6, 0, h); q.addColorStop(0, 'rgba(50,38,26,0)'); q.addColorStop(1, 'rgba(50,38,26,.38)'); g.fillStyle = q; g.fillRect(0, 0, w, h); };
  const star = (x, y, r, c, n = 5) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n*2; i++) { const t = i/n*Math.PI - Math.PI/2, q = i % 2 ? r*.42 : r; g.lineTo(x + Math.cos(t)*q, y + Math.sin(t)*q); } g.fill(); };
  const peacock = (x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s*f, s); for (let i = 0; i < 9; i++) { const t = -2.9 + i*.23; leaf(0, 0, 62, t, i % 2 ? '#0fa37a' : '#1874c9'); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(Math.cos(t)*52, Math.sin(t)*52, 5, 0, 7); g.fill(); g.fillStyle = '#c2185b'; g.beginPath(); g.arc(Math.cos(t)*52, Math.sin(t)*52, 2.4, 0, 7); g.fill(); }
    g.fillStyle = '#1456b8'; g.beginPath(); g.ellipse(6, 2, 20, 11, -.35, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#1456b8'; g.beginPath(); g.moveTo(18, -4); g.quadraticCurveTo(32, -16, 26, -34); g.stroke(); g.beginPath(); g.arc(27, -36, 6, 0, 7); g.fill(); g.fillStyle = '#ffb300'; g.beginPath(); g.moveTo(32, -38); g.lineTo(42, -34); g.lineTo(32, -33); g.fill(); g.restore(); };
  at('busSide', (w, h) => {
    fill('#b3141d', 0, 0, w, h); diamonds(0, 26, w, ['#ffd23a','#0d7a4d','#f2f0e6','#1456b8']); scallop(26, 13, w, '#f2f0e6'); scallop(26, 8, w, '#1456b8');
    diamonds(h-24, 24, w, ['#0d7a4d','#ffd23a','#d81b60','#f2f0e6']);
    const P = 6, q = w / P; for (let i = 0; i < P; i++) { const x = i*q; g.fillStyle = ['#0b5d8c','#0d7a4d','#e8a600','#7b1fa2','#0b5d8c','#0d7a4d'][i]; g.beginPath(); g.roundRect(x+12, 48, q-24, h-84, 26); g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffe9a0'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(x+21, 57, q-42, h-102, 18); g.stroke();
      const cx = x+q/2, cy = 48+(h-84)/2; if (i % 3 === 1) { peacock(cx-10, cy+16, .95, 1); } else if (i % 3 === 2) { text(['ماشاءاللہ','نووا سٹی'][i > 3 ? 1 : 0], cx, cy, 56, '#fff', { s:'#7a0d12', max: q-70 }); } else { flower(cx, cy, 44, '#ff4f8b', '#fff0f5'); flower(cx-66, cy+6, 26, '#ff9800', '#ffe082'); flower(cx+66, cy+6, 26, '#ff9800', '#ffe082'); for (const s of [-1,1]) { leaf(cx+s*30, cy+34, 40, s>0?.3:2.8, '#7ed957'); leaf(cx+s*36, cy-30, 34, s>0?-.4:3.5, '#7ed957'); } }
      star(x, 124, 13, '#ffd23a', 8); }
    wear(w, h, 160);
  });
  at('busBand', (w, h) => { fill('#0d5fa8', 0, 0, w, h); diamonds(0, 14, w, ['#ffd23a','#d81b60']); diamonds(h-14, 14, w, ['#f2f0e6','#0d7a4d']); for (let i = 0; i < 8; i++) { const x = (i+.5)*w/8; i % 2 ? flower(x, h/2, 17, '#ff4f8b', '#fff') : text(i % 4 ? 'لانڈھی · صدر · ٹاور' : 'W-11', x, h/2, i % 4 ? 26 : 28, '#fff6c8', i % 4 ? { max: 180 } : { en: 1 }); } wear(w, h, 50); });
  at('busRear', (w, h) => { fill('#0d6b46', 0, 0, w, h); diamonds(0, 30, w, ['#ffd23a','#b3141d','#f2f0e6']); diamonds(h-30, 30, w, ['#ffd23a','#1456b8','#f2f0e6']); g.lineWidth = 8; g.strokeStyle = '#ffe9a0'; g.fillStyle = '#7ec8e8'; g.beginPath(); g.roundRect(40, 50, w-80, 250, 30); g.fill(); g.stroke();
    const q = g.createLinearGradient(0, 50, 0, 300); q.addColorStop(0, '#f59f58'); q.addColorStop(.55, '#f6d58c'); q.addColorStop(1, '#2d8f77'); g.fillStyle = q; g.beginPath(); g.roundRect(46, 56, w-92, 238, 26); g.fill();
    g.fillStyle = '#5a6f8f'; g.beginPath(); g.moveTo(60, 240); g.lineTo(150, 110); g.lineTo(220, 200); g.lineTo(300, 90); g.lineTo(440, 240); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(300, 90); g.lineTo(328, 124); g.lineTo(300, 134); g.lineTo(276, 126); g.fill(); g.fillStyle = '#1f7a63'; g.fillRect(52, 236, w-104, 52); peacock(170, 250, 1.3, 1); flower(360, 256, 30, '#ff4f8b', '#fff'); flower(410, 264, 22, '#ff9800', '#fff');
    text('ماں کی دعا جنت کی ہوا', w/2, 342, 48, '#fff6c8', { s:'#7a0d12', max: w-50 }); text('ہارن دیں راستہ لیں', w/2, 418, 48, '#ffd23a', { s:'#10304a', max: w-90 }); flower(48, 420, 24, '#ff4f8b', '#fff'); flower(w-48, 420, 24, '#ff4f8b', '#fff'); wear(w, h, 90); });
  at('busCrown', (w, h) => { fill('#b3141d', 0, 0, w, h); diamonds(h-26, 26, w, ['#ffd23a','#0d7a4d','#f2f0e6']); diamonds(0, 20, w, ['#1456b8','#ffd23a']); g.fillStyle = '#ffd23a'; g.beginPath(); g.ellipse(w/2, h/2, 118, 66, 0, 0, 7); g.fill(); g.fillStyle = '#10304a'; g.beginPath(); g.ellipse(w/2, h/2, 106, 56, 0, 0, 7); g.fill(); text('W-11', w/2, h/2, 62, '#fff', { en: 1 }); peacock(90, h/2+34, 1.05, -1); peacock(w-90, h/2+34, 1.05, 1); wear(w, h, 40); });
  at('busRoute', (w, h) => { fill('#f4f0dd', 0, 0, w, h); text('صدر · ٹاور', w/2, h/2, 52, '#b3141d', { max: w-20 }); });
  at('amb', (w, h) => { fill('#f2f2ee', 0, 0, w, h); fill('#0b8f55', 0, 0, w, 16); fill('#0b8f55', 0, h-16, w, 16); text('ایمبولینس', 130, h/2, 54, '#c1121f'); text('AMBULANCE', 345, h/2, 32, '#c1121f', { en: 1, max: 240 }); });
  at('ambBack', (w, h) => { fill('#f2f2ee', 0, 0, w, h); text('ایمبولینس', w/2, h/2, 52, '#c1121f', { max: w-20 }); });
  // hand painted boards
  const board = (n, bg, fg, t1, t2, en, deco) => at(n, (w, h) => { fill(bg, 0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(10, 10, w-20, h-20); text(t1, w/2, 82, 74, fg, { max: w-46 }); if (t2) text(t2, w/2, 156, 42, deco || fg, { max: w-46 }); if (en) text(en, w/2, 210, 27, fg, { en: 1, max: w-50 }); wear(w, h, 70); });
  board('s0','#f3e6c4','#a3161c','گرم چائے','پراٹھا · انڈا','GARAM CHAI','#0d5f3c'); board('s1','#0f4c81','#ffe27a','پنکچر','ہوا بھریں','TYRE WORKS','#fff');
  board('s2','#146b3a','#fff3c9','پان شاپ','میٹھا پان','PAAN','#ffd23a'); board('s3','#fff','#1456b8','موبائل','ریپیرنگ','MOBILE REPAIR','#c1121f');
  board('s4','#f7c32e','#7a1010','تازہ جوس','گنے کا رس','FRESH JUICE','#0d5f3c'); board('s5','#7a1520','#ffe9b0','بریانی','گرما گرم','BIRYANI','#fff');
  board('s6','#e9e4d6','#1b1b1b','فوٹو کاپی','اسائنمنٹ پرنٹ','PHOTOCOPY','#c1121f'); board('s7','#0d6b6b','#fff','درزی','سلائی سینٹر','TAILOR','#ffe27a');
  const strip = (n, bg, fg, t, en, c2) => at(n, (w, h) => { fill(bg, 0, 0, w, h); diamonds(h-16, 16, w, [c2, fg]); text(t, w*.72, h/2-8, 66, fg, { max: w*.46 }); text(en, w*.25, h/2-6, 40, c2, { en: 1, max: w*.42 }); wear(w, h, 50); });
  strip('chai','#8c1a1f','#fff1c4','چائے خانہ','CHAI','#ffd23a'); strip('fruit','#14613a','#fff1c4','تازہ پھل','FRUIT','#ffb23a'); strip('juice','#e08a14','#3b1206','گنے کا رس','JUICE','#fff3d0'); strip('paan','#2b2f7a','#ffe9a8','پان کارنر','PAAN','#ff8fb3');
  // rickshaw backs
  [['r0','#0c7a43','#ffd23a','دیکھ مگر پیار سے'],['r1','#123f8a','#ffe27a','پاس کر یا برداشت کر'],['r2','#a3161c','#fff3c9','ماں کی دعا']].forEach(([n, bg, fg, t], i) => at(n, (w, h) => { fill(bg, 0, 0, w, h); diamonds(0, 22, w, [fg, '#d81b60', '#fff']); diamonds(h-22, 22, w, [fg, '#1874c9', '#fff']); text(t, w/2, 82, 50, fg, { s:'rgba(0,0,0,.6)', max: w-36 }); if (i === 1) peacock(w/2-12, 176, .9, 1); else { flower(w/2, 162, 38, '#ff4f8b', '#fff'); } flower(52, 166, 26, '#ff9800', '#ffe9a0'); flower(w-52, 166, 26, '#ff9800', '#ffe9a0'); wear(w, h, 50); }));
  // billboards
  at('bb0', (w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#5a1408'); q.addColorStop(1, '#d9741a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,214,140,.18)'; g.beginPath(); g.arc(190, 210, 180, 0, 7); g.fill();
    g.fillStyle = '#f7ead2'; g.beginPath(); g.moveTo(95, 170); g.lineTo(285, 170); g.quadraticCurveTo(275, 310, 190, 312); g.quadraticCurveTo(105, 310, 95, 170); g.fill(); g.lineWidth = 16; g.strokeStyle = '#f7ead2'; g.beginPath(); g.arc(292, 220, 32, -1.4, 1.5); g.stroke(); g.fillStyle = '#a8581c'; g.beginPath(); g.ellipse(190, 172, 95, 18, 0, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.5)'; for (const x of [150, 195, 235]) { g.beginPath(); g.moveTo(x, 140); g.bezierCurveTo(x-24, 105, x+24, 90, x, 50); g.stroke(); }
    text('کوئل چائے', 530, 130, 130, '#fff3d0', { max: 400 }); text('اصلی ذائقہ، ہر شام', 530, 235, 54, '#ffd23a', { max: 400 }); text('KOYAL TEA', 530, 315, 44, '#fff', { en: 1, max: 380 }); });
  at('bb1', (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#071d4a'); q.addColorStop(1, '#0a8fb5'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,240,255,.35)'; g.lineWidth = 6; for (let i = 1; i < 8; i++) { g.beginPath(); g.arc(120, 330, i*56, -1.4, -.1); g.stroke(); } text('سب سے تیز نیٹ ورک', 480, 105, 76, '#fff', { max: 500 }); text('NOVA TEL', 480, 210, 78, '#7ff6ff', { en: 1, max: 480 }); text('100 GB  ·  Rs 999', 480, 300, 40, '#ffe27a', { en: 1 }); });
  at('bb2', (w, h) => { fill('#0d5a3c', 0, 0, w, h); fill('#f3efe0', 0, 0, 270, h); g.fillStyle = '#c79a2b'; g.beginPath(); g.arc(135, 180, 88, 0, 7); g.fill(); g.fillStyle = '#0d5a3c'; g.fillRect(85, 205, 100, 14); for (let i = 0; i < 4; i++) g.fillRect(92+i*25, 160, 12, 44); g.beginPath(); g.moveTo(78, 156); g.lineTo(135, 118); g.lineTo(192, 156); g.fill(); text('NOVA BANK', 135, 315, 34, '#0d5a3c', { en: 1 }); text('آپ کا پیسہ محفوظ', 510, 140, 96, '#fff', { max: 440 }); text('Aap ka paisa, hamari zimmedari', 510, 250, 30, '#ffe27a', { en: 1, max: 440 }); });
  at('bb3', (w, h) => { fill('#121318', 0, 0, w, h); for (let i = -4; i < 14; i++) { g.fillStyle = i % 2 ? '#f3c21b' : '#121318'; g.beginPath(); g.moveTo(i*60, 0); g.lineTo(i*60+60, 0); g.lineTo(i*60+30, 30); g.lineTo(i*60-30, 30); g.fill(); g.beginPath(); g.moveTo(i*60, h-30); g.lineTo(i*60+60, h-30); g.lineTo(i*60+30, h); g.lineTo(i*60-30, h); g.fill(); } text('مشکوک لنک نہ کھولیں', w/2, 130, 96, '#fff', { max: 680 }); text('CYBER CRIME WING', w/2, 226, 56, '#ff4d4d', { en: 1 }); text('OTP kisi ko mat batayen', w/2, 296, 34, '#ffe27a', { en: 1 }); });
  // containers: letters only, transparent ground
  [['c0','NOVA CARGO'],['c1','BAHR LINES'],['c2','KSL 204417'],['c3','INDUS FREIGHT']].forEach(([n, t]) => at(n, (w, h) => { text(t, w/2, h/2, 84, '#e9e6dc', { en: 1, max: w-20 }); }));
  at('man', (w, h) => { fill('#5b4a3a', 0, 0, w, h); });
  at('warn', (w, h) => { for (let i = -2; i < 9; i++) { g.fillStyle = i % 2 ? '#d8261e' : '#efe9da'; g.beginPath(); g.moveTo(i*60, 0); g.lineTo(i*60+60, 0); g.lineTo(i*60+20, h); g.lineTo(i*60-40, h); g.fill(); } wear(w, h, 60); });
  at('keep', (w, h) => { fill('#c1121f', 0, 0, w, h); text('راستہ بند ہے', w/2, h/2, 60, '#fff', { max: w-20 }); });
  for (let i = 0; i < 12; i++) at('p' + i, (w, h) => { const y = i > 7; fill(y ? '#f0c419' : i % 3 ? '#efeee8' : '#141414', 0, 0, w, h); const k = y || i % 3 ? '#111' : '#eee'; g.strokeStyle = k; g.lineWidth = 3; g.strokeRect(3, 3, w-6, h-6); text(['ABK','BLR','KFC-2','AXT','NVA','DTU','BGN','CTR','D','JF','PA','KV'][i].replace('KFC-2','KDZ') + '-' + (101 + ((R()*890)|0)), w/2, h/2+2, 30, k, { en: 1, max: w-14 }); });
}
