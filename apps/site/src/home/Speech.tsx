// What the page is about, in one line: it leaves the statue's lips, and reaches the marble. When the marble speaks, the
// line is its voice; at rest it is as straight as a ruler.
import { useEffect, useRef } from 'react';
import { calm, ease, onTick } from '../parts/tick';
import { voiceLevel } from '../simulated';
import { pen, strong, tick } from '../parts/draw';
import { ui } from './stage';

export function Speech({ lips }: { lips: () => { x: number; y: number } | null }) {
  const canvas = useRef<HTMLCanvasElement>(null), from = useRef(lips); from.current = lips;
  useEffect(() => {
    let drawn = calm() ? 1 : 0, loud = 0, phase = 0;
    return onTick((dt, t) => {
      const c = canvas.current, scene = c?.closest<HTMLElement>('.scene'), slot = scene?.querySelector('[data-slot]'); if (!c || !scene || !slot || scene.style.visibility !== 'visible') return;
      const a = from.current(); if (!a) return; const still = calm(), says = ui.get().hero, w = innerWidth, h = innerHeight, g = pen(c, w, h);
      drawn = still ? 1 : Math.min(1, drawn + dt / 2.2); const k = 1 - (1 - drawn) ** 3; loud = ease(loud, still || says === 'thinking' ? 0 : voiceLevel(t) * (says === 'speaking' ? 1 : 0.35), 9, dt); phase += dt * (says === 'speaking' ? -9 : 7);
      const r = slot.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = (r.width / 2) * 1.22, ang = Math.atan2(a.y - y, a.x - x), ex = x + Math.cos(ang) * R, ey = y + Math.sin(ang) * R, far = Math.hypot(ex - a.x, ey - a.y);
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 1;
      // The line, from the lips.
      const nx = -(ey - a.y) / far, ny = (ex - a.x) / far, n = Math.max(24, Math.round(far / 2)), amp = Math.min(38, far * 0.16) * loud; g.globalAlpha = 0.9; g.beginPath();
      for (let i = 0; i <= n * Math.min(1, k * 1.8); i++) { const p = i / n, swell = Math.sin(Math.PI * p) ** 1.4, o = amp * swell * (Math.sin(p * far * 0.07 + phase) * 0.62 + Math.sin(p * far * 0.163 + phase * 1.7) * 0.38), px = a.x + (ex - a.x) * p + nx * o, py = a.y + (ey - a.y) * p + ny * o; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke(); g.beginPath(); g.arc(a.x, a.y, 2.5, 0, 7); g.fill();
      // The circle it reaches: the same dial the marbles are set with.
      const round = Math.max(0, k * 1.8 - 0.8); if (round <= 0) return; g.globalAlpha = 0.42; for (const way of [1, -1]) { g.beginPath(); g.arc(x, y, R, ang, ang + way * Math.PI * round, way < 0); g.stroke(); }
      const marks = 112; for (let i = 0; i < marks; i++) { let off = (i / marks) * 360; if (off > 180) off -= 360; if (Math.abs(off) / 180 > round) continue; const d = (off / 180) * Math.PI * R, q = ang + (off * Math.PI) / 180, len = tick(d, i % 16 === 0, loud); g.globalAlpha = Math.min(1, strong(d, i % 16 === 0)) * 0.8; g.beginPath(); g.moveTo(x + Math.cos(q) * (R + 3), y + Math.sin(q) * (R + 3)); g.lineTo(x + Math.cos(q) * (R + 3 + len), y + Math.sin(q) * (R + 3 + len)); g.stroke(); }
    });
  }, []);
  return <canvas ref={canvas} className="speech" data-in="0" aria-hidden="true" />;
}
