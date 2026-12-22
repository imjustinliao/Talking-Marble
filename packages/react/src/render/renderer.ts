import { fragmentSource, vertexSource } from '../generated/core';
import type { Linear } from '../colors';

/** A uniform value: a number is a `float`, three numbers a `vec3`. */
export type UniformValue = number | readonly [number, number, number];
/**
 * One frame's uniforms by GLSL name (packages/core/spec.md › Uniforms), e.g. `{ uTime: 1.2, uTint: [1, 1, 1] }`.
 * Adding a uniform to the shader needs no change here: pass it in the map.
 */
export type Uniforms = Readonly<Record<string, UniformValue>>;

export interface Renderer {
  /** Sets the drawing buffer size in device pixels. */
  resize(width: number, height: number): void;
  /** The context's largest drawable side in pixels. */
  readonly maxSide: number;
  /** True once the context is lost (even if no lost event arrived). */
  lost(): boolean;
  /**
   * Draws one frame in `colors` (ground and three pigments, linear light; `key` names them, so the same ones are not
   * sent twice) into the bottom-left `width` × `height` pixels. `fragment` is an edition's shader; the default is the
   * marble. False while an edition's shader is still compiling, or cannot.
   */
  draw(uniforms: Uniforms, colors: readonly Linear[], key: string, width: number, height: number, fragment?: string): boolean;
}

/** One compiled shader, its uniform locations and the values it holds. */
interface Program { handle: WebGLProgram; ready: boolean; failed: boolean; colorsKey: string; set(name: string, value: UniformValue): void }

/** A WebGL2 renderer for one canvas, or null when WebGL2 or the shader is unavailable. Framework-free. */
export function createRenderer(canvas: HTMLCanvasElement | OffscreenCanvas): Renderer | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
  }) as WebGL2RenderingContext | null;
  if (!gl) return null;

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // An edition's shader compiles in the background where the browser can, so the page never waits for it.
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  const attach = (program: WebGLProgram, type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader); // freed with the program
  };
  function build(source: string): Program | null {
    const handle = gl!.createProgram();
    if (!handle) return null;
    attach(handle, gl!.VERTEX_SHADER, vertexSource);
    attach(handle, gl!.FRAGMENT_SHADER, source);
    gl!.bindAttribLocation(handle, 0, 'aPos');
    gl!.linkProgram(handle);
    // Locations looked up on first use; null (not in the shader) is cached too and setting it is a no-op.
    const locations = new Map<string, WebGLUniformLocation | null>();
    const location = (name: string) => {
      let found = locations.get(name);
      if (found === undefined) locations.set(name, (found = gl!.getUniformLocation(handle, name)));
      return found;
    };
    // The program keeps its uniforms between draws, so a float equal to the last one sent is not sent again
    // (the constants, and everything while a marble rests).
    const sent = new Map<string, number>();
    return {
      handle, ready: false, failed: false, colorsKey: '',
      set(name, value) {
        if (typeof value === 'number') {
          if (sent.get(name) === value) return;
          sent.set(name, value);
          gl!.uniform1f(location(name), value);
        } else gl!.uniform3f(location(name), value[0], value[1], value[2]);
      },
    };
  }
  /** True once `program` can draw; `wait` blocks until it is known. */
  function settle(program: Program, wait: boolean): boolean {
    if (program.ready || program.failed) return program.ready;
    if (!wait && parallel && !gl!.getProgramParameter(program.handle, parallel.COMPLETION_STATUS_KHR)) return false;
    if (gl!.getProgramParameter(program.handle, gl!.LINK_STATUS)) program.ready = true;
    else if (!gl!.isContextLost()) { program.failed = true; gl!.deleteProgram(program.handle); }
    return program.ready;
  }

  const marble = build(fragmentSource);
  if (!marble || !settle(marble, true)) return null;
  const editions = new Map<string, Program | null>();
  let current: Program | null = null;

  const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | null;
  const maxSide = Math.min(dims?.[0] ?? 4096, dims?.[1] ?? 4096, (gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number) || 4096);
  return {
    maxSide,
    lost: () => gl.isContextLost(),
    resize(width, height) {
      const w = Math.max(1, Math.round(width));
      const h = Math.max(1, Math.round(height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    },
    draw(uniforms, colors, key, width, height, fragment) {
      let program: Program | null | undefined = marble;
      if (fragment !== undefined) {
        program = editions.get(fragment);
        if (program === undefined) {
          if (!editions.size) bindNoise(gl);
          editions.set(fragment, (program = build(fragment)));
        }
        if (!program || !settle(program, false)) return false;
      }
      if (program !== current) { gl.useProgram(program.handle); current = program; }
      if (key !== program.colorsKey) {
        COLORS.forEach((name, i) => { const c = colors[i]; if (c) program!.set(name, c); });
        program.colorsKey = key;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const name in uniforms) program.set(name, uniforms[name]!);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
  };
}

const COLORS = ['uBase', 'uColor1', 'uColor2', 'uColor3'] as const;

/** `uNoise` for editions, on texture unit 0: 32³ random RGBA, repeating, the same on every device (a fixed seed). */
function bindNoise(gl: WebGL2RenderingContext): void {
  const size = 32;
  const data = new Uint8Array(size ** 3 * 4);
  let s = 1234567;
  for (let i = 0; i < data.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; data[i] = s & 255; }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}
