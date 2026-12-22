// Story flow, HUD, missions, hack screens. Integrator owns this file.
import * as THREE from 'three';
import { STOPS, SPAWN, PLOTS } from './layout.js';
import { CAST, OPENING, HIDEOUT, LEVELS, FINALE, BUSTED, MAP15 } from './story.js';
import { Portrait, IMG, loadArt } from './portraits.js';
import { HACKS, HACK_W, HACK_H } from './hacks.js';
import { route, routeLength, ahead } from './route.js';
import { makeSound } from './sound.js';

const el = (cls, html = '', p) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; p?.append(e); return e; };

export function buildGame(ctx) {
  const { state, scene, camera, params } = ctx, ui = document.getElementById('ui'), snd = makeSound(ctx), sfx = k => snd.play(k);
  const S = { level: -1, money: 0, obey: 0, save: 0, shards: 0, met: new Set() };
  let t = 0, view = null; // view: {root, key(code), update(dt)}
  const show = v => { view?.root.remove(); view = v; if (v) ui.append(v.root); };
  const isGo = c => c === 'Space' || c === 'Enter' || c === 'NumpadEnter';

  // ---------- HUD ----------
  const hud = el('hud', `<div class="edge"></div><div class="obj"><small></small><b></b><span></span></div>
    <div class="trace"><label>TRACE</label><i><u></u></i></div>
    <div class="ghostbar"><label>GHOST MODE <kbd>SPACE</kbd></label><i><u></u></i></div>
    <div class="spd"><b>0</b> km/h</div><div class="gain">+Rs 500, trace kam</div><canvas class="map" width="260" height="210"></canvas><div class="toast"></div>
    <div class="arrow"><svg viewBox="-20 -20 40 40" width="46"><path d="M0-16 13 12 0 5-13 12Z"/></svg><em></em></div>`, ui);
  const q = s => hud.querySelector(s);
  const H = { small: q('.obj small'), b: q('.obj b'), span: q('.obj span'), tr: q('.trace u'), trw: q('.trace'), gh: q('.ghostbar u'), ghw: q('.ghostbar'), sp: q('.spd b'), toast: q('.toast'), arr: q('.arrow'), svg: q('.arrow svg'), dist: q('.arrow em'), edge: q('.edge'), gain: q('.gain') };
  let toastT = 0;
  const toast = (s, d = 3) => { H.toast.textContent = s; H.toast.classList.add('on'); toastT = d; };
  const objective = (a, b, c) => { H.small.textContent = a; H.b.textContent = b; H.span.textContent = c; };

  // ---------- minimap ----------
  const mg = q('.map').getContext('2d'), base = document.createElement('canvas'); base.width = 260; base.height = 210;
  const MX = x => 130 + x * 1.2, MZ = z => 105 + z * 1.2;
  {
    const g = base.getContext('2d'); g.beginPath(); g.roundRect(0, 0, 260, 210, 12); g.clip();
    g.fillStyle = '#0a111d'; g.fillRect(0, 0, 260, 210); g.fillStyle = '#34465f';
    for (const s of [-1, 1]) { g.fillRect(MX(-104), MZ(s * 47) - 8, 250, 16); g.fillRect(MX(s * 67) - 8, MZ(-84), 16, 202); }
    g.fillRect(MX(-4), MZ(-40), 9, 96); g.fillStyle = '#18243a';
    for (const p of PLOTS) g.fillRect(MX(p.x0), MZ(p.z0), (p.x1 - p.x0) * 1.2 - 1, (p.z1 - p.z0) * 1.2 - 1);
  }

  // ---------- target beacon + holographic contact ----------
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
  const pillarMat = new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: 0 }, c: { value: new THREE.Color('#3dffa2') } }, vertexShader: VS,
    fragmentShader: 'varying vec2 v;uniform float t;uniform vec3 c;void main(){float a=pow(1.-v.y,2.2)*(.42+.25*step(.6,fract(v.y*9.-t*.7)));gl_FragColor=vec4(c*a,a);}' });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 9, 40, 1, true), pillarMat); pillar.position.y = 4.55; beacon.add(pillar);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add, color: '#3dffa2', opacity: .8 }));
  ring.position.y = .06; ring.renderOrder = 3; beacon.add(ring);
  // The art has dark backgrounds, so additive blending turns it into a hologram without cutting it out.
  const holoMat = new THREE.ShaderMaterial({ ...add, uniforms: { map: { value: null }, t: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: VS,
    fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float t;uniform vec3 c;void main(){vec2 u=v;
      float n=fract(sin(floor(u.y*70.)*12.99+floor(t*14.)*7.1)*4375.5);u.x+=(n>.965?.04:0.);vec3 k=texture2D(map,u).rgb;float l=dot(k,vec3(.3,.59,.11));k=pow(k,vec3(.72));k*=min(1.,.3/max(l,.01));l=min(pow(l,.72),.4);vec2 o=vec2(.006,.004);float g=length(vec2(dot(texture2D(map,u+vec2(o.x,0.)).rgb-texture2D(map,u-vec2(o.x,0.)).rgb,vec3(.33)),dot(texture2D(map,u+vec2(0.,o.y)).rgb-texture2D(map,u-vec2(0.,o.y)).rgb,vec3(.33))));
      float e=smoothstep(0.,.24,v.x)*smoothstep(1.,.76,v.x)*smoothstep(0.,.1,v.y)*smoothstep(1.,.93,v.y);float s=.72+.28*sin(v.y*420.-t*6.);
      gl_FragColor=vec4((mix(k,c*l*1.9,.35)*smoothstep(.05,.3,l)*1.9+c*(smoothstep(.03,.3,g)*.9+smoothstep(.03,.2,l)*.12))*e*s,1.);}` });
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.8), holoMat); beacon.add(holo);
  const texs = {};
  const holoTex = k => texs[k] ||= (() => { const x = new THREE.Texture(IMG[k]); x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x; })();
  const CONTACT = { hideout: 'vex', hospital: 'kabir', bank: 'mira', university: 'razor' };

  // ---------- cyber crime drones ----------
  const drones = [], RAD = 3.6, HGT = 6.5;
  {
    const bodyG = new THREE.SphereGeometry(.42, 14, 10).scale(1.25, .5, 1.25), rotG = new THREE.TorusGeometry(.38, .045, 6, 18).rotateX(Math.PI / 2), eyeG = new THREE.SphereGeometry(.16, 8, 6);
    const coneG = new THREE.CylinderGeometry(.25, RAD, HGT, 32, 1, true), scanG = new THREE.RingGeometry(RAD - .3, RAD, 40).rotateX(-Math.PI / 2);
    const dMat = new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: .4, metalness: .5 }), eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b4d });
    const coneMat = new THREE.MeshBasicMaterial({ ...add, color: 0xff3348, opacity: .1, side: THREE.FrontSide }), scanMat = new THREE.MeshBasicMaterial({ ...add, color: 0xff3348, opacity: .5 });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), body = new THREE.Group(); body.add(new THREE.Mesh(bodyG, dMat));
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = new THREE.Mesh(rotG, dMat); m.position.set(a * .72, .12, b * .72); body.add(m); }
      const e = new THREE.Mesh(eyeG, eyeMat); e.position.y = -.2; body.add(e); body.position.y = HGT;
      const c = new THREE.Mesh(coneG, coneMat); c.position.y = HGT / 2; const r = new THREE.Mesh(scanG, scanMat); r.position.y = .07; r.renderOrder = 3;
      g.add(body, c, r); g.visible = false; scene.add(g); drones.push({ g, body, s: 60 + i * 91.2, v: i % 2 ? -3.1 : 3.4 });
    }
  }
  const PER = 456; // length of the ring road centre line
  const loop = (s, side, o) => {
    s = ((s % PER) + PER) % PER;
    if (s < 134) return o.set(-67 + s, 0, 47 - side); s -= 134;
    if (s < 94) return o.set(67 - side, 0, 47 - s); s -= 94;
    if (s < 134) return o.set(67 - s, 0, -47 + side); s -= 134;
    return o.set(-67 + side, 0, -47 + s);
  };

  // ---------- data packets ----------
  const NP = 14, pk = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34), new THREE.MeshStandardMaterial({ color: 0x053c3c, emissive: 0x0fb8b0, emissiveIntensity: .75, roughness: .25, metalness: .3, flatShading: true }), NP);
  pk.frustumCulled = false; pk.count = 0; scene.add(pk);
  const packs = Array.from({ length: NP }, () => ({ p: new THREE.Vector3(), on: false }));
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Qr = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  const spawnPacks = () => { packs.forEach((k, i) => { loop(i * PER / NP + 14, i % 3 - 1, k.p); k.on = true; }); pk.count = NP; };

  // ---------- ride ----------
  let bustCd = 0;
  const freeze = () => { state.paused = true; state.hide3d = true; };
  const leave = () => { hud.classList.remove('on'); state.mode = 'scene'; };
  function ride() {
    show(null); hud.classList.add('on'); state.mode = 'ride'; state.paused = state.hide3d = false; ctx.keys.Space = false;
    beacon.visible = !!state.target;
    if (state.target) {
      const s = STOPS[state.target], c = CAST[CONTACT[state.target]]; beacon.position.set(s.x, 0, s.z);
      holoMat.uniforms.map.value = holoTex(c.img); holoMat.uniforms.c.value.set(c.color); pillarMat.uniforms.c.value.set(c.color); ring.material.color.set(c.color);
    }
    const n = S.level < 0 ? 1 : 2 + S.level; drones.forEach((d, i) => { d.g.visible = i < n; });
  }
  const snapRoad = (x, z) => Math.abs(x) < 5 && Math.abs(z) < 40 ? [x * .3, z] : route(x, z, 0, 0)[0];
  function busted() {
    bustCd = 3; leave();
    dialogue(BUSTED, () => { const p = ctx.player, a = snapRoad(p.pos.x, p.pos.z); p.reset(a[0], a[1], p.heading); drones.forEach((d, i) => { for (let k = 0; k < 40; k++) { d.s += 12; loop(d.s, 0, V); if (Math.hypot(V.x - a[0], V.z - a[1]) > 45 + i * 8) break; } }); state.trace = 25; S.money = Math.max(0, S.money - 5000); ride(); toast('Rs 5,000 jurmana. Laal ghere se bacho.'); });
  }
  function arrive(k) {
    leave(); beacon.visible = false; sfx('win'); state.target = null;
    if (k === 'hideout') hideout(); else mission(LEVELS.findIndex(l => l.stop === k));
  }
  function updateRide(dt) {
    const p = ctx.player, pos = p?.pos; if (!pos) return;
    const sp = Math.abs(p.speed || 0), ghost = state.ghost > .4; let seen = false;
    pillarMat.uniforms.t.value = holoMat.uniforms.t.value = t;
    holo.rotation.y = Math.atan2(camera.position.x - beacon.position.x, camera.position.z - beacon.position.z); holo.position.y = 5.3 + Math.sin(t * 1.3) * .15;
    drones.forEach((d, i) => {
      if (!d.g.visible) return;
      if (state.mode === 'ride') d.s += d.v * dt;
      loop(d.s, 2.6 * Math.sin(d.s * .05 + i), d.g.position);
      d.body.position.y = HGT + Math.sin(t * 2 + i) * .15; d.body.rotation.set(Math.sin(t * 1.4 + i) * .08, t * .6, .08 * Math.cos(t + i));
      if (Math.hypot(d.g.position.x - pos.x, d.g.position.z - pos.z) < RAD + .2) seen = true;
    });
    if (state.mode === 'ride') {
      state.trace = Math.max(0, Math.min(100, state.trace + (seen ? (ghost ? 5 : 38) : -3.5) * dt));
      if (seen && !ghost && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) sfx('alarm');
      if (state.trace >= 100 && bustCd <= 0) return busted();
      for (const k of packs) if (k.on && Math.hypot(k.p.x - pos.x, k.p.z - pos.z) < 1.7) { k.on = false; S.money += 500; state.trace = Math.max(0, state.trace - 12); sfx('get'); H.gain.classList.remove('on'); void H.gain.offsetWidth; H.gain.classList.add('on'); }
      if (state.target) {
        const s = STOPS[state.target];
        const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < 5 && sp < 9) return arrive(state.target);
        if (d < 7 + sp * sp / 22 && sp > 7 && toastT <= 0.1 && (s.x - pos.x) * Math.sin(p.heading) + (s.z - pos.z) * Math.cos(p.heading) > 0) toast('Brake! Neeche wala arrow', .6);
      }
    }
    bustCd -= dt;
    packs.forEach((k, i) => { V.copy(k.p); V.y = k.on ? .75 + Math.sin(t * 2.2 + i) * .14 : -50; Qr.setFromAxisAngle(UP, t * 1.6 + i); M.compose(V, Qr, ONE); pk.setMatrixAt(i, M); });
    pk.instanceMatrix.needsUpdate = true;
    if (state.mode === 'ride') updateHud(p, pos, sp, seen && !ghost);
  }
  let way = null, wayT = 0;
  function updateHud(p, pos, sp, hot) {
    if (state.target && (wayT -= 1) <= 0) { wayT = 8; const s = STOPS[state.target]; way = route(pos.x, pos.z, s.x, s.z); }
    const ch = p.ghost?.charge ?? 0;
    H.tr.style.transform = `scaleX(${state.trace / 100})`; H.trw.classList.toggle('hot', hot); H.edge.style.opacity = hot ? .9 : 0;
    H.gh.style.transform = `scaleX(${ch})`; H.ghw.classList.toggle('ready', ch >= .99); H.ghw.classList.toggle('live', !!p.ghost?.active);
    const k = String(Math.round(sp * 3.6)); if (H.sp.textContent !== k) H.sp.textContent = k;
    H.arr.style.display = state.target ? '' : 'none';
    mg.clearRect(0, 0, 260, 210); mg.drawImage(base, 0, 0);
    mg.fillStyle = '#45e6e0'; for (const c of packs) if (c.on) mg.fillRect(MX(c.p.x) - 1.5, MZ(c.p.z) - 1.5, 3, 3);
    mg.strokeStyle = '#ff4d5e'; mg.lineWidth = 2; for (const d of drones) if (d.g.visible) { mg.beginPath(); mg.arc(MX(d.g.position.x), MZ(d.g.position.z), 5, 0, 7); mg.stroke(); }
    if (state.target) {
      const s = STOPS[state.target], near = Math.hypot(s.x - pos.x, s.z - pos.z) < 16, q = near ? [s.x, s.z] : ahead(way, 15), dx = q[0] - pos.x, dz = q[1] - pos.z; camera.getWorldDirection(V);
      mg.strokeStyle = CAST[CONTACT[state.target]].color; mg.lineWidth = 3; mg.beginPath(); way.forEach((w, i) => i ? mg.lineTo(MX(w[0]), MZ(w[1])) : mg.moveTo(MX(w[0]), MZ(w[1]))); mg.stroke();
      H.svg.style.transform = `rotate(${Math.atan2(V.x, V.z) - Math.atan2(dx, dz)}rad)`;
      const m = Math.round(near ? Math.hypot(dx, dz) : routeLength(way)) + ' m'; if (H.dist.textContent !== m) H.dist.textContent = m;
      mg.fillStyle = CAST[CONTACT[state.target]].color; mg.beginPath(); mg.arc(MX(s.x), MZ(s.z), 5 + Math.sin(t * 5) * 1.5, 0, 7); mg.fill();
    }
    mg.save(); mg.translate(MX(pos.x), MZ(pos.z)); mg.rotate(Math.PI - p.heading); mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(6, 7); mg.lineTo(0, 3); mg.lineTo(-6, 7); mg.fill(); mg.restore();
  }

  // ---------- dialogue ----------
  function dialogue(lines, done, bg = '') {
    const root = el('stage ' + bg); if (bg) freeze();
    const right = new Portrait(lines.find(l => l[0] !== 'ayan')?.[0] ?? 'sys'), left = new Portrait('ayan');
    right.el.classList.add('r'); left.el.classList.add('l'); root.append(left.el, right.el);
    const hasA = lines.some(l => l[0] === 'ayan'); if (!hasA) left.el.style.display = 'none';
    const box = el('dlg', '<b></b><p></p><em>SPACE</em>', root), nm = box.children[0], tx = box.children[1]; let i = -1, n = 0, line;
    const next = () => {
      if (++i >= lines.length) return done();
      line = lines[i]; n = 0; const c = CAST[line[0]], a = line[0] === 'ayan'; nm.textContent = c.name; box.style.setProperty('--c', c.color); tx.textContent = '';
      if (!a) right.set(line[0]); left.el.classList.toggle('on', a); right.el.classList.toggle('on', !a);
    };
    show({ root,
      key(c) { if (!isGo(c)) return; if (n < line[1].length) { n = line[1].length; tx.textContent = line[1]; } else { sfx('next'); next(); } },
      update(dt) {
        const o = n | 0; n = Math.min(line[1].length, n + dt * 46);
        if ((n | 0) !== o) { tx.textContent = line[1].slice(0, n | 0); if ((n | 0) % 2) sfx('type'); (line[0] === 'ayan' ? left : right).talk = 1; }
        if (hasA) left.draw(t); right.draw(t);
      } });
    next();
  }

  // ---------- title ----------
  function title() {
    state.mode = 'title'; hud.classList.remove('on');
    const root = el('title', `<div class="tt"><h1 data-t="ZERO TRACE">ZERO TRACE</h1><h2>Hacker Circle</h2><p>Sheher ko hack karo, ya sheher ko bachao.<br>Choice tumhari hai.</p><button>SPACE dabao</button><small>Arrow keys: bike chalao<br>SPACE: Ghost Mode<br>M: awaaz, P: pause</small></div>`);
    const a = new Portrait('ayan', { full: true, w: 560, h: 760 }); a.el.classList.add('hero'); root.append(a.el);
    show({ root,
      key(c) { if (isGo(c)) { sfx('win'); ctx.debugCam = null; opening(); } },
      update() { const k = t * .05 - 2.2; ctx.debugCam = { pos: [Math.cos(k) * 84, 34 + Math.sin(t * .1) * 5, Math.sin(k) * 74], at: [0, 9, 0] }; a.draw(t); } });
    root.querySelector('button').onclick = () => { snd.start(); view.key('Space'); };
  }

  // ---------- opening: rainy room ----------
  function opening() {
    dialogue(OPENING, titleCut, 'roomy');
    const cv = document.createElement('canvas'); cv.className = 'room'; cv.width = 1280; cv.height = 720; const g = cv.getContext('2d');
    const drops = Array.from({ length: 90 }, (_, i) => ({ x: (i * 71.3) % 620, y: (i * 131.7) % 400, v: 570 + (i * 81) % 570 }));
    const lights = Array.from({ length: 150 }, (_, i) => ({ x: (i * 97.7) % 620, y: 210 + (i * 53.3) % 180, c: ['#ffb35c', '#ffd9a0', '#ff5fa8', '#5fd6ff', '#7dffb8'][i % 5], r: 2.5 + (i % 4) * 1.7 }));
    const lg = (cs, y1) => { const r = g.createLinearGradient(0, 0, 0, y1); cs.forEach((c, i) => r.addColorStop(i / (cs.length - 1), c)); return r; };
    const wall = lg(['#0c1322', '#060910'], 720), sky = lg(['#141b38', '#2b2850', '#5b3a5c'], 400);
    view.root.prepend(cv); const up = view.update;
    view.update = dt => {
      up(dt);
      g.fillStyle = wall; g.fillRect(0, 0, 1280, 720);
      g.save(); g.translate(330, 60); g.beginPath(); g.rect(0, 0, 620, 400); g.clip(); g.fillStyle = sky; g.fillRect(0, 0, 620, 400);
      for (let i = 0; i < 16; i++) { const h = 110 + (i * 67) % 170; g.fillStyle = i % 2 ? '#0d1226' : '#111730'; g.fillRect(i * 41 - 8, 400 - h, 44, h); }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; for (const l of lights) { g.fillStyle = l.c; g.beginPath(); g.arc(l.x, l.y, l.r, 0, 7); g.fill(); }
      g.strokeStyle = '#a9c4ff'; g.lineWidth = 1.2; g.beginPath(); for (const d of drops) { d.y += d.v * dt; if (d.y > 410) d.y = -20; g.moveTo(d.x, d.y); g.lineTo(d.x - 3, d.y + 20); } g.stroke(); g.restore();
      g.strokeStyle = '#1c2436'; g.lineWidth = 14; g.strokeRect(330, 60, 620, 400); g.beginPath(); g.moveTo(640, 60); g.lineTo(640, 460); g.lineWidth = 9; g.stroke();
      g.fillStyle = '#0b0f1a'; g.fillRect(0, 560, 1280, 160); g.fillStyle = '#19202f'; g.fillRect(0, 556, 1280, 8);
      const f = .85 + .1 * Math.sin(t * 7) * Math.sin(t * 3.1), r = g.createRadialGradient(640, 480, 20, 640, 480, 430); r.addColorStop(0, `rgba(61,255,162,${.32 * f})`); r.addColorStop(1, 'rgba(61,255,162,0)'); g.fillStyle = r; g.fillRect(200, 50, 880, 670);
      g.fillStyle = '#05080d'; g.beginPath(); g.roundRect(480, 370, 320, 190, 10); g.fill(); g.fillStyle = '#0b2a20'; g.fillRect(490, 380, 300, 170);
      g.fillStyle = '#3dffa2'; g.font = '13px Consolas,monospace'; const o = t * 3 | 0;
      for (let i = 0; i < 10; i++) { g.globalAlpha = .4 + .06 * i; g.fillText('0x' + ((i + o) * 48271 % 65536).toString(16).padStart(4, '0') + '  ZARA_FINAL.enc ' + '#'.repeat((i * 7 + o) % 14), 500, 398 + i * 16); } g.globalAlpha = 1;
    };
  }
  function titleCut() {
    const root = el('cut', '<h1 data-t="ZERO TRACE">ZERO TRACE</h1>'); sfx('ghost'); let k = 0;
    const go = () => {
      S.level = -1; state.target = 'hideout'; spawnPacks(); ctx.player.reset(SPAWN.x, SPAWN.z, SPAWN.h);
      objective('SHURUAAT', 'Hideout tak pohncho', 'Block ke beech wali gali me, chai dhabe ke saath'); ride(); toast('Upar wala arrow: race. Daayen, baayen: mur jao.', 6);
    };
    show({ root, key(c) { if (isGo(c) && k > .8) go(); }, update(dt) { k += dt; if (k > 3.2) go(); } });
  }

  // ---------- hideout ----------
  function hideout() {
    const ids = ['mira', 'kabir', 'razor', 'vex'], role = { mira: 'Social engineering', kabir: 'Hardware', razor: 'Rival hacker', vex: 'Circle ka leader' };
    const root = el('hide', '<header><b>HIDEOUT</b><span></span></header><div class="line"></div><footer>Arrow keys: chuno    SPACE: baat karo</footer>'), row = root.querySelector('.line'), tip = root.querySelector('header span');
    let i = Math.max(0, ids.findIndex(k => !S.met.has(k)));
    const ps = ids.map((id, k) => {
      const p = new Portrait(id, { full: true, w: 330, h: 540 }), c = el('card', '', row); c.style.setProperty('--c', CAST[id].color); c.append(p.el);
      el('nm', `<b>${CAST[id].name}</b><span>${role[id]}</span>`, c); c.onclick = () => { i = k; v.key('Space'); }; return { p, c };
    });
    const ref = () => {
      ps.forEach((x, k) => { x.c.classList.toggle('on', k === i); x.c.classList.toggle('met', S.met.has(ids[k])); });
      tip.textContent = S.met.size < 3 ? `Pehle team se mil lo (${3 - S.met.size} baaki), phir Vex` : 'Ab Vex se baat karo';
    };
    const v = { root,
      key(c) {
        if (c === 'ArrowLeft') { i = (i + 3) % 4; sfx('move'); } if (c === 'ArrowRight') { i = (i + 1) % 4; sfx('move'); } ref();
        if (!isGo(c)) return; const id = ids[i];
        if (id === 'vex' && S.met.size < 3) { sfx('bad'); tip.textContent = 'Vex: "Pehle meri team se milo."'; tip.classList.remove('sh'); void tip.offsetWidth; tip.classList.add('sh'); return; }
        sfx('next'); dialogue(HIDEOUT[id], () => { if (id === 'vex') return start(0); S.met.add(id); hideout(); }, 'den');
      },
      update() { const f = Math.floor(t * 60); ps.forEach((x, k) => { if (k === i || (f + k) % 3 === 0) x.p.draw(t); }); } };
    freeze(); show(v); ref();
  }
  function start(n) {
    S.level = n; const L = LEVELS[n]; state.target = L.stop; spawnPacks();
    ctx.weather?.set?.({ dusk: [.45, .7, .95][n], rain: [.25, .45, .75][n] }, 6);
    objective(`MISSION ${L.n} / 3`, L.title + ' pohncho', 'Laal drones se bacho. SPACE: Ghost Mode'); ride();
  }

  // ---------- hack ----------
  function mission(n) { S.level = n; state.trace = Math.min(state.trace, 40); dialogue(LEVELS[n].brief, () => hack(LEVELS[n]), 'den'); }
  function hack(L) {
    freeze(); state.mode = 'hack';
    const root = el('hack', `<header><b>${L.title}</b><div class="trace"><label>TRACE</label><i><u></u></i></div></header><div class="scr"></div><aside><p></p></aside><footer></footer>`); root.style.setProperty('--c', CAST[L.guide].color);
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = HACK_W * 1.25; cv.height = HACK_H * 1.25; g.scale(1.25, 1.25); root.querySelector('.scr').append(cv);
    const por = new Portrait(L.guide, { w: 330, h: 440 }); root.querySelector('aside').prepend(por.el);
    const sayEl = root.querySelector('aside p'), tr = root.querySelector('.trace u'), ft = root.querySelector('footer'); let hinted = false, end = 0, msg, lost, h;
    const o = { sfx,
      say(s) { sayEl.textContent = s; por.talk = 1.4; },
      trace(v) { state.trace = Math.min(100, state.trace + v); root.classList.remove('hit'); void root.offsetWidth; root.classList.add('hit'); },
      win() { sfx('win'); end = .001; msg = 'ACCESS GRANTED'; por.talk = 1; },
      fail(s) { sfx('bad'); end = .001; msg = 'TRACED'; lost = true; o.say(s); } };
    const mk = () => { end = 0; lost = false; h = new HACKS[L.hack](o); ft.textContent = h.help; };
    mk(); o.say({ route: 'Hari line ko server tak le jao.', cipher: 'Koi bhi 4 alag nishaan se shuru karo.', race: 'Tayyar? Main to paida hi tayyar hua tha.' }[L.hack]);
    show({ root, get puzzle() { return h; },
      key(k) {
        if (end) return;
        if (k === 'KeyH') { if (hinted) return o.say('Bas, ek hi hint thi.'); hinted = true; o.say('Ye lo. Ab aage khud dekho.'); sfx('ghost'); state.trace = Math.min(99, state.trace + 6); return h.hint(); }
        h.key(k === 'Enter' ? 'Space' : k);
      },
      update(dt) {
        if (!end) { state.trace += dt * (L.hack === 'race' ? .25 : .55); if (state.trace >= 100) { state.trace = 100; o.fail('Trace poora ho gaya. Saans lo, dobara karte hain.'); } }
        if (!lost) h.update(dt, t, ctx.keys);
        g.clearRect(0, 0, HACK_W, HACK_H); h.draw(g, t); por.draw(t); tr.style.transform = `scaleX(${state.trace / 100})`;
        if (!end) return;
        end += dt; const a = Math.min(1, end * 3);
        g.fillStyle = `rgba(7,12,20,${.85 * a})`; g.fillRect(0, 210, HACK_W, 140); g.globalAlpha = a; g.fillStyle = lost ? '#ff4d5e' : '#3dffa2'; g.font = '700 58px Bahnschrift,"Arial Narrow",Arial'; g.textAlign = 'center'; g.fillText(msg, HACK_W / 2, 300); g.globalAlpha = 1;
        if (end > 1.7) { if (lost) { state.trace = 30; mk(); } else { S.shards++; dialogue(L.dilemma, () => choice(L), 'den'); } }
      } });
  }
  function choice(L) {
    let i = -1; const root = el('choice', `<h3>Key Shard ${S.shards}/3 tumhare haath me hai</h3><div class="two"><div class="opt o"><b>${L.obey.t}</b><p>${L.obey.d}</p></div><div class="opt s"><b>${L.save.t}</b><p>${L.save.d}</p></div></div><footer>Daayen ya baayen: chuno    SPACE: faisla</footer>`), o = [...root.querySelectorAll('.opt')];
    const P = ['vex', 'zara'].map((id, k) => { const p = new Portrait(id, { w: 420, h: 620 }); p.el.classList.add(k ? 'pr' : 'pl'); root.prepend(p.el); return p; });
    const ref = () => [o, P.map(p => p.el)].forEach(l => l.forEach((e, k) => e.classList.toggle('on', k === i)));
    const v = { root, update() { P.forEach(p => p.draw(t)); }, key(c) {
      if (c === 'ArrowLeft') { i = 0; sfx('move'); } if (c === 'ArrowRight') { i = 1; sfx('move'); } ref();
      if (!isGo(c)) return; if (i < 0) return sfx('bad');
      const r = i ? L.save : L.obey; i ? S.save++ : S.obey++; S.money += r.money; sfx('next');
      dialogue(r.after, () => { state.trace = 0; if (S.level < 2) start(S.level + 1); else dialogue(FINALE, ending, 'den'); }, 'den');
    } };
    o.forEach((e, k) => e.onclick = () => { i = k; v.key('Space'); }); freeze(); show(v);
  }
  function ending() {
    const k = S.save === 3 ? ['WHITE HAT', '#45e6e0', 'Tum logon ko bachate ho. Sara tum par bharosa karne lagi hai.'] : S.obey === 3 ? ['BLACK HAT', '#ff4d5e', 'Circle me tumhara naam hai. Zara ab tumhari calls nahi uthayegi.'] : ['GHOST', '#b06bff', 'Dono taraf tumhare nishaan hain. Koi nahi jaanta tum kis ke saath ho.'];
    const root = el('end', `<div><small>Demo khatam. Abhi tumhara raasta:</small><h1 style="color:${k[1]}">${k[0]}</h1><p>${k[2]}</p><ul><li>Rs ${S.money.toLocaleString('en-IN')} kamaye</li><li>${S.save} dafa logon ko bachaya</li><li>${S.shards} Key Shards mile, ${15 - S.shards} baaki</li></ul><button>SPACE: dobara khelo</button></div><ol>${MAP15.map((m, i) => `<li class="${i < 3 ? 'd' : ''}">${m}</li>`).join('')}</ol>`);
    const v = { root, update() {}, key(c) {
      if (!isGo(c)) return; Object.assign(S, { level: -1, money: 0, obey: 0, save: 0, shards: 0 }); S.met.clear();
      state.trace = 0; state.paused = state.hide3d = false; beacon.visible = false; ctx.weather?.set?.({ dusk: .35, rain: .25 }, 1); title();
    } };
    root.querySelector('button').onclick = () => v.key('Space'); freeze(); show(v);
  }

  // ---------- input / pause ----------
  const pause = el('pause', '<div><h3>PAUSE</h3><p>P: wapas khelo</p></div>', ui); let paused = false;
  ctx.on('key', c => {
    snd.start();
    if (c === 'KeyM') { state.muted = !state.muted; return toast(state.muted ? 'Awaaz band' : 'Awaaz chalu', 1.5); }
    if (c === 'KeyP' || c === 'Escape') { paused = !paused; pause.classList.toggle('on', paused); if (!state.hide3d) state.paused = paused; return; }
    if (!paused) view?.key?.(c);
  });
  addEventListener('pointerdown', () => { snd.start(); if (view?.root.classList.contains('stage') && !paused) view.key('Space'); });

  loadArt().then(() => {
    const j = params.get('start'), i = LEVELS.findIndex(l => l.id === j); state.ready = true; requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('load').classList.add('off')));
    for (const k of ['vex', 'kabir', 'mira', 'razor']) ctx.renderer.initTexture(holoTex(k));
    if (i >= 0) params.has('hack') ? (S.level = i, hack(LEVELS[i])) : start(i);
    else if (j) ({ hideout, ending, opening })[j]();
    else if (params.has('ride')) { state.target = 'hideout'; ride(); }
    else title();
  });
  return { S, LEVELS, choice, get view() { return view; },
    update(dt, tt) {
      if (paused) return; t = tt; snd.update();
      if (toastT > 0 && (toastT -= dt) <= 0) H.toast.classList.remove('on');
      view?.update?.(dt); if (!state.paused) updateRide(dt);
    } };
}
