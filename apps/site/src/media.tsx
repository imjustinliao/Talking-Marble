// Renders the orb in fixed layouts for scripts/render-media.mjs. Dev-only (site/media.html), never built.
// Query: mode=orb|tile|grid|hero|palantir, size (px, orb and tile), bg (tile), scale (tile: orb diameter / tile size), palette;
// grid: set=states|emotions|palettes (the README's pictures); hero: one marble with its state's name under it.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TalkingMarble, emotions, palettes, states, type PaletteName } from 'talking-marble';
import { PalantirMarble } from 'talking-marble/palantir';
import './parts/parts.css';
import { plain } from './parts/film';
import type { PlaceName } from './parts/places';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'orb';
const size = Number(q.get('size') ?? 512);
const bg = q.get('bg') ?? '#000000';
const scale = Number(q.get('scale') ?? 0.72);

interface Orb { state: string; level: number; palette: PaletteName; caption?: string }
declare global {
  interface Window {
    media?: { set(next: Partial<Orb>): void };
  }
}

function Media() {
  const [{ state, level, palette, caption }, setOrb] = useState<Orb>({ state: 'idle', level: 0, palette: (q.get('palette') ?? 'pearl') as PaletteName });
  useEffect(() => {
    window.media = { set: next => setOrb(o => ({ ...o, ...next })) };
  }, []);
  const orb = (px: number) => <TalkingMarble state={state} level={level} palette={palette} size={px} decorative />;

  if (mode === 'tile') {
    return (
      <div id="frame" style={{ width: size, height: size, background: bg, display: 'grid', placeItems: 'center' }}>
        {orb(Math.round(size * scale))}
      </div>
    );
  }
  if (mode === 'grid') {
    // The README's pictures: every state, every emotion (on speaking, with a voice) or every palette, named under each.
    const set = q.get('set') ?? 'states';
    const items: { name: string; state: string; emotion?: string; palette: PaletteName }[] =
      set === 'emotions' ? Object.keys(emotions).map(e => ({ name: e, state: 'speaking', emotion: e, palette: 'pearl' }))
        : set === 'palettes' ? (Object.keys(palettes) as PaletteName[]).map(p => ({ name: p, state: 'idle', palette: p }))
          : Object.keys(states).map(s => ({ name: s, state: s, palette: 'pearl' }));
    return (
      <div id="frame" className="grid" data-set={set} style={set === 'palettes' ? undefined : { background: plain('columns') }}>
        {items.map(it => (
          <figure key={it.name} className="grid__cell" style={set === 'palettes' ? { background: plain(it.palette as PlaceName) } : undefined}>
            <TalkingMarble size={size} state={it.state} emotion={it.emotion} level={it.emotion ? 0.45 : level} palette={it.palette} decorative />
            <figcaption>{it.name}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  if (mode === 'hero') {
    // The README's clip: one marble on the stage, its state's name under it.
    return (
      <div id="frame" className="hero" style={{ background: plain('pearl') }}>
        <TalkingMarble size={size} state={state} level={level} palette={palette} decorative />
        <p className="hero__caption">{caption ?? state}</p>
      </div>
    );
  }
  if (mode === 'palantir') {
    // The special edition's card (F-119): the same layout, the stone with its Eye open.
    return (
      <div id="frame" className="card" style={{ background: plain('palantir') }}>
        <div className="card__text">
          <p className="card__title">Palantir</p>
          <p className="card__line">A seeing-stone for your voice agent.</p>
        </div>
        <div className="card__stone"><PalantirMarble size={440} state={state} level={level} decorative /></div>
      </div>
    );
  }
  return <div id="frame" style={{ width: size, height: size }}>{orb(size)}</div>;
}

const style = document.createElement('style');
style.textContent = `
  /* Icons and tiles: nothing behind the marble. The rest stands in the site's own places. */
  html, body { margin: 0; background: ${mode === 'tile' ? bg : 'transparent'} !important; }
  #frame { position: relative; color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(var(--cols), auto); justify-content: center; gap: 36px 28px; padding: 60px 64px 52px; width: max-content; }
  .grid[data-set="states"] { --cols: 7; } .grid[data-set="emotions"] { --cols: 4; } .grid[data-set="palettes"] { --cols: 3; gap: 0; padding: 0; }
  .grid__cell { margin: 0; display: grid; justify-items: center; gap: 22px; } .grid[data-set="palettes"] .grid__cell { width: 400px; padding: 60px 0 32px; }
  .grid__cell figcaption { font: 400 24px/1 var(--display); } .grid[data-set="palettes"] figcaption { font-size: 40px; } .grid__cell:nth-child(5) figcaption { color: ${q.get('set') === 'palettes' ? '#11222b' : '#fff'}; }
  .hero { width: 800px; height: 450px; display: grid; place-items: center; align-content: center; gap: 26px; }
  .hero__caption { margin: 0; font: 400 40px/1 var(--display); }
  .hero__caption::first-letter, .grid__cell figcaption::first-letter { text-transform: uppercase; }
  .card { width: 1200px; height: 630px; overflow: hidden; } .card p { margin: 0; }
  .card__title { position: absolute; left: 56px; bottom: 44px; font: 400 168px/.86 var(--display); letter-spacing: -.025em; } .card__line { position: absolute; right: 56px; bottom: 54px; width: 9.5em; font-size: 30px; line-height: 1.3; }
  .card__stone { position: absolute; left: 50%; top: 44%; translate: -50% -50%; }
`;
document.head.append(style);
createRoot(document.getElementById('root')!).render(<StrictMode><Media /></StrictMode>);
