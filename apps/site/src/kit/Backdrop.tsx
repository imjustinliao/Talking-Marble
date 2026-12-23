// The pour behind a page that scrolls (docs, Palantir). Same liquid as home; the glass on these pages is the browser's own
// (kit.css › plain), so it never trails a scroll. A new colour is poured over the old one from where it was chosen.
import { useEffect, useRef } from 'react';
import { deviceTier } from '../perf';
import { createRead, createStone } from '../stone/stone';
import { toHex, type World } from '../stone/worlds';
import { calm, onTick } from './tick';

document.documentElement.classList.add('plain');

export function Backdrop({ world, lamp }: { world: World; lamp: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), want = useRef(world); want.current = world;
  useEffect(() => {
    const root = document.documentElement.style; root.setProperty('--deep', toHex(world.deep)); root.setProperty('--mid', toHex(world.mid));
    world.inks.forEach((c, i) => root.setProperty(`--ink-${i + 1}`, toHex(c)));
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = toHex(world.mid);
  }, [world]);
  useEffect(() => {
    const stone = createStone(canvas.current!, deviceTier() === 'low' ? 0.34 : 0.5); if (!stone) return;
    let under = want.current, over = under, pour = 1, from = { x: 0, y: 0 }, time = 34, since = 1, seen = '', hand = { x: innerWidth / 2, y: innerHeight / 2 };
    const voice = new Float32Array(32), read = createRead(), press = (e: PointerEvent) => { hand = { x: e.clientX, y: e.clientY }; };
    addEventListener('pointerdown', press);
    const stop = onTick(dt => {
      const still = calm(); since += dt; if (!still) time += dt;
      if (want.current !== over && pour >= 1) { under = over; over = want.current; pour = still ? 1 : 0; from = hand; }
      if (pour < 1) pour = Math.min(1, pour + dt / 1.2);
      // Nothing moving, nothing drawn; otherwise 30 times a second, and every frame while the page itself moves.
      const at = `${scrollY}|${innerWidth}|${innerHeight}|${pour}`; if (at === seen && (still || since < 1 / 32)) return; seen = at; since = 0;
      const r = document.querySelector(lamp)?.getBoundingClientRect(), W = innerWidth, H = innerHeight, reach = (1 - (1 - pour) ** 2.2) * (Math.hypot(Math.max(from.x, W - from.x), Math.max(from.y, H - from.y)) + 220);
      read.start(); for (const el of document.querySelectorAll('.brand, [data-read]')) read.add(el);
      stone.draw({
        time, pan: [0.4, scrollY / 1700, 0.95], a: pour >= 1 ? over : under, b: over, pour: pour >= 1 ? { x: 0, y: 0, reach: 0, rise: 0 } : { ...from, reach, rise: 0 },
        light: r ? [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, 0.5] : [W / 2, -400, 100, 0], voice, read, hand: [-999, -999],
      }, [], true);
    }, true);
    return () => { stop(); removeEventListener('pointerdown', press); };
  }, [lamp]);
  return <canvas ref={canvas} className="stone" aria-hidden="true" />;
}
