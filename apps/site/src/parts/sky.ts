// The one canvas behind everything: the photograph of the place, alive (its sea, sand or sky drifts), with the marble's
// light falling on it. Going from one place to another happens through fluted glass, rib after rib, the way a row of
// columns passes. The same glass, small, is the panel things are read on (`data-flute`).
import { PLACES, type Place, type PlaceName } from './places';

const VERT = `#version 300 es
in vec2 p; out vec2 st; void main(){ st = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 st; out vec4 o;
uniform sampler2D uA, uB; uniform vec4 uFitA, uFitB, uFlowA, uFlowB, uShadeA, uShadeB; uniform vec4 uSpanA, uSpanB; // span: from, full, lod, lit
uniform vec2 uRes; uniform float uMix, uWay, uTime, uRibs, uRib, uPx; uniform vec4 uLamp; uniform vec3 uLampA, uLampB; uniform vec4 uPanel[2]; uniform vec2 uPanelIs[2];

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

vec3 shot(sampler2D t, vec4 fit, vec4 flow, vec4 span, vec4 shade, vec2 p, float blur){
  vec2 uv = fit.xy + fit.zw * p; float lod = max(0., span.z + blur); vec3 c;
  float much = flow.z * smoothstep(span.x, span.y, uv.y);
  if (much > .003) {
    // Two copies drift the same way half a turn apart, each unseen as it starts over: it flows for ever.
    vec2 d = (flow.xy + (vec2(noise(uv * 9. + uTime * .05), noise(uv * 9. + 40. - uTime * .04)) - .5) * .012) * much;
    float at = uTime * flow.w + noise(uv * 3.) * .7, f = fract(at), g = fract(at + .5);
    c = mix(textureLod(t, uv - d * (f - .5), lod).rgb, textureLod(t, uv - d * (g - .5), lod).rgb, abs(f * 2. - 1.));
  } else c = textureLod(t, uv, lod).rgb;
  return c * (1. - shade.z) * (1. - shade.x * smoothstep(.34, 0., p.y)) * (1. - shade.y * smoothstep(shade.w, 1., p.y));
}
void main(){
  vec2 px = st * uRes, p = st; float blur = 0., shine = 0., inside = 0., k = uMix;
  float bend = 0.;
  if (uMix > 0. && uMix < 1.) {
    float x = st.x * uRibs, id = floor(x), f = fract(x) * 2. - 1., lag = (uWay > 0. ? id : uRibs - 1. - id) / uRibs;
    k = clamp(uMix * 1.75 - lag * .75, 0., 1.); k = k * k * (3. - 2. * k); bend = sin(3.14159 * k);
    p.x += (f * 1.5 + f * f * f * 1.4) / uRibs * bend; p.x = clamp(p.x, .001, .999); blur = bend * 3.2;
    shine = bend * (.16 * smoothstep(.55, 1., f) - .2 * smoothstep(.5, 1., -f));
  }
  for (int i = 0; i < 2; i++) {
    vec4 b = uPanel[i]; if (uPanelIs[i].x < .003) continue;
    vec2 q = (px - b.xy) / b.zw; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue;
    float f = fract((px.x - b.x) / uRib) * 2. - 1., on = uPanelIs[i].x;
    p.x += (f * 1.2 + f * f * f * 1.3) * uRib / uRes.x * on; blur += 3.4 * on; inside = on;
    shine += on * (.055 * smoothstep(.2, 1., f) - .07 * smoothstep(.35, 1., -f));
  }
  vec3 a = k < 1. ? shot(uA, uFitA, uFlowA, uSpanA, uShadeA, p, blur) : vec3(0), b = k > 0. ? shot(uB, uFitB, uFlowB, uSpanB, uShadeB, p, blur) : vec3(0);
  float sw = smoothstep(.2, .8, k), d = distance(px, uLamp.xy) / uLamp.z;
  vec3 c = mix(a, b, sw);
  // The marble's own light on the place: it colours what is there, and leaves the dark dark.
  float fall = uLamp.w * mix(uSpanA.w, uSpanB.w, sw) / (1. + d * d * .55); vec3 lampc = mix(uLampA, uLampB, smoothstep(-1.2, 1.2, (px.x - uLamp.x) / uLamp.z * .5 + (px.y - uLamp.y) / uLamp.z * .5));
  c += c * lampc * fall + lampc * fall * .035;
  c = mix(c, c * .62, inside * uPanelIs[0].y); c += shine;
  c += (hash(px + fract(uTime)) - .5) / 255.;
  o = vec4(c, 1.);
}`;

interface Held { tex: WebGLTexture; w: number; h: number; real: boolean }
export interface Lamp { x: number; y: number; r: number; strength: number; a: readonly number[]; b: readonly number[] }
export interface Panel { x: number; y: number; w: number; h: number; on: number; dim: number }
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export function createSky(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const at = new Map<string, WebGLUniformLocation | null>(), u = (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(prog, n)); return at.get(n)!; };
  const held = new Map<PlaceName, Held>(), asked = new Set<PlaceName>(); let dpr = 1, time = 40, stopped = false;

  function get(name: PlaceName): Held {
    let h = held.get(name);
    if (!h) {
      const tex = gl!.createTexture()!, c = rgb(PLACES[name].tone); gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 1, 1, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array([...c, 255]));
      held.set(name, (h = { tex, w: 3, h: 2, real: false }));
    }
    if (!asked.has(name)) { asked.add(name); void load(name, h); }
    return h;
  }
  async function load(name: PlaceName, h: Held) {
    const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 1500, img = new Image(); img.src = `/places/${PLACES[name].src}${small ? '-s' : ''}.webp`;
    try { await img.decode(); } catch { asked.delete(name); return; }
    if (stopped) return;
    gl!.bindTexture(gl!.TEXTURE_2D, h.tex); gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, img); gl!.generateMipmap(gl!.TEXTURE_2D);
    for (const [k, v] of [[gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR], [gl!.TEXTURE_WRAP_S, gl!.MIRRORED_REPEAT], [gl!.TEXTURE_WRAP_T, gl!.MIRRORED_REPEAT]] as const) gl!.texParameteri(gl!.TEXTURE_2D, k, v);
    h.w = img.naturalWidth; h.h = img.naturalHeight; h.real = true;
  }
  /** Covers the screen with the photograph, its point of interest held in view; `push` moves in a little, `lean` follows the hand. */
  function fit(name: PlaceName, push: number, lean: readonly number[]) {
    const p: Place = PLACES[name], h = get(name), W = innerWidth, H = innerHeight, [fx, fy, zoom] = W / H < 0.9 ? p.tall : p.wide;
    const scale = Math.max(W / h.w, H / h.h) * zoom * (1.03 + push * 0.05), w = W / (h.w * scale), v = H / (h.h * scale);
    const x = Math.min(1 - w, Math.max(0, fx - w / 2 + lean[0]! * 0.006)), y = Math.min(1 - v, Math.max(0, fy - v / 2 + lean[1]! * 0.006));
    return { p, h, x, y, w, v };
  }
  function frame(s: 'A' | 'B', unit: number, name: PlaceName, push: number, lean: readonly number[]) {
    const { p, h, x, y, w, v } = fit(name, push, lean);
    gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, h.tex); gl!.uniform1i(u(`u${s}`), unit);
    gl!.uniform4f(u(`uFit${s}`), x, y, w, v); const f = p.flow;
    gl!.uniform4f(u(`uFlow${s}`), f?.to[0] ?? 0, f?.to[1] ?? 0, h.real ? f?.much ?? 0 : 0, f?.fast ?? 0);
    gl!.uniform4f(u(`uSpan${s}`), f?.from ?? 0, f?.full ?? 1, Math.log2(Math.max(1, (w * h.w) / canvas.width)), p.lit); gl!.uniform4f(u(`uShade${s}`), p.shade[0], p.shade[1], p.shade[2], p.shade[3] ?? 0.42);
  }
  return {
    /** Fetches a place before it is needed. */
    ready: (name: PlaceName) => void get(name),
    /** Where a point of a photograph (0–1) stands on the screen. */
    spot(name: PlaceName, u: number, t: number, hand: readonly number[]) { const f = fit(name, 0, hand); return { x: ((u - f.x) / f.w) * innerWidth, y: ((t - f.y) / f.v) * innerHeight }; },
    has: (name: PlaceName) => held.get(name)?.real ?? false,
    draw(dt: number, a: PlaceName, b: PlaceName, mix: number, way: number, lamp: Lamp, panels: Panel[], hand: readonly number[], share = 1) {
      dpr = Math.min(devicePixelRatio || 1, 2, 2560 / innerWidth) * share; const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      time += dt; gl.viewport(0, 0, w, h);
      frame('A', 0, a, mix, hand); frame('B', 1, mix > 0 ? b : a, 1 - mix, hand);
      gl.uniform2f(u('uRes'), innerWidth, innerHeight); gl.uniform1f(u('uMix'), mix); gl.uniform1f(u('uWay'), way); gl.uniform1f(u('uTime'), time);
      gl.uniform1f(u('uRibs'), Math.max(9, Math.round(innerWidth / 58))); gl.uniform1f(u('uRib'), 14);
      gl.uniform4f(u('uLamp'), lamp.x, lamp.y, Math.max(40, lamp.r), lamp.strength); gl.uniform3f(u('uLampA'), lamp.a[0]!, lamp.a[1]!, lamp.a[2]!); gl.uniform3f(u('uLampB'), lamp.b[0]!, lamp.b[1]!, lamp.b[2]!);
      const box = new Float32Array(8), is = new Float32Array(4); panels.slice(0, 2).forEach((q, i) => { box.set([q.x, q.y, q.w, q.h], i * 4); is.set([q.on, q.dim], i * 2); });
      gl.uniform4fv(u('uPanel'), box); gl.uniform2fv(u('uPanelIs'), is);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    stop() { stopped = true; held.forEach(h => gl.deleteTexture(h.tex)); },
  };
}
export type Sky = NonNullable<ReturnType<typeof createSky>>;
