import { useEffect, useRef } from 'react';
import { deviceTier } from '../perf';
import { STONE, VERT } from '../world/shaders';
import { GitHubIcon, XIcon } from './icons';

export const GITHUB = 'https://github.com/imjustinliao/Talking-Marble';
const base = import.meta.env.BASE_URL;

/** The home page's stone, lying flat behind another page: cut once, then still. By night it is dark slate. */
export function Slab({ night = false }: { night?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) { canvas.hidden = true; return; }
    const stone = STONE.replace('vec2 p = vUv * 4.;', 'vec2 p = vUv * uSpan + .7;').replace('in vec2 vUv;', 'uniform vec2 uSpan; uniform float uNight; in vec2 vUv;');
    const lit = `  vec3 day = mix(vec3(.955, .95, .94), vec3(.86, .875, .89), o.b * .7); day = mix(day, vec3(.62, .66, .71), max(o.r * .26, o.g * .18));
  vec3 dark = mix(vec3(.135, .15, .185), vec3(.10, .112, .142), o.b); dark = mix(dark, vec3(.30, .30, .33), max(o.r * .5, o.g * .3));
  o = vec4(mix(day, dark, uNight) + (o.a - .5) * .012 + mix(.0, -.05, (1. - vUv.y) * uNight), 1.);\n}`;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, stone.slice(0, stone.lastIndexOf('}')) + lit]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const draw = () => {
      const k = Math.min(devicePixelRatio || 1, deviceTier() === 'low' ? 1 : 1.5), w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(gl.getUniformLocation(program, 'uSpan'), w / 620, h / 620);
      gl.uniform1f(gl.getUniformLocation(program, 'uNight'), night ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    draw();
    // Phones resize the window as their bars slide away; only a new width cuts the stone again.
    let width = innerWidth;
    const onResize = () => { if (innerWidth !== width) { width = innerWidth; draw(); } };
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  }, [night]);
  return <canvas ref={ref} className="slab" aria-hidden="true" />;
}

/** The top bar: one bead of glass, as on the home page. */
export function Bar({ page }: { page: 'docs' | 'palantir' }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar">
        <div className="bar">
          <a className="brand" href={base}>Talking Marble</a>
          <nav aria-label="Pages">
            <a href={`${base}palantir/`} aria-current={page === 'palantir' ? 'page' : undefined}>Palantir</a>
            <a href={`${base}docs/`} aria-current={page === 'docs' ? 'page' : undefined}>Docs</a>
          </nav>
        </div>
      </header>
    </>
  );
}

export function Foot() {
  return (
    <footer className="footer">
      <p>Free and open source, MIT © Justin Liao</p>
      <nav aria-label="Follow" className="follow">
        <a className="icon-btn" href="https://x.com/imjustinliao" aria-label="X, @imjustinliao"><XIcon /></a>
        <a className="icon-btn" href="https://github.com/imjustinliao" aria-label="GitHub, @imjustinliao"><GitHubIcon /></a>
      </nav>
    </footer>
  );
}
