// The way round, the same on every page: names on the photograph, and the point under the one you are at.
import { useRef, type MouseEvent } from 'react';
import { PALANTIR_OUT } from '../release';
import { Icon } from './Icon';
import { Bead } from './parts';

export const GITHUB = 'https://github.com/imjustinliao/Talking-Marble', X = 'https://x.com/imjustinliao';
const PAGES = [['marbles', 'Marbles'], ['create', 'Create'], ['install', 'Install'], ...(PALANTIR_OUT ? [['palantir', 'Palantir'] as const] : []), ['docs', 'Docs']] as const;

/** Where the code is, and who made it. */
export const Follow = () => <><a className="follow" href={GITHUB} aria-label="GitHub repo"><Icon name="github" />Repo</a><a className="follow" href={X} aria-label="X"><Icon name="x" /></a></>;

/** `at`: where you are (a name from PAGES, or '' at the top of the home page). `onGo`: on the home page, how to get to one of its scenes. */
export function Nav({ at, onGo }: { at: string; onGo?: (scene: number) => void }) {
  const menu = useRef<HTMLDialogElement>(null), scenes = onGo ? PAGES.length - 1 : 0; // the last is a page of its own
  const link = (id: string, i: number) => ({
    href: i < scenes ? `#${id}` : id === 'docs' || id === 'palantir' ? `/${id}/` : `/#${id}`, 'aria-current': at === id ? (onGo ? 'true' : 'page') as 'true' | 'page' : undefined,
    onClick: (e: MouseEvent) => { menu.current?.close(); if (i < scenes && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onGo!(i + 1); } },
  });
  const home = { href: '/', onClick: (e: MouseEvent) => { menu.current?.close(); if (onGo && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onGo(0); } } };
  return <header className="nav"><a className="nav__name" {...home}>Talking Marble</a>
    <nav aria-label="Pages">{PAGES.map(([id, name], i) => <a key={id} {...link(id, i)}>{name}<Bead /></a>)}<a className="sign" href={GITHUB} aria-label="GitHub" title="GitHub"><Icon name="github" /></a></nav>
    <button type="button" className="sign nav__menu" aria-label="Menu" onClick={() => menu.current?.showModal()}><Icon name="menu" /></button>
    <dialog ref={menu} className="menu" aria-label="Menu"><button type="button" className="sign menu__x" aria-label="Close" onClick={() => menu.current?.close()}><Icon name="close" /></button>
      <nav aria-label="Menu">{PAGES.map(([id, name], i) => <a key={id} {...link(id, i)}>{name}</a>)}</nav><p><Follow /></p></dialog>
  </header>;
}
