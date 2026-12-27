/*
 * Light Trails — the GLSL. Raw WebGL2, GLSL ES 3.00.
 *
 * Everything is linear-light HDR until the very last line of COMPOSITE.
 */

/** Full-screen triangle (no buffers: `gl_VertexID` 0..2). */
export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Segments per tail. */
export const SEGMENTS = 192;
/** Vertex pairs past the head (the round cap). */
export const CAP_PAIRS = 3;
/** Vertices per stroke strip. */
export const STRIP_VERTICES = (SEGMENTS + 1 + CAP_PAIRS) * 2;
/** Simulation rate and the ring's length (samples per light). */
export const SIM_HZ = 120;
export const HISTORY = 512;
/** Rows in the ring (one per light; the lights never exceed 120). */
export const ROWS = 128;

export const STROKE_VERT = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uHist;   // HISTORY × ROWS, RGBA32F: x, y, energy, width scale
uniform float uHead;       // the head's fractional ring index
uniform vec4 uStroke[${ROWS}]; // per row: head age (s), colour slot, depth (1 near), tail (s)
uniform float uCount;      // lights drawn (fractional: the last one fades)
uniform float uSeed;
uniform float uTime;
uniform float uAspect;
uniform float uWidth;      // core half-width, field units (y spans 2)
uniform float uMinWidth;   // ~1 scene pixel, field units
uniform float uGlow;       // falloff reach, 0..1
uniform float uDepth;      // 0 flat .. 1 deep
uniform float uVariance;
uniform float uTaper;
uniform float uFade;
uniform float uHead_;      // head spark, 0..1
uniform float uBreathe;
uniform float uNib;
uniform float uCurtain;    // 0 ribbon .. 1 aurora curtain
uniform float uRotate;     // the field's "up" for curtains
uniform int uColorMode;    // 0 per light, 1 along the tail, 2 cycling
uniform vec3 uPalette[5];
uniform int uPaletteSize;
uniform float uWeight;     // the persistence buffer's write weight (1 − decay)

out vec3 vColor;
out vec3 vColor2;
out vec2 vCoord;           // across, along (past the head), in drawn widths
out float vAlpha;
out float vEdge;
out float vHot;
out float vSoft;
out float vRay;

const int SEGMENTS = ${SEGMENTS};
const int CAP = ${CAP_PAIRS};
const float HZ = ${SIM_HZ}.0;
const float HIST = ${HISTORY}.0;

float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
float rnd(float i, float k) { return hash(i * 17.13 + k * 3.71 + uSeed * 0.731); }

vec4 sampleAt(int row, float k, float lo, float hi) {
  return texelFetch(uHist, ivec2(int(mod(clamp(k, lo, hi), HIST)), row), 0);
}

vec4 histAt(int row, float f, float lo, float hi) {
  float fl = floor(f);
  float t = f - fl;
  vec4 p0 = sampleAt(row, fl - 1.0, lo, hi);
  vec4 p1 = sampleAt(row, fl, lo, hi);
  vec4 p2 = sampleAt(row, fl + 1.0, lo, hi);
  vec4 p3 = sampleAt(row, fl + 2.0, lo, hi);
  float t2 = t * t, t3 = t2 * t;
  vec4 c = 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3);
  return vec4(c.xy, mix(p1.zw, p2.zw, t));
}

vec3 palette(float x) {
  float n = float(uPaletteSize);
  x = mod(x, n);
  int a = int(floor(x));
  int b = a + 1 >= uPaletteSize ? 0 : a + 1;
  return mix(uPalette[a], uPalette[b], smoothstep(0.0, 1.0, fract(x)));
}

vec2 rot(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

void main() {
  int inst = gl_InstanceID;
  int row = inst;
  float countFade = clamp(uCount - float(inst), 0.0, 1.0);
  float fi = float(row);
  vec4 st = uStroke[row];

  int k = gl_VertexID >> 1;
  float side = (gl_VertexID & 1) == 0 ? -1.0 : 1.0;
  int seg = max(k - CAP, 0);
  float capT = float(max(CAP - k, 0)) / float(CAP);
  float u = float(seg) / float(SEGMENTS);

  float n = max(0.0, min(st.w, st.x) * HZ - 1.5);
  float idx = uHead - u * n;
  float lo = ceil(uHead - n - 1.0);
  float hi = floor(uHead) + 1.0;
  float dS = max(0.5 * n / float(SEGMENTS), 0.5);
  vec4 P = histAt(row, idx, lo, hi);
  vec2 a = histAt(row, max(idx - dS, uHead - n), lo, hi).xy;
  vec2 b = histAt(row, min(idx + dS, uHead), lo, hi).xy;
  vec2 p = P.xy;

  vec2 t = b - a;
  float tl = length(t);
  t = tl > 1e-6 ? t / tl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-t.y, t.x);
  vec2 e1 = p - a, e2 = b - p;
  float cr = abs(e1.x * e2.y - e1.y * e2.x);
  float radius = cr > 1e-10 ? length(e1) * length(e2) * tl / (2.0 * cr) : 1e3;

  float z = st.z;
  float wv = 1.0 + uVariance * (rnd(fi, 15.0) - 0.5) * 1.2;
  float taper = mix(1.0, max(0.0, 1.0 - u), uTaper);
  float breathe = 1.0 + uBreathe * 0.42 * sin(uTime * (0.9 + 0.8 * rnd(fi, 3.0)) + rnd(fi, 4.0) * 6.2832 + u * 4.0);
  float ang = atan(t.y, t.x);
  float nib = mix(1.0, 0.16 + 0.84 * abs(sin(ang - 0.7854)), uNib);
  float core = uWidth * wv * taper * breathe * nib * P.w * mix(0.55, 1.0, z);
  float soft = 1.0 + (1.0 - z) * uDepth * 3.2;
  float drawn = max(core * soft, uMinWidth);
  float energy = core / drawn;
  float reach = 2.0 + 5.0 * uGlow;
  float half_ = min(drawn * reach, max(radius * 0.9, drawn * 1.4)) + uMinWidth;
  half_ = min(half_, 0.08 + drawn * 1.5);

  float capLen = half_ * capT;
  vec2 pos = p + t * capLen + nrm * side * half_;
  float acrossW = side * half_ / drawn;
  float edgeW = half_ / drawn;
  if (uCurtain > 0.0) {
    vec2 upDir = rot(vec2(0.0, 1.0), uRotate);
    float tall = min(drawn * (5.0 + 9.0 * uGlow), 0.7);
    float extent = side > 0.0 ? tall : drawn * 1.6;
    pos = mix(pos, p + upDir * side * extent, uCurtain);
    acrossW = mix(acrossW, side * extent / drawn, uCurtain);
    edgeW = mix(edgeW, tall / drawn, uCurtain);
    capLen *= 1.0 - uCurtain;
  }
  gl_Position = vec4(pos.x / uAspect, pos.y, 0.0, 1.0);

  float fade = pow(max(0.0, 1.0 - u), uFade) * P.z;
  if (uCurtain > 0.0) fade *= mix(1.0, smoothstep(0.0, 0.2, u), uCurtain);
  float sparkT = max(0.04, 0.025 * st.w);
  float spark = uHead_ * 2.6 * exp(-(u * n / HZ) / sparkT) * P.z;
  float near = mix(0.4, 1.0, z);

  vAlpha = (fade + spark) * energy * countFade * near * uWeight;
  vCoord = vec2(acrossW, capLen / drawn);
  vEdge = edgeW;
  vSoft = soft;
  vHot = (0.12 + 0.75 * spark) / soft;
  vRay = u * n * 0.06 + rnd(fi, 17.0) * 40.0;

  float slot = st.y;
  if (uColorMode == 0) vColor = palette(slot);
  else if (uColorMode == 1) vColor = palette(slot + u * 1.2);
  else vColor = palette(slot + uTime * 0.07 + u * 0.5);
  vColor2 = palette(slot + 1.0 + u);
}`;

export const STROKE_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform float uGlow;
uniform float uCurtain;
in vec3 vColor;
in vec3 vColor2;
in vec2 vCoord;
in float vAlpha;
in float vEdge;
in float vHot;
in float vSoft;
in float vRay;
out vec4 outColor;

void main() {
  float x = vCoord.y > 0.0 ? length(vCoord) : abs(vCoord.x);
  float edge = 1.0 - smoothstep(vEdge * 0.65, vEdge, x);
  float sharp = 2.6 / (vSoft * vSoft * 0.35 + 0.65);
  float core = exp(-x * x * sharp);
  float q = 1.0 + x * x * 0.8;
  float halo = (0.12 + 0.5 * uGlow) / (q * sqrt(q));
  float I = (core + halo) * edge;
  vec3 col = mix(vColor, vec3(1.0), clamp(vHot, 0.0, 0.7) * core * core);
  if (uCurtain > 0.0) {
    float up = vCoord.x;
    float h = max(vEdge, 1e-3);
    float tip = clamp(up / h, 0.0, 1.0);
    float hem = exp(-up * up * 2.2);
    float rise = up > 0.0 ? exp(-tip * 2.6) * (1.0 - tip * tip) : 0.0;
    float rays = 0.5 + 0.5 * sin(vRay * 5.0 + 2.0 * sin(vRay * 1.7));
    rays = mix(rays, rays * (0.55 + 0.45 * sin(vRay * 13.0 + 1.3)), 0.6);
    float Ic = hem * 0.9 + rise * mix(0.3, 1.0, rays) * 0.75;
    vec3 cc = mix(vColor, vColor2, smoothstep(0.05, 0.85, tip));
    cc = mix(cc, vec3(1.0), clamp(vHot * 0.4, 0.0, 0.5) * exp(-up * up * 10.0));
    I = mix(I, Ic, uCurtain);
    col = mix(col, cc, uCurtain);
  }
  I *= vAlpha;
  outColor = vec4(col * I, I);
}`;

export const ZERO_FRAG = /* glsl */ `#version 300 es
precision mediump float;
out vec4 outColor;
void main() { outColor = vec4(0.0); }`;

export const DOWN_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec4 c = texture(uSrc, vUv) * 4.0;
  c += texture(uSrc, vUv - uTexel);
  c += texture(uSrc, vUv + uTexel);
  c += texture(uSrc, vUv + vec2(uTexel.x, -uTexel.y));
  c += texture(uSrc, vUv - vec2(uTexel.x, -uTexel.y));
  outColor = c * 0.125;
}`;

export const UP_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 h = uTexel;
  vec4 c = texture(uSrc, vUv + vec2(-h.x * 2.0, 0.0));
  c += texture(uSrc, vUv + vec2(h.x * 2.0, 0.0));
  c += texture(uSrc, vUv + vec2(0.0, -h.y * 2.0));
  c += texture(uSrc, vUv + vec2(0.0, h.y * 2.0));
  c += texture(uSrc, vUv + vec2(-h.x, h.y)) * 2.0;
  c += texture(uSrc, vUv + vec2(h.x, h.y)) * 2.0;
  c += texture(uSrc, vUv + vec2(-h.x, -h.y)) * 2.0;
  c += texture(uSrc, vUv + vec2(h.x, -h.y)) * 2.0;
  outColor = c / 12.0;
}`;

export const HDOWN_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uKnee;
in vec2 vUv;
out vec4 outColor;
void main() {
  float h = uTexel.x;
  vec4 c = texture(uSrc, vUv) * 2.0;
  c += texture(uSrc, vUv + vec2(h * 1.5, 0.0)) * 1.5;
  c += texture(uSrc, vUv - vec2(h * 1.5, 0.0)) * 1.5;
  c += texture(uSrc, vUv + vec2(h * 3.5, 0.0)) * 0.5;
  c += texture(uSrc, vUv - vec2(h * 3.5, 0.0)) * 0.5;
  c /= 6.0;
  if (uKnee > 0.0) {
    float m = max(c.r, max(c.g, c.b));
    c *= smoothstep(uKnee, uKnee * 4.0, m);
  }
  outColor = c;
}`;

export const HUP_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  float h = uTexel.x;
  float v = uTexel.y;
  vec4 c = texture(uSrc, vUv) * 2.0;
  c += texture(uSrc, vUv + vec2(h * 2.0, 0.0));
  c += texture(uSrc, vUv - vec2(h * 2.0, 0.0));
  c += texture(uSrc, vUv + vec2(0.0, v)) * 0.5;
  c += texture(uSrc, vUv - vec2(0.0, v)) * 0.5;
  outColor = c / 5.0;
}`;

export const DIRT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
float h1(float n) { return fract(sin(n * 91.345 + 7.13) * 47453.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = h1(i.x + i.y * 57.0), b = h1(i.x + 1.0 + i.y * 57.0);
  float c = h1(i.x + (i.y + 1.0) * 57.0), d = h1(i.x + 1.0 + (i.y + 1.0) * 57.0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main() {
  vec2 p = vUv;
  float d = 0.0;
  for (int i = 0; i < 46; i++) {
    float fi = float(i);
    vec2 c = vec2(h1(fi * 3.1), h1(fi * 5.7 + 1.0));
    float r = mix(0.012, 0.11, pow(h1(fi * 7.3 + 2.0), 2.2));
    float l = length(p - c) / r;
    float ring = smoothstep(1.0, 0.75, l) * mix(0.45, 1.0, smoothstep(0.4, 0.95, l));
    d += ring * mix(0.25, 1.0, h1(fi * 11.0 + 3.0));
  }
  float smudge = vnoise(p * 6.0) * 0.6 + vnoise(p * 17.0) * 0.4;
  d = d * 0.7 + smoothstep(0.45, 0.9, smudge) * 0.55 + 0.12;
  outColor = vec4(vec3(clamp(d, 0.0, 1.4) / 1.4), 1.0);
}`;

export const COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uStreak;
uniform sampler2D uDirt;
uniform vec3 uGround;
uniform vec3 uGround2;
uniform float uExposure;
uniform float uBloomAmount;
uniform float uStreakAmount;
uniform float uDirtAmount;
uniform float uDispersion;
uniform float uVignette;
uniform float uGrain;
uniform float uCalm;
uniform float uTime;
uniform vec2 uResolution;
uniform float uDecode;
in vec2 vUv;
out vec4 outColor;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float shoulder(float c) {
  const float K = 0.6;
  return c <= K ? c : K + (1.0 - K) * (1.0 - exp(-(c - K) / (1.0 - K)));
}

void main() {
  vec2 c = vUv - 0.5;
  float aspect = uResolution.x / uResolution.y;
  vec2 off = c * length(c) * uDispersion * 0.014;
  vec3 light;
  light.r = texture(uScene, vUv + off).r;
  light.g = texture(uScene, vUv).g;
  light.b = texture(uScene, vUv - off).b;
  vec3 bl = texture(uBloom, vUv).rgb * uBloomAmount;
  vec3 st = texture(uStreak, vUv).rgb * uStreakAmount * vec3(0.7, 0.85, 1.25);
  float dirt = texture(uDirt, vUv).r;
  vec3 L = light + bl + st + bl * dirt * uDirtAmount * 2.5;
  L *= uExposure * uDecode;

  vec2 cc = c * vec2(aspect, 1.0);
  vec2 e = cc / vec2(min(0.62, 0.36 * aspect + 0.12), 0.26);
  L *= 1.0 - uCalm * 0.8 * exp(-dot(e, e) * 1.6);

  vec2 g = (vUv - vec2(0.5, 0.38)) * vec2(aspect * 0.75, 1.15);
  float gl = exp(-dot(g, g) * 3.2) * 0.85;
  vec3 ground = mix(uGround, uGround2, gl);

  vec3 hdr = ground + L;
  float m = max(hdr.r, max(hdr.g, hdr.b));
  float mt = shoulder(m);
  vec3 col = hdr * (mt / max(m, 1e-5));
  col = mix(col, vec3(mt), (1.0 - exp(-max(m - 0.85, 0.0) * 0.7)) * 0.8);
  float lo = min(col.r, min(col.g, col.b));
  float sat = (mt - lo) / max(mt, 1e-5);
  float y = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(y + (col - y) * (1.0 + 0.4 * (1.0 - sat)), 0.0);
  float v = smoothstep(1.3, 0.2, length(cc / vec2(aspect * 0.5 + 0.5, 1.0)) * 1.25);
  col *= mix(1.0, v, uVignette);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  float gr = hash(gl_FragCoord.xy + fract(uTime * 7.31) * 913.0) + hash(gl_FragCoord.xy * 1.7 + fract(uTime * 3.7) * 517.0) - 1.0;
  col += gr * uGrain * (1.0 - 0.7 * luma);
  col += (hash(gl_FragCoord.xy * 1.37 + 17.0) + hash(gl_FragCoord.xy * 0.71 + 41.0) - 1.0) / 255.0;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
