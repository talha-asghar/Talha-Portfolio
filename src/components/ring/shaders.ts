// GLSL for the project ring. Prints are 12x14 grids anchored at v = 0 (the rail) and free at v = 1 (the hem).

export const PRINT_VERT = /* glsl */ `#version 300 es
precision highp float;

in vec2 aUV;

uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uR;       // ring radius
uniform float uK;       // rail curvature: 1 = ring, 0 = straight line
uniform float uRailY;
uniform float uSRel;    // arc position of this print's centre, relative to the front of the ring
uniform float uW;
uniform float uH;
uniform float uScale;
uniform vec3 uOffset;
uniform float uRoll;    // 0 = hanging, 1 = rolled up into the rail
uniform float uSway;    // tangential lag from angular acceleration
uniform float uFlare;   // outward flare from spin
uniform float uFogNear;
uniform float uFogFar;
uniform float uFogMax;
uniform float uMirror;  // 1 = draw the reflection in the water floor
uniform float uFloor;   // y of the water surface
uniform float uTime;

out vec2 vUV;
out float vFog;
out float vShade;
out float vBelow;       // reflection only: depth below the waterline, in print heights

void railFrame(float s, out vec3 P, out vec3 T, out vec3 N) {
  if (uK < 1e-4) {
    P = vec3(s, 0.0, uR);
    T = vec3(1.0, 0.0, 0.0);
    N = vec3(0.0, 0.0, 1.0);
    return;
  }
  float rk = uR / uK;
  float a = s / rk;
  P = vec3(rk * sin(a), 0.0, uR - rk * (1.0 - cos(a)));
  T = vec3(cos(a), 0.0, -sin(a));
  N = vec3(sin(a), 0.0, cos(a));
}

void main() {
  float u = aUV.x;
  float v = aUV.y;
  float h = uH * uScale;

  vec3 P; vec3 T; vec3 N;
  railFrame(uSRel + (u - 0.5) * uW * uScale, P, T, N);

  // Roll-up: paper beyond the visible length L wraps around a small cylinder that climbs to the rail.
  float d = v * h;
  float L = h * (1.0 - uRoll);
  float y = -d;
  float out_ = 0.0;
  float shade = 1.0;
  if (d > L) {
    float r = 0.014 + 0.006 * uScale;
    float th = (d - L) / r;
    y = -L - r * sin(th);
    out_ = r - r * cos(th);
    shade = 0.9 + 0.1 * cos(th);
  }

  // Sway lags behind angular acceleration; flare loosens towards the hem (v^1.7).
  float hang = v * (1.0 - uRoll);
  float sway = uSway * pow(hang, 1.5) * h;
  float flare = uFlare * pow(hang, 1.7) * h;
  float disp = length(vec2(sway, flare));
  float lift = disp * disp / (2.0 * max(d, 0.05));

  vec3 pos = P + T * sway + N * (out_ + flare);
  pos.y = uRailY + y + lift;
  pos += uOffset;

  // Mirror Hall: flip about the water surface, with a slow swell rippling the reflection sideways.
  vBelow = 0.0;
  if (uMirror > 0.5) {
    float above = max(pos.y - uFloor, 0.0);
    vBelow = above / max(h, 1e-3);
    pos.y = 2.0 * uFloor - pos.y;
    pos.x += sin(vBelow * 4.0 - uTime * 0.6 + pos.z * 1.3) * 0.008 * vBelow;
  }

  vec3 toEye = normalize(uEye - pos);
  shade *= 0.93 + 0.07 * abs(dot(N, toEye));
  shade *= 1.0 - 0.06 * hang * clamp(abs(uSway) * 2.0, 0.0, 1.0);

  vUV = aUV;
  vShade = shade;
  vFog = smoothstep(uFogNear, uFogFar, distance(pos, uEye)) * uFogMax;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

export const PRINT_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUV;
in float vFog;
in float vShade;
in float vBelow;

uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform vec2 uCropA;     // cover-crop scale for each texture
uniform vec2 uCropB;
uniform float uSoak;     // 0..1 ink-soak progress from A to B
uniform vec2 uOrigin;    // where the soak starts, in print uv
uniform float uAspect;   // print width / height
uniform float uBorder;   // paper border, as a fraction of the print height
uniform vec3 uPaper;
uniform float uMirror;
uniform float uReflect;  // reflection strength, 0 while a print is open
uniform float uTime;
uniform vec3 uWater;

out vec4 outColor;

vec2 cover(vec2 uv, vec2 crop) { return (uv - 0.5) * crop + 0.5; }

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 s = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), s.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), s.x), s.y);
}

void main() {
  vec2 uv = vUV;
  if (uMirror > 0.5) {
    // slow, soft swells that grow with depth below the waterline
    float amp = 0.0025 + 0.011 * vBelow;
    float t = uTime;
    uv.x += (sin(uv.y * 9.0 - t * 0.9 + sin(uv.x * 2.3 + t * 0.35) * 1.4) * 0.65
           + sin(uv.y * 4.1 + uv.x * 1.7 - t * 0.55) * 0.35) * amp;
    uv.y += sin(uv.x * 5.0 + uv.y * 3.0 + t * 0.7) * amp * 0.35;
    uv = clamp(uv, 0.0, 1.0);
  }
  vec2 b = vec2(uBorder / uAspect, uBorder);
  float bottom = uBorder * 2.4;
  bool inBorder = uBorder > 0.0 && (uv.x < b.x || uv.x > 1.0 - b.x || uv.y < b.y || uv.y > 1.0 - bottom);
  vec2 iuv = vec2((uv.x - b.x) / (1.0 - 2.0 * b.x), (uv.y - b.y) / (1.0 - b.y - bottom));

  vec3 col;
  if (inBorder) {
    col = uPaper;
  } else if (uMirror > 0.5) {
    float r = 0.003 + 0.022 * vBelow;
    vec2 c0 = cover(iuv, uCropA);
    col = texture(uTexA, c0).rgb * 0.28;
    col += texture(uTexA, c0 + vec2(0.0, r)).rgb * 0.18;
    col += texture(uTexA, c0 - vec2(0.0, r)).rgb * 0.18;
    col += texture(uTexA, c0 + vec2(r * 0.6, r * 0.5)).rgb * 0.09;
    col += texture(uTexA, c0 - vec2(r * 0.6, r * 0.5)).rgb * 0.09;
    col += texture(uTexA, c0 + vec2(-r * 0.6, r * 0.5)).rgb * 0.09;
    col += texture(uTexA, c0 + vec2(r * 0.6, -r * 0.5)).rgb * 0.09;
  } else {
    vec3 a = texture(uTexA, cover(iuv, uCropA)).rgb;
    col = a;
    if (uSoak > 0.0) {
      vec2 q = (iuv - uOrigin) * vec2(uAspect, 1.0);
      float n = noise(iuv * vec2(uAspect, 1.0) * 6.0) * 0.24 + noise(iuv * 21.0) * 0.07;
      float reach = length(vec2(uAspect, 1.0)) * 1.15 + 0.35;
      float edge = length(q) + n - uSoak * reach;
      float dry = smoothstep(-0.04, 0.04, edge);
      float wet = 1.0 - smoothstep(0.0, 0.24, abs(edge));

      // Golden-angle spiral blur at the wet wavefront, drying crisp behind it.
      vec3 inked = vec3(0.0);
      float radius = wet * 0.02;
      for (int k = 0; k < 12; k++) {
        float fk = float(k);
        float r = sqrt((fk + 0.5) / 12.0) * radius;
        float th = fk * 2.399963;
        vec2 o = vec2(cos(th), sin(th)) * r * vec2(1.0 / uAspect, 1.0);
        inked += texture(uTexB, cover(iuv + o, uCropB)).rgb;
      }
      inked /= 12.0;
      inked *= 1.0 - wet * 0.16;
      col = mix(inked, a, dry);
    }
  }

  col *= vShade;
  // the mirrored geometry has its winding flipped
  bool facing = uMirror > 0.5 ? !gl_FrontFacing : gl_FrontFacing;
  if (!facing) col = mix(uPaper * 0.94, col, 0.12);

  if (uMirror > 0.5) {
    // still water: the reflection takes on the water's tint and fades smoothly with depth
    col = mix(col, uWater, 0.18 + 0.42 * vBelow);
    float a = uReflect * pow(1.0 - smoothstep(0.0, 0.9, vBelow), 1.4) * (1.0 - vFog);
    outColor = vec4(col * a, a);
    return;
  }

  // premultiplied alpha: far prints fade into the page behind the canvas
  outColor = vec4(col * (1.0 - vFog), 1.0 - vFog);
}
`;

export const DOT_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec3 aPos;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uFogNear;
uniform float uFogFar;
uniform float uFogMax;
out float vFog;
void main() {
  vFog = smoothstep(uFogNear, uFogFar, distance(aPos, uEye)) * uFogMax;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const DOT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vFog;
uniform vec3 uColor;
out vec4 outColor;
void main() {
  outColor = vec4(uColor * (1.0 - vFog), 1.0 - vFog);
}
`;
