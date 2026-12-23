import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface Group { id: string; label: string; /** What is set now, a word or a small picture. */ now: ReactNode; panel: ReactNode }

/**
 * Everything you can change, in one small bar: each key says what it is set to, and pressing it opens that group alone,
 * always in the same place. Nothing on the screen moves, and nothing is there until it is asked for (F-13, F-129).
 */
export function Dock({ label, groups, here, children }: { label: string; groups: Group[]; /** False once the page has moved on. */ here: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const [room, setRoom] = useState({ above: false, height: 400 });
  const root = useRef<HTMLDivElement>(null), pop = useRef<HTMLDivElement>(null);
  const keyed = useRef(false); // opened from the keyboard: only then does focus move into the group
  const id = useId();
  const group = groups.find(g => g.id === open);

  useEffect(() => { if (!here) setOpen(null); }, [here]);
  useLayoutEffect(() => {
    if (!open) return;
    const fit = () => {
      const b = root.current!.getBoundingClientRect(), below = innerHeight - b.bottom - 24, over = b.top - 84;
      const above = below < pop.current!.scrollHeight && over > below;
      setRoom({ above, height: above ? over : below });
    };
    fit();
    if (keyed.current) (pop.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? pop.current?.querySelector<HTMLElement>('button, input'))?.focus();
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    addEventListener('resize', fit); addEventListener('pointerdown', away);
    return () => { removeEventListener('resize', fit); removeEventListener('pointerdown', away); };
  }, [open]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    root.current?.querySelector<HTMLElement>(`[data-key="${open}"]`)?.focus();
    setOpen(null);
  };
  return (
    <div className="dock" ref={root} onKeyDown={onKey}>
      <div className="dock__bar" data-glass="" role="group" aria-label={label}>
        {groups.map(g => (
          <button key={g.id} type="button" data-key={g.id} aria-haspopup="dialog" aria-expanded={g.id === open} aria-controls={g.id === open ? id : undefined}
            onClick={e => { keyed.current = e.detail === 0; setOpen(o => (o === g.id ? null : g.id)); }}>
            <small>{g.label}</small><span>{g.now}</span>
          </button>
        ))}
      </div>
      {children}
      {group && (
        <div key={group.id} id={id} ref={pop} className="dock__pop" data-above={room.above} style={{ maxHeight: room.height }} role="dialog" aria-label={group.label}>{group.panel}</div>
      )}
    </div>
  );
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** The name of a state or a feeling, as people read it. */
export const nameOf = (v: string | null) => cap(v ?? 'none');
/** A group of words to choose from, with a line on what the chosen one does. */
export function Options<T extends string | null>({ options, value, onPick, line }: { options: readonly T[]; value: T; onPick: (v: T) => void; line?: string }) {
  return (
    <>
      <div className="options">{options.map(o => <button key={String(o)} type="button" className="chip" aria-pressed={o === value} onClick={() => onPick(o)}>{nameOf(o)}</button>)}</div>
      {line && <p className="options__line" aria-live="polite">{line}</p>}
    </>
  );
}
