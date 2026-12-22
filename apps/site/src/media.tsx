// Renders the orb in fixed layouts for scripts/render-media.mjs. Dev-only (site/media.html), never built.
// Query: mode=orb|tile|card|grid|hero, size (px, orb and tile), bg (tile), scale (tile: orb diameter / tile size), palette;
// grid: set=states|emotions|palettes (the README's pictures); hero: one marble with its state's name under it.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TalkingMarble, emotions, palettes, states, type PaletteName } from 'talking-marble';
import { PalantirMarble } from 'talking-marble/palantir';
import { Slab } from './ui/Frame';
import './styles/base.css';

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
          <p className="display card__title">Palantir<br />Marble</p>
          <p className="card__line">A seeing-stone<br />for your voice agent.</p>
        </div>
        <div className="card__stone"><PalantirMarble size={560} state={state} level={level} decorative /></div>
      </div>
    );
  }
  if (mode === 'card') {
    // The link-preview video, 1200 × 630, as the home page opens: the marble on stone between the two words.
    return (
      <div id="frame" className="day">
        <p className="day__title"><span>Talking</span><span>Marble</span></p>
        <div className="day__marble"><TalkingMarble size={290} state={state} level={level} palette={palette} decorative /></div>
        <p className="day__line">A living marble for anything you build that talks.</p>
      </div>
    );
  }
  return <div id="frame" style={{ width: size, height: size }}>{orb(size)}</div>;
}

const style = document.createElement('style');
style.textContent = `
  /* Transparent renders (icons, gallery stills): nothing behind the marble, not even the stage's black */
  html, body { margin: 0; background: ${mode === 'orb' ? 'transparent' : bg} !important; }
  
  .grid { display: grid; grid-template-columns: repeat(var(--cols), auto); justify-content: center; gap: 36px 28px; padding: 56px 64px 52px; position: relative; color: #1b2229; width: max-content; }
  .grid[data-set="states"] { --cols: 7; } .grid[data-set="emotions"] { --cols: 4; } .grid[data-set="palettes"] { --cols: 6; }
  .grid__cell { margin: 0; display: grid; justify-items: center; gap: 14px; }
  .grid__cell figcaption { font: 500 15px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.02em; color: #3d4650; }
  .hero { position: relative; width: 800px; height: 450px; display: grid; place-items: center; align-content: center; gap: 30px; }
  .hero__caption { margin: 0; font: 400 30px/1 Marcellus, serif; letter-spacing: -0.02em; color: #1b2229; }
  .hero__caption::first-letter { text-transform: uppercase; }
  .day { position: relative; width: 1200px; height: 630px; color: #1b2229; }
  .day__title { position: absolute; inset: 0 0 60px; margin: 0; display: grid; grid-template-columns: 1fr 1fr; align-items: center; column-gap: 232px; font: 400 142px/1 Marcellus, serif; letter-spacing: -0.045em; }
  .day__title span:first-child { justify-self: end; }
  .day__marble { position: absolute; left: 455px; top: 140px; }
  .day__line { position: absolute; inset: auto 0 44px; margin: 0; text-align: center; font-size: 25px; }
  .card { position: relative; width: 1200px; height: 630px; background: #000; color: #f5f5f7; display: grid; grid-template-columns: 1fr 460px; align-items: center; padding: 0 70px 0 96px; box-sizing: border-box; overflow: hidden; }
  .card__text { position: relative; display: grid; gap: 22px; justify-items: start; }
  .card__title { font-weight: 600; font-size: 84px; letter-spacing: -0.035em; line-height: 1.02; margin-left: -4px; /* the T's side bearing, so it lines up with the text below */ }
  .card__line { font-size: 28px; line-height: 1.3; color: rgba(245,245,247,.72); max-width: 22ch; }
  .card__kicker { font: 600 18px/1 var(--display); letter-spacing: 0.16em; text-transform: uppercase; color: rgba(245,245,247,.6); }
  .card__stone { justify-self: center; }
`;
document.head.append(style);
createRoot(document.getElementById('root')!).render(<StrictMode>{(mode === 'grid' || mode === 'hero' || mode === 'card') && <Slab />}<Media /></StrictMode>);
