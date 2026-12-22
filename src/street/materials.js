// Shared street materials. SURF: one material for every hard prop. Per-vertex colour, and the uv channel is
// (roughness, k) where k>0 = emissive strength, k<0 = metalness. So one draw call can hold paint, glass, chrome and lamps.
import * as THREE from 'three';
import { atlasTexture } from './atlas.js';
const NOISE = `
float sh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),f.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),f.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function surfShader(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf; varying vec3 vObj;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurf=uv; vObj=position;')
    .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb=color.r<0.?instanceColor.rgb*color.g:color.rgb;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf; varying vec3 vObj;' + NOISE)
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dn=sn(vObj*2.3); diffuseColor.rgb*=vSurf.y>0.?1.:.80+.32*dn;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x+(dn-.5)*.22*step(.12,vSurf.x),.04,1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(0.,-vSurf.y);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*max(0.,vSurf.y);');
}
export function makeSurf() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = surfShader; m.customProgramCacheKey = () => 'street-surf'; return m;
}
let _m;
export function materials() {
  if (_m) return _m;
  const art = new THREE.MeshStandardMaterial({ map: atlasTexture(), roughness: .55, vertexColors: true, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  // vertex colour above 1 = self lit (billboards)
  art.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader
    .replace('#include <color_fragment>', 'float gl=max(0.,vColor.r-1.); diffuseColor.rgb*=min(vColor.rgb,vec3(1.));')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*gl;'); };
  art.customProgramCacheKey = () => 'street-art';
  return _m = { surf: makeSurf(), surfInst: makeSurf(), art };
}
