#version 300 es
// The Palantir, Talking Marble's special edition. MIT, (c) Justin Liao.
// A seeing-stone: a globe of black crystal with a fire in its heart and an Eye that opens in the fire.
// Everything inside is three-dimensional:
// - Glass: the view ray refracts at the surface, so the inside is seen through a real lens.
// - Fire: a volume marched front to back through the globe, flames and smoke hiding what is behind them.
// - Eye: three curved shells that turn with the gaze, so its flames shift against each other as it looks about.
// - Aura: once it burns hard, wisps of its light slip through the glass and wind round it.
// - Room: a colonnade at dusk, mirrored on the polished crystal: faint straight on, bright toward the edge (Fresnel).
// Noise comes from one small 3D texture (four values a read), which keeps the march cheap on phones.
// Uniforms are defined in core/spec.md > Palantir. Colors arrive in linear light.
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;

uniform sampler3D uNoise;   // 32^3 random RGBA, repeating
uniform float uSteps;       // samples through the globe, up to 48
uniform float uTime;        // the fire's clock
uniform float uTurn;        // radians the fire has turned about the upright axis
uniform float uStream;      // the Eye's flames: how far they have streamed out (or in)
uniform float uLevel;       // 0..1, smoothed voice level
uniform float uFrame;       // the box's half width, in globe radii: room for the aura
uniform float uHaze;        // pale cloud drifting in the crystal
uniform float uHeart;       // the ember in the middle
uniform float uFire;        // how much of the globe burns
uniform float uHeat;        // how hot it burns: dull red to white gold
uniform float uSwirl;       // how tightly the fire winds round the heart
uniform float uEye;         // the Eye: 0 shut, 1 open
uniform float uPupil;       // the slit's width, 1 at rest
uniform float uRagged;      // how torn the slit's edge is
uniform float uBolt;        // lightning
uniform float uAura;        // light outside the glass
uniform float uGlass;       // the room's reflections, 1 at rest
uniform float uBrightness;  // the fire's light, 1 at rest
uniform float uFine;        // fine detail, 1; lower at small sizes
uniform vec3 uGaze;         // where the Eye looks: x right, y up
uniform vec3 uBase;         // the crystal, linear
uniform vec3 uColor1;       // embers, flame, white heat, linear
uniform vec3 uColor2;
uniform vec3 uColor3;

vec4 noise4(vec3 p) {
  vec3 i = floor(p), f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + .5) / 32.0, 0.0);
}
// Black, through embers and flame, to white heat.
vec3 burn(float t) {
  vec3 c = uColor1 * smoothstep(.02, .5, t) * .8;
  c = mix(c, uColor2 * 1.35, smoothstep(.34, .86, t));
  return mix(c, uColor3 * 2.6, smoothstep(.84, 1.5, t));
}
// The flames at a point in the globe: heat (x), how much they hide (y) and the crystal's pale veins (z).
vec3 fire(vec3 p) {
  float r = length(p);
  float a = uTurn + uSwirl * (1.05 - r) * 2.6;
  float c = cos(a), s = sin(a);
  p.xz = mat2(c, -s, s, c) * p.xz;
  float b = uSwirl * (.9 - r) * 1.1;                       // the winding leans, so it never looks like a spinning top
  c = cos(b); s = sin(b);
  p.xy = mat2(c, -s, s, c) * p.xy;
  vec3 q = p * 1.75 + vec3(3.1, -uTime * .42, 1.7);
  vec4 w = noise4(q);
  q += (w.xyz - .5) * 1.85;
  vec4 n = noise4(q * 1.7 + vec3(0, -uTime * .5, 0));
  vec4 m = noise4(q * 2.9 - vec3(0, uTime * .8, 0));        // no finer: past the march's steps it would shimmer
  float tongue = 1.0 - abs(2.0 * n.x - 1.0);               // ridges: tongues of flame
  tongue *= tongue * tongue;
  float lick = 1.0 - abs(2.0 * m.x - 1.0);                 // finer ones licking along them
  float body = n.y * .55 + w.w * .45;
  float d = tongue * .56 + body * .46 + (lick * lick - .33) * .19 * uFine;
  float shell = 1.0 - smoothstep(.72, .98, r);             // it never touches the glass
  float need = 1.0 - .52 * uFire;                          // more fire: more of the noise burns
  float lit = smoothstep(need, need + .6, d + .14 * (1.0 - r)) * shell;
  return vec3(lit * (.7 + .9 * uHeat) * (1.35 - .8 * r), (body * .8 + lit * .8) * shell * (.4 + uFire), tongue * (.35 + .65 * body) * shell);
}
// Signed distance to a pointed slit of half height h and half width w.
float slit(vec2 p, float h, float w) {
  float r = (h * h + w * w) / (2.0 * w), d = r - w;
  p = abs(p);
  return (p.y - h) * d > p.x * h ? length(p - vec2(0, h)) : length(p + vec2(d, 0)) - r;
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
float grainAt(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

// The hall it stands in, as polished glass mirrors it: dusk between the columns on the left, in true perspective, a far
// glimmer of the same on the right, and dark stone.
vec3 hall(vec3 d) {
  float left = step(d.x, 0.0), away = max(abs(d.x), .001);
  float along = d.z / away, up = d.y / away;                          // where the ray meets the wall of columns
  float beat = along * 1.25 + .1, blur = min(fwidth(beat), .5) + .07;
  float open = smoothstep(.24 - blur, .24 + blur, abs(fract(beat) - .5)); // the gaps; each column is wider than its gap is
  open *= smoothstep(-.30, .02, up) * smoothstep(1.42, .95, up);      // from the step to the beam above
  open *= smoothstep(1.75, .5, abs(along + .25)) * smoothstep(.1, .5, away);
  vec3 dusk = mix(vec3(1.0, .66, .46), vec3(.66, .80, 1.0), smoothstep(-.1, .8, up));
  vec3 dark = mix(vec3(.040, .032, .034), vec3(.110, .135, .185), smoothstep(-.5, .8, d.y)); // the rim that lifts it off a black page
  return dark + dusk * open * mix(.35, 2.9, left);
}

void main() {
  vec2 uv = vUv * uFrame;
  float radius = length(uv);
  float px = fwidth(uv.x);
  float grain = grainAt(gl_FragCoord.xy);
  float voice = uLevel;
  float coverage = 1.0 - smoothstep(1.0 - px * 1.5, 1.0, radius);

  // Outside the glass: a glow, and wisps winding away from it.
  vec4 aura = vec4(0);
  vec3 edgeLight = vec3(0);
  if (uAura > .004 && radius > .9) {
    float off = max(radius - 1.0, 0.0);
    float a = off * 3.2 + uTurn * .8;
    vec2 way = mat2(cos(a), -sin(a), sin(a), cos(a)) * (uv / radius);
    vec4 w = noise4(vec3(way * 1.9, off * 2.2 - uStream * .5));
    vec4 v = noise4(vec3(way * 5.2 + w.xy * 1.6, off * 5.0 - uStream * 1.1));
    float wisp = smoothstep(.45, 1.0, w.z * .55 + (1.0 - abs(2.0 * v.x - 1.0)) * .55);
    float strength = uAura * (1.0 + .9 * voice);
    float glow = strength * (exp(-off * 16.0) * .10 + exp(-off * 5.0) * .09 + wisp * w.y * exp(-off * 6.5) * 1.15);
    glow *= 1.0 - smoothstep(1.02, max(uFrame, 1.03), radius);  // gone before the box ends
    vec3 fireLight = burn(glow * 1.1 + .12) * glow * 2.4;
    edgeLight = fireLight * smoothstep(.95, 1.0, radius);
    aura.rgb = srgb(aces(fireLight));
    aura.a = max(aura.r, max(aura.g, aura.b));
  }
  if (coverage <= 0.0) { outColor = aura; return; }
  if (radius > 1.0) uv /= radius;
  vec3 n = normalize(vec3(uv, sqrt(max(0.0, 1.0 - dot(uv, uv)))));
  vec3 view = vec3(0, 0, -1);

  // Inside: the ray bends into the crystal.
  vec3 dir = refract(view, n, 1.0 / 1.45);
  float far = -2.0 * dot(n, dir);
  vec3 light = vec3(0);
  float through = 1.0;

  // The Eye's own frame.
  vec3 ez = normalize(vec3(uGaze.xy, 1.0));
  vec3 ex = normalize(cross(vec3(0, 1, 0), ez));
  vec3 ey = cross(ez, ex);
  float open = smoothstep(0.0, 1.0, uEye);
  float eyeAt = far * 2.0;                                  // where along the ray the Eye's surface is
  vec4 eye = vec4(0);                                       // its light, and how much it hides
  float torn = 0.0;
  float slitAt = 1.0;                                       // distance to the slit, on the deepest shell
  if (uEye > .004) {
    float h = mix(.16, .47, open), w = mix(.006, .125, open * open) * uPupil * (1.0 - .3 * voice);
    float size = mix(.12, .56, open) * (1.0 + .16 * voice);
    for (int k = 0; k < 3; k++) {
      float lift = float(k) * .085;                         // deeper shell first, then the ones in front of it
      vec3 centre = -ez * .42;                              // its front stands well off the middle, so a glance swings it
      float R = .86 + lift;
      vec3 o = n - centre;
      float B = dot(o, dir), C = dot(o, o) - R * R, D = B * B - C;
      if (D <= 0.0) continue;
      float t = -B - sqrt(D);
      if (t < 0.0) t = 0.0;
      vec3 at = n + dir * t;
      vec2 e = vec2(dot(at, ex), dot(at, ey));
      float sd = slit(e, h, w);
      if (k == 0) {                                         // torn, like a hole burnt through: its edge licks and shifts
        torn = (noise4(vec3(e * 4.0, uStream * .45)).x - .5) * .055 + (noise4(vec3(e * vec2(9.0, 15.0), uStream * .8 + 4.0)).y - .5) * .045 * uFine;
        torn *= uRagged * min(1.0, w * 6.0);                // a narrow slit tears less, so it never breaks apart
      }
      sd += torn;
      vec2 round = normalize(e * vec2(1.0, .62) + 1e-4);
      if (k == 0) slitAt = sd;
      float seed = float(k) * 7.3;
      vec4 broad = noise4(vec3(round * 2.6 + seed, sd * 2.4 - uStream * .8));
      vec4 fine = noise4(vec3(round * 8.5 + broad.xy * 1.2 + seed, sd * 4.2 - uStream * 1.7));
      vec4 hair = noise4(vec3(round * 21.0 + broad.zw * 2.4, sd * 5.5 - uStream * 2.3 + seed));
      float streak = broad.x * .42 + fine.x * .5 + (hair.x - .5) * .5 * uFine;
      float reach = size * (.62 + .85 * broad.y);
      float fall = 1.0 - smoothstep(0.0, reach, sd);
      float rim = exp(-max(sd, 0.0) * mix(40.0, 15.0, open));
      float heat = fall * (.12 + streak * 1.2) + rim * .7 + fall * voice * .3;
      heat *= k == 0 ? 1.0 : smoothstep(.42, .78, streak) * (k == 1 ? .95 : .7);
      // Lightning: thin wires where the noise crosses its middle, out toward the glass.
      float wire = 1.0 - abs(2.0 * noise4(vec3(round * 3.4 + (fine.yz - .5) * .7 + seed, sd * 2.0 - uStream * .5)).z - 1.0);
      wire = pow(wire, 26.0) * smoothstep(size * .3, size * .7, sd) * (1.0 - smoothstep(.55, .82, length(e)));
      heat += wire * uBolt * (.8 + .8 * voice) * step(.5, float(k));
      float black = k == 0 ? 1.0 - smoothstep(-.030 - px, .016 + px, sd) : 0.0; // its edge smoulders, not cut
      if (k > 0) heat *= smoothstep(0.0, .07, min(sd, slitAt));        // nothing burns in front of the slit
      vec3 glow = burn(heat * (.8 + .32 * uHeat)) * (1.0 - black);
      float hide = max(black, clamp(heat * 1.5, 0.0, 1.0)) * smoothstep(0.0, .25, uEye);
      eye.rgb = mix(eye.rgb, glow * smoothstep(0.0, .3, uEye), hide);
      eye.a = max(eye.a, hide);
      eyeAt = min(eyeAt, t);
    }
  }

  // The fire, front to back; the Eye is met on the way. Nothing burns before the slit: it is a window into nothing.
  float clear = mix(1.0, .5, open) * (1.0 - .92 * open * smoothstep(.05, -.02, slitAt));
  float stride = far / uSteps;
  // The four pixels of each 2 x 2 block start a quarter step apart and are averaged below: four times the samples
  // for the price of one, and no grain.
  vec2 quad = mod(floor(gl_FragCoord.xy), 2.0);
  float t = stride * fract(grainAt(floor(gl_FragCoord.xy * .5)) + dot(quad, vec2(.5, .25)));
  vec3 flames = vec3(0);
  bool met = false;
  float busy = uFire + uHeart + uHaze;
  if (busy > .004) {
    int steps = int(uSteps);
    vec3 last = vec3(-1);
    for (int i = 0; i < 48; i++) {
      if (i >= steps || through < .02) break;
      if (!met && t > eyeAt) { light += through * eye.rgb; through *= 1.0 - eye.a; met = true; }
      vec3 p = n + dir * t;
      float r2 = dot(p, p);
      vec3 here = fire(p), f = last.x < 0.0 ? here : (here + last) * .5;   // each step is the flame between two samples, not one point of it
      last = here;
      float ember = uHeart * (exp(-r2 * 19.0) * 1.1 + exp(-r2 * 4.2) * .24) * (.03 + f.y * f.y * 3.4);
      vec3 glow = burn(f.x * (1.0 + .4 * voice)) * f.x * 3.4 + mix(uColor1, uColor2, clamp(ember * 1.4, 0.0, 1.0)) * ember * 4.2;
      float cloud = (pow(max(f.z - .16, 0.0), 2.0) * 13.0 + f.z * uHaze * .5) * (1.0 - .6 * uFire);         // the haze: pale cloud, catching the room's light
      glow += mix(vec3(.20, .24, .33), uColor2 * .5, uHeart * .45) * cloud * uHaze * .34;
      if (t < eyeAt) glow *= clear;
      flames += through * glow * stride;
      through *= exp(-f.y * stride * mix(3.6, 1.6, open));
      t += stride;
    }
  }
  if (!met) { light += through * eye.rgb; through *= 1.0 - eye.a; }
  float inner = step(radius, 1.0 - 4.0 * px);               // not at the rim, where a neighbour may be outside
  flames += (.5 - quad.x) * dFdx(flames) * inner;
  flames += (.5 - quad.y) * dFdy(flames) * inner;
  light += max(flames, 0.0);
  light *= uBrightness * (1.0 + .45 * voice);

  // The crystal: black, with the fire's light caught in its rim and its far wall.
  float facing = max(n.z, 0.0);
  float fresnel = .04 + .96 * pow(1.0 - facing, 5.0);
  float warmth = clamp(uHeart * .35 + uFire * .55 + uEye * .5, 0.0, 1.4) * uBrightness * (1.0 + .6 * voice);
  vec3 color = uBase * (.35 + .65 * facing) + light * (1.0 - fresnel);
  float wall = pow(1.0 - facing, 2.4) * (1.0 - fresnel);
  color += uColor1 * wall * warmth * .3;
  color += uColor2 * warmth * .22 * pow(max(dot(n, normalize(vec3(.5, -.75, .32))), 0.0), 12.0) * (1.0 - facing * .4);

  color += edgeLight * .45;                                 // the wisps outside light the glass they leave

  // The room, mirrored: faint where you look straight in, bright toward the edge, as glass does.
  color += hall(reflect(view, n)) * fresnel * uGlass * (1.0 - .35 * uFire);
  vec3 film = aces(color);
  film = max(mix(vec3(dot(film, vec3(.2126, .7152, .0722))), film, 1.14), 0.0);  // richer reds, deeper blacks
  film *= mix(film, vec3(1), .72) ;
  vec3 display = srgb(film) + (grain - .5) / 255.0;
  outColor = vec4(display * coverage, coverage) + aura * (1.0 - coverage);
}
