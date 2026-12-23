// Everything you can press, turn or slide. One rule for all of it: glass is something to press, and lit is what is on.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { CheckIcon, CopyIcon } from './icons';
import { calm, ease, onTick } from './tick';

/** Whether a media query holds, now and as the window changes. */
export function useMedia(query: string) {
  return useSyncExternalStore(f => { const m = matchMedia(query); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(query).matches);
}

/** Something that happens when pressed, or a link. `lit`: the one to press first. */
export function Button({ children, icon, lit, round, small, href, label, onClick, className = '', ...rest }: {
  children?: ReactNode; icon?: ReactNode; lit?: boolean; round?: boolean; small?: boolean; href?: string; label?: string; onClick?: () => void; className?: string; disabled?: boolean; 'aria-expanded'?: boolean; 'aria-controls'?: string;
}) {
  const same = {
    className: `btn ${lit ? 'btn--lit' : ''} ${round || !children ? 'btn--round' : ''} ${small ? 'btn--small' : ''} ${className}`.replace(/\s+/g, ' ').trim(),
    'data-glass': lit ? 'lit' : 'button', 'data-ink': '', 'aria-label': label, onClick, ...rest,
    // Where the hand came in: the ink starts there (kit.css › plain).
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`); },
  };
  const inside = <span className="btn__in">{icon}{children && <span>{children}</span>}</span>;
  return href ? <a href={href} {...same}>{inside}</a> : <button type="button" {...same}>{inside}</button>;
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    // Older browsers and pages without https: a hidden field and the old command.
    const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    area.style.cssText = 'position:fixed;opacity:0'; document.body.append(area); area.select();
    const ok = document.execCommand('copy'); area.remove(); return ok;
  }
}
export function Copy({ text, what, children, lit, small }: { text: string; what: string; children?: ReactNode; lit?: boolean; small?: boolean }) {
  const [said, setSaid] = useState<'' | 'Copied' | 'Copy failed'>(''), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const press = async () => { setSaid((await copyText(text)) ? 'Copied' : 'Copy failed'); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSaid(''), 1600); };
  return <>
    <Button lit={lit} small={small} icon={said === 'Copied' ? <CheckIcon /> : <CopyIcon />} label={`Copy ${what}`} onClick={() => void press()}>{children}</Button>
    <span className="sr" aria-live="polite">{said}</span>
  </>;
}

interface Choice<T> { value: T; label: string }
/**
 * One of a few, or one of many. The lit pill always sits under what is chosen: it is placed from the words themselves on
 * every frame, so no font, zoom or window size can leave it beside them. With `wheel`, the words turn under a pill that
 * stays in the middle, round and round; drag them, or press any you can see.
 */
export function Switch<T extends string | null>({ label, options, value, onPick, wheel = false, id }: {
  label: string; options: readonly Choice<T>[]; value: T; onPick: (v: T) => void; wheel?: boolean; id?: string;
}) {
  const track = useRef<HTMLDivElement>(null), pill = useRef<HTMLSpanElement>(null), items = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = Math.max(0, options.findIndex(o => o.value === value)), now = useRef(chosen); now.current = chosen;
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null), slip = useRef(0), press = useRef(false);
  useLayoutEffect(() => {
    let left = NaN, right = NaN, turn = NaN, widths: number[] = [], span = 0; const fade: number[] = [];
    const measure = () => { widths = items.current.slice(0, options.length).map(b => b?.offsetWidth ?? 0); span = widths.reduce((a, b) => a + b, 0); };
    const middle = (i: number) => widths.slice(0, i).reduce((a, b) => a + b, 0) + (widths[i] ?? 0) / 2;
    const seen = new ResizeObserver(measure); measure();
    items.current.forEach(b => b && seen.observe(b));
    const step = (dt: number) => {
      const el = track.current, p = pill.current, b = items.current[now.current];
      if (!el || !p || !b || !el.offsetWidth) return;
      const quick = (v: number) => (calm() ? 1e6 : v);
      if (!wheel) {
        const l = b.offsetLeft, r = l + b.offsetWidth;
        // The edge that leads is quicker than the one that follows: it stretches as it goes, like a drop.
        const ahead = l > left; left = Number.isNaN(left) ? l : ease(left, l, quick(ahead ? 10 : 19), dt); right = Number.isNaN(right) ? r : ease(right, r, quick(ahead ? 19 : 10), dt);
        p.style.transform = `translateX(${left}px)`; p.style.width = `${right - left}px`;
        return;
      }
      if (!span) return;
      const half = el.clientWidth / 2, to = middle(now.current);
      if (Number.isNaN(turn)) turn = to;
      if (drag.current?.moved) { turn = drag.current.from - slip.current; } else {
        const near = to + Math.round((turn - to) / span) * span; // the short way round
        turn = ease(turn, near, quick(9), dt);
      }
      const where = widths.map((_, i) => { const x = (((middle(i) - turn) % span) + span) % span; return x > span / 2 ? x - span : x; });
      const under = where.reduce((n, x, i) => (Math.abs(x) < Math.abs(where[n]!) ? i : n), 0);
      items.current.slice(0, options.length).forEach((item, i) => {
        if (!item) return;
        const x = where[i]!, room = half - Math.abs(x) - widths[i]! / 2; // from the word's far side to the end of the track
        item.style.transform = `translateX(${half + x - widths[i]! / 2}px)`;
        // A word is there and can be read, or it is not there: never half a word at the edge. (Each has 11 px of air beside it.)
        const seen = room > -5 ? Math.min(1, 0.78 + room / 90) : 0; fade[i] = fade[i] === undefined ? seen : ease(fade[i]!, seen, quick(18), dt);
        item.style.opacity = fade[i]!.toFixed(3); item.style.visibility = fade[i]! < 0.01 ? 'hidden' : '';
      });
      if (press.current) { press.current = false; onPick(options[under]!.value); }
      const w = widths[under]!; left = Number.isNaN(left) ? w : ease(left, w, quick(14), dt);
      p.style.width = `${left}px`; p.style.transform = `translateX(${half - left / 2}px)`;
      const at = String(under); if (el.dataset.under !== at) { el.dataset.under = at; items.current.forEach((b2, i) => b2?.toggleAttribute('data-under', i === under)); }
    };
    const stop = onTick(step); step(1);
    return () => { stop(); seen.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wheel, options.map(o => o.label).join()]);

  const key = (e: React.KeyboardEvent) => {
    const way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!way) return;
    e.preventDefault(); e.stopPropagation();
    const n = (chosen + way + options.length) % options.length; onPick(options[n]!.value); items.current[n]?.focus({ preventScroll: true });
  };
  return (
    <div className={`switch ${wheel ? 'switch--wheel' : ''}`} id={id}>
      <div ref={track} className="switch__track" data-glass="well" role="radiogroup" aria-label={label} onKeyDown={key}
        {...(wheel ? {
          onPointerDown: (e: React.PointerEvent) => { drag.current = { x: e.clientX, from: NaN, moved: false }; slip.current = 0; },
          onPointerMove: (e: React.PointerEvent) => {
            const d = drag.current; if (!d || !(e.buttons & 1)) return;
            const x = e.clientX - d.x;
            if (!d.moved && Math.abs(x) > 6) { d.moved = true; d.x = e.clientX; d.from = items.current.slice(0, chosen).reduce((a, b) => a + (b?.offsetWidth ?? 0), 0) + (items.current[chosen]?.offsetWidth ?? 0) / 2; track.current!.setPointerCapture(e.pointerId); return; }
            if (d.moved) slip.current = x;
          },
          onPointerUp: () => { if (drag.current?.moved) { press.current = true; setTimeout(() => { drag.current = null; }, 0); } else drag.current = null; },
          onPointerCancel: () => { drag.current = null; },
        } : {})}>
        <span ref={pill} className="switch__pill" data-glass="lit" aria-hidden="true" />
        {options.map((o, i) => (
          <button key={String(o.value)} ref={b => { items.current[i] = b; }} type="button" role="radio" aria-checked={i === chosen} tabIndex={i === chosen ? 0 : -1}
            className="switch__item" onClick={() => { if (!drag.current?.moved) onPick(o.value); }}>{o.label}</button>
        ))}
      </div>
      {wheel && <span className="dots" aria-hidden="true">{options.map((o, i) => <i key={String(o.value)} data-on={i === chosen || undefined} />)}</span>}
    </div>
  );
}

/** On or off. */
export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="toggle" data-glass="well" onClick={() => onChange(!on)}>
      <span className="toggle__knob" data-glass="lit" />
    </button>
  );
}

/** More or less of something. A real range input underneath, so keys, touch and screen readers all work. */
export function Slider({ label, value, min, max, step = 0.01, onChange, track, say }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; track?: string; say?: string;
}) {
  const at = (value - min) / (max - min);
  return (
    <label className={`slider ${track ? 'slider--color' : ''}`} style={{ '--at': at } as CSSProperties}>
      <span className="slider__name">{label}</span>
      <span className="slider__rail">
        <span className="slider__groove" data-glass={track ? undefined : 'well'} style={track ? { background: track } : undefined} />
        <span className="slider__fill" /><span className="slider__knob" data-glass={track ? undefined : 'lit'} />
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={say} onChange={e => onChange(+e.target.value)} />
      </span>
    </label>
  );
}
