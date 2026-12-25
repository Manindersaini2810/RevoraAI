export const HOLO_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vNormal;
out vec3 vWorldPos;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorldPos = world.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUv = aUv;
  gl_Position = uViewProj * world;
}
`;

export const HOLO_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorldPos;

uniform sampler2D uFaceTex;
uniform vec2 uPointer;     // -1..1 tilt target
uniform float uTime;
uniform float uGlowIntensity;
uniform vec3 uGoldColor;
uniform vec3 uViewPos;

out vec4 fragColor;

float guillochePattern(vec2 uv, float phase) {
  vec2 p = (uv - vec2(0.5, 0.56)) * vec2(1.0, 1.38);
  float r = length(p);
  float a = atan(p.y, p.x);

  float w1 = sin(r * 58.0 + sin(a * 12.0 + phase) * 1.45);
  float w2 = sin(r * 58.0 - sin(a * 12.0 - phase * 0.7) * 1.45);
  float w3 = sin(r * 24.0 + a * 6.0);

  float line = smoothstep(0.72, 0.98, max(w1 * w2, w3 * 0.65));
  float mask = smoothstep(0.85, 0.08, r);
  return line * mask;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uViewPos - vWorldPos);

  // Edge / back shading
  if (N.z < 0.35) {
    vec3 edgeLight = normalize(vec3(uPointer.x * 0.8 + 0.3, uPointer.y * 0.6 + 0.7, 1.0));
    float spec = pow(max(dot(reflect(-edgeLight, N), V), 0.0), 32.0);
    vec3 rim = mix(vec3(0.08, 0.06, 0.04), uGoldColor * 1.35, 0.55 + spec * 0.8);
    fragColor = vec4(rim, 1.0);
    return;
  }

  vec4 face = texture(uFaceTex, vec2(vUv.x, 1.0 - vUv.y));

  // Perturbed view direction driven by pointer & slight time drift
  vec3 L = normalize(vec3(uPointer.x * 1.25 + 0.25, uPointer.y * 1.1 + 0.45, 1.35));
  vec3 H = normalize(L + V);

  float ndotv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndotv, 2.8);

  // Guilloche holographic foil sheen (warm gold bias)
  float g = guillochePattern(vUv, uPointer.x * 1.2 + uPointer.y * 0.9 + uTime * 0.18);
  float sweepCoord = vUv.x * 0.8 + vUv.y * 0.6 - uPointer.x * 0.55 - uPointer.y * 0.35;
  float sheen = smoothstep(0.16, 0.0, abs(fract(sweepCoord * 0.65 + 0.2) - 0.5));

  // Mastercard MADE terracotta / amber holographic sheen
  vec3 warmGold = uGoldColor;
  vec3 champagne = vec3(0.95, 0.55, 0.00); // #f38b00 gold-04
  vec3 bronze = vec3(0.60, 0.23, 0.04);    // #9a3a0a orange-05

  float hueShift = sin(sweepCoord * 9.0 + g * 2.8) * 0.5 + 0.5;
  vec3 foilColor = mix(bronze, champagne, hueShift);
  foilColor = mix(foilColor, warmGold, 0.42);

  // Specular glint
  float spec = pow(max(dot(N, H), 0.0), 44.0);

  // Combine base composed texture with foil reflections
  vec3 color = face.rgb;
  color += foilColor * g * (0.26 + sheen * 0.36) * uGlowIntensity;
  color += mix(warmGold, champagne, 0.6) * sheen * 0.16 * uGlowIntensity;
  color += champagne * spec * 0.28;
  color += warmGold * fresnel * 0.38 * uGlowIntensity;

  // Inner metallic border glint
  float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float borderGlow = smoothstep(0.032, 0.004, edgeDist);
  color += mix(warmGold, champagne, spec) * borderGlow * (0.38 + sheen * 0.45);

  fragColor = vec4(color, 1.0);
}
`;
