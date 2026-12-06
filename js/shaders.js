// GLSL 300 es shaders for Anima's multi-pass WebGL2 optical soul renderer.
// Tuned for chiaroscuro depth: crisp concentric core strata, authentic pool-floor
// chromatic caustics, molten kintsugi memory seams, and clean standing-wave interference.

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
out vec2 v_uv;

void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const FIELD_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_viewScale;
uniform float u_time;
uniform float u_seed;

uniform vec2 u_soul1Pos;
uniform vec2 u_soul2Pos;
uniform float u_encounter;
uniform float u_bridgeIntimacy;

uniform vec2 u_pointerPos;
uniform float u_pointerActive;
uniform float u_agitation;
uniform float u_warmth;
uniform vec2 u_holdPos;
uniform float u_holdCharge;

uniform float u_conviction;
uniform float u_history;
uniform float u_permeability;
uniform float u_tempo;

uniform float u_breathRate;
uniform float u_flowSpeed;
uniform float u_turbulence;
uniform float u_dispersion;

uniform vec3 u_lensWeights;

uniform vec3 u_bgDark;
uniform vec3 u_bgGlow;
uniform vec3 u_colCore;
uniform vec3 u_colMid;
uniform vec3 u_colEdge;
uniform vec3 u_colAccent;
uniform vec3 u_causticTint;

uniform vec3 u_mateCore;
uniform vec3 u_mateMid;
uniform vec3 u_mateEdge;

uniform vec4 u_imprints[16];
uniform int u_imprintCount;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec2 flowWarp(vec2 p, float t, float seed) {
  vec2 o1 = vec2(seed * 1.7, -seed * 1.1);
  vec2 o2 = vec2(-seed * 0.9 + 5.2, seed * 1.3 + 2.8);
  float n1 = snoise(p * 1.15 + vec2(t * 0.13, -t * 0.1) + o1);
  float n2 = snoise(p * 1.15 + vec2(-t * 0.11, t * 0.14) + o2);
  vec2 q = vec2(n1, n2);
  vec2 p2 = rot2(0.72) * p * 1.85 + q * 0.55;
  float n3 = snoise(p2 + vec2(t * 0.19, t * 0.15) + o2);
  float n4 = snoise(p2 + vec2(-t * 0.16, -t * 0.12) + o1);
  return q * 0.72 + vec2(n3, n4) * 0.28;
}

float causticWeb(vec2 p, float t) {
  vec2 p1 = p;
  vec2 p2 = rot2(1.0472) * p;
  vec2 p3 = rot2(2.0944) * p;

  float w1 = sin(p1.x * 2.55 + sin(p1.y * 1.85 + t * 0.68) * 1.25 + t * 0.36);
  float w2 = sin(p2.x * 2.75 + sin(p2.y * 2.05 - t * 0.62) * 1.18 - t * 0.32);
  float w3 = sin(p3.x * 2.35 + sin(p3.y * 1.75 + t * 0.54) * 1.32 + t * 0.28);

  float r1 = exp(-abs(w1) * 7.8);
  float r2 = exp(-abs(w2) * 7.8);
  float r3 = exp(-abs(w3) * 7.2);

  float web = (r1 + r2 + r3) * 0.26;
  float nodes = (r1 * r2 + r2 * r3 + r3 * r1) * 0.85;
  return web + nodes;
}

vec3 thinFilmSpectrum(float phase) {
  return 0.52 + 0.48 * cos(6.28318 * (phase + vec3(0.0, 0.32, 0.65)));
}

struct SoulField {
  vec3 color;
  float density;
  float mask;
};

SoulField evaluateSoul(
  vec2 p,
  vec2 center,
  float seed,
  vec3 colCore,
  vec3 colMid,
  vec3 colEdge,
  vec3 colAccent,
  float sizeScale,
  float isMate
) {
  SoulField res;
  res.color = vec3(0.0);
  res.density = 0.0;
  res.mask = 0.0;

  float speedMul = (0.5 + u_tempo * 1.1) * u_flowSpeed;
  float t = u_time * speedMul;

  vec2 rel = (p - center) / max(sizeScale, 0.25);

  float contract = 1.0 + u_agitation * 0.24 * (1.0 - isMate * 0.5);
  rel *= contract;

  if (u_pointerActive > 0.01 && isMate < 0.5) {
    vec2 toPtr = (u_pointerPos - center) / max(sizeScale, 0.25);
    float ptrDist = length(toPtr);
    float pullMask = smoothstep(1.15, 0.12, ptrDist) * smoothstep(0.14, 0.58, length(rel));
    float lean = (u_warmth * 0.14 - u_agitation * 0.09) * u_pointerActive;
    rel -= normalize(toPtr + vec2(1e-4)) * (lean * pullMask);
  }

  float r = length(rel);
  float ang = atan(rel.y, rel.x);

  float breath = sin(u_time * u_breathRate * 2.1 + seed * 3.1) * 0.032
               + sin(u_time * u_breathRate * 1.07 + seed * 1.7) * 0.016;

  float angMod = 0.055 * sin(ang * 2.0 + u_time * 0.25 + seed)
               + 0.042 * sin(ang * 3.0 - u_time * 0.34 + seed * 2.1)
               + 0.024 * sin(ang * 5.0 + u_time * 0.46 - seed * 0.7);

  vec2 q = flowWarp(rel * (1.45 + u_turbulence * 0.45), t * 0.78, seed);
  vec2 w = flowWarp(rel * 2.1 + q * (0.75 + u_turbulence * 0.32), t * 1.05, seed + 4.3);

  vec2 warpedRel = rel + q * (0.09 + u_permeability * 0.075) + w * (0.042 + u_agitation * 0.032);
  float wr = length(warpedRel) - breath + angMod;

  float coreRadius = 0.18 + u_conviction * 0.11;
  float bodyRadius = 0.37 + u_permeability * 0.15;
  float edgeRadius = 0.56 + u_permeability * 0.22;

  float coreEnv = exp(-pow(max(wr, 0.0) / coreRadius, 2.35));
  float bodyEnv = exp(-pow(max(wr, 0.0) / bodyRadius, 2.05));
  float haloEnv = exp(-pow(max(wr, 0.0) / edgeRadius, 1.75));
  float rimEnv  = smoothstep(0.16, 0.36, wr) * smoothstep(edgeRadius * 1.28, 0.38, wr);

  float strataFreq = 36.0 + u_conviction * 34.0;
  float strataWarp = q.x * 1.65 + 0.025 * sin(ang * 4.0 + u_time * 0.35);
  float ringWave = sin(wr * strataFreq + strataWarp - u_time * (0.34 + u_tempo * 0.22));
  float strataMain = exp(-abs(ringWave) * 5.2);
  float strataFine = exp(-abs(sin(wr * (strataFreq * 2.15) + w.y * 2.4 + u_time * 0.16)) * 6.5);

  float innerPulse = exp(-pow(max(wr - 0.025, 0.0) / 0.085, 2.0)) * (0.36 + 0.12 * sin(u_time * u_breathRate * 2.1));

  float braidA = exp(-abs(sin(ang * 3.0 + wr * 16.0 + q.y * 2.4 - t * 0.58)) * 5.5);
  float braidB = exp(-abs(sin(-ang * 2.0 + wr * 13.0 - w.x * 2.2 + t * 0.44)) * 5.5);
  float coreWeave = (braidA * 0.45 + braidB * 0.45 + braidA * braidB * 1.25) * smoothstep(0.36, 0.03, wr);

  vec2 flowCoord1 = rot2(0.42 + q.x * 0.42) * (rel * 3.8 + w * 0.85);
  vec2 flowCoord2 = rot2(-0.78 + q.y * 0.38) * (rel * 4.4 - q * 0.78);

  float rib1 = exp(-abs(sin(flowCoord1.y * 2.6 + flowCoord1.x * 0.65 - t * 0.72)) * 6.2);
  float rib2 = exp(-abs(sin(flowCoord2.y * 3.0 - flowCoord2.x * 0.58 + t * 0.58)) * 6.8);
  float crossing = rib1 * rib2;
  float striations = (rib1 * 0.42 + rib2 * 0.38 + crossing * 1.15) * bodyEnv;

  float fineGrain = exp(-abs(sin((rel.x * 18.0 + rel.y * 10.0) + w.x * 4.4 - q.y * 3.2 - t * 0.35)) * 7.8);
  float historyLines = fineGrain * (0.22 + u_history * 0.75) * bodyEnv;

  vec2 dispDir = normalize(q + w * 0.55 + vec2(1e-4));
  float dispAmt = (0.018 + u_dispersion * 0.026 + u_lensWeights.y * 0.026) * (1.0 + u_agitation * 0.45);

  float causticWindow = smoothstep(0.05, 0.24, wr) * bodyEnv + rimEnv * 0.55;
  vec2 cPos = rel * 2.05 + q * 0.62 + w * 0.28;
  float cR = causticWeb(cPos + dispDir * dispAmt, t * 0.65 + seed);
  float cG = causticWeb(cPos, t * 0.65 + seed);
  float cB = causticWeb(cPos - dispDir * dispAmt, t * 0.65 + seed);
  vec3 prismaticCaustic = vec3(cR, cG, cB);

  float filmPhase = wr * 1.45 + length(q) * 0.75 + dot(rel, dispDir) * 0.4 - u_time * 0.08;
  vec3 iridescence = thinFilmSpectrum(filmPhase);
  vec3 causticColor = prismaticCaustic * mix(u_causticTint, iridescence, 0.38 + u_lensWeights.y * 0.44);

  float edgeNoise = snoise(rel * 4.8 + w * 1.35 + vec2(t * 0.32, -t * 0.26) + seed * 2.0);
  float edgeFilaments = exp(-abs(edgeNoise) * (6.2 - u_permeability * 1.4));
  float edgeSparkle = pow(max(0.0, snoise(rel * 10.5 - q * 2.2 + t * 0.9)), 3.5);
  float outerWeather = (edgeFilaments * 0.68 + edgeSparkle * (0.42 + u_agitation * 0.85)) * rimEnv * (0.5 + u_permeability * 0.85);

  float shockRing = exp(-abs(wr - (0.24 + fract(u_time * 0.9) * 0.44)) * 22.0) * u_agitation * 0.42;

  float coreStrata = (strataMain * 0.62 + strataFine * (0.34 + u_history * 0.48)) * coreEnv;

  vec3 wholeCol = vec3(0.0);
  wholeCol += colMid * (bodyEnv * 0.11 + striations * 0.34);
  wholeCol += colCore * (innerPulse + coreStrata * 0.56 + coreWeave * 0.36);
  wholeCol += colAccent * (crossing * bodyEnv * 0.54 + historyLines * 0.28 + strataFine * coreEnv * 0.24);
  wholeCol += causticColor * (causticWindow * 0.44);
  wholeCol += mix(colEdge, iridescence, 0.32) * (outerWeather * 0.58 + shockRing);
  wholeCol += mix(colCore, colAccent, 0.5) * (u_warmth * rimEnv * 0.18 * (1.0 - isMate));

  vec3 causticLensCol = vec3(0.0);
  causticLensCol += causticColor * (haloEnv * 0.88 + causticWindow * 0.42);
  causticLensCol += mix(colMid, iridescence, 0.58) * (striations * 0.38 + outerWeather * 0.32);
  causticLensCol += colCore * (coreStrata * 0.2);

  vec3 memoryLensCol = vec3(0.0);
  memoryLensCol += colMid * (bodyEnv * 0.08 + striations * 0.16);
  memoryLensCol += mix(colCore, vec3(1.0, 0.92, 0.78), 0.35) * (coreStrata * 0.82 + coreWeave * 0.42);
  memoryLensCol += vec3(1.0, 0.78, 0.36) * (strataFine * coreEnv * 0.78 + historyLines * 0.72 + crossing * bodyEnv * 0.35);
  memoryLensCol += colEdge * (outerWeather * 0.16);

  float encDamp = mix(1.0, 0.84, u_encounter);

  res.color = (wholeCol * u_lensWeights.x
            + causticLensCol * u_lensWeights.y
            + memoryLensCol * u_lensWeights.z) * encDamp;

  res.density = bodyEnv * 0.65 + coreEnv * 0.55 + outerWeather * 0.25;
  res.mask = haloEnv;
  return res;
}

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * 2.0 * aspect * u_viewScale;

  vec2 warpedP = p;
  vec3 imprintGlow = vec3(0.0);
  float creaseShadow = 1.0;

  vec3 kintsugiGold = mix(u_colAccent, vec3(1.0, 0.78, 0.34), 0.62);

  for (int i = 0; i < 16; i++) {
    if (i >= u_imprintCount) break;
    vec4 im = u_imprints[i];
    float strength = im.z;
    if (strength <= 0.001) continue;

    vec2 d = p - im.xy;
    float dist = length(d);
    float age = im.w;

    float lensPull = strength * 0.015 / (dist * dist + 0.018);
    float swirlAngle = clamp(lensPull * 0.95, -0.48, 0.48) * (mod(float(i), 2.0) > 0.5 ? 1.0 : -1.0);
    warpedP += (rot2(swirlAngle) * d - d) * smoothstep(0.45, 0.018, dist);

    float pulseFreq = mix(2.1, 0.62, clamp(age * 0.04, 0.0, 1.0));
    float pulse = 0.76 + 0.24 * sin(u_time * pulseFreq + float(i) * 1.9);

    float knot = exp(-dist * 32.0) * strength * pulse;
    float halo = exp(-dist * 9.5) * strength * 0.24;
    float ring1 = exp(-abs(dist - 0.048 - 0.01 * sin(u_time * 0.85 + float(i))) * 82.0) * strength * 0.62;
    float ring2 = exp(-abs(dist - 0.098 - 0.015 * cos(u_time * 0.55 + float(i) * 1.4)) * 64.0) * strength * 0.36;

    vec2 toCore = u_soul1Pos - im.xy;
    float segLen = max(length(toCore), 0.001);
    vec2 segDir = toCore / segLen;
    vec2 segPerp = vec2(-segDir.y, segDir.x);
    float proj = clamp(dot(p - im.xy, segDir), 0.0, segLen);
    vec2 closest = im.xy + segDir * proj;
    float arch = sin((proj / segLen) * 3.14159);
    float veinWave = (snoise(p * 7.5 + float(i) * 3.7) * 0.026 + sin(proj * 18.0 + float(i)) * 0.008) * arch;
    float veinDist = length(p - (closest + segPerp * veinWave));

    float veinCore = exp(-veinDist * 145.0) * smoothstep(segLen, 0.0, proj * 0.92) * strength;
    float veinEdgeShadow = exp(-veinDist * 38.0) * smoothstep(segLen, 0.0, proj * 0.92) * strength;
    creaseShadow *= (1.0 - veinEdgeShadow * 0.42);

    float memBoost = 1.0 + u_lensWeights.z * 1.35 + u_history * 0.55;
    vec3 knotCol = mix(vec3(1.0, 0.95, 0.82), kintsugiGold, clamp(age * 0.045, 0.18, 0.88));

    imprintGlow += knotCol * (knot * 0.95 + halo * 0.42 + (ring1 + ring2) * 0.48 * memBoost);
    imprintGlow += kintsugiGold * (veinCore * 0.95 * memBoost * pulse);
  }

  vec2 focalCenter = mix(u_soul1Pos, (u_soul1Pos + u_soul2Pos) * 0.5, u_encounter * 0.5);
  float distFromCenter = length(p - focalCenter);
  float roomGlow = exp(-distFromCenter * 1.55);
  float roomDust = snoise(p * 1.6 + vec2(u_time * 0.025, -u_time * 0.02)) * 0.5 + 0.5;
  vec3 bg = mix(u_bgDark, u_bgGlow, roomGlow * (0.58 + roomDust * 0.35));

  float farCaustic = causticWeb(p * 1.25 + vec2(u_time * 0.05, -u_time * 0.04), u_time * 0.22);
  bg += u_bgGlow * farCaustic * smoothstep(1.65, 0.32, distFromCenter) * (0.14 + u_lensWeights.y * 0.28);

  float s1Scale = mix(1.0, 0.84, u_encounter);
  SoulField s1 = evaluateSoul(
    warpedP,
    u_soul1Pos,
    u_seed,
    u_colCore,
    u_colMid,
    u_colEdge,
    u_colAccent,
    s1Scale,
    0.0
  );

  vec3 soulLight = s1.color * creaseShadow;

  if (u_encounter > 0.002) {
    SoulField s2 = evaluateSoul(
      warpedP,
      u_soul2Pos,
      u_seed + 13.7,
      u_mateCore,
      u_mateMid,
      u_mateEdge,
      u_colAccent,
      0.78,
      1.0
    );

    soulLight += s2.color * u_encounter;

    vec2 ab = u_soul2Pos - u_soul1Pos;
    float abLen = max(length(ab), 0.001);
    vec2 abDir = ab / abLen;
    float proj = clamp(dot(warpedP - u_soul1Pos, abDir), 0.0, abLen);
    float fracAlong = proj / abLen;
    vec2 bridgePt = u_soul1Pos + abDir * proj;
    float perpDist = length(warpedP - bridgePt);

    float midArch = sin(fracAlong * 3.14159);
    float channelEnv = exp(-perpDist * (7.2 - midArch * 3.0)) * pow(midArch, 0.75);

    float d1 = length(warpedP - u_soul1Pos);
    float d2 = length(warpedP - u_soul2Pos);
    float bridgeWarp = snoise(warpedP * 3.4 + vec2(u_time * 0.35, -u_time * 0.28));

    float hypWave = cos((d1 - d2) * 44.0 - u_time * 2.1 + bridgeWarp * 2.2);
    float ellWave = cos((d1 + d2) * 32.0 - u_time * 1.65 + bridgeWarp * 1.8);
    float standingRibs = exp(-abs(hypWave) * 5.8);
    float harmonicArcs = exp(-abs(ellWave) * 6.5);

    float troughCarve = 1.0 - channelEnv * u_bridgeIntimacy * u_encounter * 0.38 * (1.0 - max(standingRibs, harmonicArcs));
    soulLight *= troughCarve;

    vec3 bridgeSpectrum = mix(
      mix(u_colCore, u_mateCore, 0.5),
      thinFilmSpectrum((d1 - d2) * 1.6 + bridgeWarp * 0.35 - u_time * 0.12),
      0.58
    );

    float intimacy = (0.28 + u_bridgeIntimacy * 1.05) * u_encounter;
    soulLight += bridgeSpectrum * (standingRibs * 0.78 + harmonicArcs * 0.48) * channelEnv * intimacy;
  }

  vec3 totalLight = bg + soulLight + imprintGlow;

  if (u_holdCharge > 0.005) {
    float hd = length(p - u_holdPos);
    float ringR = mix(0.22, 0.028, u_holdCharge);
    float chargeRing = exp(-abs(hd - ringR) * 85.0) * u_holdCharge;
    float chargeCore = exp(-hd * 30.0) * u_holdCharge * u_holdCharge;
    vec3 chargeCol = mix(kintsugiGold, vec3(1.0, 0.97, 0.88), u_holdCharge);
    totalLight += chargeCol * (chargeRing * 0.95 + chargeCore * 1.1);
  }

  if (u_pointerActive > 0.01 && u_encounter < 0.5) {
    float pd = length(p - u_pointerPos);
    float softPresence = exp(-pd * 8.5) * u_pointerActive * (0.045 + u_warmth * 0.065);
    totalLight += mix(u_colEdge, u_colCore, u_warmth) * softPresence;
  }

  fragColor = vec4(max(totalLight, 0.0), 1.0);
}
`;

export const TRAIL_FADE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_prevTrails;
uniform vec2 u_resolution;
uniform float u_viewScale;
uniform float u_time;
uniform float u_fade;
uniform float u_advect;

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * 2.0 * aspect * u_viewScale;

  vec2 drift = vec2(
    sin(p.y * 3.0 + u_time * 0.42) * 0.6 + cos(p.x * 2.5 - u_time * 0.34) * 0.4,
    cos(p.x * 2.9 - u_time * 0.4) * 0.6 - sin(p.y * 2.7 + u_time * 0.36) * 0.4
  );

  vec2 uvShift = (drift * u_advect) / (aspect * u_viewScale);
  vec4 prev = texture(u_prevTrails, clamp(v_uv - uvShift, 0.001, 0.999));

  vec3 decayed = max(prev.rgb * u_fade - 0.001, 0.0);
  fragColor = vec4(decayed, 1.0);
}
`;

export const FILAMENT_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec4 a_color;

uniform vec2 u_aspectInv;
out vec4 v_color;

void main() {
  v_color = a_color;
  gl_Position = vec4(a_pos * u_aspectInv, 0.0, 1.0);
}
`;

export const FILAMENT_FRAG = `#version 300 es
precision highp float;

in vec4 v_color;
out vec4 fragColor;

void main() {
  fragColor = vec4(v_color.rgb * v_color.a, v_color.a);
}
`;

export const SPARK_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec4 a_color;
layout(location = 2) in float a_size;

uniform vec2 u_aspectInv;
uniform float u_dpr;
out vec4 v_color;

void main() {
  v_color = a_color;
  gl_Position = vec4(a_pos * u_aspectInv, 0.0, 1.0);
  gl_PointSize = a_size * u_dpr;
}
`;

export const SPARK_FRAG = `#version 300 es
precision highp float;

in vec4 v_color;
out vec4 fragColor;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float glow = exp(-r2 * 18.0);
  fragColor = vec4(v_color.rgb * glow * v_color.a, glow * v_color.a);
}
`;

export const BLOOM_EXTRACT_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_sceneTex;
uniform sampler2D u_trailsTex;
uniform float u_trailWeight;

void main() {
  vec3 scene = texture(u_sceneTex, v_uv).rgb;
  vec3 trails = texture(u_trailsTex, v_uv).rgb * u_trailWeight;
  vec3 combined = scene + trails;

  float lum = dot(combined, vec3(0.2126, 0.7152, 0.0722));
  float softKnee = smoothstep(0.62, 1.65, lum);
  fragColor = vec4(combined * softKnee, 1.0);
}
`;

export const BLUR_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_dir;

void main() {
  vec3 sum = texture(u_tex, v_uv).rgb * 0.227027;
  sum += texture(u_tex, v_uv + u_dir * 1.384615).rgb * 0.316216;
  sum += texture(u_tex, v_uv - u_dir * 1.384615).rgb * 0.316216;
  sum += texture(u_tex, v_uv + u_dir * 3.230769).rgb * 0.070270;
  sum += texture(u_tex, v_uv - u_dir * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_sceneTex;
uniform sampler2D u_trailsTex;
uniform sampler2D u_bloomTex;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_trailWeight;
uniform float u_dispersion;
uniform float u_agitation;

vec3 acesFilm(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 centered = v_uv - 0.5;
  float r2 = dot(centered, centered);

  float ca = (0.0014 + u_dispersion * 0.0018 + u_agitation * 0.0024) * (0.35 + r2 * 2.1);
  vec2 offset = centered * ca;

  vec3 scene = texture(u_sceneTex, v_uv).rgb;

  vec3 trails;
  trails.r = texture(u_trailsTex, v_uv + offset).r;
  trails.g = texture(u_trailsTex, v_uv).g;
  trails.b = texture(u_trailsTex, v_uv - offset).b;

  vec3 bloom;
  bloom.r = texture(u_bloomTex, v_uv + offset * 1.4).r;
  bloom.g = texture(u_bloomTex, v_uv).g;
  bloom.b = texture(u_bloomTex, v_uv - offset * 1.4).b;

  vec3 sculptedTrails = trails / (1.0 + trails * 0.65);
  vec3 col = scene + sculptedTrails * u_trailWeight + bloom * 0.38;

  col *= 1.04;
  col = acesFilm(col);

  float vig = 1.0 - r2 * 0.62;
  col *= clamp(vig, 0.48, 1.0);

  float grain = (hash12(gl_FragCoord.xy + fract(u_time * 17.3) * 100.0) - 0.5) * 0.013;
  col = clamp(col + grain, 0.0, 1.0);

  col = pow(col, vec3(0.97));

  fragColor = vec4(col, 1.0);
}
`;
