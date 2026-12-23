#version 300 es
// Talking Marble orb. MIT, (c) Justin Liao.
// A lit sphere of flowing pigment on one quad:
// - Pigment: space folded by four turning sine waves, then three noises read there: ribbons and pools, as in glass.
// - Colour: mixed and shaded in OKLab (Ottosson), so pigments never turn grey on the way and a palette looks like itself.
// - Globe: analytic sphere; normal (x, y, sqrt(1 - x^2 - y^2)); a one-pixel antialiased edge, inside its box at any size.
// - Water: the pattern rolls in swells, ripples out or in from the centre, drains in a whirlpool or turns choppy.
// - Search: a lens magnifies the centre and the pattern streams out of it, with a ping of light travelling outward.
// - Output: only the brightest light rolls off; sRGB encode; interleaved gradient noise dither (Jimenez 2014).
// One material in every state: states change only energy, motion and brightness (core/spec.md).
// With every uniform at its resting value (spec.md › Parameters) this is the reference orb.
// Uniforms are defined in core/spec.md › Uniforms. Colors arrive in linear light.
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uTime;        // seconds of flow, already scaled by speed
uniform float uSwirl;       // extra flow the voice has run ahead
uniform float uSpin;        // radians the pattern has turned about the vertical axis
uniform float uLevel;       // 0..1, smoothed voice level after reactivity
uniform float uWarp;        // how deeply the pigment folds, 2.2 at rest
uniform float uVoiceWarp;   // extra fold depth at full voice
uniform float uVoiceBright; // extra light at full voice
uniform float uScale;       // pattern scale, 1.2 at rest (larger is finer veins)
uniform float uSoftness;    // vein edge width multiplier, 1 at rest
uniform float uDetail;      // fine detail 0..1, 0.5 at rest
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

// Three noises for the price of one: each lattice point is hashed once into three numbers.
vec3 hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec3 noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
const mat3 ROT = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
// Each octave is k of the last: lower detail is smoother, higher is richer.
vec3 fbm(vec3 p, int octaves) {
  vec3 result = vec3(0); float amplitude = .62, k = mix(.2, .56, uDetail);
  for (int i = 0; i < octaves; i++) { result += noise(p) * amplitude; p = ROT * p * 2.03 + 7.19; amplitude *= k; }
  return result;
}
// OKLab (Ottosson): pigments mix and shade the way the eye sees them, so nothing turns grey on the way.
vec3 toLab(vec3 c) {
  c = pow(mat3(.4122214708,.2119034982,.0883024619, .5363325363,.6806995451,.2817188376, .0514459929,.1073969566,.6299787005) * c, vec3(1.0 / 3.0));
  return mat3(.2104542553,1.9779984951,.0259040371, .7936177850,-2.4285922050,.7827717662, -.0040720468,.4505937099,-.8086757660) * c;
}
vec3 fromLab(vec3 c) {
  c = mat3(1,1,1, .3963377774,-.1055613458,-.0894841775, .2158037573,-.0638541728,-1.2914855480) * c;
  return mat3(4.0767416621,-1.2684380046,-.0041960863, -3.3077115913,2.6097574011,-.7034186147, .2309699292,-.3413193965,1.7076147010) * (c * c * c);
}
float vein(float v, float center, float width) { float w = max(width * uSoftness, fwidth(v)); return smoothstep(center - w, center + w, v); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
float ign(vec2 pixel) { return fract(52.9829189 * fract(dot(pixel, vec2(.06711056, .00583715)))); }

void main() {
  float radius = length(vUv);
  float px = fwidth(vUv.x), size = min(.985, 1.0 - px);                 // never cut by its own box, however small
  float coverage = clamp((size - radius) / px + .5, 0.0, 1.0);
  if (coverage <= 0.0) { outColor = vec4(0); return; }
  vec2 uv = vUv / size;
  vec3 n = normalize(vec3(uv, sqrt(max(0.0, 1.0 - dot(uv, uv)))));
  float t = uTime * 1.1 + uSwirl + 2.75;                             // so the still frame, with motion reduced, is a fine one

  // The pattern's own coordinates: turned, then moved like water.
  float cs = cos(uSpin), sn = sin(uSpin);
  vec3 q = vec3(cs * n.x + sn * n.z, n.y, -sn * n.x + cs * n.z);
  float ang = uVortex * (1.15 - length(q.xy));                       // whirlpool: more twist toward the centre
  q.xy = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q.xy;
  vec2 dir = vec2(cos(uWaveAngle), sin(uWaveAngle));                // swells rolling across
  float along = dot(q.xy, dir);
  q.xy += dir * uWaveAmp * sin(along * uWaveFreq * 3.1416 - uWaveTime);
  q.z += uWaveAmp * .6 * cos(along * uWaveFreq * 3.1416 - uWaveTime);
  q.xy *= 1.0 + uRippleAmp * sin(length(q.xy) * uRippleFreq * 3.1416 - uRipplePhase); // rings out or in
  q += uChop * .09 * (sin(q.yzx * 6.3 + t * 3.1) + .6 * sin(q.zxy * 9.7 - t * 4.3));  // chop
  float sr = length(q.xy);                                            // search:
  q.xy *= 1.0 - uScan * .42 * exp(-sr * sr * 4.5);                    //   a lens magnifies the centre
  q.z += uScan * sr * 2.4 - uScanPhase;                               //   each ring of the pattern moves outward

  // The pigments. One field folds the space, a second, read there, lays the colours: pools and ribbons with an
  // edge that is crisp in one place and feathers in another, as ink on water. A larger marble is drawn finer.
  float warp = uWarp + uLevel * uVoiceWarp;
  vec3 p = q * uScale, r = p * 1.1;
  float amp = .1 + warp * .235, f = 1.5;
  for (int i = 0; i < 4; i++) { r = ROT * r; r += amp * sin(r.yzx * f + vec3(t * .55, 1.7 - t * .4, 3.1 + t * .3)); amp *= .56; f *= 1.55; }
  vec3 fold = .5 + (r - p) * .12;
  vec3 v = fbm(r * vec3(.6, 1.0, .8) * 1.12 + vec3(t * .06, 5.2 - t * .05, t * .1), 2);
  v /= .62 + .62 * mix(.2, .56, uDetail);                            // centred on .5 whatever the detail, so each colour keeps its share
  float feather = mix(.36, 1.15, smoothstep(.32, .6, fold.y)) * mix(.6, 1.0, smoothstep(.002, .02, px));
  float a = vein(v.x, 0.48, .13 * feather), b = vein(v.y, 0.58, .115 * feather), c = vein(v.z, 0.65, .105 * feather);
  vec3 key = normalize(vec3(-.65, .8, 1.2));
  float lightness = dot(n, key) * .5 + .5, away = 1.0 - max(n.z, 0.0);
  float shade = smoothstep(.95, .1, lightness) * .2 + pow(away, 2.4) * .13;
  vec3 ground = toLab(uBase), one = toLab(uColor1), two = toLab(uColor2), three = toLab(uColor3);
  ground.yz += one.yz * shade * .6;                                  // the ground's shadow is tinted by the first pigment
  // Each pool has depth: its colour gathers toward the middle, thins at the shore, and lies in fine layers like agate.
  vec3 deep = clamp((v - vec3(0.48, 0.58, 0.65)) * 4.0, -1.0, 1.0);
  vec3 lab = mix(ground, one, a * (.9 + .1 * deep.x));
  lab = mix(lab, two, b * (.86 + .14 * deep.y));
  lab = mix(lab, three, c * (.86 + .14 * deep.z));
  float layer = dot(v, vec3(.8, .7, .6)) * 30.0, wide = fwidth(layer);
  float relief = (fold.x - .47) * .16 + sin(layer) * .013 * smoothstep(1.6, .4, wide);
  relief += (b * (1.0 - b) + c * (1.0 - c)) * .10;
  lab.x += relief * (.35 + lab.x);

  lab *= vec3(1.0 - shade, vec2(1.0 + shade * .8));                  // shade is deeper colour, never grey
  vec3 lit = fromLab(lab);
  vec3 reflected = reflect(vec3(0, 0, -1), n);
  float softbox = pow(max(dot(reflected, key), 0.0), 9.0);
  float back = pow(max(dot(n, normalize(vec3(.9, -.35, .2))), 0.0), 5.0);
  lit += lit * uGlow * (1.0 - away) * .9;                            // a little light from within
  lit += (lit * .75 + .22 * mix(uColor1 + uColor2, vec3(1), .35) * smoothstep(0.0, .5, lab.x)) * softbox * .26; // sheen, in the marble's own colours
  lit += mix(uColor1 + uColor2, vec3(1), .5) * pow(away, 5.0) * (.16 + back * .34);    // light caught by the edge
  float ping = fract(uScanPhase * .42);                              // a ping of light travels out from the centre
  lit *= 1.0 + uScan * .16 * (1.0 - ping) * exp(-pow((length(uv) - ping * 1.15) * 9.0, 2.0));
  lit = max(lit, 0.0) * uBrightness * (1.0 + uLevel * uVoiceBright);
  vec3 over = max(lit - .8, 0.0); lit = min(lit, .8) + .2 * over / (over + .2);  // only the brightest light rolls off
  vec3 display = srgb(lit) + (ign(gl_FragCoord.xy) - .5) / 255.0;
  outColor = vec4(display * coverage, coverage);
}
