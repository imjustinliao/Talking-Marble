// What every page shares: its links, and the foot of the page.
import { GitHubIcon, XIcon } from './icons';
import { Button } from './kit';

const base = import.meta.env.BASE_URL;
export const HOME = base, DOCS = `${base}docs/`, PALANTIR = `${base}palantir/`;
export const GITHUB = 'https://github.com/imjustinliao/Talking-Marble';

export function Foot() {
  return (
    <footer className="foot">
      <p>Open source, MIT © Justin Liao</p>
      <nav aria-label="Follow"><a href="https://x.com/imjustinliao" aria-label="X, @imjustinliao"><XIcon /></a><a href="https://github.com/imjustinliao" aria-label="GitHub, @imjustinliao"><GitHubIcon /></a></nav>
    </footer>
  );
}

/** The top of a page that scrolls. */
export function Top() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar"><a className="brand" href={HOME}>Talking Marble</a><Button round href={GITHUB} label="GitHub" icon={<GitHubIcon />} /></header>
    </>
  );
}
