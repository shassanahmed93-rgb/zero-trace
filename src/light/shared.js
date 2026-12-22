// Global shader hooks + uniforms shared by sky, fog, ground, rain and glow.
// Must be imported before anything is compiled (ground.js does that; it runs first).
import * as THREE from 'three';

// Sun: from the west (-x), a touch from +z so facades that look +z get grazing light. Never moves (one static shadow map).
export const SUN = new THREE.Vector3(-1, .225, .075).normalize();
export const MAPW = 280, MAPH = 240;          // world area covered by the macro and lamp maps, centred on 0,0

// Uniform objects shared by reference between all materials of this area.
export const U = {
  uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
  uHorA: { value: new THREE.Color() }, uHorS: { value: new THREE.Color() },   // linear horizon, away / sun side
  uLit: { value: new THREE.Color() }, uDark: { value: new THREE.Color() },    // clouds
  uSunCol: { value: new THREE.Color() }, uFacade: { value: new THREE.Color() },
  uFogA: { value: new THREE.Vector3() }, uFogS: { value: new THREE.Vector3() }, // the same horizon, display referred
  uFogD: { value: .0045 },
  uNight: { value: .5 }, uTime: { value: 0 }, uRain: { value: .25 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(1, 0, 0) },
  uLvl: { value: .6 },                         // puddle water level (macro.g above this = puddle)
  uNoise: { value: null }, uMacro: { value: null }, uPool: { value: null },
};

// ---- fog: colour depends on azimuth so haze equals the sky at the horizon in every direction.
// Plain objects (not THREE.Color) survive UniformsUtils.clone by reference, so every built-in material shares them.
export const fogSun = { x: 1, y: .6, z: .3 }, fogMisc = { x: 0, y: 0, z: 0 };
for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'dashed', 'sprite'])
  if (THREE.ShaderLib[k]) { THREE.ShaderLib[k].uniforms.fogSunColor = { value: fogSun }; }
THREE.UniformsLib.fog.fogSunColor = { value: fogSun };
const C = THREE.ShaderChunk, f = n => n.toFixed(5);
const hl = Math.hypot(SUN.x, SUN.z);
export const FOGFN = `
float hazeAz(vec3 d){ float a = dot(normalize(d.xz + vec2(1e-5)), vec2(${f(SUN.x / hl)},${f(SUN.z / hl)}))*.5+.5; return a*a*a; }
float hazeAmt(float dist, float dens){ float k = dist*dens*mix(1., .62, smoothstep(12., 80., cameraPosition.y)); return 1. - exp(-k*k); }
`;
C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogDir;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\n vFogDir = mvPosition.xyz * mat3(viewMatrix);\n#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform vec3 fogSunColor; varying vec3 vFogDir;
 #ifdef FOG_EXP2
  uniform float fogDensity;
 #else
  uniform float fogNear; uniform float fogFar;
 #endif
 ${FOGFN}
#endif`;
C.fog_fragment = `#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogFactor = hazeAmt(length(vFogDir), fogDensity);
 #else
  float fogFactor = smoothstep(fogNear, fogFar, length(vFogDir));
 #endif
 gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, fogSunColor, hazeAz(vFogDir)), fogFactor);
#endif`;

// ---- tone: ACES + a small split-tone + Ghost Mode grade. Both numbers travel in toneMappingExposure
// (exposure in [0,16) plus 16*round(ghost*64)), so every tone-mapped material gets the grade without extra uniforms.
export const packExposure = (e, ghost) => e + 16 * Math.round(ghost * 64);
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 ztGrade(vec3 c, float g){
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(c, c*mix(vec3(.90,.97,1.12), vec3(1.05,1.0,.94), smoothstep(0., .5, l)), .8);
  return mix(c, l*vec3(.42,1.08,.80) + c*vec3(.08,.14,.13), g*.82);
}
vec3 CustomToneMapping( vec3 color ) {
  float pk = floor(toneMappingExposure/16.), ex = toneMappingExposure - pk*16.;
  color *= ex/.6;
  color = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*color;
  color = RRTAndODTFit(color);
  color = saturate(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*color);
  return saturate(ztGrade(color, pk/64.));
}`);
// The same curve on the CPU, to turn the linear horizon into the display-referred fog colour.
const sat = v => Math.min(1, Math.max(0, v)), fit = v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081);
export function toDisplay(c, ex, g, out) {
  const r = c.r * ex / .6, gg = c.g * ex / .6, b = c.b * ex / .6;
  const x = fit(.59719 * r + .35458 * gg + .04823 * b), y = fit(.076 * r + .90834 * gg + .01566 * b), z = fit(.0284 * r + .13383 * gg + .83777 * b);
  let R = sat(1.60475 * x - .53108 * y - .07367 * z), G = sat(-.10208 * x + 1.10813 * y - .00605 * z), B = sat(-.00327 * x - .07276 * y + 1.07602 * z);
  const l = .2126 * R + .7152 * G + .0722 * B, s = Math.min(1, l / .5), q = s * s * (3 - 2 * s);
  R *= 1 + .8 * (.90 + .15 * q - 1); G *= 1 + .8 * (.97 + .03 * q - 1); B *= 1 + .8 * (1.12 - .18 * q - 1);
  const m = g * .82, S = v => { v = sat(v); return v < .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055; };
  out.x = S(R + (l * .42 + R * .08 - R) * m); out.y = S(G + (l * 1.08 + G * .14 - G) * m); out.z = S(B + (l * .80 + B * .13 - B) * m);
}

// ---- shadows: three rotates its 5 taps with screen-space noise, which crawls when the camera moves. Use fixed taps.
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise[\s\S]*?\) \* 0\.2;/, `
  vec2 r = radius; vec3 s = shadowCoord.xyz;
  shadow = ( texture(shadowMap, s)*2.
    + texture(shadowMap, s + vec3( r.x*.5,  r.y, 0.)) + texture(shadowMap, s + vec3(-r.x*.5, -r.y, 0.))
    + texture(shadowMap, s + vec3( r.x, -r.y*.5, 0.)) + texture(shadowMap, s + vec3(-r.x,  r.y*.5, 0.))
    + texture(shadowMap, s + vec3( r.x*1.9, r.y*.9, 0.)) + texture(shadowMap, s + vec3(-r.x*1.9, -r.y*.9, 0.)) ) / 8.;`);

// ---- sky radiance (linear). Used by the dome, the environment map and the ground reflections.
export const SKY = `
uniform vec3 uTop,uMid,uHorA,uHorS,uLit,uDark,uSunCol,uFlashDir; uniform float uFlash; uniform sampler2D uNoise;
const vec3 SUND = vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)});
vec3 skyGrad(vec3 d){
  float h = max(d.y, 0.), a = dot(normalize(d.xz + vec2(1e-5)), normalize(SUND.xz))*.5+.5; a = a*a*a;
  vec3 c = mix(uHorA, uHorS, a);
  c = mix(c, mix(uMid, uHorS*.8, a*.35), smoothstep(0., .30, h));
  return mix(c, uTop, smoothstep(.10, .78, h));
}
vec3 skyClouds(vec3 d, vec3 c){
  vec2 p = d.xz/(max(d.y, 0.) + .14);
  p = mat2(.94,-.34,.34,.94)*p;
  float n1 = texture2D(uNoise, p*vec2(.055,.15) + .13).g, n2 = texture2D(uNoise, p*vec2(.17,.52) + n1*.10).b;
  float n = n1*.68 + n2*.32, cov = smoothstep(.47, .68, n);
  float s = max(dot(normalize(d*vec3(1.,.55,1.)), SUND), 0.);
  float lit = smoothstep(.72, .47, n)*(.18 + .82*pow(s, 2.5));
  vec3 cl = mix(uDark, uLit, lit);
  cl += uFlash*vec3(.45,.5,.8)*pow(max(dot(normalize(d*vec3(1.,.4,1.)), uFlashDir), 0.), 14.)*(.4+n);
  return mix(c, cl, cov*smoothstep(.02, .20, d.y)*.88);
}`;
