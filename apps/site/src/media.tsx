// Renders the orb in fixed layouts for scripts/render-media.mjs. Dev-only (site/media.html), never built.
// Query: mode=orb|tile|grid|hero|palantir, size (px, orb and tile), bg (tile), scale (tile: orb diameter / tile size), palette;
// grid: set=states|emotions|palettes (the README's pictures); hero: one marble with its state's name under it.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TalkingMarble, emotions, palettes, states, type PaletteName } from 'talking-marble';
import { PalantirMarble } from 'talking-marble/palantir';
import './kit/kit.css';
import { Backdrop } from './kit/Backdrop';
import { colorsOf } from './palettes';
import { NIGHT, worldOf } from './stone/worlds';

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
      <div id="frame" className="grid" data-set={set}>
        {items.map(it => (
          <figure key={it.name} className="grid__cell">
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
      <div id="frame" className="hero">
        <TalkingMarble size={size} state={state} level={level} palette={palette} decorative />
        <p className="hero__caption">{caption ?? state}</p>
      </div>
    );
  }
  if (mode === 'palantir') {
    // The special edition's card (F-119): the same layout, the stone with its Eye open.
    return (
      <div id="frame" className="card">
        <div className="card__text">
          <p className="card__kicker">Special edition</p>
          <p className="card__title">Palantir<br />Marble</p>
          <p className="card__line">A seeing-stone<br />for your voice agent.</p>
        </div>
        <div className="card__stone"><PalantirMarble size={560} state={state} level={level} decorative /></div>
      </div>
    );
  }
  return <div id="frame" style={{ width: size, height: size }}>{orb(size)}</div>;
}

const style = document.createElement('style');
style.textContent = `
  /* Icons and tiles: nothing behind the marble. The rest: the pour. */
  html, body { margin: 0; background: ${mode === 'orb' ? 'transparent' : mode === 'tile' ? bg : 'none'} !important; }
  #frame { position: relative; color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(var(--cols), auto); justify-content: center; gap: 36px 28px; padding: 56px 64px 52px; width: max-content; }
  .grid[data-set="states"] { --cols: 7; } .grid[data-set="emotions"] { --cols: 4; } .grid[data-set="palettes"] { --cols: 6; }
  .grid__cell { margin: 0; display: grid; justify-items: center; gap: 16px; }
  .grid__cell figcaption { font-weight: 500; font-size: 17px; line-height: 1; }
  .hero { width: 800px; height: 450px; display: grid; place-items: center; align-content: center; gap: 26px; }
  .hero__caption { margin: 0; font-weight: 500; font-size: 28px; line-height: 1; }
  .hero__caption::first-letter, .grid__cell figcaption::first-letter { text-transform: uppercase; }
  .card { width: 1200px; height: 630px; display: grid; grid-template-columns: 1fr 460px; align-items: center; padding: 0 70px 0 84px; box-sizing: border-box; overflow: hidden; }
  .card__text { display: grid; gap: 22px; justify-items: start; } .card__text p { margin: 0; }
  .card__title { font-weight: 700; font-size: 104px; letter-spacing: -0.03em; line-height: 0.98; margin-left: -5px !important; /* the P's side bearing, so it lines up with the text around it */ }
  .card__line { font-size: 30px; line-height: 1.3; } .card__kicker { font-weight: 500; font-size: 22px; color: rgb(255 255 255 / .72); }
  .card__stone { justify-self: center; }
`;
document.head.append(style);
const world = mode === 'palantir' ? NIGHT : worldOf(colorsOf((q.get('palette') ?? 'pearl') as PaletteName));
createRoot(document.getElementById('root')!).render(<StrictMode>{mode !== 'orb' && mode !== 'tile' && <Backdrop world={world} lamp="[data-talking-marble]" />}<Media /></StrictMode>);
