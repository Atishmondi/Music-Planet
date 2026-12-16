import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLS, BANDS, CITY_COLS, CITY_ROWS } from './analyze.js';

// Astro Bot-like toy world: bright, glossy, chunky, rounded. Not realistic.
// Looks change colour and mood only, never the shape. Arrays become colour uniforms (cName), numbers float uniforms (uName).
// bloom/flower/ice/tropic tint the chorus, bridge and dance-break ground; leafMix pulls trees toward `leaf`; night lights the windows.
export const LOOKS = {
  natural: {
    deep: [0.0, 0.35, 0.85], shallow: [0.0, 0.8, 0.9], lagoon: [0.45, 0.95, 0.9], sand: [1, 0.86, 0.5], grass: [0.38, 0.86, 0.2], forest: [0.12, 0.66, 0.3],
    rock: [0.62, 0.5, 0.9], snow: [1, 1, 1], leaf: [0.2, 0.8, 0.3], trunk: [0.55, 0.35, 0.2], window: [1, 0.85, 0.35],
    shade: [0.4, 0.42, 0.85], sky: [0.45, 0.75, 1], rim: [0.55, 0.8, 1], cloud: [1, 1, 1],
    bloom: [0.45, 0.9, 0.3], flower: [1, 0.62, 0.8], ice: [0.72, 0.9, 0.98], tropic: [0.2, 0.85, 0.7], leafMix: 0, night: 0,
  },
  neon: {
    deep: [0.02, 0.01, 0.12], shallow: [0.06, 0.1, 0.45], lagoon: [0.15, 0.95, 0.9], sand: [1, 0.35, 0.75], grass: [0.16, 0.14, 0.45], forest: [0.26, 0.1, 0.55],
    rock: [0.1, 0.75, 0.95], snow: [1, 0.95, 0.55], leaf: [0.2, 1, 0.75], trunk: [0.9, 0.3, 1], window: [0.35, 1, 0.95],
    shade: [0.25, 0.12, 0.6], sky: [1, 0.3, 0.9], rim: [1, 0.35, 0.95], cloud: [0.75, 0.6, 1],
    bloom: [0.55, 0.15, 0.75], flower: [1, 0.95, 0.3], ice: [0.4, 0.95, 1], tropic: [0.1, 0.9, 0.6], leafMix: 0.85, night: 0.7,
  },
  candy: {
    deep: [0.25, 0.48, 1], shallow: [0.4, 0.85, 1], lagoon: [0.75, 1, 0.95], sand: [1, 0.93, 0.78], grass: [1, 0.6, 0.78], forest: [0.92, 0.42, 0.68],
    rock: [0.62, 0.78, 1], snow: [1, 1, 1], leaf: [0.5, 0.95, 0.78], trunk: [1, 0.95, 0.98], window: [1, 0.95, 0.6],
    shade: [0.78, 0.58, 0.92], sky: [1, 0.72, 0.9], rim: [1, 0.85, 0.95], cloud: [1, 0.96, 1],
    bloom: [0.86, 0.7, 1], flower: [1, 1, 1], ice: [0.78, 0.85, 1], tropic: [1, 0.78, 0.55], leafMix: 0.8, night: 0,
  },
  persona: { // Persona 3: midnight blues, cyan glow, white, and the Dark Hour's sickly green moonlight
    deep: [0.02, 0.04, 0.18], shallow: [0.04, 0.22, 0.6], lagoon: [0.3, 0.85, 1], sand: [0.9, 0.96, 1], grass: [0.14, 0.5, 0.78], forest: [0.07, 0.28, 0.6],
    rock: [0.18, 0.22, 0.45], snow: [1, 1, 1], leaf: [0.35, 0.8, 1], trunk: [0.9, 0.95, 1], window: [0.75, 1, 0.55],
    shade: [0.04, 0.08, 0.32], sky: [0.2, 0.6, 1], rim: [0.45, 0.9, 1], cloud: [0.85, 0.95, 1],
    bloom: [0.5, 0.85, 1], flower: [1, 1, 1], ice: [0.75, 0.95, 1], tropic: [0.1, 0.7, 0.8], leafMix: 0.9, night: 0.45,
  },
  sekiro: {
    deep: [0.06, 0.1, 0.12], shallow: [0.18, 0.3, 0.3], lagoon: [0.4, 0.5, 0.45], sand: [0.72, 0.62, 0.45], grass: [0.45, 0.42, 0.25], forest: [0.25, 0.28, 0.18],
    rock: [0.35, 0.32, 0.3], snow: [0.92, 0.9, 0.85], leaf: [0.75, 0.15, 0.08], trunk: [0.2, 0.14, 0.1], window: [1, 0.65, 0.25],
    shade: [0.25, 0.22, 0.25], sky: [0.85, 0.7, 0.5], rim: [1, 0.75, 0.45], cloud: [0.92, 0.88, 0.8],
    bloom: [0.85, 0.35, 0.15], flower: [0.95, 0.85, 0.6], ice: [0.75, 0.8, 0.82], tropic: [0.55, 0.45, 0.2], leafMix: 0.7, night: 0.15,
  },
  wuwa: {
    deep: [0.08, 0.3, 0.55], shallow: [0.3, 0.7, 0.85], lagoon: [0.7, 0.95, 0.98], sand: [0.96, 0.94, 0.88], grass: [0.55, 0.8, 0.65], forest: [0.3, 0.6, 0.55],
    rock: [0.7, 0.75, 0.82], snow: [1, 1, 1], leaf: [0.6, 0.9, 0.85], trunk: [0.9, 0.92, 0.95], window: [0.6, 0.95, 1],
    shade: [0.45, 0.55, 0.75], sky: [0.7, 0.88, 1], rim: [0.8, 0.95, 1], cloud: [1, 1, 1],
    bloom: [0.85, 0.92, 1], flower: [1, 0.85, 0.55], ice: [0.85, 0.95, 1], tropic: [0.4, 0.85, 0.8], leafMix: 0.5, night: 0,
  },
  fortnite: {
    deep: [0, 0.22, 0.8], shallow: [0, 0.65, 1], lagoon: [0.3, 0.95, 1], sand: [1, 0.82, 0.3], grass: [0.35, 0.85, 0.12], forest: [0.08, 0.55, 0.2],
    rock: [0.55, 0.42, 0.8], snow: [1, 1, 1], leaf: [0.25, 0.9, 0.2], trunk: [0.5, 0.3, 0.15], window: [1, 0.85, 0.3],
    shade: [0.4, 0.25, 0.85], sky: [0.55, 0.4, 1], rim: [0.75, 0.4, 1], cloud: [1, 1, 1],
    bloom: [1, 0.5, 0.85], flower: [1, 0.9, 0.2], ice: [0.6, 0.9, 1], tropic: [0.1, 0.9, 0.75], leafMix: 0.3, night: 0,
  },
};
const ROOFS = [[1, 0.35, 0.35], [0.25, 0.55, 1], [1, 0.75, 0.2], [0.6, 0.35, 0.95], [0.2, 0.75, 0.6]];
const MAX_BUILDINGS = 450, TREES = 900;

const N_BLOCKS = 40, BLOCKS = N_BLOCKS.toFixed(1), STEP = '0.1'; // land is cube columns: cells per half cube face, block height in terrain units
const noise = /* glsl */ `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03) + 0.125 * vnoise(p * 4.01) + 0.0625 * vnoise(p * 8.1); }
`;

// One terrain function shared by the ground, buildings and trees, so things sit exactly on the surface.
const terrain = /* glsl */ `
uniform sampler2D uHeight, uSect; uniform float uProgress, uAmp, uRough, uBlocky; // uBlocky: 1 = Blocks world, 0 = Classic
const float SEA = 0.18;
float revealAt(float u) {
  float r = uProgress >= 1.0 ? 1.0 : 1.0 - smoothstep(uProgress - 0.04, uProgress, u);
  r = max(r, smoothstep(0.97, 1.0, uProgress)); // last 3% of the song: the rest rises, so no strip of sea is left at the seam
  return r * (1.0 + 0.3 * sin(r * 3.14159)); // bouncy growth
}
vec2 dirToUv(vec3 d) {
  // Points with x exactly 0 would give atan(z, -0.0), which some GPUs put in the wrong
  // quadrant (u = 0.75 instead of 0.25) and the terrain grew a thin wall there.
  float nx = -d.x;
  if (abs(nx) < 1e-6) nx = 1e-6;
  float phi = atan(d.z, nx);
  if (phi < 0.0) phi += 6.2831853;
  return vec2(phi / 6.2831853, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
}
const float BLOCKS = ${BLOCKS}, STEP = ${STEP};
// Cube-sphere grid: each face of a cube split into (2*BLOCKS)^2 cells, pushed out onto the sphere.
vec3 cellCenter(vec3 p) {
  vec3 a = abs(p); float m = max(a.x, max(a.y, a.z));
  vec3 s = (floor(p / m * BLOCKS) + 0.5) / BLOCKS;
  if (a.x >= m) s.x = sign(p.x); else if (a.y >= m) s.y = sign(p.y); else s.z = sign(p.z);
  return normalize(s);
}
float terrainH(vec3 p, vec2 uv, float reveal) {
  if (uBlocky > 0.5) { p = cellCenter(p); uv = dirToUv(p); } // one height per block column
  float lat = abs(uv.y * 2.0 - 1.0);
  float pole = 1.0 - smoothstep(0.5, 0.78, lat); // time has no meaning at the poles, keep them calm
  // South = bass, north = highs. Noise wobbles the lookup so land forms continents.
  vec2 look = vec2(uv.x + (fbm(p * 1.2 + 7.0) - 0.5) * 0.14, clamp(uv.y + (fbm(p * 1.4) - 0.5) * 0.45, 0.0, 1.0));
  // Blur across neighbouring pitch bands so land comes out as solid shapes, not scraps.
  float s0 = texture2D(uHeight, look).r;
  float s1 = texture2D(uHeight, vec2(look.x, clamp(look.y - 0.07, 0.0, 1.0))).r;
  float s2 = texture2D(uHeight, vec2(look.x, clamp(look.y + 0.07, 0.0, 1.0))).r;
  float s3 = texture2D(uHeight, vec2(look.x - 0.012, look.y)).r;
  float s4 = texture2D(uHeight, vec2(look.x + 0.012, look.y)).r;
  // ...and across a few seconds, so quick changes don't paint pole-to-pole stripes.
  float song = (0.3 * s0 + 0.175 * (s1 + s2 + s3 + s4)) * reveal * pole;
  // Big smooth continent shapes; the song raises them, so loud parts become land.
  float continent = smoothstep(0.3, 0.7, fbm(p * 1.3 + 21.0));
  // Wider neighbourhood (about 15 s and a wide pitch range): mountains mark moments that stand out
  // from it, so an evenly loud chorus grows green hills, not one giant snowy block.
  float wide = 0.0;
  for (int i = -2; i <= 2; i++) for (int j = -1; j <= 1; j++)
    wide += texture2D(uHeight, vec2(look.x + float(i) * 0.03, clamp(look.y + float(j) * 0.2, 0.0, 1.0))).r;
  wide = wide / 15.0 * reveal * pole;
  float peak = max(song - wide, 0.0);
  float h = 0.05 + 0.22 * continent * reveal + 0.38 * song + (fbm(p * 2.5) - 0.5) * 0.06;
  h = h > SEA ? SEA + (h - SEA) * 1.7 : h; // land climbs quickly from the shore, so beaches stay a thin ring
  h = max(h, smoothstep(0.53, 0.62, fbm(p * 4.0 + 11.0)) * 0.3 * reveal); // small sandy islands in every sea
  float land = smoothstep(0.24, 0.36, h); // flat band near the sea stays beach
  h += land * fbm(p * 8.0) * 0.18;                              // rounded toy lumps, only upward so no holes
  h += (smoothstep(0.02, 0.2, peak) * 0.8 + smoothstep(0.5, 0.9, song) * 0.25) * pow(fbm(p * 4.0 + 3.0), 1.3) * (1.0 + 0.6 * uRough); // mountain ranges at standout moments
  // Drops become landmark peaks: one tall mountain where the drop lands, mid-latitude.
  float drop = texture2D(uSect, vec2(look.x, 0.5)).g * reveal;
  h += drop * exp(-pow((uv.y - 0.55) / 0.09, 2.0)) * (0.45 + 0.25 * fbm(p * 6.0));
  if (uBlocky > 0.5 && h > SEA) h = SEA + 0.01 + floor((h - SEA) / STEP + 0.5) * STEP; // terraces; +0.01 keeps the lowest step above water
  return clamp(h, 0.0, 1.0);
}
float radiusAt(float h) { return 1.0 + max(h, SEA) * uAmp; }
`;

// Classic ground: a smooth, even sphere pushed out to the terrain height.
const groundClassicVS = /* glsl */ `
varying float vH, vReveal, vLevel; varying vec2 vUv; varying vec3 vPos, vUp, vObj;
${noise}${terrain}
void main() {
  vec3 dir = normalize(position);
  vec2 uv0 = dirToUv(dir);
  float reveal = revealAt(uv0.x);
  float h = terrainH(dir, uv0, reveal);
  vH = h; vLevel = h; vReveal = reveal; vUv = uv0; vObj = dir;
  vPos = (modelMatrix * vec4(dir * radiusAt(h), 1.0)).xyz;
  vUp = normalize(mat3(modelMatrix) * dir);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;

// Ground: one radial box per grid cell, from the planet's core up to its terrain height.
const groundVS = /* glsl */ `
attribute vec3 aCell; // cell centre on the cube
varying float vH, vReveal, vLevel; varying vec2 vUv; varying vec3 vPos, vUp, vObj;
${noise}${terrain}
void main() {
  vec3 a = abs(aCell);
  vec3 u = a.x > 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 v = a.z > 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 dir = normalize(aCell + (position.x * u + position.z * v) / BLOCKS);
  vec3 mid = normalize(aCell);
  vec2 uvMid = dirToUv(mid);
  float reveal = revealAt(uvMid.x);
  float h = terrainH(mid, uvMid, reveal);
  float top = max(h, SEA);
  vH = h; vReveal = reveal; vUv = dirToUv(dir); vObj = dir; vLevel = top * position.y;
  vPos = (modelMatrix * vec4(dir * (1.0 + vLevel * uAmp), 1.0)).xyz;
  vUp = normalize(mat3(modelMatrix) * dir);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;

const groundFS = /* glsl */ `
uniform float uTime, uBlocky; uniform sampler2D uCity, uSect;
uniform vec3 uSun, cSky, cTrunk, cDeep, cShallow, cLagoon, cSand, cGrass, cForest, cRock, cSnow, cShade, cRim, cBloom, cFlower, cIce, cTropic;
varying float vH, vReveal, vLevel; varying vec2 vUv; varying vec3 vPos, vUp, vObj;
const float SEA = 0.18;
${noise}
void main() {
  vec3 up = normalize(vUp), V = normalize(cameraPosition - vPos);
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(n, V) < 0.0) n = -n; // boxes are drawn double-sided: face the camera
  bool sea = vH < SEA;
  if (sea) {
    float w = fbm(vObj * 25.0 + vec3(uTime * 0.4, 0.0, uTime * 0.3));
    n = normalize(up + (vec3(fbm(vObj * 25.0 + 5.0), w, fbm(vObj * 25.0 + 9.0)) - 0.5) * 0.25);
  }
  float slope = 1.0 - dot(n, up);
  vec3 col;
  if (sea) col = mix(mix(cDeep, cShallow, smoothstep(0.04, SEA, vH)), cLagoon, smoothstep(SEA - 0.035, SEA, vH)); // bright lagoon edge
  else if (vH < 0.215) col = cSand; // thin beach ring; the rest of the land is green
  else if (vH < 0.55) col = mix(cGrass, cForest, smoothstep(0.5, 0.62, fbm(vObj * 6.0)));
  else if (vH < 0.8) col = cRock;
  else col = cSnow;
  // Each part of the song gets its own ground: choruses bloom, the bridge is icy, dance breaks are tropical.
  // Same wobble as the terrain lookup, so parts follow the land's shapes instead of straight pole-to-pole stripes,
  // and three samples so neighbouring parts fade into each other.
  float su = vUv.x + (fbm(vObj * 1.2 + 7.0) - 0.5) * 0.14 + (fbm(vObj * 5.0) - 0.5) * 0.04;
  vec3 kw = vec3(0.0);
  for (int i = -1; i <= 1; i++) {
    float k = texture2D(uSect, vec2(su + float(i) * 0.008, 0.5)).r * 255.0 / 40.0;
    kw += vec3(1.0 - min(abs(k - 1.0), 1.0), 1.0 - min(abs(k - 2.0), 1.0), 1.0 - min(abs(k - 3.0), 1.0)) / 3.0;
  }
  if (!sea && vH >= 0.215 && vH < 0.55) {
    float chorus = kw.x, bridge = kw.y, brk = kw.z;
    col = mix(col, cBloom, chorus * 0.6);
    col = mix(col, cFlower, chorus * step(0.62, fbm(vObj * 30.0)) * 0.9); // flower fields
    col = mix(col, cIce, bridge * 0.75);
    col = mix(col, cTropic, brk * 0.55);
  }
  // Voxel look: grass blocks get dirt sides with a green lip, cliffs stay stone.
  float wall = step(0.35, slope) * (sea ? 0.0 : 1.0) * uBlocky;
  float t = fract((vLevel - SEA - 0.01) / ${STEP}); // 0 at the bottom of a terrace step, 1 at its top
  vec3 dirt = mix(vec3(0.47, 0.32, 0.19), cTrunk, 0.3);
  if (uBlocky < 0.5) { if (!sea && vH < 0.85 && slope > 0.3 && vH > 0.24) col = mix(col, cRock, 0.8); } // Classic: steep slopes are rock
  else if (wall > 0.5 && vH < 0.6) col = (t > 0.72 || t < 0.03) ? col : dirt;
  else if (wall > 0.5 && vH < 0.85) col = mix(col, cRock, 0.8);
  // City ground: light paving under the buildings.
  if (!sea) col = mix(col, vec3(0.92, 0.9, 0.95), smoothstep(0.1, 0.35, texture2D(uCity, vec2(fract(atan(vObj.z, -vObj.x) / 6.2831853), vUv.y)).r) * vReveal * 0.8);

  if (uBlocky < 0.5) {
    // Classic: toy plastic shading, punchy light, coloured shadow, glossy highlight, rim.
    float d = dot(n, uSun);
    vec3 lit = mix(col * cShade * 0.6, col, smoothstep(-0.15, 0.35, d));
    vec3 H = normalize(uSun + V);
    lit += pow(max(dot(n, H), 0.0), sea ? 120.0 : 24.0) * (sea ? 1.0 : 0.3) * smoothstep(0.0, 0.2, d);
    lit += cRim * smoothstep(0.65, 0.98, 1.0 - max(dot(up, V), 0.0)) * 0.35;
    gl_FragColor = vec4(lit, 1.0);
    return;
  }
  // Pixel texture: 8x8 grain per block face, plus dark outlines around each block top.
  vec3 cb = vObj / max(max(abs(vObj.x), abs(vObj.y)), abs(vObj.z));
  col *= 0.86 + 0.26 * hash(floor(cb * ${BLOCKS} * 8.0 + 0.5));
  vec3 f = abs(fract(cb * ${BLOCKS} + 0.5) - 0.5);
  float seam = wall > 0.5 ? step(t, 0.06) : step(0.465, max(f.x, max(f.y, f.z)));
  col *= 1.0 - 0.3 * seam * (sea ? 0.4 : 1.0);
  // Realistic-ish light: sun with a soft terminator, sky/bounce ambient, shaded block walls, water fresnel, atmospheric haze.
  float d = dot(n, uSun);
  float day = smoothstep(-0.08, 0.3, dot(up, uSun)); // planet-scale day and night
  float hemi = dot(n, up) * 0.5 + 0.5;
  vec3 amb = mix(cShade * 0.55, cSky * 0.6, hemi) * (0.5 + 0.4 * day);
  float ao = sea ? 1.0 : 1.0 - 0.45 * smoothstep(0.2, 0.9, slope); // block walls sit in their own shade
  vec3 lit = col * (amb * ao + vec3(1.0, 0.95, 0.86) * max(d, 0.0) * day * 0.95);
  vec3 H = normalize(uSun + V);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 5.0);
  if (sea) {
    lit = mix(lit, cSky * (0.35 + 0.65 * day), 0.08 + 0.6 * fres); // the sea mirrors the sky at grazing angles
    lit += pow(max(dot(n, H), 0.0), 220.0) * 1.6 * day;          // tight sun glint
  } else lit += pow(max(dot(n, H), 0.0), 18.0) * 0.06 * day;    // matte ground, faint sheen
  float limb = pow(1.0 - max(dot(up, V), 0.0), 2.5);
  lit = mix(lit, cSky * (0.25 + 0.75 * day), limb * 0.5); // haze thickens toward the edge
  lit += cRim * smoothstep(0.7, 0.98, 1.0 - max(dot(up, V), 0.0)) * 0.18 * day;
  gl_FragColor = vec4(lit, 1.0);
}`;

// Buildings and trees: one instanced shape each, placed on the terrain in the shader.
const SHOW = {
  building: 'step(SEA + 0.02, h) * step(h, 0.45)',
  tree: 'step(0.27, h) * step(h, 0.53) * step(0.47, fbm(d * 6.0))',
  puff: 'step(0.27, h) * step(h, 0.53) * step(0.47, fbm(d * 6.0))', // Classic round forest clumps
  palm: 'step(SEA + 0.01, h) * step(h, 0.21)',
};
const propVS = (kind, trunkTop = 0) => /* glsl */ `
attribute vec3 aDir, aScale, aColor; attribute float aFirst; uniform float uTime;
varying vec3 vN, vCol, vLocal, vW, vUpW; varying float vFresh;
${noise}${terrain}
void main() {
  vec3 d = normalize(aDir);
  ${kind === 'building' ? 'if (uBlocky > 0.5) d = cellCenter(d); // towers stand on one grid cell' : ''}
  vec2 uv2 = dirToUv(d);
  float rv = revealAt(uv2.x);
  float h = terrainH(d, uv2, rv);
  float show = ${SHOW[kind]} * (uBlocky > 0.5 ? aFirst : 1.0); // Blocks: one thing per cell, so nothing overlaps
  vec3 t = normalize(cross(abs(d.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), d)), b = cross(d, t);
  ${kind === 'tree' || kind === 'palm' ? `if (uBlocky > 0.5) {
    // Stand in the middle of a block cell, square to the grid, so nothing pokes out of a taller neighbour.
    d = cellCenter(d); uv2 = dirToUv(d); h = terrainH(d, uv2, rv);
    show = ${SHOW[kind]} * aFirst;
    vec3 cc = d / max(abs(d.x), max(abs(d.y), abs(d.z)));
    vec3 cu = abs(cc.x) > 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    t = normalize(cu - d * dot(cu, d)); b = cross(d, t);
  }` : ''}
  vec3 lp = position * aScale * show * clamp(rv, 0.0, 1.3);
  ${kind !== 'building' ? 'lp.xz += vec2(sin(uTime * 1.6 + d.x * 40.0), cos(uTime * 1.3 + d.z * 40.0)) * 0.07 * lp.y; // gentle sway' : ''}
  vec3 wp = d * (radiusAt(h) - 0.002) + t * lp.x + d * lp.y + b * lp.z;
  vN = normalize(mat3(modelMatrix) * (t * normal.x + d * normal.y + b * normal.z));
  ${kind === 'building' ? `if (uBlocky > 0.5) { // Block towers: fill one grid cell, height in whole blocks.
  vec3 cc = d / max(abs(d.x), max(abs(d.y), abs(d.z)));
  vec3 cu = abs(cc.x) > 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), cv = abs(cc.z) > 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  float blk = ${STEP} * uAmp, tall = max(1.0, floor(aScale.y / blk + 0.5)) * blk * show * clamp(rv, 0.0, 1.3);
  vec3 cd = normalize(cc + (position.x * cu + position.z * cv) * 0.8 / BLOCKS);
  wp = cd * (radiusAt(h) + position.y * tall) * step(0.5, show) * step(0.01, rv); // hidden towers collapse to a point, not a flat square on the ground
  vN = normalize(mat3(modelMatrix) * (cu * normal.x + d * normal.y + cv * normal.z)); }` : ''}
  vCol = aColor; vLocal = position; vUpW = normalize(mat3(modelMatrix) * d);
  float since = fract(uProgress - uv2.x);
  vFresh = uProgress >= 1.0 ? 0.0 : exp(-since * 50.0);
  vW = (modelMatrix * vec4(wp, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const propFS = (kind, trunkTop = 0) => /* glsl */ `
uniform vec3 uSun, cShade, cSky, cWindow, cTrunk, cLeaf; uniform float uFlash, uCityGlow, uLeafMix, uNight, uBlocky;
varying vec3 vN, vCol, vLocal, vW, vUpW; varying float vFresh;
void main() {
  vec3 n = normalize(vN), V = normalize(cameraPosition - vW);
  ${kind === 'tree' ? 'n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, V) < 0.0) n = -n; // flat cube faces, straight from the surface' : ''}
  ${kind === 'palm' || kind === 'puff' ? '// Foliage: bend normals toward the sky so each clump lights as one soft mass, not dark crumbs from orbit.\n  n = normalize(n + normalize(vUpW) * 2.0);' : ''}
  ${kind !== 'building'
    ? `vec3 col = vLocal.y < ${trunkTop.toFixed(2)} ? cTrunk : mix(vCol, cLeaf * (0.6 + 0.6 * vCol.g), uLeafMix);`
    : 'bool roof = vLocal.y > 0.99; vec3 col = roof ? vCol : vec3(1.0, 0.96, 0.9);'}
  float d = dot(n, uSun);
  float day = smoothstep(-0.08, 0.3, dot(normalize(vUpW), uSun));
  vec3 amb = mix(cShade * 0.55, cSky * 0.6, dot(n, normalize(vUpW)) * 0.5 + 0.5) * (0.55 + 0.4 * day);
  // Foliage wraps light softly so small puffs don't read as black rings from orbit.
  float diff = ${kind === 'palm' ? 'smoothstep(-0.4, 0.6, d)' : 'max(d, 0.0)'} * day;
  vec3 lit = col * (amb + vec3(1.0, 0.95, 0.86) * diff * 0.9);
  lit += pow(max(dot(n, normalize(uSun + V)), 0.0), 30.0) * ${kind !== 'building' ? '0.04' : '0.15'} * step(0.0, d) * day;
  if (uBlocky < 0.5) { // Classic toy shading; foliage gets a soft, light shadow side
    lit = ${kind !== 'building' ? 'mix(col * mix(cShade, vec3(1.0), 0.35) * 0.8, col, smoothstep(-0.6, 0.4, d))' : 'mix(col * cShade * 0.6, col, smoothstep(-0.15, 0.35, d))'};
    lit += pow(max(dot(n, normalize(uSun + V)), 0.0), 30.0) * 0.35 * step(0.0, d);
  }
  ${kind !== 'building' ? '' : `
  // Windows: a grid on the walls, lit at night and when the song passes.
  vec2 w = abs(vLocal.x) > 0.49 ? vLocal.zy : vLocal.xy;
  float win = step(0.35, fract(w.x * 3.0 + 0.5)) * step(0.4, fract(w.y * 5.0)) * step(vLocal.y, 0.9) * (roof ? 0.0 : 1.0);
  float night = max(1.0 - smoothstep(-0.1, 0.15, d), uNight);
  lit = mix(lit, lit * 0.6 + cWindow * (0.4 + 1.2 * night) * (uCityGlow + 1.5 * vFresh * (0.5 + uFlash)), win * 0.9);`}
  gl_FragColor = vec4(lit, 1.0);
}`;

// One box per cell of the cube-sphere grid; the shader stretches each into a column.
function blockColumns() {
  const n = N_BLOCKS, cells = [];
  for (let axis = 0; axis < 3; axis++) for (const sg of [-1, 1]) for (let i = 0; i < 2 * n; i++) for (let j = 0; j < 2 * n; j++) {
    const c = [0, 0, 0], o = [0, 1, 2].filter((k) => k !== axis);
    c[axis] = sg; c[o[0]] = (i - n + 0.5) / n; c[o[1]] = (j - n + 0.5) / n;
    cells.push(...c);
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(box.index); g.setAttribute('position', box.attributes.position);
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 3));
  g.instanceCount = cells.length / 3;
  return g;
}
// Even sphere for the Classic world (no pinch at the poles), each point stored once to save memory.
function evenSphere() {
  const g = new THREE.IcosahedronGeometry(1, 150);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return mergeVertices(g, 1e-6);
}

// Which block cell a direction falls in: the same grid as cellCenter in the shader.
function cellKey(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), m = Math.max(ax, ay, az), n = N_BLOCKS;
  const [axis, u, v, sg] = ax >= m ? [0, y, z, x] : ay >= m ? [1, x, z, y] : [2, x, y, z];
  return `${axis}${sg > 0 ? '+' : '-'}${Math.floor(u / m * n)},${Math.floor(v / m * n)}`;
}
// 1 for the first instance in its block cell, 0 for the rest, so the Blocks world puts one thing per cell.
function firstInCell(dirs, count) {
  const seen = new Set(), out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const k = cellKey(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
    if (!seen.has(k)) { seen.add(k); out[i] = 1; }
  }
  return out;
}

function dirFromUv(u, v) {
  const phi = u * Math.PI * 2, th = (1 - v) * Math.PI;
  return [-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)];
}
function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

export function createPlanet() {
  const heightTex = new THREE.DataTexture(new Uint8Array(COLS * BANDS), COLS, BANDS, THREE.RedFormat);
  heightTex.wrapS = THREE.RepeatWrapping;
  heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter;
  const cityTex = new THREE.DataTexture(new Uint8Array(CITY_COLS * CITY_ROWS), CITY_COLS, CITY_ROWS, THREE.RedFormat);
  cityTex.wrapS = THREE.RepeatWrapping;
  cityTex.magFilter = cityTex.minFilter = THREE.LinearFilter;
  // Song structure along the lap: R = part kind (verse, chorus, bridge, break...), G = drop landmark.
  const sectTex = new THREE.DataTexture(new Uint8Array(COLS * 4), COLS, 1, THREE.RGBAFormat);
  sectTex.wrapS = THREE.RepeatWrapping;
  sectTex.magFilter = sectTex.minFilter = THREE.NearestFilter; // kinds are categories: never blend them
  const look = LOOKS.natural;
  const uniforms = {
    uHeight: { value: heightTex }, uCity: { value: cityTex }, uSect: { value: sectTex },
    uProgress: { value: 1 }, uAmp: { value: 0.15 }, uRough: { value: 0 }, uBlocky: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 }, uCityGlow: { value: 0.6 },
    uSun: { value: new THREE.Vector3(0.75, 0.6, 0.55).normalize() },
  };
  const uName = (k, v) => (Array.isArray(v) ? 'c' : 'u') + k[0].toUpperCase() + k.slice(1);
  for (const [k, v] of Object.entries(look)) uniforms[uName(k, v)] = { value: Array.isArray(v) ? new THREE.Color(...v) : v };

  const ground = new THREE.Mesh(blockColumns(), new THREE.ShaderMaterial({ uniforms, vertexShader: groundVS, fragmentShader: groundFS, side: THREE.DoubleSide }));
  ground.frustumCulled = false;
  const groundClassic = new THREE.Mesh(evenSphere(), new THREE.ShaderMaterial({ uniforms, vertexShader: groundClassicVS, fragmentShader: groundFS }));
  groundClassic.visible = false;

  // Buildings: boxes standing on their base, filled from the city map in setData.
  const bGeo = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const bDir = new Float32Array(MAX_BUILDINGS * 3), bScale = new Float32Array(MAX_BUILDINGS * 3), bColor = new Float32Array(MAX_BUILDINGS * 3);
  bGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(bDir, 3));
  bGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(bScale, 3));
  bGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(bColor, 3));
  const bFirst = new Float32Array(MAX_BUILDINGS);
  bGeo.setAttribute('aFirst', new THREE.InstancedBufferAttribute(bFirst, 1));
  bGeo.instanceCount = 0;
  const buildings = new THREE.Mesh(bGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: propVS('building'), fragmentShader: propFS('building') }));
  buildings.frustumCulled = false;

  // Forests scattered everywhere; the shader only shows the ones on green, forested ground.
  const GREENS = [[0.3, 0.82, 0.25], [0.14, 0.66, 0.32], [0.55, 0.86, 0.2], [0.18, 0.55, 0.36]], BLOSSOM = [1, 0.62, 0.78];
  // Forest clumps: several overlapping puffs, big enough to read from orbit (single trees looked like dots).
  // Voxel trees: a trunk post under a stack of leaf cubes.
  const clump = mergeGeometries([
    [0.22, 0.5, 0.22, 0, 0.25, 0], [1, 0.5, 1, 0, 0.75, 0], [0.6, 0.35, 0.6, 0, 1.17, 0],
  ].map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
  const makeTrees = (geo, count, seed, trunkTop, kind = 'tree', palette = null, size = 1) => {
    const g = new THREE.InstancedBufferGeometry().copy(geo);
    const rnd = seeded(seed), dir = [], scale = [], color = [];
    for (let i = 0; i < count; i++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), s = (0.018 + rnd() * 0.012) * size;
      dir.push(r * Math.cos(a), z, r * Math.sin(a));
      scale.push(s, s * (0.9 + rnd() * 0.5), s);
      color.push(...(palette ? palette[Math.floor(rnd() * palette.length)] : rnd() < 0.1 ? BLOSSOM : GREENS[Math.floor(rnd() * GREENS.length)]));
    }
    g.setAttribute('aDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 3));
    g.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(scale), 3));
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(color), 3));
    g.setAttribute('aFirst', new THREE.InstancedBufferAttribute(firstInCell(dir, count), 1));
    g.instanceCount = count;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: propVS(kind, trunkTop), fragmentShader: propFS(kind, trunkTop) }));
    m.frustumCulled = false;
    return m;
  };
  const trees = makeTrees(clump, TREES, 11, 0.5);
  // Classic forest clumps: several overlapping puffs, big enough to read from orbit.
  const puffs = makeTrees(mergeGeometries([
    [0, 0.45, 0, 0.5], [0.42, 0.32, 0.1, 0.38], [-0.38, 0.34, -0.15, 0.4], [0.1, 0.3, 0.45, 0.36], [-0.12, 0.28, -0.48, 0.34], [0.05, 0.8, 0, 0.36],
  ].map(([x, y, z, rad]) => new THREE.SphereGeometry(rad, 14, 10).translate(x, y, z))), TREES, 11, -1, 'puff');
  puffs.visible = false;
  // Palm trees on beaches: leaning trunk and a fan of flat leaves.
  const leaves = [0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.12, 0.7, 4).scale(1, 1, 0.35).rotateZ(-1.9).translate(0.32, 1.12, 0).rotateY(i * 1.2566));
  const palm = mergeGeometries([new THREE.CylinderGeometry(0.04, 0.07, 1.1, 6).translate(0, 0.55, 0).rotateZ(0.12), ...leaves].map((g) => g.toNonIndexed()));
  const palms = makeTrees(palm, 450, 31, 1.0, 'palm', [[0.25, 0.8, 0.3], [0.4, 0.88, 0.25]], 1.8);

  // Thin glowing atmosphere.
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.12, 64, 32), new THREE.ShaderMaterial({
    uniforms: { uSky: uniforms.cSky },
    vertexShader: 'varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vV = normalize(-(modelViewMatrix * vec4(position,1.0)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uSky; varying vec3 vN, vV; void main(){ float r = pow(1.0 - abs(dot(vN, vV)), 2.0); gl_FragColor = vec4(uSky, r * 0.45); }',
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));

  // Soft puffy clouds drifting above the ground.
  const cloudUniforms = { uTime: { value: 0 }, uSun: uniforms.uSun, cCloud: uniforms.cCloud };
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.2, 128, 64), new THREE.ShaderMaterial({
    uniforms: cloudUniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vDir; void main(){ vUv = uv; vDir = normalize(position); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uSun, cCloud; varying vec2 vUv; varying vec3 vN, vDir; ${noise}
      void main(){
        float lat = abs(vUv.y * 2.0 - 1.0);
        vec3 q = vDir * 1.9 + vec3(uTime * 0.02, 0.0, uTime * 0.01); // from the 3D direction: no seam where the map wraps
        float c = smoothstep(0.58, 0.68, fbm(q)) * (1.0 - smoothstep(0.75, 0.9, lat));
        float lit = mix(0.65, 1.0, smoothstep(-0.1, 0.2, dot(vN, uSun)));
        c *= smoothstep(0.05, 0.35, dot(vN, normalize(cameraPosition)));
        gl_FragColor = vec4(cCloud * lit, c * 0.85);
      }`,
  }));

  const group = new THREE.Group();
  group.add(ground, groundClassic, buildings, trees, puffs, palms, clouds, atmo);

  // Ground height probe for flying: the same terrain shader, one pixel per asked direction, read back.
  const PROBE = 8, probeRT = new THREE.WebGLRenderTarget(PROBE, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const probeGeo = new THREE.BufferGeometry(), probeDir = new Float32Array(PROBE * 3), probePx = new Uint8Array(PROBE * 4);
  probeGeo.setAttribute('position', new THREE.BufferAttribute(probeDir, 3));
  probeGeo.setAttribute('aIdx', new THREE.BufferAttribute(Float32Array.from({ length: PROBE }, (_, i) => i), 1));
  const probeScene = new THREE.Scene(), probeCam = new THREE.Camera();
  const probePts = new THREE.Points(probeGeo, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float aIdx; varying float vH; ${noise}${terrain}
      void main() { vec3 d = normalize(position); vec2 uv = dirToUv(d); vH = terrainH(d, uv, revealAt(uv.x));
        gl_Position = vec4((aIdx + 0.5) / ${PROBE}.0 * 2.0 - 1.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }`,
    fragmentShader: 'varying float vH; void main() { float v = vH * 255.0; gl_FragColor = vec4(floor(v) / 255.0, fract(v), 0.0, 1.0); }',
  }));
  probePts.frustumCulled = false;
  probeScene.add(probePts);

  return {
    group, uniforms, cloudUniforms, atmo,
    // World style: 'blocks' (cube columns, realistic light) or 'classic' (smooth toy planet). Same terrain, drawn two ways.
    setWorld(name) {
      const blocks = name !== 'classic';
      uniforms.uBlocky.value = blocks ? 1 : 0;
      ground.visible = trees.visible = blocks;
      groundClassic.visible = puffs.visible = !blocks;
    },
    setLook(name) {
      for (const [k, v] of Object.entries(LOOKS[name] || LOOKS.natural)) {
        const u = uniforms[uName(k, v)];
        Array.isArray(v) ? u.value.setRGB(...v) : (u.value = v);
      }
    },
    // Ground radius (planet's own units, before the pulse) under each direction, buildings included, up to 8 at once.
    groundAt(renderer, dirs) {
      dirs.forEach((d, i) => probeDir.set([d.x, d.y, d.z], i * 3));
      probeGeo.attributes.position.needsUpdate = true;
      probeGeo.setDrawRange(0, dirs.length);
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(probeRT);
      renderer.render(probeScene, probeCam);
      renderer.readRenderTargetPixels(probeRT, 0, 0, PROBE, 1, probePx);
      renderer.setRenderTarget(prev);
      return dirs.map((d, i) => {
        const h = (probePx[i * 4] + probePx[i * 4 + 1] / 255) / 255;
        let top = 0;
        // Buildings count as ground too, so the flyer goes over them (same show rule as the shader).
        if (h > 0.2 && h < 0.45) for (let k = 0; k < bGeo.instanceCount; k++) {
          const dx = d.x - bDir[k * 3], dy = d.y - bDir[k * 3 + 1], dz = d.z - bDir[k * 3 + 2], reach = bScale[k * 3] * 0.9 + 0.012;
          if (dx * dx + dy * dy + dz * dz < reach * reach) top = Math.max(top, bScale[k * 3 + 1]);
        }
        return 1 + Math.max(h, 0.18) * uniforms.uAmp.value + top;
      });
    },
    setData(d) {
      // analyze stores time-major (c * BANDS + b); the texture wants one row per band.
      const img = heightTex.image.data;
      for (let c = 0; c < COLS; c++) for (let b = 0; b < BANDS; b++) img[b * COLS + c] = d.heights[c * BANDS + b];
      heightTex.needsUpdate = true;
      cityTex.image.data.set(d.cities); cityTex.needsUpdate = true;
      const KIND = { verse: 0, chorus: 1, bridge: 2, break: 3, intro: 4, outro: 4 }, st = sectTex.image.data;
      st.fill(0);
      const dur = d.duration || 1;
      for (let c = 0; c < COLS; c++) {
        const t = (c + 0.5) / COLS * dur, sct = (d.sections || []).find((x) => t >= x.start && t < x.end);
        st[c * 4] = (sct ? KIND[sct.kind] ?? 0 : 0) * 40;
        let g = 0;
        for (const dt of d.drops || []) g = Math.max(g, Math.exp(-(((t - dt) / Math.max(1.2, dur * 0.008)) ** 2)));
        st[c * 4 + 1] = Math.round(g * 255);
      }
      sectTex.needsUpdate = true;
      uniforms.uRough.value = d.character.rough;
      uniforms.uAmp.value = 0.15 + 0.08 * d.character.rough;
      uniforms.uCityGlow.value = 0.3 + 0.7 * d.character.density;

      // Buildings on the strongest drum hits only, spread over the whole song (busy songs hit the cap).
      const r = seeded(5);
      const cells = [];
      for (let i = 0; i < d.cities.length; i++) if (d.cities[i] > 140) cells.push(i);
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      let n = 0;
      for (const i of cells) {
        const x = i % CITY_COLS, y = Math.floor(i / CITY_COLS), v = d.cities[i] / 255;
        for (let k = 0, count = 1 + Math.round(v * 2); k < count && n < MAX_BUILDINGS; k++, n++) {
          bDir.set(dirFromUv((x + r()) / CITY_COLS, (y + r()) / CITY_ROWS), n * 3);
          const w = 0.015 + r() * 0.012;
          bScale.set([w, 0.02 + v * (0.3 + 0.7 * r()) * 0.1, w * (0.8 + r() * 0.4)], n * 3);
          bColor.set(ROOFS[Math.floor(r() * ROOFS.length)], n * 3);
        }
      }
      bGeo.instanceCount = n;
      bFirst.set(firstInCell(bDir, n));
      for (const name of ['aDir', 'aScale', 'aColor', 'aFirst']) bGeo.attributes[name].needsUpdate = true;
    },
  };
}
