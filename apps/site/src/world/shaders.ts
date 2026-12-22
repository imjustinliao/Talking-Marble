// The world's two shaders: the stone, cut once into a texture, and the scene that is drawn every frame.

export const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0, 1); }`;

/**
 * The stone: a seamless slab of white marble, cut once at start-up. Veins are where a folded noise crosses zero, so
 * they run long, branch and thin out as real ones do. r: veins, g: hairlines, b: smoky clouds, a: polish and crystal.
 */
export const STONE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
vec2 grad(vec2 c, vec2 per) {
  c = mod(c, per);
  vec3 h = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); h += dot(h, h.yzx + 33.33);
  float a = 6.2831853 * fract((h.x + h.y) * h.z * 7.13);
  return vec2(cos(a), sin(a));
}
float gn(vec2 p, vec2 per) {
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return 1.45 * mix(mix(dot(grad(i, per), f), dot(grad(i + vec2(1, 0), per), f - vec2(1, 0)), u.x),
                    mix(dot(grad(i + vec2(0, 1), per), f - vec2(0, 1)), dot(grad(i + 1., per), f - 1.), u.x), u.y);
}
float fbm(vec2 p, vec2 per, int n) {
  float s = 0., a = .5;
  for (int i = 0; i < n; i++) { s += a * gn(p, per); p = p * 2. + 17.; per *= 2.; a *= .5; }
  return s;
}
float line(float v, float w) { return exp(-abs(v) / w); }
void main() {
  vec2 p = vUv * 4.;
  vec2 w = vec2(fbm(p + 3.1, vec2(4), 6), fbm(p + 9.7, vec2(4), 6));
  vec2 k = vec2(fbm(p * 4. + 1.3, vec2(16), 5), fbm(p * 4. + 6.1, vec2(16), 5));
  // Everything runs on one long diagonal: the noise is drawn out along it, so its zero lines are veins, not loops.
  vec2 q = vec2((p.x + p.y) * 1.5, p.y * .5);
  float wide = .5 + .5 * gn(p * 2. + 21., vec2(8));                   // a vein swells and thins along its way
  float path = gn(q + w * vec2(1.9, .5) + k * vec2(.2, 0.), vec2(6, 2));
  float big = line(path, .008 + .05 * wide * wide * wide);
  float path2 = gn(q * 2. + w.yx * vec2(3.4, .9) + k.yx * vec2(.42, 0.) + 5.5, vec2(12, 4));
  float mid = line(path2, .012 + .03 * wide) * smoothstep(-.3, .45, gn(p + 13., vec2(4)));
  float hair = line(gn(q * 4. + w * vec2(6., 2.) + k * vec2(1., .3) + 2.5, vec2(24, 8)), .03) * smoothstep(-.1, .5, gn(p * 2. + 31., vec2(8)));
  float smoke = clamp(line(path, .2) * .75 + line(path2, .16) * .22 + .55 * fbm(p * 2. + w * 2., vec2(8), 5) + .06, 0., 1.);
  float grit = .5 + .5 * fbm(p * 32., vec2(128), 3);
  o = vec4(clamp(big + mid * .5, 0., 1.), clamp(hair + mid * .3, 0., 1.), smoke, grit);
}`;

export const BALLS = 7;
export const PANES = 6;
export const WAVE = 48;
export const SLABS = 6;

export const WORLD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uStone;
uniform vec2 uRes;            // css px
uniform float uTime;
uniform vec3 uEye, uRight, uUp, uFwd;
uniform vec3 uLens;           // focal length (in half heights), shift x, shift y
uniform vec4 uBall[${BALLS}];         // centre and radius
uniform vec3 uInk[${BALLS * 3}];      // three pigments a ball, linear
uniform float uDim[${BALLS}];         // how clear each ball is: 1 glass, 0 dark stone
uniform int uBalls;
uniform vec4 uSlabA[${SLABS}];        // standing stones: centre xz, half width, half depth
uniform vec2 uSlabB[${SLABS}];        // height, turn
uniform vec3 uSun, uSunC, uSky, uHaze, uShade;
uniform float uNight;
uniform float uWave[${WAVE}];         // the voice, as it left the marble: newest first
uniform vec4 uSource;         // where the voice comes from (x, z), how strongly the veins answer, how far they stay lit
uniform vec4 uPane[${PANES}];         // glass panels: centre and half size, css px
uniform vec2 uPaneR[${PANES}];        // corner radius, strength
uniform int uPanes;
uniform vec3 uTouch;          // a touch on the stone: x, z, seconds since

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
// Highlights roll off by their brightest channel, so warm light stays warm as it nears white.
vec3 tone(vec3 x) { x = max(x, 0.); float m = max(x.r, max(x.g, x.b)); return m < .7 ? x : x / m * (.7 + .3 * (1. - exp((.7 - m) / .3))); }

vec3 sky(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uHaze, uSky, 1. - exp(-h * 3.2));
  float s = max(dot(d, uSun), 0.);
  return c + uSunC * (.22 * pow(s, 6.) + .5 * pow(s, 60.));
}
float voice(float r) {
  float at = clamp(r * 4.2, 0., ${WAVE - 1}.);
  int i = int(at);
  return mix(uWave[i], uWave[min(i + 1, ${WAVE - 1})], at - float(i));
}
// A standing stone, hit from ro along rd: distance and the face's normal.
float slab(vec3 ro, vec3 rd, vec4 a, vec2 b, out vec3 n, out vec3 local) {
  float c = cos(b.y), s = sin(b.y);
  vec3 p = ro - vec3(a.x, b.x * .5, a.y);
  p.xz = mat2(c, s, -s, c) * p.xz; vec3 d = rd; d.xz = mat2(c, s, -s, c) * d.xz;
  vec3 half3 = vec3(a.z, b.x * .5, a.w), m = 1. / d, k = abs(m) * half3, t1 = -m * p - k, t2 = -m * p + k;
  float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
  if (tn > tf || tf < 0.) return -1.;
  n = -sign(d) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
  local = p + d * tn;
  if (abs(n.x) > .5) local.xz = local.zx;
  n.xz = mat2(c, -s, s, c) * n.xz;
  return tn;
}
// Sun through leaves: soft pools of light that wander over the stone.
float dapple(vec2 p) {
  vec2 q = p * .035 + vec2(uTime * .0016, 0.);
  float a = textureLod(uStone, q, 5.2).b, b = textureLod(uStone, q * 1.9 + .37 - uTime * .0011, 4.6).b;
  return smoothstep(.16, .62, a * .6 + b * .55);
}
// How the sun reaches a point: past the balls (which gather it into colour) and the standing stones.
vec3 sunAt(vec3 p) {
  vec3 through = vec3(1);
  for (int i = 0; i < uBalls; i++) {
    float r = uBall[i].w;
    if (r < .02) continue;
    vec3 c = uBall[i].xyz - p;
    float along = dot(c, uSun);
    if (along < 0.) continue;
    float d = sqrt(max(dot(c, c) - along * along, 0.)) / r;
    if (d > 1.7) continue;
    float soft = .05 + .035 * along / r;
    float shadow = 1. - smoothstep(1. - soft * 1.6, 1. + soft, d);
    vec3 side = c - uSun * along;
    vec2 q = side.xz / r;
    float swirl = textureLod(uStone, q * .11 + vec2(uTime * .006, float(i) * .23), 3.4).b;
    vec3 ink = mix(uInk[i * 3], uInk[i * 3 + 1], smoothstep(.3, .7, swirl + q.x * .25));
    ink = mix(ink, uInk[i * 3 + 2], smoothstep(.1, .9, .5 + q.y * .6));
    float core = exp(-d * d * 7.) * 2.1 + exp(-pow((d - .56 - .1 * swirl) * 9., 2.)) * .55;  // the ball lens gathers light in the middle, with one bright fold
    vec3 lit = (ink * .85 + .1) * (.2 + core) * uDim[i];
    through = mix(through, lit, shadow);
    through += ink * uDim[i] * .16 * exp(-pow((d - 1.08) * 5., 2.));                          // and spills a little colour past the edge
  }
  vec3 n, l;
  for (int i = 0; i < ${SLABS}; i++) {
    if (uSlabB[i].x < .05) continue;
    float t = slab(p + vec3(0, .01, 0), uSun, uSlabA[i], uSlabB[i], n, l);
    if (t > 0.) through *= .06;
  }
  return through;
}
vec3 inkAt(int i, vec2 d) {
  float a = textureLod(uStone, d * .05 + .13, 4.).b;
  vec3 c = mix(uInk[i * 3], uInk[i * 3 + 1], smoothstep(.25, .6, a + .12 * sin(length(d) * 1.7 - uTime * .4)));
  return mix(c, uInk[i * 3 + 2], smoothstep(.45, .8, a + .16 * sin(d.x * .9 + d.y * .6)));
}

vec3 scene(vec2 px) {
  vec2 q = (px - uRes * .5) / (uRes.y * .5);
  vec3 rd = normalize(uRight * (q.x - uLens.y) - uUp * (q.y - uLens.z) + uFwd * uLens.x);
  vec3 ro = uEye;
  float t = rd.y < -.0005 ? -ro.y / rd.y : 1e5;
  int hit = t < 9e4 ? 1 : 0;
  vec3 n = vec3(0, 1, 0), sn, sl, local = vec3(0);
  for (int i = 0; i < ${SLABS}; i++) {
    if (uSlabB[i].x < .05) continue;
    float s = slab(ro, rd, uSlabA[i], uSlabB[i], sn, sl);
    if (s > 0. && s < t) { t = s; hit = 2; n = sn; local = sl; }
  }
  if (hit == 0) return sky(rd);
  vec3 p = ro + rd * t;

  // The voice: rings of it travel out over the floor, and lift it a little as they pass.
  vec2 from = p.xz - uSource.xy;
  float r = length(from), amp = 0.;
  if (hit == 1) {
    amp = voice(r) * exp(-r * .16);
    float ring = sin(r * 7. - uTime * 9.) * amp;
    float drop = uTouch.z < 4. ? exp(-uTouch.z * 1.1) * exp(-pow((length(p.xz - uTouch.xy) - uTouch.z * 3.2) * 1.4, 2.)) : 0.;
    vec2 out2 = from / max(r, .001), out3 = (p.xz - uTouch.xy) / max(length(p.xz - uTouch.xy), .001);
    n = normalize(vec3(out2.x * ring * .16 + out3.x * drop * .3, 1., out2.y * ring * .16 + out3.y * drop * .3).xyz);
    p.xz += n.xz * .12;
    amp += drop * .8;
  }

  vec2 uv = hit == 1 ? p.xz * .085 + .21 : vec2(local.x, local.y) * .105 + uSlabA[0].x * .1;
  vec4 m = texture(uStone, uv);
  vec4 fine = texture(uStone, uv * 3.7 + .4);
  float vein = clamp(m.r + fine.r * .16, 0., 1.), hair = clamp(m.g * .55 + fine.g * .3, 0., 1.);
  vec3 stone = mix(vec3(.88, .87, .85), vec3(.62, .65, .685), m.b * .7);
  stone = mix(stone, vec3(.27, .30, .34), vein * .7);
  stone = mix(stone, vec3(.52, .47, .40), hair * .34);                 // a little iron in the hairlines
  stone *= .975 + .05 * fine.a;
  if (hit == 1) {                                                       // the floor is laid in great slabs, veins matched across the joint
    vec2 cell = abs(fract(uv + .5) - .5) / .085, gap = fwidth(p.xz) * .7 + .008;
    float joint = max(1. - smoothstep(gap.x * .4, gap.x * 1.4, cell.x), 1. - smoothstep(gap.y * .4, gap.y * 1.4, cell.y));
    stone *= 1. - .3 * joint * exp(-t * .03);
  }

  float facing = max(dot(n, uSun), 0.);
  vec3 sun = sunAt(p) * (hit == 1 ? mix(.4, 1.16, dapple(p.xz + p.y)) : mix(.75, 1.05, dapple(p.xz * 1.3 + p.y)));
  float near = 1.;
  for (int i = 0; i < uBalls; i++) {
    float br = uBall[i].w; if (br < .02 || hit != 1) continue;
    vec2 d = p.xz - uBall[i].xz; float k = dot(d, d) / (br * br);
    near *= 1. - .78 * exp(-k * 3.6) - .16 * exp(-k * .7);             // the soft dark where it touches the floor
  }
  for (int i = 0; i < ${SLABS}; i++) {
    if (uSlabB[i].x < .05 || hit != 1) continue;
    float c = cos(uSlabB[i].y), s = sin(uSlabB[i].y);
    vec2 d = mat2(c, s, -s, c) * (p.xz - uSlabA[i].xy); d = max(abs(d) - uSlabA[i].zw, 0.);
    near *= 1. - .42 * exp(-length(d) * 1.6);
  }
  vec3 light = uSunC * facing * sun * 1.25 + uShade * near * (hit == 1 ? 1. : .8 + .2 * n.y);
  if (hit == 2) {                                                       // standing stones are thin enough for the sun to glow through
    float back = max(-dot(n, uSun), 0.);
    light += uSunC * vec3(1.0, .74, .50) * back * (1.35 - 1.05 * vein - .5 * m.b) * mix(.55, 1.1, dapple(local.xy * 1.6)) * smoothstep(-.62, .5, local.y / 10.);
  }
  vec3 c = stone * light;

  // The marbles' colours, in the veins of the floor: a trace at rest, a flood with the voice.
  if (hit == 1) {
    float way = clamp(vein * 1.25 + hair * .55 + m.b * .18, 0., 1.);
    int who = uSource.w > .5 ? 6 : 0;
    vec3 ink = inkAt(who, from);
    float rest = .5 * exp(-r * .34), run = clamp(amp * 1.6, 0., 1.);
    float much = way * clamp(rest + run, 0., 1.) * uSource.z;
    c = mix(c, ink * (light * .75 + .25 * uSunC + .1) , much * .85);
    c += ink * (much * run * .55 + run * .07 * uSource.z + way * rest * uNight * .5 * uSource.z);
    c += ink * exp(-r * r * .35) * (.05 + .35 * voice(0.)) * uSource.z * (.4 + .6 * uNight);
  }

  // Polish: the sky, the stones and the balls, faintly, more at a shallow angle.
  float glance = pow(1. - max(dot(-rd, n), 0.), 5.);
  float polish = (hit == 1 ? .045 : .03) + (hit == 1 ? .62 : .3) * glance;
  vec3 mirror = reflect(rd, normalize(n + (fine.aaa - .5) * vec3(.03, 0, .03)));
  vec3 seen = sky(mirror);
  if (hit == 1) {
    float best = 1e5;
    for (int i = 0; i < ${SLABS}; i++) {
      if (uSlabB[i].x < .05) continue;
      float s = slab(p + vec3(0, .01, 0), mirror, uSlabA[i], uSlabB[i], sn, sl);
      if (s > 0. && s < best) { best = s; seen = mix(vec3(.7) * (uShade + uSunC * (.3 + .5 * max(dot(sn, uSun), 0.) + .4 * max(-dot(sn, uSun), 0.))), sky(mirror), clamp(s * .035, 0., 1.)); }
    }
    for (int i = 0; i < uBalls; i++) {
      float br = uBall[i].w; if (br < .02) continue;
      vec3 oc = p - uBall[i].xyz; float b = dot(oc, mirror), h = br * br - dot(oc, oc) + b * b;
      if (b > 0. ) continue;
      float inside = smoothstep(-.12, .3, h / (br * br));
      vec3 bn = normalize(oc + mirror * -b);
      vec3 ink = mix(uInk[i * 3 + 1], uInk[i * 3], smoothstep(-.6, .4, bn.x - bn.y * .5)); ink = mix(ink, uInk[i * 3 + 2], smoothstep(.35, 1., bn.x * .8 - bn.y * .3 + .3));
      seen = mix(seen, ink * (uShade * 1.1 + uSunC * .5) * mix(.16, 1., uDim[i]), inside * .9);
      polish += inside * .10;
    }
  }
  c = mix(c, seen, polish * (1. - .35 * vein));
  c += uSunC * sun * pow(max(dot(mirror, uSun), 0.), 90.) * .55;

  // Air: the far floor dissolves into light.
  float far = 1. - exp(-pow(t * .026, 1.7));
  return mix(c, sky(normalize(vec3(rd.x, max(rd.y, .0), rd.z))), far);
}

float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec3 gleam = vec3(0); float frost = 0.;
  // Liquid glass: a panel is a lens lying on the picture. Flat in the middle, it bends hard at its rounded edge.
  for (int i = 0; i < uPanes; i++) {
    vec2 at = px - uPane[i].xy, half2 = uPane[i].zw;
    float s = uPaneR[i].y; if (s < .01) continue;
    float d = box(at, half2, uPaneR[i].x);
    float drop = exp(-max(d + 2., 0.) * .05) * step(0., d);
    frost -= drop * .1 * s * smoothstep(-half2.y, half2.y * 1.4, at.y);
    if (d > 0.) continue;
    float rim = min(30., min(half2.x, half2.y) * .9), e = clamp(1. + d / rim, 0., 1.);
    vec2 k = vec2(1, 0); vec2 g = normalize(vec2(box(at + k.xy, half2, uPaneR[i].x) - box(at - k.xy, half2, uPaneR[i].x), box(at + k.yx, half2, uPaneR[i].x) - box(at - k.yx, half2, uPaneR[i].x)) + 1e-4);
    float bend = 1. - sqrt(max(1. - e * e, 0.));
    px -= g * bend * rim * 1.7 * s + at * .06 * s;
    float edge = smoothstep(2.2, .4, -d);
    float lit = pow(abs(dot(g, normalize(vec2(-.6, -.8)))), 2.2);
    gleam += (edge * (.25 + .75 * lit) * .75 + bend * .16 * lit) * s * mix(vec3(1), uHaze, .3) * mix(1., .5, uNight);
    frost = s;
    break;
  }
  vec3 c = scene(px);
  if (frost > 0.) c = mix(c, mix(vec3(1), uHaze * .45, uNight), mix(.34, .2, uNight) * frost);
  else c *= 1. + frost;
  c = tone(c) + gleam;
  vec2 v = vUv - .5; c *= 1. - dot(v, v) * mix(.16, .5, uNight);
  o = vec4(srgb(c) + (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .012, 1);
}`;
