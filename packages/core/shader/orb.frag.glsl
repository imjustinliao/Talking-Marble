#version 300 es
// Talking Marble. MIT, (c) Justin Liao.
// A globe of clear glass with living pigment suspended inside it, on one quad:
// - Glass: the view ray refracts into the globe and out again, so what lies behind it is seen through a real ball
//   lens: upside down, wrapped tight at the rim, its colours split a little at the edge.
// - Pigment: folded sheets and soft cloud in three dimensions, marched front to back, so near veins slide over far ones.
// - Water: the pattern rolls in swells, ripples out or in, drains in a whirlpool or turns choppy.
// - Search: a lens magnifies the centre and the pattern streams out of it, with a ping of light travelling outward.
// - Light: a tall window mirrored on the glass, the key light gathered on the far side, a bright thin rim.
// - Output: ACES filmic fit (Narkowicz) on the pigment only (never on what is seen through the glass), sRGB, dither.
// One material in every state: states change only energy, motion and brightness (core/spec.md).
// Uniforms are defined in core/spec.md › Uniforms. Colors arrive in linear light.
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;

uniform sampler3D uNoise;   // 32^3 random RGBA, repeating
uniform sampler2D uBackdrop; // what lies behind the globe, when given
uniform float uSee;         // 1 when there is a backdrop, else 0 (the page itself shows through the clear glass)
uniform float uBackX;       // where the marble's centre falls on the backdrop, 0-1
uniform float uBackY;
uniform float uBackWide;    // half the marble's box, as a share of the backdrop's width and height
uniform float uBackTall;
uniform float uSteps;       // samples through the globe
uniform float uSeed;        // which marble this is: no two are poured alike
uniform float uTime;        // seconds of flow, already scaled by speed
uniform float uSwirl;       // extra flow the voice has run ahead
uniform float uSpin;        // radians the pattern has turned about the vertical axis
uniform float uLevel;       // 0..1, smoothed voice level after reactivity
uniform float uWarp;        // pigment fold depth, 2.2 at rest
uniform float uVoiceWarp;   // extra fold depth at full voice
uniform float uVoiceBright; // extra light at full voice
uniform float uScale;       // pattern scale, 1.2 at rest (larger is finer veins)
uniform float uSoftness;    // vein edge width multiplier, 1 at rest
uniform float uDetail;      // fine detail 0..1, 0.5 at rest
uniform float uGrain;       // film grain amount, 1 at rest
uniform float uContrast;    // 1 at rest; small sizes raise it a little
uniform float uGlow;        // light from within, 0 at rest
uniform float uBrightness;  // overall light, 1 at rest
uniform float uWaveAmp;     // swells rolling across
uniform float uWaveFreq;
uniform float uWaveTime;
uniform float uWaveAngle;   // radians
uniform float uRippleAmp;   // rings travelling out (or in)
uniform float uRippleFreq;
uniform float uRipplePhase;
uniform float uVortex;      // whirlpool twist toward the centre
uniform float uChop;        // short crossing waves
uniform float uScan;        // search: the pattern streams out of a magnified centre
uniform float uScanPhase;   // the search's clock
uniform vec3 uBase;         // ground, linear
uniform vec3 uColor1;       // pigments, linear
uniform vec3 uColor2;
uniform vec3 uColor3;

const float IOR = 1.36;

float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float ign(vec2 pixel) { return fract(52.9829189 * fract(dot(pixel, vec2(.06711056, .00583715)))); }
vec4 noise4(vec3 p) {
  vec3 i = floor(p), f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + .5) / 32.0, 0.0);
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }

// The pattern's own coordinates: turned, then moved like water. What is switched off costs nothing: this runs at
// every step through the glass, so each movement is skipped at 0 and what never changes in a frame is worked out once.
vec2 turned, dir;
vec3 flow(vec3 p, float t) {
  vec3 q = vec3(turned.x * p.x + turned.y * p.z, p.y, -turned.y * p.x + turned.x * p.z);
  if (uVortex != 0.0) {                                             // whirlpool: more twist toward the centre
    float ang = uVortex * (1.15 - length(q.xy)), c = cos(ang), s = sin(ang);
    q.xy = mat2(c, -s, s, c) * q.xy;
  }
  if (uWaveAmp != 0.0) {                                            // swells rolling across
    float along = dot(q.xy, dir) * uWaveFreq * 3.1416 - uWaveTime;
    q.xy += dir * uWaveAmp * sin(along);
    q.z += uWaveAmp * .6 * cos(along);
  }
  float sr = length(q.xy);
  if (uRippleAmp != 0.0) q.xy *= 1.0 + uRippleAmp * sin(sr * uRippleFreq * 3.1416 - uRipplePhase); // rings out or in
  if (uChop != 0.0) q += uChop * .09 * (sin(q.yzx * 6.3 + t * 3.1) + .6 * sin(q.zxy * 9.7 - t * 4.3)); // chop
  if (uScan != 0.0) q.xy *= 1.0 - uScan * .42 * exp(-sr * sr * 4.5); // search: a lens magnifies the centre
  q.z += uScan * sr * 2.4 - uScanPhase;                             //   and the pattern streams outward from it
  float tw = q.y * .9 + .4, c = cos(tw), s = sin(tw);               // the twist a marble gets from its maker
  q.xz = mat2(c, -s, s, c) * q.xz;
  return q * uScale;
}
// Pigment at a point: its colour, and how much it hides per unit of glass.
vec3 drift;
vec4 pigment(vec3 q, float t, float warp) {
  vec3 r = q * 1.5 + drift + (noise4(q * 1.05 + drift.zxy + 11.7 + uSeed).xyz - .5) * warp * 1.15 + 2.6 + uSeed * vec3(3.1, 5.3, 7.7);
  vec4 v = noise4(r + vec3(0.0, t * .2, 5.0));
  v = mix(v, noise4(r * 2.3 + vec3(7.2, 1.9, -t * .3)), .12 + .3 * uDetail);
  float w = .055 * uSoftness;
  vec3 veil = smoothstep(vec3(.5 - w), vec3(.5 + w), v.xyz);                 // bodies of colour, folding into each other
  vec3 thin = (v.xyz - .5) / (w * .8), sheet = exp(-thin * thin);                // their bright, thin edges
  vec3 color = mix(uBase, uColor1, veil.x);
  color = mix(color, uColor2, veil.y * .94);
  color = mix(color, uColor3, veil.z * (1.0 - .62 * veil.y) * .92);
  color += color * dot(sheet, vec3(.22));
  float body = smoothstep(.5 - w * .6, .5 + w * 1.4, v.w);                   // where there is pigment, and where only glass
  float density = body * 2.6 + body * dot(sheet, vec3(.5)) + sheet.z * (1.0 - body) * .5 + sheet.y * (1.0 - body) * .16;
  return vec4(color, density);
}
vec3 behind(vec2 at, float lod) { return linear(textureLod(uBackdrop, vec2(uBackX, uBackY) + at * vec2(uBackWide, -uBackTall), lod).rgb); }

void main() {
  float radius = length(vUv);
  float edge = fwidth(radius) * 1.25;
  float coverage = 1.0 - smoothstep(.985 - edge, .985 + edge, radius);
  if (coverage <= 0.0) { outColor = vec4(0); return; }
  vec2 uv = vUv / .985;
  vec3 n = normalize(vec3(uv, sqrt(max(0.0, 1.0 - dot(uv, uv)))));
  float t = uTime * .8 + uSwirl;
  turned = vec2(cos(uSpin), sin(uSpin)); dir = vec2(cos(uWaveAngle), sin(uWaveAngle));
  drift = vec3(sin(t * .73), cos(t * .57), sin(t * .41)) * .38;
  vec3 key = normalize(vec3(-.55, .85, .75));
  float facing = max(n.z, 0.0);
  float rim = pow(1.0 - facing, 3.0);

  // Into the glass, and the whole way through.
  vec3 into = refract(vec3(0, 0, -1), n, 1.0 / IOR);
  float chord = -2.0 * dot(n, into);
  float stride = chord / uSteps;
  float warp = uWarp + uLevel * uVoiceWarp;
  vec3 light = vec3(0);
  float clear = 1.0;
  float s = stride * (.04 + .92 * ign(gl_FragCoord.xy));
  for (float i = 0.0; i < uSteps; i++) {
    vec3 p = n + into * s;
    float r2 = dot(p, p);
    float shell = 1.0 - smoothstep(.62, .97, r2);                  // a clear skin of glass over the pigment
    if (shell <= 0.0) { s += stride; continue; }
    vec4 c = pigment(flow(p, t), t, warp);
    float a = 1.0 - exp(-c.a * shell * stride * 5.0);
    float side = dot(p, key), away = max(-side, 0.0), lit = .42 + .6 * smoothstep(-.8, .95, side) + .45 * away * away; // light gathers on the far side
    light += clear * a * c.rgb * (lit + uGlow * 1.5 * (1.0 - r2) + uLevel * .35 * (1.0 - r2));
    clear *= 1.0 - a;
    s += stride;
    if (clear < .02) break;
  }
  float ping = fract(uScanPhase * .42);                              // a ping of light travels out from the centre
  light *= 1.0 + uScan * .3 * (1.0 - ping) * exp(-pow((length(uv) - ping * 1.15) * 8.0, 2.0));
  light *= uBrightness * (1.0 + uLevel * uVoiceBright);
  light += (hash(vec3(gl_FragCoord.xy, 19.7)) - .5) * .02 * uGrain * (1.0 - clear);
  float hidden = 1.0 - clear;
  vec3 mapped = light / max(hidden, .001);
  mapped = max(mix(vec3(dot(mapped, vec3(.2126, .7152, .0722))), mapped, 1.22), 0.0); // thin layers mix pale: the pigment's own strength back
  mapped = aces(mapped * .95);
  if (uContrast != 1.0) mapped = clamp((mapped - .5) * uContrast + .5, 0.0, 1.0);
  vec3 color = mapped * hidden;

  // What lies behind, through the ball: out of the far side, and on to the backdrop.
  float alpha = hidden;
  if (uSee > 0.0) {
    vec3 far = n + into * chord;
    vec3 outward = refract(into, -far, IOR);
    float reach = (1.35 + far.z) / max(-outward.z, .22);
    vec2 at = far.xy + outward.xy * reach;
    vec2 split = outward.xy * (.02 + .07 * rim);
    float lod = 1.0 + 1.5 * rim;
    vec3 seen = vec3(behind(at - split, lod).r, behind(at, lod).g, behind(at + split, lod).b);
    seen *= mix(vec3(1), .55 + .45 * mix(vec3(1), uColor1, .5), .25 + .75 * rim); // glass takes a little light, more at its edge
    color += seen * clear * (1.0 - .35 * rim);
    alpha = 1.0;
  } else {
    // The page shows through: a breath of the ground's colour, thicker toward the rim.
    float tint = clear * (.16 + .5 * rim);
    color += tint * mix(uBase, vec3(.9, .95, 1.0), .35) * (.45 + .5 * max(dot(n, key), 0.0));
    alpha += tint;
  }

  // The surface: a tall window, a strip of sky on the far edge, and the light the ball gathers opposite the key.
  vec3 mirror = reflect(vec3(0, 0, -1), n);
  float fresnel = .04 + .96 * pow(1.0 - facing, 5.0);
  vec2 pane = vec2(dot(mirror, normalize(vec3(.84, 0, .54))), dot(mirror, normalize(vec3(.42, .62, -.62))));
  vec2 inside = smoothstep(vec2(.30, .36), vec2(.18, .2), abs(pane - vec2(-.06, .42)));
  float window = inside.x * inside.y * smoothstep(-.2, .3, mirror.y);
  window *= .75 + .25 * smoothstep(.0, .03, abs(pane.x + .06));      // its glazing bar
  float strip = smoothstep(.55, .9, dot(n, normalize(vec3(.8, -.42, .12)))) * rim;
  float gather = pow(max(dot(n, normalize(vec3(.42, -.72, .55))), 0.0), 9.0);
  vec3 sky = uSee > 0.0 ? behind(mirror.xy * 2.2, 5.0) * 1.15 : mix(vec3(.62, .68, .76), vec3(1), smoothstep(-.4, .9, mirror.y));
  vec3 gleam = vec3(1.0, .985, .96) * window * .62 + sky * fresnel * .8
             + mix(vec3(1), uColor3, .45) * strip * .55 + mix(uColor3, vec3(1), .45) * gather * .22 * (.6 + clear);
  gleam *= .55 + .45 * uBrightness;
  float shine = clamp(max(gleam.r, max(gleam.g, gleam.b)), 0.0, 1.0);
  color = color * (1.0 - shine * .6) + gleam;
  alpha = alpha + shine * (1.0 - alpha);

  vec3 display = srgb(min(color / max(alpha, .001), 1.0)) + (ign(gl_FragCoord.xy) - .5) / 255.0;
  outColor = vec4(display * alpha * coverage, alpha * coverage);
}
