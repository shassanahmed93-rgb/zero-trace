// One material for bike and rider: per-vertex roughness/metal/glow, cheap fake reflections, rim light, ghost hologram.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uGhost: { value: 0 }, uBrake: { value: 1 }, uWind: { value: 0 }, uEnv: { value: 1 },
  uSky: { value: new THREE.Color(0x4a4d78) }, uSun: { value: new THREE.Color(0xff9a55) }, uGround: { value: new THREE.Color(0x15161d) },
};
export function bikeMaterial(circuit) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: circuit, transparent: true, envMapIntensity: .7 });
  m.forceSinglePass = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aMat; attribute vec2 aFx; varying vec3 vMat; varying float vCh; varying vec3 vWp; uniform float uTime, uWind, uGhost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat=aMat; vCh=aFx.x;
      { float w=uTime*(9.+uWind*16.); float a=aFx.y*(.12+uWind);
        transformed += a*vec3(sin(w+position.y*23.+position.x*9.)*.018, sin(w*1.27+position.x*31.)*.012+uWind*.012, -uWind*.03+sin(w*.9+position.y*17.)*.014*uWind); }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vWp=(modelMatrix*vec4(transformed,1.)).xyz;
      if(uGhost>.01){ float gl=step(.93,fract(sin(floor(vWp.y*14.)*7.1+floor(uTime*18.)*3.7)*43.7)); mvPosition.x+=gl*uGhost*.09*sin(uTime*60.); gl_Position=projectionMatrix*mvPosition; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMat; varying float vCh; varying vec3 vWp; uniform float uTime,uGhost,uBrake,uEnv; uniform vec3 uSky,uSun,uGround;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.y;')
      .replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance = texture2D(emissiveMap,vEmissiveMapUv).rgb*vec3(.03,1.15,.34) + vColor.rgb*vMat.z*.6*mix(1.,uBrake,vCh);
      { vec3 V_=normalize(vViewPosition); vec3 Rw=inverseTransformDirection(reflect(-V_,normal),viewMatrix); vec3 Nw=inverseTransformDirection(normal,viewMatrix);
        float fr=pow(1.-saturate(dot(normal,V_)),4.);
        vec3 e=mix(uGround,uSky,smoothstep(-.08,.35,Rw.y)); e+=uSun*exp(-abs(Rw.y-.08)*9.)*.9;
        float gloss=1.-vMat.x; vec3 f0=mix(vec3(.04),vColor.rgb,vMat.y);
        totalEmissiveRadiance += e*(f0+(1.-f0)*fr*.8)*gloss*gloss*uEnv;
        totalEmissiveRadiance += mix(uSky,uSun,.35)*pow(1.-saturate(dot(normal,V_)),3.)*(.10+.12*Nw.y)*(1.-vMat.y); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if(uGhost>.004){ float f=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);
        float sc=.62+.38*sin(vWp.y*150.-uTime*22.); float band=smoothstep(.94,1.,sin(vWp.y*3.4-uTime*6.)); float lum=dot(gl_FragColor.rgb,vec3(.3,.6,.1));
        vec3 h=vec3(.10,1.,.42)*(f*1.25+.26+band*.8+min(lum,1.2)*.7)*sc; float a=saturate(.38+f*.6+band*.4+lum*.5)*(.55+.45*sc);
        gl_FragColor=vec4(mix(gl_FragColor.rgb,h,uGhost),mix(1.,a,uGhost)); }`);
  };
  return m;
}
// fading after-images of the ghost dash: one instanced draw
export function trailMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime },
    vertexShader: `attribute float aA; varying float vA; varying vec3 vN,vV; varying float vY; void main(){ vA=aA; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vY=w.y; vec4 v=viewMatrix*w; vN=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal); vV=-v.xyz; gl_Position=projectionMatrix*v; if(aA<.004) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying float vA; varying vec3 vN,vV; varying float vY; uniform float uTime; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float s=.6+.4*sin(vY*150.-uTime*22.); gl_FragColor=vec4(mix(vec3(.45,.2,1.),vec3(.08,1.,.45),smoothstep(0.,.7,vA))*f*s*vA*1.1,1.); }` });
}
