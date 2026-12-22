export default async ({ page, shot }) => {
  const boxes = process.env.BOX;
  if (boxes) await page.evaluate(() => {
    const T = ZT.THREE, m = new T.MeshStandardMaterial({ color: 0xb09a80, roughness: .85 });
    const P = [[-56,-22,20,36,15],[-22,-5,20,36,21],[5,22,20,36,9],[22,40,20,36,24],[40,56,20,36,14],[-56,-38,-36,-20,14],[-38,-22,-36,-20,20],[-22,-5,-36,-20,11],[5,22,-36,-20,17],[22,56,-36,-20,12],[-56,-40,-20,20,14],[40,56,-20,20,15],[5,24,-9,9,7],[-30,30,-82,-58,18],[-56,-30,-80,-58,16],[30,56,-80,-58,23],[-22,10,58,82,62],[-56,-22,58,80,15],[10,56,58,80,16],[78,102,-36,36,18],[-100,-78,-36,-12,26],[-100,-78,-12,12,10],[-100,-78,12,36,14],[78,100,-80,-58,30],[-100,-78,-80,-58,20],[78,100,58,80,16],[-100,-78,58,80,34]];
    for (const [a,b,c,d,h] of P) { const o = new T.Mesh(new T.BoxGeometry(b-a,h,d-c), m); o.position.set((a+b)/2,h/2,(c+d)/2); o.castShadow=o.receiveShadow=true; ZT.ctx.scene.add(o); }
    if (!ZT.ctx.lamps.length) { const cs=[0xff4488,0x44ddff,0xffc070,0x66ff99]; for (let x=-52;x<=52;x+=13) for (const z of [39.4,54.6,-39.4,-54.6]) { ZT.ctx.lamps.push({x,y:6.5,z,color:0xffa858}); ZT.ctx.lamps.push({x:x+5,y:3.1,z:Math.sign(z)*(Math.abs(z)<47?36.6:57.4),color:cs[Math.abs(x)%4]}); } }
    ZT.ctx.refreshShadows();
  });
  const only = process.env.ONLY?.split(',');
  const w = process.env.WX ? JSON.parse(process.env.WX) : null;
  if (w) await page.evaluate(w => { ZT.ctx.weather.set(w, 0); if (w.ghost) ZT.ctx.ghostTint(w.ghost); }, w);
  const V = { west: [[20,1.7,46],[-60,4,47.5]], east: [[-50,1.7,46],[20,5,46]], walk: [[-30,1.8,39],[10,2.5,43]], corner: [[52,3,43],[70,1,56]], alley: [[0,1.8,30],[0,2.5,-20]], ground: [[-34,1.3,46],[-26,0,48.5]], xwalk: [[56,5,40],[66,0,49]], above: [[-90,90,110],[0,0,0]], top: [[0,170,1],[0,0,0]], north: [[-20,1.7,-47],[40,5,-47]], bridge: [[67,1.7,-30],[67,6,40]], court: [[-14,3,14],[-32,0,-6]] };
  await page.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' }); await page.evaluate(() => { ZT.ctx.manual = true; const c = ZT.ctx.camera, l = c.lookAt; setInterval(() => { const d = ZT.ctx.debugCam; if (ZT.ctx.player.cam) ZT.ctx.player.cam.enabled = false; if (d) { c.fov = 62; c.updateProjectionMatrix(); } ZT.run(1/60); }, 60); });
  for (const k in V) if (!only || only.includes(k)) { await shot((process.env.PRE || '') + k, ...V[k]); }
};
