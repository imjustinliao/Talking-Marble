// On Choose the pointer becomes a round piece of glass. It really magnifies: each frame it takes what is under it, the
// liquid and the marble, and shows it larger. Only for a real pointer, and only over something to choose.
import { useEffect, useRef } from 'react';
import { calm, ease, onTick } from '../kit/tick';
import type { Stage } from './stage';
import { CHOOSE, ui } from './scenes';

const ZOOM = 1.32;
export function Lens({ stage }: { stage: Stage | null }) {
  const ref = useRef<HTMLDivElement>(null), glass = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!stage || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const el = ref.current!, pen = glass.current!.getContext('2d')!, hand = { x: 0, y: 0 }, now = { x: 0, y: 0, on: 0 };
    const move = (e: PointerEvent) => { hand.x = e.clientX; hand.y = e.clientY; if (now.on < 0.02) { now.x = hand.x; now.y = hand.y; } };
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.dataset.lens = '';
    const stop = onTick(dt => {
      const { scene, over, moving } = ui.get(), show = scene === CHOOSE && !moving && over ? 1 : 0;
      now.on = calm() ? show : ease(now.on, show, 14, dt); el.style.display = now.on < 0.01 ? 'none' : '';
      if (now.on < 0.01) return;
      now.x = ease(now.x, hand.x, calm() ? 1e6 : 26, dt); now.y = ease(now.y, hand.y, calm() ? 1e6 : 26, dt);
      const size = el.offsetWidth, px = Math.min(2, devicePixelRatio || 1), c = pen.canvas, W = Math.round(size * px); if (c.width !== W) c.width = c.height = W;
      el.style.transform = `translate(${now.x - size / 2}px, ${now.y - size / 2}px) scale(${0.6 + 0.4 * now.on})`; el.style.opacity = String(Math.min(1, now.on * 1.4));
      const look = size / ZOOM, x = now.x - look / 2, y = now.y - look / 2, from = stage.canvas, k = from.width / from.clientWidth;
      pen.drawImage(from, x * k, y * k, look * k, look * k, 0, 0, W, W);
      const marble = over && stage.marble(over); if (!marble || !marble.width) return;
      const r = marble.getBoundingClientRect();
      pen.drawImage(marble, ((r.left - x) / look) * W, ((r.top - y) / look) * W, (r.width / look) * W, (r.height / look) * W);
    }, true);
    return () => { stop(); removeEventListener('pointermove', move); delete document.documentElement.dataset.lens; };
  }, [stage]);
  return <div ref={ref} className="lens" aria-hidden="true" style={{ display: 'none' }}><canvas ref={glass} /><span>Choose</span></div>;
}
