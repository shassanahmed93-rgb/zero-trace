// Ground textures, rendered once on the GPU at start-up (no image files).
import * as THREE from 'three';
import { PLOTS } from '../layout.js';
import { MAPW, MAPH } from './shared.js';

const NOISE = `
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p, float per){ vec2 i = floor(p), u = fract(p); u = u*u*u*(u*(u*6.-15.)+10.);
  #define VH(o) h1(mod(i+o, per))
  return mix(mix(VH(vec2(0,0)),VH(vec2(1,0)),u.x), mix(VH(vec2(0,1)),VH(vec2(1,1)),u.x), u.y); }
float fbm(vec2 p, float per, int oct){ float a=.5, s=0., t=0.; for(int i=0;i<oct;i++){ s+=a*vn(p,per); t+=a; a*=.5; p=p*2.+17.; per*=2.; } return s/t; }
// x = nearest, y = second nearest, z = id
vec3 wor(vec2 p, float per){ vec2 i=floor(p), f=fract(p); vec3 r=vec3(9.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), c=mod(i+o,per), q=o+h2(c+7.)-f; float d=dot(q,q);
    if(d<r.x){ r.y=r.x; r.x=d; r.z=h1(c+3.);} else if(d<r.y) r.y=d; } return vec3(sqrt(r.xy), r.z); }
`;
// One program for every map, chosen by K: each extra program costs a driver round trip at start-up.
const FRAG = `precision highp float; varying vec2 v; uniform int K; uniform float slope; uniform sampler2D T; uniform vec4 P[${PLOTS.length}]; uniform float Hh[${PLOTS.length}];
${NOISE}
float g(float x,float s){ return exp(-x*x/(s*s)); }
// Soft noise for the later maps comes from the finished noise map (T): far quicker to compile than more fbm calls.
float ng(vec2 p, float lod){ return textureLod(T, p, lod).g; }
float nb(vec2 p, float lod){ return textureLod(T, p, lod).b; }
// r: crack lines, g: soft blotches, b: finer independent noise
vec4 noiseMap(){ vec2 w = vec2(fbm(v*12.,12.,3), fbm(v*12.+31.,12.,3))-.5;
  vec3 a = wor(v*7. + w*1.3, 7.), b = wor(v*26. + w*2.2, 26.);
  float big = 1.-smoothstep(.0,.028, a.y-a.x), small = (1.-smoothstep(.0,.07, b.y-b.x))*smoothstep(.5,.62, fbm(v*5.+9.,5.,3));
  return vec4(max(big, small*.85), fbm(v*6.,6.,6), fbm(v*20.+5.,20.,4), 1.); }
// height maps: r tone, g height, b kept as alpha of the final map
vec4 asphalt(){ vec3 a=wor(v*58.,58.), b=wor(v*110.,110.);
  float h=(1.-smoothstep(.1,.62,a.x))*(.35+.65*a.z)*.62 + (1.-smoothstep(.1,.6,b.x))*.22*b.z + ng(v*2.,1.)*.3;
  return vec4(.30 + h*.42 + (a.z-.5)*.30*(1.-smoothstep(.2,.6,a.x)) + (ng(v+.4,1.)-.5)*.25, h, h, 1.); }
// running-bond pavers, 24 x 12 cm in a 2.4 m tile
vec4 pavers(){ vec2 q=v*vec2(10.,20.); float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(q.x),10.),row), f=fract(q);
  vec2 d=min(f,1.-f)*vec2(.24,.12); float j=smoothstep(.002,.009,min(d.x,d.y)), r=h1(id+2.), tilt=dot(f-.5, h2(id)-.5)*.35;
  return vec4(mix(.24,.44+r*.22,j)+(nb(v*2.,1.)-.5)*.28, j*(.62+r*.16+tilt) + nb(v*2.+.3,1.)*.13, j*(.5+.5*r), 1.); }
// final detail map. rgb: tone, normal x, normal z; a: height
vec4 toNormal(){ float e=1./512.; vec4 c=textureLod(T,v,0.); vec2 n=c.g-vec2(textureLod(T,v+vec2(e,0),0.).g, textureLod(T,v+vec2(0,e),0.).g);
  return vec4(c.r, .5+clamp(n*slope,-.5,.5), c.b); }
// whole-map layer. r: tone (0.5 neutral), g: water height, b: wear, a: building height / 64
vec4 macroMap(){ vec2 p=(v-.5)*vec2(${MAPW}.,${MAPH}.), A=abs(p);
  float bh=0., dw=99.;
      for(int i=0;i<${PLOTS.length};i++){ vec2 q=max(P[i].xy-p, p-P[i].zw); float d=max(q.x,q.y); if(d<0.) bh=Hh[i]; dw=min(dw, length(max(q,0.))); }
      float n=ng(p*.0075+.13,0.), n2=ng(p.yx*.035+.57,2.5), n3=nb(p*.045+.21,3.);
      bool onX=A.y>40.&&A.y<54., onZ=A.x>60.&&A.x<74., road=onX||onZ, alley=A.x<5.&&A.y<40.;
      float tone=.5+(n-.5)*.42+(n2-.5)*.24, water=n*.44+n2*.56, wear=ng(p*.0117+.71,1.)*.7+n3*.3;
      // asphalt repairs: rectangular patches and utility trenches
      if(road){
        for(int k=0;k<2;k++){ vec2 cs=k==0?vec2(8.7,5.3):vec2(13.1,9.7), id=floor(p/cs+float(k)*.37), f=(fract(p/cs+float(k)*.37)-.5)*cs; vec2 r=h2(id+float(k)*19.); 
          if(r.x<.17){ vec2 sz=cs*(.16+.27*h2(id+5.)); vec2 e=abs(f+(n3-.5)*.25)-sz; float in_=1.-smoothstep(-.12,.05,max(e.x,e.y)); tone=mix(tone, r.y<.62?.29+n3*.10:.72, in_*.8); water-=in_*.05*(r.y-.3); wear*=1.-in_*.75; float ed=g(max(e.x,e.y),.09); tone-=ed*.10; } }
        float tr=min(min(abs(p.x+23.4),abs(p.x-31.7)), min(abs(p.y-17.3),abs(p.y+26.1))); tone=mix(tone,.33+n3*.1,1.-smoothstep(.32,.45,tr+(n3-.5)*.12));
        // tyre-dark lanes with a paler oily strip between
        float vx=A.y-47., vz=A.x-67.;
        float o=(onX&&!onZ)?vx:((onZ&&!onX)?vz:99.); float lo=abs(abs(o)-3.5)-1.75, wt=g(abs(lo)-.78,.34);
        if(onX&&onZ){ wt=.35*n2; }
        tone-=wt*(.10+.12*n2); water+=wt*.045; tone-=g(lo,.22)*.10*smoothstep(.45,.6,n2);
        float dc=99.; if(onX) dc=min(dc,7.-abs(vx)); if(onZ) dc=min(dc,7.-abs(vz)); if(onX&&onZ) dc=7.;
        water+=g(max(dc-.25,0.),.75)*.13 - smoothstep(4.,7.,dc)*.05; tone-=g(max(dc,0.),.5)*.13;
      } else if(alley){ water+=g(p.x+3.2,.9)*.10-.02; tone+=(n3-.5)*.18; }
      else { water-=.085; float drip=smoothstep(.62,.74,ng(p*.083+.33,3.8)); tone-=drip*.17; }
      tone*=1.-.42*exp(-dw/.8)-.16*exp(-dw/4.); 
      return vec4(tone,water,wear,bh/64.); }
void main(){ gl_FragColor = K==0 ? noiseMap() : K==1 ? asphalt() : K==2 ? pavers() : K==3 ? toNormal() : macroMap(); }`;
// Starts the driver compile at once; run() does the drawing later, when the program is ready (buildings are built in between).
export function prepareBake(renderer) {
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fragmentShader: FRAG, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    uniforms: { K: { value: 0 }, slope: { value: 1 }, T: { value: null }, P: { value: PLOTS.map(p => new THREE.Vector4(p.x0, p.z0, p.x1, p.z1)) }, Hh: { value: PLOTS.map(p => p.h) } } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera(); let noise = null; mesh.frustumCulled = false; scene.add(mesh); renderer.compile(scene, cam);
  const draw = (K, w, h, { mips = true, repeat = true, T = noise, slope = 1 } = {}) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, anisotropy: mips ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1 });
    rt.texture.wrapS = rt.texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    Object.assign(mat.uniforms.K, { value: K }); mat.uniforms.T.value = T?.texture ?? null; mat.uniforms.slope.value = slope;
    renderer.setRenderTarget(rt); renderer.render(scene, cam); return rt;
  };
  return () => {
  noise = draw(0, 1024, 1024); const old = renderer.getRenderTarget(), ha = draw(1, 512, 512, { mips: false }), hp = draw(2, 512, 512, { mips: false });
  const asph = draw(3, 512, 512, { T: ha, slope: 1.1 }), pave = draw(3, 512, 512, { T: hp, slope: .9 }), macro = draw(4, 1536, 1320, { repeat: false });
  renderer.setRenderTarget(old); mat.uniforms.T.value = null; ha.dispose(); hp.dispose(); mesh.geometry.dispose(); mat.dispose();
  return { noise: noise.texture, asph: asph.texture, pave: pave.texture, macro: macro.texture };
  };
}
// Painted road decals + ironwork atlas (4 x 2 cells of 256): arrow, turn arrow, Urdu "slow", manhole / grate, cover, SLOW, tar blob, bus box
export function decalAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 256, (i >> 2) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); f(); g.restore(); };
  // colour channels: r = paint (white), g = iron, b = dark tar; alpha = coverage
  cell(0, () => { g.fillStyle = '#f00'; g.fillRect(116, 90, 24, 150); g.beginPath(); g.moveTo(128, 14); g.lineTo(170, 104); g.lineTo(86, 104); g.fill(); });
  cell(1, () => { g.fillStyle = '#f00'; g.fillRect(136, 80, 24, 160); g.fillRect(80, 80, 70, 24); g.beginPath(); g.moveTo(24, 92); g.lineTo(88, 48); g.lineTo(88, 136); g.fill(); });
  cell(2, () => { g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = 'bold 118px "Urdu Typesetting","Noto Nastaliq Urdu","Segoe UI",Arial'; g.fillText('آہستہ', 128, 128); });
  cell(3, () => { g.fillStyle = '#0a0'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.strokeStyle = '#030'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.stroke(); g.fillStyle = '#0f0'; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 18) { g.save(); g.translate(128 + x * 20, 128 + y * 20); g.rotate((x + y) & 1 ? .78 : -.78); g.fillRect(-8, -3, 16, 6); g.restore(); } g.fillStyle = '#020'; g.fillRect(118, 34, 20, 9); g.fillRect(118, 212, 20, 9); });
  cell(4, () => { g.fillStyle = '#090'; g.fillRect(10, 60, 236, 136); g.fillStyle = '#010'; for (let i = 0; i < 11; i++) g.fillRect(22 + i * 20, 72, 11, 112); });
  cell(5, () => { g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px Arial'; g.fillText('SLOW', 128, 128); });
  cell(6, () => { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 120); gr.addColorStop(0, 'rgba(0,0,255,.85)'); gr.addColorStop(.5, 'rgba(0,0,255,.5)'); gr.addColorStop(1, 'rgba(0,0,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
