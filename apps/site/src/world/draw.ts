// Draws the world: one full-page WebGL2 canvas. The stone is cut once at start-up; a frame is a single pass.
import { BALLS, PANES, SLABS, STONE, VERT, WAVE, WORLD } from './shaders';
import { STONES, type View } from './views';

export interface Ball { x: number; y: number; z: number; r: number; inks: [number[], number[], number[]]; clear: number }
export interface Pane { x: number; y: number; w: number; h: number; r: number; s: number }
export interface Frame { view: View; width: number; height: number; time: number; balls: Ball[]; panes: Pane[]; wave: Float32Array; touch: [number, number, number] }
export interface Camera { eye: number[]; right: number[]; up: number[]; fwd: number[]; focal: number; sx: number; sy: number }

const sub = (a: number[], b: number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
export const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const unit = (a: number[]) => { const l = Math.hypot(a[0]!, a[1]!, a[2]!) || 1; return [a[0]! / l, a[1]! / l, a[2]! / l]; };

export function cameraOf(v: View, width: number, height: number): Camera {
  const fwd = unit(sub(v.at, v.eye)), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  return { eye: v.eye, right, up, fwd, focal: 1 / Math.tan((v.fov * Math.PI) / 360), sx: (v.shift[0] * width) / height, sy: v.shift[1] };
}
/** Where a ball shows on the page: its centre and radius in CSS px, or null when it is behind the camera. */
export function project(c: Camera, p: number[], r: number, width: number, height: number): { x: number; y: number; r: number; d: number } | null {
  const d = sub(p, c.eye), z = dot(d, c.fwd);
  if (z < r * 1.05) return null;
  const h = height / 2;
  return { x: width / 2 + ((dot(d, c.right) / z) * c.focal + c.sx) * h, y: h - ((dot(d, c.up) / z) * c.focal - c.sy) * h, r: (r / Math.sqrt(z * z - r * r)) * c.focal * h, d: z };
}
/** Where on the floor a point of the page lands, or null above the horizon. */
export function floorAt(c: Camera, px: number, py: number, width: number, height: number): [number, number] | null {
  const h = height / 2, qx = (px - width / 2) / h - c.sx, qy = -((py - h) / h - c.sy);
  const d = [0, 1, 2].map(i => c.right[i]! * qx + c.up[i]! * qy + c.fwd[i]! * c.focal);
  if (d[1]! > -0.02) return null;
  const t = -c.eye[1]! / d[1]!;
  return [c.eye[0]! + d[0]! * t, c.eye[2]! + d[2]! * t];
}

export function createWorld(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const compile = (frag: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    return p;
  };
  const check = (p: WebGLProgram) => {
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) return true;
    if (import.meta.env.DEV) console.error(gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map(s => gl.getShaderInfoLog(s)));
    return false;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Both compile side by side in the background where the browser can.
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  const cut = compile(STONE), world = compile(WORLD);
  let ready = false, failed = false;
  const at = new Map<string, WebGLUniformLocation | null>();
  const u = (name: string) => { let l = at.get(name); if (l === undefined) at.set(name, (l = gl.getUniformLocation(world, name))); return l; };

  function start(size: number) {
    if (!check(cut) || !check(world)) { failed = true; return; }
    const stone = gl!.createTexture();
    gl!.bindTexture(gl!.TEXTURE_2D, stone);
    gl!.texStorage2D(gl!.TEXTURE_2D, Math.log2(size) + 1, gl!.RGBA8, size, size);
    const fb = gl!.createFramebuffer();
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fb);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, stone, 0);
    gl!.viewport(0, 0, size, size);
    gl!.useProgram(cut);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.deleteFramebuffer(fb);
    gl!.deleteProgram(cut);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.REPEAT);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.REPEAT);
    const aniso = gl!.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl!.texParameterf(gl!.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl!.useProgram(world);
    gl!.uniform4fv(u('uSlabA'), STONES.slice(0, SLABS).flatMap(s => s.slice(0, 4)));
    gl!.uniform2fv(u('uSlabB'), STONES.slice(0, SLABS).flatMap(s => s.slice(4)));
    ready = true;
  }

  const ball = new Float32Array(BALLS * 4), ink = new Float32Array(BALLS * 9), dim = new Float32Array(BALLS), pane = new Float32Array(PANES * 4), paneR = new Float32Array(PANES * 2);
  return {
    get failed() { return failed || gl.isContextLost(); },
    /** Sets the drawing size in device px. */
    resize(w: number, h: number) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },
    /** Draws a frame; false until the shaders are ready (`size`: the stone's texture side). */
    draw(f: Frame, size: number): boolean {
      if (failed || gl.isContextLost()) return false;
      if (!ready) {
        if (parallel && !(gl.getProgramParameter(cut, parallel.COMPLETION_STATUS_KHR) && gl.getProgramParameter(world, parallel.COMPLETION_STATUS_KHR))) return false;
        start(size);
        if (!ready) return false;
      }
      const { view: v } = f, c = cameraOf(v, f.width, f.height), sun = unit(v.sun);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u('uRes'), f.width, f.height);
      gl.uniform1f(u('uTime'), f.time);
      gl.uniform3fv(u('uEye'), c.eye); gl.uniform3fv(u('uRight'), c.right); gl.uniform3fv(u('uUp'), c.up); gl.uniform3fv(u('uFwd'), c.fwd);
      gl.uniform3f(u('uLens'), c.focal, c.sx, c.sy);
      f.balls.slice(0, BALLS).forEach((b, i) => {
        ball.set([b.x, b.y, b.z, b.r], i * 4);
        ink.set([...b.inks[0], ...b.inks[1], ...b.inks[2]], i * 9);
        dim[i] = b.clear;
      });
      gl.uniform4fv(u('uBall'), ball); gl.uniform3fv(u('uInk'), ink); gl.uniform1fv(u('uDim'), dim);
      gl.uniform1i(u('uBalls'), Math.min(BALLS, f.balls.length));
      gl.uniform3fv(u('uSun'), sun); gl.uniform3fv(u('uSunC'), v.sunC); gl.uniform3fv(u('uSky'), v.sky); gl.uniform3fv(u('uHaze'), v.haze); gl.uniform3fv(u('uShade'), v.shade);
      gl.uniform1f(u('uNight'), v.night);
      gl.uniform1fv(u('uWave'), f.wave);
      const from = v.source > 0.5 ? f.balls[BALLS - 1] : f.balls[0];
      // Between the two voices the veins go quiet, so the colour never jumps from one marble to the other.
      gl.uniform4f(u('uSource'), from?.x ?? 0, from?.z ?? 0, v.veins * Math.min(1, Math.abs(v.source - 0.5) * 4 - 0) , v.source);
      const shown = f.panes.slice(0, PANES);
      shown.forEach((p, i) => { pane.set([p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2], i * 4); paneR.set([Math.min(p.r, p.w / 2, p.h / 2), p.s], i * 2); });
      gl.uniform4fv(u('uPane'), pane); gl.uniform2fv(u('uPaneR'), paneR); gl.uniform1i(u('uPanes'), shown.length);
      gl.uniform3f(u('uTouch'), ...f.touch);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export { WAVE };
