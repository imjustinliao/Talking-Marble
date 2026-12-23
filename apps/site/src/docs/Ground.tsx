// The docs are a sheet of pale stone that slides over a photograph. It has a window cut in it: through it you see the
// place of whichever marble you try.
import { useEffect, useRef, useState } from 'react';
import { TalkingMarble, type PaletteName } from 'talking-marble';
import { colorsOf, paletteLabel } from '../palettes';
import { linear } from '../parts/color';
import { pen, strong, tick } from '../parts/draw';
import { plain, smooth, wear } from '../parts/film';
import { Bead, Index } from '../parts/parts';
import { PLACES, type Place, type PlaceName } from '../parts/places';
import { createSky, type Lamp } from '../parts/sky';
import { calm, ease, onTick } from '../parts/tick';
import { useSimulatedLevel, voiceLevel } from '../simulated';

/** The photograph behind the sheet: the columns while the title stands on them, then the marble's own place. */
export function Sky({ lead }: { lead: PaletteName }) {
  const canvas = useRef<HTMLCanvasElement>(null), want = useRef(lead); want.current = lead;
  useEffect(() => {
    const sky = createSky(canvas.current!), root = document.documentElement, top = document.querySelector<HTMLElement>('.docs__top')!, hole = document.querySelector<HTMLElement>('.hole')!; root.classList.toggle('plain', !sky);
    let shown: PlaceName = 'columns', was: PlaceName = 'columns', cross = 1, drawnAt = 0; const lamp: Lamp = { x: 0, y: 0, r: 100, strength: 0.6, a: [1, 1, 1], b: [1, 1, 1] };
    const all = Object.keys(PLACES); let way = 1;
    const stop = onTick((dt, now) => {
      const over = top.getBoundingClientRect().bottom > 0, r = hole.getBoundingClientRect(), near = r.top < innerHeight && r.bottom > 0, still = calm();
      const next: PlaceName = over ? 'columns' : want.current; root.dataset.ink = 'dark'; hole.dataset.ink = (PLACES[shown] as Place).foot ?? PLACES[shown].ink; if (!over) sky?.ready(next);
      // Out of sight it changes at once; through the window it passes behind fluted glass.
      if (next !== shown && cross >= 1 && (!sky || sky.has(next) || over)) { way = all.indexOf(next) >= all.indexOf(shown) ? 1 : -1; was = shown; shown = next; cross = near && !over && !still ? 0 : 1; }
      if (cross < 1) cross = Math.min(1, cross + dt / 1.35);
      wear(over ? 'columns' : shown); if (!over && !near) return;
      if (!sky) { if (document.body.dataset.place !== shown) { document.body.dataset.place = shown; canvas.current!.style.background = plain(shown); } return; }
      if (still && performance.now() - drawnAt < 60) return; drawnAt = performance.now();
      const m = (over ? top : hole).querySelector('[data-talking-marble]')?.getBoundingClientRect(), c = colorsOf(want.current);
      if (m) { lamp.x = m.left + m.width / 2; lamp.y = m.top + m.height / 2; lamp.r = m.width / 2; } lamp.a = linear(c[1]); lamp.b = linear(c[2]); lamp.strength = ease(lamp.strength, 0.55 + (still ? 0 : voiceLevel(now) * 0.75), 10, dt);
      sky.draw(still ? 0 : dt, cross < 1 ? was : shown, shown, cross < 1 ? smooth(cross) : 0, way, lamp, [], [0, 0]);
    }, true);
    return () => { stop(); sky?.stop(); };
  }, []);
  return <canvas ref={canvas} className="sky" aria-hidden="true" />;
}

/** A marble that talks, on its own so only it is drawn again with the voice. */
export function Speaker({ colors }: { colors: readonly string[] }) {
  const level = useSimulatedLevel(true);
  return <TalkingMarble state="speaking" level={level} palette={colors} decorative />;
}
export function Hole({ lead, onPick }: { lead: PaletteName; onPick: (id: PaletteName) => void }) {
  return <div className="hole"><div className="hole__marble"><Speaker colors={colorsOf(lead)} /></div><p className="hole__name" aria-live="polite">{paletteLabel(lead)}</p><Index value={lead} onPick={onPick} /></div>;
}

/** What is on the page, along a line; the point rolls down it as you read. */
export function Contents({ sections }: { sections: readonly (readonly [id: string, name: string])[] }) {
  const canvas = useRef<HTMLCanvasElement>(null), list = useRef<HTMLElement>(null), bead = useRef<HTMLElement>(null), [at, setAt] = useState(0);
  useEffect(() => {
    const heads = sections.map(([id]) => document.getElementById(id)!); let y: number | null = null, drawn = '';
    return onTick(dt => {
      const el = list.current, c = canvas.current; if (!el || !c || !c.offsetWidth) return;
      // How far down the list you have read: between two names when between two headings.
      const line = innerHeight * 0.3, tops = heads.map(h => h.getBoundingClientRect().top), end = innerHeight + scrollY >= root.scrollHeight - 4; let i = 0; while (i < tops.length - 1 && tops[i + 1]! <= line) i++;
      const part = i < tops.length - 1 ? Math.min(1, Math.max(0, (line - tops[i]!) / (tops[i + 1]! - tops[i]!))) : 0, n = end ? tops.length - 1 : i; setAt(n);
      const links = [...el.querySelectorAll<HTMLElement>('a')], mid = (k: number) => links[k]!.offsetTop + links[k]!.offsetHeight / 2, goal = end ? mid(n) : mid(i) + (part ? (mid(i + 1) - mid(i)) * part : 0);
      y = y === null || calm() ? goal : ease(y, goal, 9, dt); const H = el.offsetHeight, key = `${y.toFixed(1)} ${H}`; if (key === drawn) return; drawn = key;
      const g = pen(c, 30, H); g.strokeStyle = getComputedStyle(el).color; g.lineWidth = 1; g.globalAlpha = 0.4; g.beginPath(); g.moveTo(8.5, 0); g.lineTo(8.5, H); g.stroke();
      for (let k = 0; k <= H; k += 8) { const d = k - y; g.globalAlpha = Math.min(1, strong(d, false)); g.beginPath(); g.moveTo(11, k + 0.5); g.lineTo(11 + tick(d, false, 0), k + 0.5); g.stroke(); }
      if (bead.current) bead.current.style.transform = `translateY(${y}px) rotate(${(y / 7) * 57}deg)`;
    });
  }, []);
  return <nav ref={list} className="contents" aria-label="On this page"><canvas ref={canvas} aria-hidden="true" /><i ref={bead}><Bead /></i>
    {sections.map(([id, name], i) => <a key={id} href={`#${id}`} aria-current={i === at ? 'location' : undefined}>{name}</a>)}</nav>;
}
const root = document.documentElement;
