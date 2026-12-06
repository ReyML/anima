// Custom GLSL shaders for Anima's Three.js 3D volumetric soul sculpture.
// Includes:
// 1) Atmospheric Room Dome with faint refracted wall caustics
// 2) Nested 3D Optical Strata & Caustic Manifold Shells (Fresnel + thin-film opal + 3D noise + kintsugi lensing)
// 3) 3D Braided Silk Ribbon Filaments with travelling harmonic pulses
// 4) 3D Fluid Particles & Incandescent Sparks
// 5) 3D Two-Souls Hyperbolic Standing-Wave Interference Volume
// 6) Final Optical Post-Processing Pass (micro-prism chromatic dispersion, vignette, organic grain)

const GLSL_NOISE_3D = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise3(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 thinFilmSpectrum(float phase) {
  return 0.52 + 0.48 * cos(6.28318 * (phase + vec3(0.0, 0.32, 0.65)));
}
`;

// --- 1. Atmospheric Chamber Backdrop Dome ---
export const ROOM_VERT = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ROOM_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorldPos;

uniform float u_time;
uniform vec3 u_bgDark;
uniform vec3 u_bgGlow;
uniform vec3 u_causticTint;
uniform float u_causticLens;

${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vWorldPos);
  // Soft vertical atmospheric depth + subtle ambient halo behind the soul
  float horizon = exp(-abs(dir.y) * 2.1);
  float n1 = snoise3(dir * 2.4 + vec3(u_time * 0.03, -u_time * 0.02, u_time * 0.025));
  float n2 = snoise3(dir * 4.8 - vec3(u_time * 0.04, u_time * 0.03, -u_time * 0.02) + n1 * 0.7);
  float faintCaustic = exp(-abs(sin(n2 * 5.2 + dir.x * 3.0)) * 7.5);

  vec3 col = mix(u_bgDark, u_bgGlow, horizon * (0.42 + 0.25 * (n1 * 0.5 + 0.5)));
  col += mix(u_bgGlow, u_causticTint * 0.16, 0.35 + u_causticLens * 0.4) * faintCaustic * (0.28 + u_causticLens * 0.42);
  gl_FragColor = vec4(col, 1.0);
}
`;

// --- 2. Nested 3D Volumetric Optical Strata & Caustic Shells ---
export const SHELL_VERT = /* glsl */ `
precision highp float;

uniform float u_time;
uniform float u_seed;
uniform float u_shellIndex;   // 0.0 (innermost core) .. 1.0 (outermost weather veil)
uniform float u_conviction;
uniform float u_history;
uniform float u_permeability;
uniform float u_tempo;
uniform float u_breathRate;
uniform float u_flowSpeed;
uniform float u_turbulence;
uniform float u_agitation;
uniform float u_warmth;
uniform vec3 u_pointerLocal;  // pointer ray point in soul local space
uniform float u_pointerActive;
uniform vec4 u_imprints[16];  // xyz = local pos, w = strength
uniform int u_imprintCount;

varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vNormalDir;
varying vec3 vViewDir;
varying float vDisp;
varying float vImprintProx;

${GLSL_NOISE_3D}

void main() {
  vec3 basePos = position;
  vec3 dir = normalize(basePos);
  float speed = (0.45 + u_tempo * 0.95) * u_flowSpeed;
  float t = u_time * speed;

  // Breathing organic non-spherical silhouette (harmonic dipole/quadrupole + 3D curl)
  float breath = sin(u_time * u_breathRate * 2.1 + u_seed + u_shellIndex * 1.4) * 0.055;
  float shapeAniso = 0.09 * sin(dir.x * 2.8 + u_time * 0.28 + u_seed)
                   + 0.07 * cos(dir.y * 3.2 - u_time * 0.33 + u_seed * 1.7)
                   + 0.05 * sin(dir.z * 2.6 + u_time * 0.24 - u_seed * 0.9);

  float freq = mix(1.45, 2.2, u_shellIndex) + u_turbulence * 0.45;
  float n1 = snoise3(dir * freq + vec3(t * 0.22, -t * 0.18, t * 0.16) + u_seed * 1.7);
  float n2 = snoise3(dir * (freq * 2.15) - vec3(t * 0.31, t * 0.25, -t * 0.22) + vec3(n1 * 0.85));

  float amp = mix(0.11, 0.26 + u_permeability * 0.14, u_shellIndex) * (1.0 + u_agitation * 0.38);
  float disp = (n1 * 0.65 + n2 * 0.35) * amp + breath + shapeAniso * (0.55 + u_shellIndex * 0.65);

  // Startle contracts the silhouette defensively
  float contract = 1.0 - u_agitation * (0.14 + u_shellIndex * 0.08);
  vec3 displaced = basePos * (contract + disp);

  // Warm gentle leaning of outer shells toward nearby cursor presence
  if (u_pointerActive > 0.01 && u_shellIndex > 0.25) {
    vec3 toPtr = u_pointerLocal - displaced;
    float ptrDist = length(toPtr) + 0.001;
    float reachMask = smoothstep(3.4, 0.6, ptrDist) * u_shellIndex;
    float lean = (u_warmth * 0.28 - u_agitation * 0.22) * u_pointerActive;
    displaced += normalize(toPtr) * (lean * reachMask);
  }

  // Gravitational folding / dimpling around every 3D memory imprint
  float impProx = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= u_imprintCount) break;
    vec4 im = u_imprints[i];
    if (im.w <= 0.001) continue;
    vec3 d = displaced - im.xyz;
    float dist = length(d) + 0.001;
    float pull = exp(-dist * 2.2) * im.w;
    impProx = max(impProx, pull);
    // Subtle pinch & swirl fold toward the scar
    vec3 swirl = normalize(cross(d, vec3(0.0, 1.0, 0.2)) + vec3(1e-4));
    displaced += (-normalize(d) * 0.085 + swirl * 0.06) * pull;
  }

  // Compute approximate perturbed normal via tiny finite-difference tangent nudge
  vec3 tangent = normalize(cross(dir, abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 bitangent = normalize(cross(dir, tangent));
  float eps = 0.04;
  float nT = snoise3(normalize(dir + tangent * eps) * freq + vec3(t * 0.22, -t * 0.18, t * 0.16) + u_seed * 1.7);
  float nB = snoise3(normalize(dir + bitangent * eps) * freq + vec3(t * 0.22, -t * 0.18, t * 0.16) + u_seed * 1.7);
  vec3 approxNormal = normalize(dir - tangent * ((nT - n1) / eps) * amp * 0.85 - bitangent * ((nB - n1) / eps) * amp * 0.85);

  vec4 wp = modelMatrix * vec4(displaced, 1.0);
  vLocalPos = displaced;
  vWorldPos = wp.xyz;
  vNormalDir = normalize(mat3(modelMatrix) * approxNormal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  vDisp = disp;
  vImprintProx = impProx;

  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SHELL_FRAG = /* glsl */ `
precision highp float;

uniform float u_time;
uniform float u_seed;
uniform float u_shellIndex;   // 0.0 inner core .. 1.0 outer atmospheric veil
uniform float u_opacityScale;
uniform float u_conviction;
uniform float u_history;
uniform float u_permeability;
uniform float u_tempo;
uniform float u_flowSpeed;
uniform float u_turbulence;
uniform float u_dispersion;
uniform float u_agitation;
uniform float u_warmth;
uniform vec3 u_lensWeights;   // x=Whole, y=Caustics, z=Memory

uniform vec3 u_colCore;
uniform vec3 u_colMid;
uniform vec3 u_colEdge;
uniform vec3 u_colAccent;
uniform vec3 u_causticTint;

uniform vec4 u_imprints[16];
uniform int u_imprintCount;

varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vNormalDir;
varying vec3 vViewDir;
varying float vDisp;
varying float vImprintProx;

${GLSL_NOISE_3D}

// True 3D seamless pool-floor caustic network (no UV seam artifacts anywhere on the 3D shell!)
float caustic3D(vec3 p, float t) {
  float w1 = sin(p.x * 3.1 + sin(p.y * 2.4 + p.z * 1.7 + t * 0.65) * 1.35 + t * 0.35);
  float w2 = sin(p.y * 3.3 + sin(p.z * 2.5 - p.x * 1.9 - t * 0.58) * 1.25 - t * 0.31);
  float w3 = sin(p.z * 2.9 + sin(p.x * 2.3 + p.y * 1.8 + t * 0.52) * 1.35 + t * 0.27);
  float r1 = exp(-abs(w1) * 7.2);
  float r2 = exp(-abs(w2) * 7.2);
  float r3 = exp(-abs(w3) * 6.8);
  return (r1 + r2 + r3) * 0.24 + (r1 * r2 + r2 * r3 + r3 * r1) * 0.88;
}

void main() {
  vec3 N = normalize(vNormalDir);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

  // Optical glass Fresnel: transparent straight-on so inner layers peek through, luminous along grazing rims!
  float fresnel = pow(1.0 - ndotv, mix(1.45, 2.35, u_shellIndex));
  float innerRim = pow(1.0 - ndotv, 1.15);

  float speed = (0.45 + u_tempo * 0.95) * u_flowSpeed;
  float t = u_time * speed;
  vec3 p = vLocalPos;
  float r = length(p);

  // 3D curl-warped coordinates for seamless striations & caustics
  float wn1 = snoise3(p * 1.45 + vec3(t * 0.16, -t * 0.13, t * 0.14) + u_seed);
  float wn2 = snoise3(p * 2.25 - vec3(t * 0.21, t * 0.17, -t * 0.15) + wn1 * 0.9);
  vec3 warp = vec3(wn1, wn2, snoise3(p * 1.8 + vec3(-t * 0.14, t * 0.19, wn2 * 0.7)));

  // 1) Concentric 3D Strata (tree rings / geological agate ripples inside inner shells)
  float strataFreq = 14.0 + u_conviction * 14.0;
  float strataVal = sin((p.y * 2.2 + r * 3.8 + warp.x * 1.25) * strataFreq * 0.38 - u_time * 0.35);
  float strataRings = exp(-abs(strataVal) * 5.8);
  float fineRings = exp(-abs(sin((p.x * 1.8 - p.z * 1.8 + r * 4.5 + warp.y * 1.4) * strataFreq * 0.62 + u_time * 0.2)) * 6.8);

  // 2) Crossing Liquid Striations (overlapping 3D currents)
  float cur1 = exp(-abs(sin((p.x * 4.2 + p.y * 2.6 + warp.z * 2.4) - t * 0.75)) * 6.5);
  float cur2 = exp(-abs(sin((p.z * 4.4 - p.y * 2.9 + warp.x * 2.4) + t * 0.62)) * 6.8);
  float crossing = cur1 * cur2;

  // 3) Chromatic 3D Pool-Floor Caustics with RGB dispersion offset along refracted normal
  vec3 dispVec = normalize(N + warp * 0.45) * (0.045 + u_dispersion * 0.055 + u_lensWeights.y * 0.05);
  vec3 cBase = p * 1.55 + warp * 0.48;
  float cR = caustic3D(cBase + dispVec, t * 0.62 + u_seed);
  float cG = caustic3D(cBase, t * 0.62 + u_seed);
  float cB = caustic3D(cBase - dispVec, t * 0.62 + u_seed);
  vec3 chromaticCaustic = vec3(cR, cG, cB);

  // View-dependent thin-film opal iridescence (shifts subtly as you orbit in 3D!)
  float filmPhase = (1.0 - ndotv) * 1.35 + wn1 * 0.45 + u_shellIndex * 0.35 - u_time * 0.06;
  vec3 iridescence = thinFilmSpectrum(filmPhase);
  vec3 causticCol = chromaticCaustic * mix(u_causticTint, iridescence, 0.42 + u_lensWeights.y * 0.44);

  // 4) Molten Kintsugi Golden Seams where 3D memory imprints press into the shell
  vec3 kintsugiGold = mix(u_colAccent, vec3(1.0, 0.78, 0.32), 0.65);
  float imprintHighlight = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= u_imprintCount) break;
    vec4 im = u_imprints[i];
    if (im.w <= 0.001) continue;
    float d = length(p - im.xyz);
    float ring = exp(-abs(d - 0.24 - 0.03 * sin(u_time * 0.9 + float(i))) * 22.0) * im.w;
    float knot = exp(-d * 5.2) * im.w;
    imprintHighlight += (knot * 0.65 + ring * 0.58);
  }

  // Layer role weighting: inner shells carry dense warm strata; outer shells carry prismatic caustics & mist
  float innerWeight = 1.0 - u_shellIndex;
  float outerWeight = u_shellIndex;

  // Whole lens
  vec3 wholeCol = vec3(0.0);
  wholeCol += u_colCore * (strataRings * 0.52 * innerWeight + fineRings * 0.26 * innerWeight) * (0.35 + innerRim * 0.85);
  wholeCol += u_colMid * ((cur1 * 0.26 + cur2 * 0.24) + fresnel * 0.36 * (0.4 + outerWeight * 0.7));
  wholeCol += causticCol * (0.32 + outerWeight * 0.48) * (0.28 + fresnel * 0.95);
  wholeCol += u_colAccent * (crossing * 0.58 + fineRings * u_history * 0.28);
  wholeCol += mix(u_colEdge, iridescence, 0.4) * fresnel * (0.28 + u_permeability * 0.35 + u_agitation * 0.5) * outerWeight;
  wholeCol += mix(u_colCore, u_colAccent, 0.5) * u_warmth * fresnel * 0.24 * outerWeight;

  // Caustics lens: pure 3D glass refraction & opal prism ribbons
  vec3 causticLensCol = vec3(0.0);
  causticLensCol += causticCol * (0.72 + fresnel * 1.15);
  causticLensCol += mix(u_colMid, iridescence, 0.58) * (fresnel * 0.45 + (cur1 + cur2) * 0.22);
  causticLensCol += u_colCore * strataRings * 0.15 * innerWeight;

  // Memory lens: sharp dark chiaroscuro shells revealing golden time-rings & kintsugi scars
  vec3 memoryLensCol = vec3(0.0);
  memoryLensCol += u_colMid * (fresnel * 0.22);
  memoryLensCol += mix(u_colCore, vec3(1.0, 0.92, 0.78), 0.3) * (strataRings * 0.78 * (0.4 + innerWeight * 0.8));
  memoryLensCol += kintsugiGold * (fineRings * (0.55 + u_history * 0.55) + crossing * 0.42);

  vec3 col = wholeCol * u_lensWeights.x
           + causticLensCol * u_lensWeights.y
           + memoryLensCol * u_lensWeights.z;

  // Add kintsugi gold memory rings glowing right through the 3D shell
  col += kintsugiGold * imprintHighlight * (0.68 + u_lensWeights.z * 0.95 + u_history * 0.35);

  // Keep backfaces slightly softer so front layers read with crisp 3D depth ordering
  float sideFactor = gl_FrontFacing ? 1.0 : 0.62;
  float alpha = u_opacityScale * sideFactor;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

// --- 3. 3D Braided Silk Ribbon Filaments (Hopf / Curl Streams with Travelling Pulses) ---
export const RIBBON_VERT = /* glsl */ `
precision highp float;

attribute float a_t;       // 0..1 progress along strand
attribute float a_layer;   // 0=core braid, 1=mid current, 2=outer electric tendril
attribute float a_phase;   // per-strand random phase
attribute float a_speed;   // pulse speed bias

uniform float u_time;
uniform float u_tempo;
uniform float u_flowSpeed;
uniform float u_conviction;
uniform float u_history;
uniform float u_permeability;
uniform float u_agitation;
uniform float u_warmth;
uniform vec3 u_pointerLocal;
uniform float u_pointerActive;
uniform vec4 u_imprints[16];
uniform int u_imprintCount;

varying float vT;
varying float vLayer;
varying float vPhase;
varying float vPulse;
varying float vImprintProx;

${GLSL_NOISE_3D}

void main() {
  vec3 pos = position;
  float spd = (0.45 + u_tempo * 1.05) * u_flowSpeed;
  float t = u_time * spd;

  // Organic 3D fluid undulation along each silk strand
  float wAmp = mix(0.06, 0.24 + u_permeability * 0.14, a_layer * 0.5);
  vec3 drift = vec3(
    snoise3(pos * 0.95 + vec3(t * 0.25, a_phase, -t * 0.18)),
    snoise3(pos * 0.95 + vec3(-t * 0.21, t * 0.24, a_phase)),
    snoise3(pos * 0.95 + vec3(a_phase, -t * 0.19, t * 0.23))
  );
  pos += drift * wAmp;

  // Startle contracts strands tightly toward center
  pos *= (1.0 - u_agitation * (0.12 + a_layer * 0.06));

  // Outer electric tendrils reach out gently toward a warm hand in 3D space
  if (u_pointerActive > 0.01 && a_layer > 1.5) {
    vec3 toPtr = u_pointerLocal - pos;
    float d = length(toPtr) + 0.001;
    float mask = smoothstep(3.2, 0.4, d) * sin(a_t * 3.14159);
    float lean = (u_warmth * 0.42 - u_agitation * 0.35) * u_pointerActive;
    pos += normalize(toPtr) * (lean * mask);
  }

  // Bend 3D filaments gravitationally around memory imprints
  float impProx = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= u_imprintCount) break;
    vec4 im = u_imprints[i];
    if (im.w <= 0.001) continue;
    vec3 d = pos - im.xyz;
    float dist = length(d) + 0.001;
    if (dist < 1.1) {
      float prox = exp(-dist * 2.6) * im.w;
      impProx = max(impProx, prox);
      vec3 swirl = normalize(cross(d, vec3(0.0, 1.0, 0.3)) + vec3(1e-4));
      pos += (-normalize(d) * 0.11 + swirl * 0.14) * prox;
    }
  }

  // Travelling pulse of light racing along each filament (slow in core, electric at edge)
  float pulseSpeed = (a_layer < 0.5 ? 0.45 : a_layer < 1.5 ? 0.9 : 1.9) * a_speed * (0.6 + u_tempo * 0.9);
  float wave = 0.5 + 0.5 * sin(a_t * 12.566 - u_time * pulseSpeed * 3.0 + a_phase * 6.283);
  vPulse = pow(wave, a_layer > 1.5 ? 3.2 : 1.8);

  vT = a_t;
  vLayer = a_layer;
  vPhase = a_phase;
  vImprintProx = impProx;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const RIBBON_FRAG = /* glsl */ `
precision highp float;

uniform vec3 u_colCore;
uniform vec3 u_colMid;
uniform vec3 u_colEdge;
uniform vec3 u_colAccent;
uniform vec3 u_lensWeights;
uniform float u_conviction;
uniform float u_history;
uniform float u_permeability;
uniform float u_agitation;
uniform float u_opacityMul;

varying float vT;
varying float vLayer;
varying float vPhase;
varying float vPulse;
varying float vImprintProx;

void main() {
  // Smooth feathered taper at both ends of open tendrils
  float endFade = vLayer < 0.5 ? 1.0 : smoothstep(0.0, 0.14, vT) * smoothstep(1.0, 0.86, vT);

  vec3 col;
  float alpha;
  if (vLayer < 0.5) {
    col = mix(u_colCore, u_colAccent, vPulse * 0.45);
    alpha = (0.14 + u_conviction * 0.14) * (0.45 + 0.55 * vPulse);
  } else if (vLayer < 1.5) {
    col = mix(u_colMid, u_colCore, 0.35 + vPulse * 0.4);
    alpha = (0.16 + u_history * 0.14) * (0.4 + 0.6 * vPulse);
  } else {
    col = mix(u_colMid, u_colEdge, 0.55 + vPulse * 0.45);
    alpha = (0.18 + u_permeability * 0.18 + u_agitation * 0.18) * (0.35 + 0.75 * vPulse);
  }

  // Molten gold flare wherever a 3D strand bends around an imprint
  vec3 kintsugiGold = mix(u_colAccent, vec3(1.0, 0.78, 0.32), 0.65);
  col = mix(col, kintsugiGold, clamp(vImprintProx * 1.1, 0.0, 1.0));
  alpha += vImprintProx * 0.28;

  // Lens adjustments
  float lensScale = u_lensWeights.x * 1.0
                  + u_lensWeights.y * (vLayer > 1.5 ? 0.72 : 0.45)
                  + u_lensWeights.z * (vLayer < 0.5 ? 1.28 : vLayer < 1.5 ? 0.95 : 0.35);

  float finalAlpha = clamp(alpha * endFade * lensScale * u_opacityMul, 0.0, 0.92);
  gl_FragColor = vec4(col * finalAlpha, finalAlpha);
}
`;

// --- 4. 3D Fluid Particles & Incandescent Sparks ---
export const PARTICLE_VERT = /* glsl */ `
precision highp float;

attribute vec3 a_color;
attribute float a_alpha;
attribute float a_size;

uniform float u_dpr;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = a_color;
  vAlpha = a_alpha;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float depthScale = 4.6 / max(-mvPos.z, 0.8);
  gl_PointSize = clamp(a_size * depthScale * u_dpr, 1.2, 24.0);
}
`;

export const PARTICLE_FRAG = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float core = exp(-r2 * 22.0);
  float halo = exp(-r2 * 7.0) * 0.32;
  float a = (core + halo) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`;

// --- 5. 3D Two-Souls Hyperbolic Standing-Wave Interference Channel ---
export const BRIDGE_VERT = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vLocal;
void main() {
  vUv = uv;
  vLocal = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const BRIDGE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vLocal;

uniform float u_time;
uniform float u_intimacy;
uniform float u_encounter;
uniform vec3 u_col1;
uniform vec3 u_col2;

${GLSL_NOISE_3D}

void main() {
  // Cylindrical/planar standing-wave sheet spanning x in [-1, 1] between Soul 1 and Soul 2
  float along = vUv.x * 2.0 - 1.0; // -1 at Soul 1, +1 at Soul 2
  float across = vUv.y * 2.0 - 1.0;

  float endTaper = sin(vUv.x * 3.14159);
  float radialTaper = exp(-across * across * 3.8);
  float env = pow(max(endTaper, 0.0), 0.85) * radialTaper;

  float d1 = length(vec2(along + 1.15, across * 0.85));
  float d2 = length(vec2(along - 1.15, across * 0.85));
  float n = snoise3(vec3(along * 2.6, across * 2.6, u_time * 0.35));

  // Crisp hyperbolic interference ribs & confocal arcs
  float hyp = exp(-abs(cos((d1 - d2) * 16.5 - u_time * 2.0 + n * 1.4)) * 5.8);
  float ell = exp(-abs(cos((d1 + d2) * 13.0 - u_time * 1.5 + n * 1.1)) * 6.4);

  vec3 spectrum = mix(
    mix(u_col1, u_col2, vUv.x),
    thinFilmSpectrum((d1 - d2) * 1.2 + n * 0.35 - u_time * 0.12),
    0.58
  );

  float strength = (hyp * 0.78 + ell * 0.46) * env * u_encounter * (0.25 + u_intimacy * 1.15);
  gl_FragColor = vec4(spectrum * strength, strength);
}
`;

// --- 6. Final Optical Post-Processing Pass (Micro-Prism Dispersion, Vignette, Film Grain) ---
export const OPTICAL_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    u_time: { value: 0 },
    u_dispersion: { value: 0.6 },
    u_agitation: { value: 0 }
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
    uniform float u_time;
    uniform float u_dispersion;
    uniform float u_agitation;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Delicate radial optical prism dispersion along high-energy edges
      float ca = (0.0012 + u_dispersion * 0.0016 + u_agitation * 0.0028) * (0.3 + r2 * 2.1);
      vec2 off = centered * ca;

      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;

      // Subtle museum darkroom vignette
      float vig = clamp(1.0 - r2 * 0.56, 0.52, 1.0);
      col *= vig;

      // Micro-organic film grain to prevent dark gradient banding
      float grain = (hash12(gl_FragCoord.xy + fract(u_time * 19.7) * 100.0) - 0.5) * 0.012;
      col = clamp(col + grain, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};
