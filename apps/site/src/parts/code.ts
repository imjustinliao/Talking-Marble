// What there is to copy: a prompt for an AI, or the code itself, always with the visitor's own marble in it.
import type { PaletteName } from 'talking-marble';
import type { Colors } from '../palettes';

export interface Made { palette: PaletteName; colors: Colors | null; look: Record<string, number> }
export const INSTALL = 'npm i talking-marble';
const DOCS = 'https://talking-marble.vercel.app/docs/';
const WIRE = "Set `state` from my voice agent's events: idle, connecting, listening, thinking, searching (while it looks something up), speaking or error.\nPass the agent's voice as `audio` (a MediaStream, an audio element or a Web Audio node), or a `level` from 0 to 1.";

const lookJs = (look: Record<string, number>) => `{ ${Object.entries(look).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
const hasLook = (m: Made) => Object.keys(m.look).length > 0;
/** Your look, on top of every state a conversation goes through. */
const STATES = ['idle', 'listening', 'thinking', 'searching', 'speaking'];

export function reactCode(m: Made): string {
  const props = ['state={agentState}', 'audio={agentStream}', m.colors ? `palette={[${m.colors.map(c => `'${c}'`).join(', ')}]}` : `palette="${m.palette}"`, 'size={160}'];
  if (hasLook(m)) props.push('presets={presets}');
  const look = hasLook(m) ? `const mine = ${lookJs(m.look)};\nconst presets = { ${STATES.map(s => `${s}: mine`).join(', ')} };\n\n` : '';
  return `import { TalkingMarble } from 'talking-marble';\n\n${look}<TalkingMarble\n${props.map(p => `  ${p}`).join('\n')}\n/>`;
}
/** Pasted as it is, it runs: the voice is a comment until there is one, or its missing name would stop the lines after it. */
const LIVE = (name: string) => [`${name}.state = 'listening';   // whatever your agent is doing`, `// ${name}.audio = agentStream;   // its voice, once you have it`];
export function htmlCode(m: Made): string {
  const sets = LIVE('marble');
  if (hasLook(m)) sets.unshift(`const mine = ${lookJs(m.look)};`, `marble.presets = { ${STATES.map(s => `${s}: mine`).join(', ')} };`);
  return `<talking-marble palette="${m.colors ? m.colors.join(', ') : m.palette}" size="160"></talking-marble>\n\n<script type="module">\n  import 'https://esm.sh/talking-marble/element';\n  const marble = document.querySelector('talking-marble');\n${sets.map(s => `  ${s}`).join('\n')}\n</script>`;
}
export function promptText(m: Made): string {
  return [
    'Add Talking Marble to my app: a living marble that shows what my voice agent is doing and moves with its voice.',
    '',
    `Install it with: ${INSTALL}`,
    '',
    'If my app uses React, use it like this:',
    reactCode(m),
    '',
    'Otherwise use the <talking-marble> element from "talking-marble/element", with the same names as attributes and properties.',
    '',
    WIRE,
    `The full guide: ${DOCS}`,
  ].join('\n');
}

/** The same three for the special edition. */
export const PALANTIR_CODE = {
  react: `import { PalantirMarble } from 'talking-marble/palantir';\n\n<PalantirMarble\n  state={agentState}\n  audio={agentStream}\n  size={320}\n/>`,
  html: `<palantir-marble size="320"></palantir-marble>\n\n<script type="module">\n  import 'https://esm.sh/talking-marble/palantir/element';\n  const stone = document.querySelector('palantir-marble');\n${LIVE('stone').map(s => `  ${s}`).join('\n')}\n</script>`,
};
export const palantirPrompt = [
  'Add the Palantir Marble to my app: a seeing-stone that shows what my voice agent is doing and burns with its voice.',
  '', `Install it with: ${INSTALL}`, '', 'If my app uses React, use it like this:', PALANTIR_CODE.react, '',
  'Otherwise use the <palantir-marble> element from "talking-marble/palantir/element", with the same names as attributes and properties.',
  '', WIRE, `The full guide: ${DOCS}`,
].join('\n');
