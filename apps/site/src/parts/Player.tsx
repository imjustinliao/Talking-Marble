// The films: one pop-up with both, and the button that opens it. While one plays the page behind is held still, so the
// film has the whole machine, and what is on the screen falls on the room around it.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PALANTIR_OUT } from '../release';
import { Icon } from './Icon';
import { Track, Words } from './parts';
import { calm, hold, onTick } from './tick';
import './player.css';

const ALL = [
  { id: 'marble', name: 'Marble', title: 'Marble Weather', src: '/film/launch.mp4', poster: '/film/launch-first.jpg' },
  { id: 'palantir', name: 'Palantir', title: 'Palantir Awakens', src: '/film/palantir.mp4', poster: '/film/palantir-first.jpg' },
] as const;
type Id = (typeof ALL)[number]['id'];
const FILMS = ALL.filter(f => PALANTIR_OUT || f.id !== 'palantir');
/** Which film, what the player came out of, and whether anyone has come near enough to start fetching. */
export function useFilm() {
  const [at, pick] = useState<Id>('marble'), [from, setFrom] = useState<Element | null>(null), [near, setNear] = useState(false);
  return { at, pick, from, near, warm(id: Id) { pick(id); setNear(true); }, open(el: Element, id: Id) { pick(id); setNear(true); setFrom(el); }, close: () => setFrom(null) };
}
type Film = ReturnType<typeof useFilm>;
const Ring = () => <svg className="play__ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.5" pathLength="360" /></svg>;

/** The circle, to press: it stands beside the name of what the film is about. */
export function PlayButton({ film, id }: { film: Film; id: Id }) {
  const warm = () => { if (!film.from) film.warm(id); };
  return <button type="button" className="play" aria-haspopup="dialog" aria-label="Watch the film" title="Watch the film" onPointerEnter={warm} onFocus={warm} onClick={e => film.open(e.currentTarget, id)}><Ring /><Icon name="play" /></button>;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Player({ film }: { film: Film }) {
  const box = useRef<HTMLDialogElement>(null), sheet = useRef<HTMLDivElement>(null), glow = useRef<HTMLCanvasElement>(null), reels = useRef<Partial<Record<Id, HTMLVideoElement>>>({}), fades = useRef(new Map<HTMLVideoElement, number>());
  const [on, setOn] = useState(false), [time, setTime] = useState(0), [long, setLong] = useState(36), [quiet, setQuiet] = useState(false), open = film.from !== null;
  const reel = () => reels.current[film.at]!;
  const start = (v: HTMLVideoElement) => { cancelAnimationFrame(fades.current.get(v) ?? 0); fades.current.delete(v); v.volume = 1; if (v.ended) v.currentTime = 0; void v.play().catch(() => setOn(false)); };
  /** Never cut off: the sound goes out, then the picture stops. */
  const hush = (v: HTMLVideoElement) => { if (v.paused || fades.current.has(v)) return; const t0 = performance.now(), step = (t: number) => { const k = Math.max(0, (t - t0) / 320); v.volume = Math.max(0, 1 - k); if (k < 1) fades.current.set(v, requestAnimationFrame(step)); else { fades.current.delete(v); v.pause(); } }; fades.current.set(v, requestAnimationFrame(step)); };
  const toggle = () => { const v = reel(); if (v.paused || fades.current.has(v)) start(v); else hush(v); };
  const seek = (s: number) => { const v = reel(); v.currentTime = Math.min(long - 0.05, Math.max(0, s)); setTime(v.currentTime); };
  const full = () => { const v = reel() as HTMLVideoElement & { webkitEnterFullscreen?: () => void }; if (document.fullscreenElement) void document.exitFullscreen(); else if (document.fullscreenEnabled) void sheet.current!.requestFullscreen().catch(() => {}); else v.webkitEnterFullscreen?.(); };

  useEffect(() => {
    const d = box.current!, page = document.documentElement;
    if (!film.from) { d.removeAttribute('data-open'); delete page.dataset.film; hold(false); Object.values(reels.current).forEach(v => v && hush(v)); if (document.fullscreenElement) void document.exitFullscreen(); const t = setTimeout(() => d.close(), calm() ? 0 : 420); return () => clearTimeout(t); }
    const r = film.from.getBoundingClientRect(); d.style.setProperty('--dx', `${((r.x + r.width / 2 - innerWidth / 2) * 0.3).toFixed()}px`); d.style.setProperty('--dy', `${((r.y + r.height / 2 - innerHeight / 2) * 0.3).toFixed()}px`);
    if (!d.open) d.showModal(); sheet.current!.focus(); void d.offsetWidth; d.setAttribute('data-open', ''); page.dataset.film = 'on'; reel().currentTime = 0; const t = setTimeout(() => { page.dataset.film = 'still'; hold(true); }, 560); return () => clearTimeout(t);
  }, [film.from]);
  useEffect(() => () => { hold(false); delete document.documentElement.dataset.film; }, []);
  // The one chosen plays; the other goes quiet and waits where it was.
  useEffect(() => { if (!open) return; for (const f of FILMS) { const v = reels.current[f.id]; if (v && f.id !== film.at) hush(v); } const v = reel(); setTime(v.currentTime); if (v.duration) setLong(v.duration); start(v); }, [film.at, open]);
  // The light of the film on the room: the picture again, sixteen dots wide, a few times a second.
  useEffect(() => { if (!open || calm()) return; let wait = 0; const g = glow.current!.getContext('2d')!; return onTick(dt => { wait += dt; const v = reel(); if (wait < 0.1 || v.readyState < 2) return; wait = 0; g.globalAlpha = 0.3; g.drawImage(v, 0, 0, 16, 9); }, 'over'); }, [open, film.at]);
  const key = (e: KeyboardEvent) => {
    const at = e.target as Element; if (e.metaKey || e.ctrlKey || e.altKey || at.closest('[role="radio"], [role="slider"]')) return;
    if (e.key === ' ' && !at.closest('button')) { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); seek(reel().currentTime + (e.key === 'ArrowRight' ? 5 : -5)); }
  };
  return <dialog ref={box} className="cinema" aria-label="Films" onKeyDown={key} onCancel={e => { e.preventDefault(); film.close(); }} onClick={e => { if (e.target === e.currentTarget || e.target === sheet.current) film.close(); }}>
    <div ref={sheet} className="cinema__box" data-ink="light" tabIndex={-1}>
      <header>{FILMS.length > 1 ? <Words label="Film" options={FILMS.map(f => ({ value: f.id, label: f.name }))} value={film.at} onPick={film.pick} /> : <p className="label">{FILMS[0]!.title}</p>}<button type="button" className="sign" aria-label="Close" onClick={film.close}><Icon name="close" /></button></header>
      <div className="cinema__screen" data-on={on} onClick={toggle}><canvas ref={glow} width="16" height="9" aria-hidden="true" />
        {FILMS.map(f => { const mine = f.id === film.at; return <video key={f.id} ref={el => { if (el) reels.current[f.id] = el; }} data-chosen={mine || undefined} aria-label={f.title} src={film.near ? f.src : undefined} poster={film.near ? f.poster : undefined} preload={mine ? 'metadata' : 'none'} muted={quiet} playsInline
          onPlay={() => mine && setOn(true)} onPause={() => mine && setOn(false)} onLoadedMetadata={e => mine && setLong(e.currentTarget.duration)} onTimeUpdate={e => mine && setTime(e.currentTarget.currentTime)} />; })}
        <i className="play" aria-hidden="true"><Icon name="play" /></i></div>
      <footer><button type="button" className="sign" aria-label={on ? 'Pause' : 'Play'} onClick={toggle}><Icon name={on ? 'pause' : 'play'} /></button>
        <Track label="Time" max={long} step={2} value={Math.min(long, time)} text={`${clock(time)} of ${clock(long)}`} live={() => { const v = reels.current[film.at]; return v?.duration ? v.currentTime / v.duration : 0; }} onChange={seek} />
        <time>{clock(time)} / {clock(long)}</time>
        <button type="button" className="sign" aria-label="Sound" aria-pressed={!quiet} onClick={() => setQuiet(!quiet)}><Icon name={quiet ? 'quiet' : 'sound'} /></button><button type="button" className="sign" aria-label="Full screen" onClick={full}><Icon name="full" /></button></footer>
    </div></dialog>;
}
