// One set of signs, cut like the letters: hairlines with square ends, on a square of twenty. The two marks that are not
// ours, GitHub's and X's, keep their own shapes. A button wears one when everyone knows it; else a word says it better.
import type { ReactNode } from 'react';

const line = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth="1.3" strokeMiterlimit="8" />, solid = (d: string) => <path d={d} fill="currentColor" />;
const SPEAKER = 'M2.5 7.6h3.2L10 4v12l-4.3-3.6H2.5z';
const SIGNS = {
  copy: line('M7.2 7.2h9.3v9.3H7.2zM12.8 7.2V3.5H3.5v9.3h3.7'),
  done: line('M3.5 10.6l4.4 4.4L16.5 5.6'),
  close: line('M4 4l12 12M16 4L4 16'),
  menu: line('M1 7h18M1 13h18'),
  play: solid('M6.2 3.6v12.8L17 10z'),
  pause: solid('M6 4h2.4v12H6zM11.6 4H14v12h-2.4z'),
  sound: line(`${SPEAKER}M12.8 7.2a4 4 0 0 1 0 5.6M15 4.8a7.4 7.4 0 0 1 0 10.4`),
  quiet: line(`${SPEAKER}M13 7.6l4.8 4.8M17.8 7.6L13 12.4`),
  full: line('M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5'),
  /** A die: anything may come. */
  chance: <>{line('M3 3h14v14H3z')}{[[6.7, 6.7], [10, 10], [13.3, 13.3]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.35" fill="currentColor" />)}</>,
  github: <path transform="scale(1.25)" fill="currentColor" d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />,
  x: <path transform="translate(1 1) scale(.75)" fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />,
} satisfies Record<string, ReactNode>;
export type Sign = keyof typeof SIGNS;
export const Icon = ({ name }: { name: Sign }) => <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">{SIGNS[name]}</svg>;
