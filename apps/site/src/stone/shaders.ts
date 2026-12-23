// The page's one material, in two passes. FIELD paints the pour, small and soft: liquid pigment
// in slow folds, lit by the marble, with its voice travelling out through it in rings. SHOW lays it on the screen, and GLASS draws each control
// on top as a piece of clear glass that bends the stone under it. Every button, switch and panel is this one shader.
export const QUAD = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const mat2 TURN = mat2(.8, .6, -.6, .8);
float fbm(vec2 p) { float v = 0., a = .54; for (int i = 0; i < 4; i++) { v += noise(p) * a; p = TURN * p * 2.03 + 7.19; a *= .46; } return v; }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;

export const FIELD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform vec2 uSize;        // the window, CSS px
uniform float uTime;
uniform vec3 uPan;         // where on the pour the page is, and how close
uniform vec3 uA[5], uB[5]; // two worlds: deep, mid, second, glow, vein
uniform vec4 uPour;        // B poured over A: from here (px), this far (px), 1 = rising from below instead of spreading
uniform vec4 uLight;       // the marble: where (px), its radius, how brightly it shines
uniform float uVoice[32];  // the last second and a half of its voice, newest first
uniform vec4 uWords[10];   // where there is something to read (middle and half size, px), and how much it is there:
uniform float uRead[10];   // the liquid lies calmer round it, and never brighter than white words can stand on
${NOISE}
float unit, t;
float soft(vec2 p) { return noise(p) * .68 + noise(TURN * p * 2.07 + 7.19) * .32; }
// The voice: rings that leave the marble and carry what it said a moment ago outward.
float ring(vec2 px) {
  float far = max(0., length(px - uLight.xy) - uLight.z), at = min(30.9, far / 34.); int i = int(at);
  return sin(far * .074 - uTime * 7.4) * mix(uVoice[i], uVoice[i + 1], fract(at)) * exp(-far / (unit * .8)) * smoothstep(0., 46., far);
}
vec2 fold; // where the folds have carried this point
float height(vec2 px) {
  vec2 p = (px - uSize * .5) / unit * uPan.z + uPan.xy;
  vec2 q = vec2(soft(p * 1.05 + vec2(t, 1.7)), soft(p * 1.05 + vec2(5.2, -t * .8)));
  fold = p + (q - .5) * 2.5;
  vec2 r = vec2(soft(fold * .9 + vec2(8.3, t * .7)), soft(fold * .9 + vec2(2.8 - t, 4.1)));
  fold = p * .8 + (r - .5) * 2.3;
  return soft(fold + 1.3);
}
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  unit = clamp(max(uSize.x, uSize.y) * .6, 460., 1150.); t = uTime * .03;
  // One pour spreading over another, with the thick edge a liquid has.
  float wob = (soft(px / 210. + 11.) - .5) * 170. + (noise(px / 52.) - .5) * 26.;
  float gone = mix(length(px - uPour.xy), uSize.y - px.y, uPour.w) + wob - uPour.z;
  float k = 1. - smoothstep(-2.5, 2.5, gone), lip = exp(-pow(gone / 26., 2.)) * step(1., uPour.z);
  vec3 W[5]; for (int j = 0; j < 5; j++) W[j] = mix(uA[j], uB[j], k);

  const float e = 5.;
  float hx = height(px + vec2(e, 0)), hy = height(px + vec2(0, e)), h = height(px);
  // Calm where there are words. It ends along the folds, a long way out, so nobody sees where.
  float quiet = 0.;
  for (int j = 0; j < 10; j++) {
    float d = length(max(abs(px - uWords[j].xy) - uWords[j].zw, 0.)) / unit;
    d += (h - .5) * .5 * smoothstep(.02, .2, d);
    quiet = 1. - (1. - quiet) * (1. - uRead[j] * (1. - smoothstep(.0, .46, d)));
  }
  float r0 = ring(px); vec2 rg = vec2(ring(px + vec2(3, 0)), ring(px + vec2(0, 3))) - r0;
  vec2 slope = vec2(hx - h, hy - h) * unit / e * mix(1., .55, quiet) + rg * 2.6 + normalize(px - uPour.xy + 1e-3) * lip * sign(gone) * .8;
  vec3 n = normalize(vec3(-slope * .82, 1.));

  // The pour: one body of colour with a neighbour folded into it.
  float a = soft(fold * 1.4 + 9.), body = smoothstep(.22, .74, h);
  vec3 col = mix(W[0], W[1], body);
  col = mix(col, W[2], smoothstep(.42, .7, a) * .7);
  // Lit from up and left, and by the marble, which is a lamp.
  vec2 to = uLight.xy - px; float far = length(to), out_ = max(0., far - uLight.z);
  vec3 key = normalize(vec3(-.5, -.72, .62)), lamp = normalize(vec3(to / max(far, 1.), .55));
  float near = exp(-out_ / (uLight.z * 1.5 + 90.)) * uLight.w, wrap = dot(n, key) * .5 + .5;
  col *= mix(.5, 1.34, wrap * wrap * 1.25);
  col += W[1] * max(0., dot(n, lamp)) * near * 1.1;
  // Sheen: satin along the folds, tighter where the liquid is thick; the light is the marble's other colour.
  float sheen = pow(max(0., dot(reflect(-key, n), vec3(0, 0, 1))), 7.), spark = pow(max(0., dot(reflect(-lamp, n), vec3(0, 0, 1))), 11.);
  col += W[3] * sheen * mix(.34, .1, quiet) + W[3] * spark * near * .75;
  col += W[4] * pow(sheen, 5.) * mix(.24, .05, quiet) + W[4] * pow(spark, 3.) * near * .3;
  col += (W[3] * .6 + W[4] * .2) * lip * .55;
  vec2 c = vUv - .5; col *= 1. - dot(c, c) * .42;
  float bright = dot(col, vec3(.2126, .7152, .0722)), most = mix(.8, .126, quiet), knee = most * .55;
  if (bright > knee) col *= (knee + (most - knee) * (1. - exp((knee - bright) / (most - knee)))) / bright;
  o = vec4(srgb(col) + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

export const SHOW = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uField;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { o = vec4(texture(uField, vUv).rgb + (hash(gl_FragCoord.xy) - .5) * .022, 1.); }`;

export const GLASS_V = `#version 300 es
in vec2 aPos; uniform vec2 uSize; uniform vec4 uBox; uniform float uOut; out vec2 vP;
void main() { // the piece and room for its shadow
  vP = aPos * (uBox.zw * .5 + uOut); vec2 px = uBox.xy + uBox.zw * .5 + vP;
  gl_Position = vec4(px.x / uSize.x * 2. - 1., 1. - px.y / uSize.y * 2., 0., 1.);
}`;

export const GLASS = `#version 300 es
precision highp float;
in vec2 vP; out vec4 o;
uniform sampler2D uField;
uniform vec2 uSize; uniform vec4 uBox; // CSS px
uniform float uRound, uAlpha, uTime, uPx;
uniform vec4 uKind;   // lit (0 clear, 1 white), dark (a well), frost (how milky), thick (px of bevel)
uniform vec4 uInk;    // where the ink was dropped (px from the middle), how far it has spread 0–1, glow under the pointer 0–1
uniform vec2 uHand;   // the pointer, px
uniform vec3 uInks[3];
${NOISE}
float box(vec2 p) { vec2 q = abs(p) - uBox.zw * .5 + uRound; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - uRound; }
vec3 stone(vec2 px, float lod) { return textureLod(uField, vec2(px.x / uSize.x, 1. - px.y / uSize.y), lod).rgb; }
void main() {
  float d = box(vP);
  vec2 n = normalize(vec2(box(vP + vec2(1, 0)) - box(vP - vec2(1, 0)), box(vP + vec2(0, 1)) - box(vP - vec2(0, 1))) + 1e-5);
  vec2 px = uBox.xy + uBox.zw * .5 + vP;
  float inside = 1. - smoothstep(-.6 * uPx, .6 * uPx, d);
  // Outside: the soft shadow it casts, and the light it gathers and throws just under itself.
  float below = box(vP - vec2(0., 7.));
  float shade = exp(-max(0., below) / 11.) * mix(.26, .2, uKind.y) * (1. - uKind.y * .75);
  float gather = exp(-max(0., d - 1.) / 5.) * smoothstep(.4, 1., n.y) * .16 * (1. - uKind.y) * (1. - uKind.x);
  vec4 outer = vec4(vec3(gather), shade * (1. - gather) + gather);

  // Inside: a slab with a rounded edge. Light bends most at the rim, and the colours part a little there.
  float thick = min(uKind.w, min(uBox.z, uBox.w) * .5), t = clamp(-d / thick, 0., 1.), u = 1. - t;
  float slope = u * u * u / pow(max(1e-3, 1. - u * u * u * u), .75);
  vec2 bend = -n * min(slope, 2.4) * thick * .72;
  float lod = mix(.6, uKind.z, smoothstep(0., .8, t));
  vec3 g = vec3(stone(px + bend * 1.1, lod).r, stone(px + bend, lod).g, stone(px + bend * .88, lod).b);
  g = max(vec3(0), mix(vec3(dot(g, vec3(.3, .59, .11))), g, 1.3));
  vec3 clear = g * .9 + .05 + .05 * (.5 - vP.y / uBox.w); // no brighter than its white label can stand on
  vec3 well = g * .5;
  vec3 milk = mix(vec3(.985, .98, .972), g, .05) - .035 * smoothstep(-.1, .5, vP.y / uBox.w);
  vec3 c = mix(mix(clear, well, uKind.y), milk, uKind.x);

  // Ink: dropped where it is touched, it spreads through the piece in the marble's own pigments.
  if (uInk.z > .001) {
    vec2 f = (vP + uBox.xy * .37) / 46.;
    vec2 m = vec2(fbm(f + vec2(uTime * .22, 3.)), fbm(f + vec2(8., -uTime * .19)));
    float a = fbm(f + m * 2.6), b = fbm(f * 1.3 + m * 2. + 9.);
    vec3 ink = mix(vec3(.975, .97, .96), srgb(uInks[0]), smoothstep(.4, .56, a));
    ink = mix(ink, srgb(uInks[1]), smoothstep(.52, .62, b)); ink = mix(ink, srgb(uInks[2]), smoothstep(.6, .7, m.x + a * .22));
    float reach = length(uBox.zw) * uInk.z * 1.12, from = length(vP - uInk.xy) + (fbm(f * 1.6 + 5.) - .5) * 44. * (1.2 - uInk.z);
    float k = 1. - smoothstep(reach - 9., reach, from);
    c = mix(c, ink + .05 * (1. - t), k); c += exp(-abs(from - reach) / 5.) * .16 * (1. - uInk.z);
  }
  // Light: two lamps along the rim, one of them the visitor's own hand.
  float hand = exp(-length(px - uHand) / 90.);
  float rim = exp(-pow((d + .9) / .9, 2.)), key = pow(max(0., dot(n, normalize(vec2(-.62, -.8)))), 3.), kick = pow(max(0., dot(n, normalize(vec2(.62, .8)))), 4.);
  float white = max(uKind.x, uInk.z);
  c += rim * (key * .85 + kick * .5 + .05 + hand * .7) * mix(1., .3, white) * mix(1., .35, uKind.y);
  c += pow(u, 3.) * (kick * .22 + key * .1) * (1. - white) * (1. - uKind.y);
  c -= pow(u, 2.) * key * .3 * uKind.y;                                    // a well is cut in: its top edge is in shade
  c += exp(-length(px - uHand) / 60.) * uInk.w * mix(.24, 0., white);
  c += (hash(gl_FragCoord.xy) - .5) * .014;
  o = mix(outer, vec4(clamp(c, 0., 1.), 1.), inside) * uAlpha;
}`;

// Words cut from the same glass: a flat lit face with a fine polished edge. BLUR softens a drawing of them twice (r the
// edge's bevel, g what they melt into). TYPE pours them: `uForm` 0 is nothing, then drops, then letters.
export const BLUR = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uFrom; uniform vec2 uWay, uWide; uniform float uLast;
void main() {
  vec2 sum = vec2(0); float all = 0.;
  for (int i = -20; i <= 20; i++) {
    float f = float(i) / 20., w = exp(-f * f * 3.2); all += w;
    vec4 a = texture(uFrom, vUv + uWay * uWide.x * f), b = texture(uFrom, vUv + uWay * uWide.y * f);
    sum += w * (uLast > .5 ? vec2(a.r, b.g) : vec2(a.r, b.r));
  }
  o = vec4(sum / all, 0., 1.);
}`;
export const TYPE = `#version 300 es
precision highp float;
in vec2 vP; out vec4 o;
uniform sampler2D uField, uSharp, uSoft;
uniform vec2 uSize; uniform vec4 uBox; uniform float uOut, uForm, uTime, uDeep; uniform vec2 uHand;
${NOISE}
vec3 stone(vec2 px, float lod) { return textureLod(uField, vec2(px.x / uSize.x, 1. - px.y / uSize.y), lod).rgb; }
vec2 at(vec2 p) { vec2 uv = p / (uBox.zw + uOut * 2.) + .5; return vec2(uv.x, 1. - uv.y); }
float body(vec2 p) { vec2 m = texture(uSoft, at(p)).rg; return mix(m.g * 1.7, m.r, smoothstep(.4, .9, uForm)); }
void main() {
  float melt = 1. - smoothstep(.5, 1., uForm);
  vec2 p = vP + melt * 16. * (vec2(noise(vP / 70. + uTime), noise(vP / 70. + 9. - uTime)) - .5);
  float level = mix(1.02, .5, smoothstep(0., .8, uForm)), h = body(p);
  float inside = mix(smoothstep(level - .05, level + .05, h), texture(uSharp, at(p)).r, smoothstep(.8, 1., uForm));
  float e = max(1.2, uDeep * .22);
  vec2 g = vec2(body(p + vec2(e, 0)) - body(p - vec2(e, 0)), body(p + vec2(0, e)) - body(p - vec2(0, e))) / (2. * e) * uDeep;
  float tilt = min(length(g) * 1.35, 1.); vec2 n = -g / max(length(g), 1e-4), px = uBox.xy + uBox.zw * .5 + vP;
  float shade = texture(uSoft, at(p - vec2(uDeep * .25, uDeep * .9))).g * smoothstep(.2, .9, uForm);
  vec2 bend = -n * tilt * uDeep * 2.6;
  vec3 c = vec3(stone(px + bend * 1.06, 1.2).r, stone(px + bend, 1.2).g, stone(px + bend * .94, 1.2).b), far = stone(px, 3.);
  // The face is lit, a little less toward the foot, where the liquid shows through; the edge is clear and bends it.
  float face = mix(.985, .8, smoothstep(-.35, .5, vP.y / uBox.w));
  c = mix(c * 1.25 + .2, mix(far * 1.3 + .2, vec3(1., .996, .99), face), 1. - smoothstep(.1, 1., tilt) * .5);
  float key = pow(max(0., dot(n, normalize(vec2(-.6, -.8)))), 2.), kick = pow(max(0., dot(n, normalize(vec2(.6, .8)))), 3.);
  c += smoothstep(.45, 1., tilt) * (key * .55 + kick * .3 + exp(-length(px - uHand) / 120.) * .4);
  o = mix(vec4(0., 0., 0., shade * .26), vec4(clamp(c, 0., 1.), 1.), inside) * smoothstep(0., .12, uForm);
}`;
