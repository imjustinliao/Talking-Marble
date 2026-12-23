// Draws the page's stone and every piece of glass on it (shaders.ts), in one canvas behind the words. Anything on the page
// marked `data-glass` is drawn where it stands, so what you press is always exactly where it looks to be.
import { BLUR, FIELD, GLASS, GLASS_V, QUAD, SHOW, TYPE } from './shaders';
import type { World } from './worlds';

/** lit, dark, frost, thick (shaders.ts › uKind). */
const KINDS: Record<string, [number, number, number, number]> = {
  button: [0, 0, 2.2, 15], lit: [1, 0, 2, 12], bar: [0, 0, 3.2, 20], well: [0, 1, 3, 12], panel: [0, 0.86, 4.6, 26], lens: [0, 0, 0.4, 34],
};
export interface Piece {
  el: HTMLElement; kind: string; round: number; alpha: number; lit: number;
  ink: { x: number; y: number; spread: number; to: number; glow: number; glowTo: number };
}
export interface Pour { x: number; y: number; reach: number; rise: number }
/** Where there is something to read on the page (`data-read`), and how much of it is there. */
export interface Read { at: Float32Array; much: Float32Array }
export function createRead() {
  const at = new Float32Array(40), much = new Float32Array(10); let n = 0;
  return {
    at, much,
    start() { n = 0; much.fill(0); },
    add(el: Element | null, weight = 1) {
      if (!el || n >= 10 || weight < 0.004) return; const r = el.getBoundingClientRect();
      if (!r.width && el.children.length) { for (const part of el.children) this.add(part, weight); return; } // laid out as if it were not there
      if (!r.width || r.bottom < -200 || r.top > innerHeight + 200) return;
      at.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], n * 4); much[n++] = weight;
    },
  };
}
export interface Scene {
  time: number; pan: [number, number, number]; a: World; b: World; pour: Pour;
  light: [number, number, number, number]; voice: Float32Array; read: Read; hand: [number, number];
}

export function createStone(canvas: HTMLCanvasElement, quality: number) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl: WebGL2RenderingContext = context;
  const build = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p)!.map(s => gl.getShaderInfoLog(s)).join('\n') || 'shader');
    const at = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
  };
  let field, show, glass, blur, type;
  try { field = build(QUAD, FIELD); show = build(QUAD, SHOW); glass = build(GLASS_V, GLASS); blur = build(QUAD, BLUR); type = build(GLASS_V, TYPE); } catch (e) { console.warn(e); return null; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT);

  let w = 0, h = 0, dpr = 1, fw = 0, fh = 0, share = quality;
  const size = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(devicePixelRatio || 1, quality < 0.4 ? 1.5 : 2, 4096 / Math.max(W, H)); // no wider than any graphics card can take
    const k = Math.min(share, 1000 / Math.max(W, H)), a = Math.max(2, Math.round(W * k)), b = Math.max(2, Math.round(H * k));
    if (W === w && H === h && D === dpr && a === fw && b === fh) return false;
    w = W; h = H; dpr = D; fw = a; fh = b;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return true;
  };
  const flat = (x: World) => new Float32Array([...x.deep, ...x.mid, ...x.second, ...x.glow, ...x.vein]);
  const packed = new WeakMap<World, Float32Array>();
  const world = (x: World) => { let f = packed.get(x); if (!f) packed.set(x, f = flat(x)); return f; };

  // Moulds for words: drawn letter by letter where the page has set them, so spacing, wrapping and size are the page's own.
  const moulds = new Map<HTMLElement, { key: string; sharp: WebGLTexture; soft: WebGLTexture; deep: number }>(), OUT = 40;
  const plain = (W: number, H: number) => {
    const x = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return x;
  };
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: false })!;
  function mould(el: HTMLElement, r: DOMRect) {
    const key = `${el.textContent}|${r.width.toFixed(1)}|${r.height.toFixed(1)}|${dpr}|${type0}`, old = moulds.get(el);
    if (old?.key === key) return old;
    const W = Math.round((r.width + OUT * 2) * dpr), H = Math.round((r.height + OUT * 2) * dpr);
    pen.canvas.width = W; pen.canvas.height = H; pen.setTransform(dpr, 0, 0, dpr, OUT * dpr, OUT * dpr); pen.fillStyle = '#f00'; pen.textBaseline = 'alphabetic';
    let deep = 12; const range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      const style = getComputedStyle(node.parentElement!); pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      deep = Math.max(3.2, parseFloat(style.fontSize) * 0.034);
      [...node.data].forEach((ch, i) => {
        if (!ch.trim()) return;
        range.setStart(node!, i); range.setEnd(node!, i + 1); const b = range.getBoundingClientRect(), m = pen.measureText(ch);
        const up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
        pen.fillText(ch, b.left - r.left, b.top - r.top + (b.height - up - down) / 2 + up);
      });
    }
    const sharp = plain(W, H); for (const [k, on] of [[gl.UNPACK_FLIP_Y_WEBGL, true], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true]] as const) gl.pixelStorei(k, on); // premultiplied: a letter's edge is a soft one
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
    for (const k of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(k, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const k = deep > 7 ? 0.5 : dpr, sw = Math.round((r.width + OUT * 2) * k), sh = Math.round((r.height + OUT * 2) * k); // soft things need few pixels
    const half = plain(sw, sh), soft = plain(sw, sh), to = gl.createFramebuffer(), b = blur!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, sw, sh); gl.disable(gl.BLEND); gl.useProgram(b.p); gl.uniform2f(b.u('uWide'), deep * k, deep * 4.6 * k);
    const pass = (from: WebGLTexture, into: WebGLTexture, x: number, y: number, last: number) => {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0); gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform2f(b.u('uWay'), x, y); gl.uniform1f(b.u('uLast'), last); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    pass(sharp, half, 1 / sw, 0, 0); pass(half, soft, 0, 1 / sh, 1);
    gl.deleteFramebuffer(to); gl.deleteTexture(half); if (old) { gl.deleteTexture(old.sharp); gl.deleteTexture(old.soft); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, tex);
    const made = { key, sharp, soft, deep }; moulds.set(el, made);
    return made;
  }
  // Letters are cast again once their typeface has arrived.
  let type0 = 0; void document.fonts?.ready.then(() => { type0++; }); document.fonts?.addEventListener?.('loadingdone', () => { type0++; });

  return {
    /** Draws the stone finer or coarser (0–1), to keep pace on slower machines. */
    set share(v: number) { share = v; },
    get share() { return share; },
    draw(s: Scene, pieces: readonly Piece[], paint: boolean) {
      const fresh = size();
      const words = pieces.filter(p => p.kind === 'type' && p.alpha > 0.004).map(p => { const r = p.el.getBoundingClientRect(); return { p, r, m: r.width > 1 ? mould(p.el, r) : null }; });
      if (paint || fresh) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fw, fh); gl.disable(gl.BLEND); gl.useProgram(field.p);
        gl.uniform2f(field.u('uSize'), w, h); gl.uniform1f(field.u('uTime'), s.time); gl.uniform3fv(field.u('uPan'), s.pan);
        gl.uniform3fv(field.u('uA'), world(s.a)); gl.uniform3fv(field.u('uB'), world(s.b));
        gl.uniform4f(field.u('uPour'), s.pour.x, s.pour.y, s.pour.reach, s.pour.rise);
        gl.uniform4fv(field.u('uLight'), s.light); gl.uniform1fv(field.u('uVoice'), s.voice); gl.uniform4fv(field.u('uWords'), s.read.at); gl.uniform1fv(field.u('uRead'), s.read.much);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND); gl.useProgram(show.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(glass.p);
      gl.uniform2f(glass.u('uSize'), w, h); gl.uniform1f(glass.u('uTime'), s.time); gl.uniform1f(glass.u('uPx'), 1 / dpr);
      gl.uniform1f(glass.u('uOut'), 40); gl.uniform2fv(glass.u('uHand'), s.hand);
      const inks = (s.pour.reach > 0 ? s.b : s.a).inks;
      gl.uniform3fv(glass.u('uInks'), new Float32Array(inks.flat()));
      for (const g of pieces) {
        if (g.alpha < 0.004 || g.kind === 'type') continue;
        const r = g.el.getBoundingClientRect();
        if (r.width < 1 || r.right < -40 || r.left > w + 40 || r.bottom < -40 || r.top > h + 40) continue;
        const [lit, dark, frost, thick] = KINDS[g.kind] ?? KINDS.button!;
        gl.uniform4f(glass.u('uBox'), r.left, r.top, r.width, r.height);
        gl.uniform1f(glass.u('uRound'), Math.min(g.round, r.height / 2, r.width / 2)); gl.uniform1f(glass.u('uAlpha'), g.alpha);
        gl.uniform4f(glass.u('uKind'), Math.max(lit, g.lit), dark, frost, thick);
        gl.uniform4f(glass.u('uInk'), g.ink.x, g.ink.y, g.ink.spread, g.ink.glow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!words.length) return;
      gl.useProgram(type.p); gl.uniform1i(type.u('uField'), 0); gl.uniform1i(type.u('uSharp'), 1); gl.uniform1i(type.u('uSoft'), 2);
      gl.uniform2f(type.u('uSize'), w, h); gl.uniform1f(type.u('uOut'), OUT); gl.uniform1f(type.u('uTime'), s.time); gl.uniform2fv(type.u('uHand'), s.hand);
      for (const { p, r, m } of words) {
        if (!m || r.bottom < -OUT || r.top > h + OUT) continue;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.sharp); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, m.soft); gl.activeTexture(gl.TEXTURE0);
        gl.uniform4f(type.u('uBox'), r.left, r.top, r.width, r.height); gl.uniform1f(type.u('uForm'), p.alpha); gl.uniform1f(type.u('uDeep'), m.deep);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      for (const [el, m] of moulds) if (!el.isConnected) { gl.deleteTexture(m.sharp); gl.deleteTexture(m.soft); moulds.delete(el); }
    },
  };
}
export type Stone = NonNullable<ReturnType<typeof createStone>>;
