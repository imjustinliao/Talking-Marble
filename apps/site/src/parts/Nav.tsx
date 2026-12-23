// The way round, the same on every page: names on the photograph, and the point under the one you are at.
import { useRef, type MouseEvent } from 'react';
import { Bead } from './parts';

export const GITHUB = 'https://github.com/imjustinliao/Talking-Marble', X = 'https://x.com/imjustinliao';
const PAGES = [['marbles', 'Marbles'], ['create', 'Create'], ['install', 'Install'], ['palantir', 'Palantir'], ['docs', 'Docs']] as const;

/** `at`: where you are (a name from PAGES, or '' at the top of the home page). `onGo`: on the home page, how to get to one of its scenes. */
export function Nav({ at, onGo }: { at: string; onGo?: (scene: number) => void }) {
  const menu = useRef<HTMLDialogElement>(null), scenes = onGo ? 4 : 0;
  const link = (id: string, i: number) => ({
    href: i < scenes ? `#${id}` : id === 'docs' || id === 'palantir' ? `/${id}/` : `/#${id}`, 'aria-current': at === id ? (onGo ? 'true' : 'page') as 'true' | 'page' : undefined,
    onClick: (e: MouseEvent) => { menu.current?.close(); if (i < scenes && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onGo!(i + 1); } },
  });
  const home = { href: '/', onClick: (e: MouseEvent) => { menu.current?.close(); if (onGo && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onGo(0); } } };
  return <header className="nav"><a className="nav__name" {...home}>Talking Marble</a>
    <nav aria-label="Pages">{PAGES.map(([id, name], i) => <a key={id} {...link(id, i)}>{name}<Bead /></a>)}<a href={GITHUB}>GitHub</a></nav>
    <button type="button" className="nav__menu" onClick={() => menu.current?.showModal()}>Menu</button>
    <dialog ref={menu} className="menu" aria-label="Menu"><button type="button" className="menu__x" onClick={() => menu.current?.close()}>Close</button>
      <nav aria-label="Menu">{PAGES.map(([id, name], i) => <a key={id} {...link(id, i)}>{name}</a>)}</nav><p><a href={GITHUB}>GitHub</a><a href={X}>X</a></p></dialog>
  </header>;
}
