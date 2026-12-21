import * as THREE from 'three';
import { NOISE_GLSL } from './noise.glsl';

/* -------------------------------------------------------------------------- */
/*  SKY — gradient dome, sun disc + halo, drifting FBM clouds, stars          */
/* -------------------------------------------------------------------------- */
export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uTop, uHorizon, uBottom, uSunColor, uCloudColor, uSunDir;
uniform float uTime, uNight, uData, uCloudCover, uSunVis;
varying vec3 vDir;
${NOISE_GLSL}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.62));
  col = mix(col, uBottom, smoothstep(0.0, -0.22, h));

  vec3 sd3 = normalize(uSunDir);
  float sd = max(dot(d, sd3), 0.0);
  float az = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(sd3.x, 0.0001, sd3.z))), 0.0);
  float sunAmount = 1.0 - uData * 0.8;

  // warm horizon glow around the sun azimuth
  col += uSunColor * pow(az, 5.0) * smoothstep(0.55, 0.0, abs(h)) * 0.32 * sunAmount;

  // clouds
  if (h > 0.0) {
    vec2 cuv = d.xz / (h + 0.22) * 1.12;
    float c1 = fbm(cuv * 1.1 + vec2(uTime * 0.008, uTime * 0.002));
    float c2 = fbm(cuv * 2.6 - vec2(uTime * 0.012, 0.0) + 31.7);
    float dens = smoothstep(0.52 - uCloudCover * 0.14, 0.9, c1 * 0.8 + c2 * 0.32);
    dens *= smoothstep(0.0, 0.15, h) * (1.0 - uData * 0.7);
    float lit = pow(sd, 2.4);
    // unlit cloud base is dusky plum; edges near the sun burn coral-gold
    vec3 cLow = mix(uCloudColor * 0.24, uCloudColor * 0.62, smoothstep(0.3, 0.74, c1));
    vec3 cCol = mix(cLow, uSunColor * 1.18, clamp(lit * 0.78 + pow(az, 3.0) * 0.34, 0.0, 1.0));
    col = mix(col, cCol, dens * 0.92);
  }

  // sun disc + halo
  float disc = smoothstep(0.99930, 0.99972, sd);
  float halo = pow(sd, 110.0) * 0.85 + pow(sd, 16.0) * 0.3 + pow(sd, 4.0) * 0.1;
  col += uSunColor * (disc * 5.5 + halo * 1.5) * uSunVis;

  // stars
  if (uNight > 0.01 && h > 0.0) {
    vec2 suv = d.xz / (h + 0.42) * 52.0;
    vec2 sid = floor(suv);
    vec2 sf = fract(suv) - 0.5;
    float rnd = hash21(sid);
    float star = step(0.986, rnd) * smoothstep(0.24, 0.0, length(sf));
    star *= 0.55 + 0.45 * sin(uTime * 2.2 + rnd * 60.0);
    col += vec3(1.0, 0.92, 0.86) * star * uNight * smoothstep(0.06, 0.4, h) * 1.6 * (1.0 - uData * 0.7);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  WATER — animated swell, fresnel sky reflection, sun glitter, foam, data   */
/* -------------------------------------------------------------------------- */
export const WATER_VERT = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float near = smoothstep(1000.0, 60.0, distance(wp.xz, cameraPosition.xz));
  float w = sin(wp.x * 0.11 + uTime * 0.9) * 0.18 + sin(wp.z * 0.17 + uTime * 0.7) * 0.14;
  wp.y += w * near;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const WATER_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uTop, uHorizon, uWaterDeep, uWaterShallow, uSunColor, uFogColor, uDataA, uDataB, uSunDir;
uniform float uTime, uNight, uData, uFogDensity, uSunVis;
varying vec3 vWorld;
${NOISE_GLSL}
float waveH(vec2 p, float t) {
  float h = 0.0;
  h += sin(dot(p, vec2(0.11, 0.03)) + t * 0.9) * 0.55;
  h += sin(dot(p, vec2(-0.07, 0.19)) + t * 1.3) * 0.35;
  h += sin(dot(p, vec2(0.31, -0.22)) + t * 2.1) * 0.16;
  h += fbm(p * 0.35 + vec2(t * 0.06, -t * 0.04)) * 0.6;
  h += fbm(p * 1.15 - vec2(t * 0.09, t * 0.05)) * 0.24;
  return h;
}
void main() {
  vec2 xz = vWorld.xz;
  float e = 0.35;
  float h0 = waveH(xz, uTime);
  float hx = waveH(xz + vec2(e, 0.0), uTime);
  float hz = waveH(xz + vec2(0.0, e), uTime);
  float amp = 0.46;
  vec3 n = normalize(vec3(-(hx - h0) / e * amp, 1.0, -(hz - h0) / e * amp));
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = mix(0.03, 1.0, pow(1.0 - max(dot(n, v), 0.0), 5.0));

  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.02;
  vec3 sky = mix(uHorizon, uTop, pow(clamp(r.y, 0.0, 1.0), 0.5));

  float shallow = exp(-max(xz.x - 17.0, 0.0) * 0.03);
  vec3 body = mix(uWaterDeep, uWaterShallow, shallow * 0.9 + 0.1 * vnoise(xz * 0.2 + uTime * 0.1));
  vec3 col = mix(body, sky, fres);

  // sun specular path
  vec3 hv = normalize(v + normalize(uSunDir));
  float nh = max(dot(n, hv), 0.0);
  float sp = pow(nh, 320.0) * 6.0 + pow(nh, 48.0) * 0.4;
  col += uSunColor * sp * uSunVis;

  // shore foam
  float foamBand = sin(xz.x * 0.55 - uTime * 0.9 + fbm(xz * 0.25) * 4.0) * 0.5 + 0.5;
  float foam = smoothstep(0.82, 1.0, foamBand) * smoothstep(26.0, 16.5, xz.x) + smoothstep(17.6, 16.0, xz.x);
  col = mix(col, vec3(1.0, 0.86, 0.78) * (0.55 + 0.55 * uSunVis), clamp(foam, 0.0, 1.0) * 0.62 * (1.0 - uData));

  // night sparkle
  vec2 cell = floor(xz * 1.4) + floor(uTime * 1.9);
  float spark = step(0.992, hash21(cell)) * (0.4 + 0.6 * sin(uTime * 5.0 + hash21(cell) * 30.0));
  col += mix(uDataA, uDataB, hash21(cell + 5.0)) * spark * uNight * 2.2 * (1.0 - uData);

  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0));

  // data mode: topographic contours + coordinate grid + scan sweep
  float f = fbm(xz * 0.012 + vec2(0.0, uTime * 0.012)) * 7.5 + xz.x * 0.004;
  float contour = smoothstep(0.94, 1.0, abs(fract(f) - 0.5) * 2.0);
  vec2 g = xz / 12.0;
  vec2 gf = abs(fract(g) - 0.5);
  float grid = smoothstep(0.475, 0.497, max(gf.x, gf.y));
  float scan = smoothstep(0.42, 0.0, abs(fract(xz.x * 0.004 - uTime * 0.03) - 0.5));
  vec3 dcol = vec3(0.006, 0.01, 0.022);
  dcol += uDataA * contour * 0.7 + uDataB * grid * 0.2 + uDataB * scan * 0.05;
  dcol += uDataB * smoothstep(0.7, 0.95, contour) * 0.2;
  dcol += sky * 0.05;
  col = mix(col, dcol, smoothstep(0.0, 1.0, uData));

  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  ROAD — wet asphalt, painted lanes, sun streak, neon reflections, data     */
/* -------------------------------------------------------------------------- */
export const PLANE_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ROAD_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uTop, uHorizon, uSunColor, uFogColor, uDataA, uDataB, uSunDir, uNeonA, uNeonB;
uniform float uTime, uNight, uData, uFogDensity, uSunVis;
varying vec3 vWorld;
${NOISE_GLSL}
void main() {
  vec2 p = vWorld.xz;
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 n = vec3(0.0, 1.0, 0.0);

  float grain = fbm(p * 2.2) * 0.35 + fbm(p * 0.6) * 0.28;
  vec3 col = mix(vec3(0.026, 0.024, 0.032), vec3(0.07, 0.062, 0.075), grain);

  // lane paint
  float dash = step(0.4, fract(p.y * 0.085 + 0.2));
  float laneL = smoothstep(0.12, 0.06, abs(abs(p.x) - 3.6)) * dash;
  float centre = smoothstep(0.06, 0.025, abs(abs(p.x) - 0.16));
  float edge = smoothstep(0.09, 0.045, abs(abs(p.x) - 6.9));
  float paint = clamp(laneL + centre + edge, 0.0, 1.0);
  float wear = smoothstep(0.25, 0.62, fbm(p * 1.3 + 4.0));
  vec3 paintCol = mix(vec3(0.5, 0.42, 0.34), vec3(0.95, 0.86, 0.72), 0.4 + 0.6 * wear);
  paintCol *= 0.32 + 0.68 * uSunVis + 0.22 * uNight;
  col = mix(col, paintCol, paint * (0.5 + 0.45 * wear));

  // wet sheen
  float fres = pow(1.0 - max(dot(v, n), 0.0), 4.0);
  float puddle = smoothstep(0.46, 0.7, fbm(p * 0.16 + vec2(3.0, 1.0)));
  col += mix(uHorizon, uTop, 0.35) * fres * (0.1 + puddle * 0.42);

  // sun streak on wet asphalt
  vec3 r = reflect(-v, n);
  float streak = pow(max(dot(r, normalize(uSunDir)), 0.0), 18.0);
  float streakN = 0.4 + 0.6 * fbm(vec2(p.x * 1.4, p.y * 0.15));
  col += uSunColor * streak * streakN * 1.15 * uSunVis;

  // neon reflection band near the building side at night
  float band = smoothstep(-1.0, -5.8, p.x) * (0.3 + 0.7 * fbm(vec2(p.y * 0.5, p.x * 2.0 + 9.0)));
  col += mix(uNeonA, uNeonB, smoothstep(-2.0, -7.0, p.x)) * band * fres * uNight * 1.15;

  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0));

  // data mode
  vec2 g = p / 8.0;
  vec2 gf = abs(fract(g) - 0.5);
  float gridL = smoothstep(0.478, 0.497, max(gf.x, gf.y));
  float sweep = smoothstep(0.44, 0.497, abs(fract(p.y * 0.02 - uTime * 0.012) - 0.5) * 2.0);
  vec3 dcol = vec3(0.008, 0.01, 0.022) + uDataB * (gridL * 0.5 + sweep * 0.5) + uDataA * centre * 0.4;
  col = mix(col, dcol, uData);

  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  GROUND — sidewalks, promenade, sand, land                                 */
/* -------------------------------------------------------------------------- */
export const GROUND_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uBase, uAlt, uFogColor, uHorizon, uSunColor, uSunDir, uDataB;
uniform float uFogDensity, uNight, uData, uGloss, uScale, uSunVis;
varying vec3 vWorld;
${NOISE_GLSL}
void main() {
  vec2 p = vWorld.xz * uScale;
  float n = fbm(p) * 0.62 + fbm(p * 3.7) * 0.38;
  vec3 col = mix(uBase, uAlt, smoothstep(0.34, 0.74, n));
  col *= mix(1.0, 0.34, uNight);
  col += uSunColor * (1.0 - uNight) * 0.07 * smoothstep(0.3, 0.8, n);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(v.y, 0.0), 4.0);
  col += uHorizon * fres * uGloss * (1.0 - uData) * 0.55;
  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
  col += uSunColor * uGloss * 0.09 * pow(max(dot(r, normalize(uSunDir)), 0.0), 5.0) * uSunVis;

  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0));

  vec2 g = vWorld.xz / 10.0;
  vec2 gf = abs(fract(g) - 0.5);
  float grid = smoothstep(0.472, 0.496, max(gf.x, gf.y));
  vec3 dcol = vec3(0.008, 0.01, 0.022) + uDataB * grid * 0.16;
  col = mix(col, dcol, uData);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  BUILDINGS — instanced pastel facades, procedural windows, neon, data wire */
/* -------------------------------------------------------------------------- */
export const BUILDING_VERT = /* glsl */ `
attribute vec3 aTint;
attribute vec3 aGlow;
attribute float aSeed;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vObjN;
varying vec3 vTint;
varying vec3 vGlow;
varying vec3 vLocal;
varying float vSeed;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vObjN = normal;
  vTint = aTint;
  vGlow = aGlow;
  vLocal = position;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BUILDING_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSunDir, uSunColor, uTop, uHorizon, uFogColor, uWindowColor, uGroundBounce, uDataA, uDataB;
uniform float uNight, uData, uFogDensity, uSunVis, uTime, uFade;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vObjN;
varying vec3 vTint;
varying vec3 vGlow;
varying vec3 vLocal;
varying float vSeed;
${NOISE_GLSL}
void main() {
  vec3 n = normalize(vNormalW);
  vec3 on = normalize(vObjN);
  float vertical = step(abs(on.y), 0.5);
  float sun = max(dot(n, normalize(uSunDir)), 0.0);
  vec3 amb = mix(uHorizon, uTop, 0.62);
  vec3 col = vTint * (amb * 0.6 + uSunColor * sun * 0.95 * uSunVis);
  col += vTint * uGroundBounce * 0.3 * smoothstep(7.0, 0.0, vWorld.y);

  // facade coordinates in world space
  vec2 fuv = abs(n.x) > 0.5 ? vec2(vWorld.z, vWorld.y) : (abs(n.z) > 0.5 ? vec2(vWorld.x, vWorld.y) : vec2(vWorld.x, vWorld.z));
  vec2 g = fuv / vec2(2.8, 3.6) + vec2(vSeed * 9.0, 0.0);
  vec2 id = floor(g);
  vec2 f = fract(g);
  float winMask = step(0.17, f.x) * step(f.x, 0.83) * step(0.24, f.y) * step(f.y, 0.84) * vertical * step(4.0, vWorld.y);
  float rnd = hash21(id + vSeed * 31.0);
  float lit = winMask * step(0.44 - uNight * 0.18, rnd) * smoothstep(0.05, 0.55, uNight);
  float flick = 0.78 + 0.22 * sin(uTime * 1.7 + rnd * 40.0);
  vec3 glass = vec3(0.025, 0.035, 0.06) + amb * 0.12 + uSunColor * pow(max(dot(reflect(-normalize(cameraPosition - vWorld), n), normalize(uSunDir)), 0.0), 8.0) * 0.35 * uSunVis;
  col = mix(col, glass, winMask * 0.9);
  col += uWindowColor * lit * (1.3 + 2.2 * fract(rnd * 7.3)) * flick;

  // glowing ground-floor shopfront band
  float shop = vertical * step(vWorld.y, 3.6) * smoothstep(0.1, 0.5, vWorld.y) * step(0.62, fract(fuv.x / 3.2 + vSeed * 5.0));
  col += vGlow * shop * uNight * 1.35;

  // roofline + corner neon
  float roofGlow = smoothstep(0.95, 0.995, vLocal.y) * vertical;
  float cx = smoothstep(0.44, 0.497, abs(vLocal.x)) * step(0.5, abs(on.z));
  float cz = smoothstep(0.44, 0.497, abs(vLocal.z)) * step(0.5, abs(on.x));
  float corner = clamp(cx + cz, 0.0, 1.0);
  float glowAmt = max(vGlow.r, max(vGlow.g, vGlow.b));
  col += vGlow * (roofGlow * 1.7 + corner * 0.6) * (0.2 + 1.0 * uNight) * step(0.01, glowAmt);

  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0) * uFade + (1.0 - uFade) * 0.85);

  // data mode: dark glass + glowing wire grid + roof / corner lines + scan band
  vec2 dg = fuv / 2.0;
  vec2 df = abs(fract(dg) - 0.5);
  float wire = smoothstep(0.45, 0.495, max(df.x, df.y)) * vertical;
  float scan = smoothstep(0.9, 1.0, fract(vWorld.y * 0.07 - uTime * 0.12 + vSeed * 3.0));
  vec3 dc = mix(uDataA, uDataB, clamp(fract(vWorld.y * 0.012 + vSeed * 3.0), 0.0, 1.0));
  vec3 dataCol = vec3(0.011, 0.013, 0.03) + dc * wire * 0.5 + dc * scan * 0.32 + dc * roofGlow * 1.5 + dc * corner * 0.85;
  dataCol = mix(uFogColor, dataCol, clamp(exp(-dist * uFogDensity * 0.8), 0.0, 1.0));
  col = mix(col, dataCol, smoothstep(0.0, 1.0, uData));

  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  PALMS — wind sway in the vertex shader, sun backlight, data-mode rim      */
/* -------------------------------------------------------------------------- */
export const PALM_VERT = /* glsl */ `
uniform float uTime;
uniform float uWind;
attribute float aPart;
attribute float aPhase;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vPart;
void main() {
  vec3 p = position;
  float h = clamp(p.y / 8.0, 0.0, 1.0);
  float sway = sin(uTime * 1.1 + aPhase) * 0.55 + sin(uTime * 2.3 + aPhase * 1.7) * 0.22;
  p.x += sway * h * h * 1.3 * uWind;
  p.z += cos(uTime * 0.85 + aPhase) * h * h * 0.55 * uWind;
  float flutter = sin(uTime * 3.3 + aPhase * 2.0 + p.x * 1.7 + p.z * 1.3);
  p += normal * aPart * flutter * 0.13 * uWind;
  p.y += aPart * flutter * 0.09 * uWind;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vPart = aPart;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const PALM_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSunDir, uSunColor, uTop, uHorizon, uFogColor, uPalmLight, uDataB;
uniform float uNight, uData, uFogDensity, uSunVis;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vPart;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 sd = normalize(uSunDir);
  vec3 amb = mix(uHorizon, uTop, 0.6);
  float sun = max(dot(n, sd), 0.0);
  vec3 leaf = mix(vec3(0.01, 0.03, 0.026), uPalmLight, 0.35 + 0.65 * vPart);
  vec3 col = leaf * (amb * 0.5 + uSunColor * sun * 0.6 * uSunVis);
  // translucent backlight on fronds facing the sun
  float back = pow(max(dot(n, -sd), 0.0), 1.6);
  col += uSunColor * back * vPart * 0.12 * uSunVis + uPalmLight * back * vPart * 0.22 * (1.0 - uNight * 0.6);
  // rim light
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  col += (uSunColor * uSunVis * 0.1 + uHorizon * 0.08) * rim;
  col *= mix(1.0, 0.42, uNight);

  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0));

  // data-mode hologram silhouette
  vec3 dcol = vec3(0.012, 0.018, 0.035) + uDataB * (0.12 + rim * 0.75 + vPart * 0.08);
  dcol = mix(uFogColor, dcol, clamp(exp(-dist * uFogDensity * 0.8), 0.0, 1.0));
  col = mix(col, dcol, uData * 0.92);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  DECOR — street lamps, neon signs, cars (parts drive emissive behaviour)   */
/* -------------------------------------------------------------------------- */
export const DECOR_VERT = /* glsl */ `
attribute float aPart;
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vPart;
varying vec3 vTint;
varying vec3 vLocal;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vPart = aPart;
  vTint = aTint;
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const DECOR_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSunDir, uSunColor, uTop, uHorizon, uFogColor, uEmissiveWarm, uEmissiveRed;
uniform float uNight, uFogDensity, uSunVis, uData;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vPart;
varying vec3 vTint;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 amb = mix(uHorizon, uTop, 0.62) * 0.55;
  float sun = max(dot(n, normalize(uSunDir)), 0.0);
  float dim = 1.0 - uData * 0.72;
  vec3 col;
  if (vPart > 4.5) {
    // neon sign
    col = vTint * (0.06 + 2.8 * uNight) * dim;
  } else if (vPart > 3.5) {
    // tire / dark trim
    col = vec3(0.014, 0.012, 0.02) * (0.5 + 0.5 * (1.0 - uNight)) + amb * 0.02;
  } else if (vPart > 2.5) {
    // glass
    col = vec3(0.02, 0.03, 0.05) + amb * 0.3 + uSunColor * pow(sun, 2.0) * 0.4 * uSunVis;
  } else if (vPart > 1.5) {
    // tail lights
    col = uEmissiveRed * (0.5 + 2.8 * uNight) * dim;
  } else if (vPart > 0.5) {
    // lamp heads and headlights
    col = uEmissiveWarm * (0.18 + 3.6 * uNight) * dim;
  } else {
    col = vTint * (amb + uSunColor * sun * 0.95 * uSunVis);
    col *= 0.4 + 0.6 * (1.0 - uNight);
  }
  float dist = distance(cameraPosition, vWorld);
  col = mix(uFogColor, col, clamp(exp(-dist * uFogDensity), 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  DATA ARCS — travelling pulses along glowing tubes                         */
/* -------------------------------------------------------------------------- */
export const ARC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ARC_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uData;
uniform vec3 uDataA, uDataB;
varying vec2 vUv;
void main() {
  float head = fract(vUv.x - uTime * 0.2);
  float pulse = pow(head, 16.0);
  float tail = pow(head, 3.0) * 0.22;
  float base = 0.1 + 0.05 * sin(vUv.x * 70.0 - uTime * 5.0);
  vec3 c = mix(uDataA, uDataB, clamp(vUv.x, 0.0, 1.0));
  vec3 col = c * base + mix(uDataA, uDataB, head) * (pulse * 3.2 + tail);
  gl_FragColor = vec4(col * uData, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/*  POINTS — floating embers (sunset) and data nodes (data mode)              */
/* -------------------------------------------------------------------------- */
export const EMBER_VERT = /* glsl */ `
uniform float uTime, uData, uPixelRatio;
attribute float aSeed;
varying float vAlpha;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.32 + aSeed * 20.0) * 1.6;
  p.y += mod(uTime * (0.25 + aSeed * 0.5) + aSeed * 30.0, 16.0);
  p.z += cos(uTime * 0.24 + aSeed * 17.0) * 1.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.5 + aSeed * 3.0) * uPixelRatio * (90.0 / max(-mv.z, 1.0)), 1.0, 22.0);
  vAlpha = (1.0 - uData) * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 1.7 + aSeed * 43.0), 2.0));
}
`;

export const EMBER_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSunColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uSunColor * (1.4 + 1.2 * vAlpha), a * vAlpha * 0.8);
}
`;

export const NODE_VERT = /* glsl */ `
uniform float uTime, uData, uPixelRatio;
attribute float aSeed;
varying float vAlpha;
varying float vMix;
void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.55 + aSeed * 30.0) * 1.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.6 + aSeed * 3.6) * uPixelRatio * (150.0 / max(-mv.z, 1.0)), 1.0, 16.0);
  vAlpha = uData * (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.8 + aSeed * 40.0)));
  vMix = aSeed;
}
`;

export const NODE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uDataA, uDataB;
varying float vAlpha;
varying float vMix;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  float ring = smoothstep(0.08, 0.0, abs(d - 0.32)) * 0.6;
  vec3 col = mix(uDataA, uDataB, step(0.5, vMix));
  gl_FragColor = vec4(col * (1.2 + core * 1.6), (core + ring) * vAlpha);
}
`;

/* -------------------------------------------------------------------------- */
/*  FINAL PASS — heat haze, chromatic aberration, grade, vignette, grain      */
/* -------------------------------------------------------------------------- */
export const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uCA: { value: 0.0012 },
    uGrain: { value: 0.045 },
    uVignette: { value: 0.42 },
    uHeat: { value: 1 },
    uSat: { value: 1.09 },
    uContrast: { value: 1.05 },
    uFlash: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTintShadow: { value: new THREE.Color('#3a1838') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime, uCA, uGrain, uVignette, uHeat, uSat, uContrast, uFlash;
    uniform vec2 uRes;
    uniform vec3 uTintShadow;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec2 uv = vUv;
      // heat haze: gentle shimmer in a band over the road and horizon
      float band = smoothstep(0.70, 0.44, uv.y) * smoothstep(0.08, 0.34, uv.y);
      float wave = sin(uv.y * 190.0 + uTime * 5.0 + sin(uv.x * 26.0 + uTime * 2.0) * 2.0);
      uv.x += wave * 0.0012 * band * uHeat;
      uv.y += cos(uv.x * 140.0 + uTime * 3.7) * 0.0007 * band * uHeat;

      // radial chromatic aberration
      vec2 dir = uv - 0.5;
      float r2 = dot(dir, dir);
      vec2 off = dir * r2 * uCA;
      vec3 col;
      col.r = texture2D(tDiffuse, uv - off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv + off).b;

      // contrast + saturation
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSat);
      // split-tone shadows toward plum
      col += uTintShadow * (1.0 - smoothstep(0.0, 0.32, luma)) * 0.05;

      // vignette
      float vig = smoothstep(0.88, 0.28, length(dir * vec2(1.0, 1.06)) * 1.25);
      col *= mix(1.0, vig, uVignette);

      // film grain
      float g = hash(uv * uRes + fract(uTime * 7.13) * 113.0) - 0.5;
      col += g * uGrain * (1.0 - clamp(luma, 0.0, 1.0) * 0.5);

      // transition flash
      col = mix(col, vec3(1.0, 0.86, 0.74), uFlash);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
