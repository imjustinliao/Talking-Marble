// What the Guide hands over: a prompt for an AI, or the code itself, always with the visitor's own marble in it.
import type { PaletteName } from 'talking-marble';
import type { Colors } from '../palettes';

export interface Made { palette: PaletteName; colors: Colors | null; look: Record<string, number>; feeling: string | null }
export const INSTALL = 'npm i talking-marble';
const DOCS = 'https://talking-marble.vercel.app/docs/';

const lookJs = (look: Record<string, number>) => `{ ${Object.entries(look).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
const hasLook = (m: Made) => Object.keys(m.look).length > 0;
/** Your look, on top of every state a conversation goes through. */
const STATES = ['idle', 'listening', 'thinking', 'searching', 'speaking'];

export function reactCode(m: Made): string {
  const props = ['state={agentState}', 'audio={agentStream}', m.colors ? `palette={[${m.colors.map(c => `'${c}'`).join(', ')}]}` : `palette="${m.palette}"`];
  if (m.feeling) props.push(`emotion="${m.feeling}"`);
  if (hasLook(m)) props.push('presets={presets}');
  const look = hasLook(m) ? `const mine = ${lookJs(m.look)};\nconst presets = { ${STATES.map(s => `${s}: mine`).join(', ')} };\n\n` : '';
  return `import { TalkingMarble } from 'talking-marble';\n\n${look}<TalkingMarble\n${props.map(p => `  ${p}`).join('\n')}\n/>`;
}
export function htmlCode(m: Made): string {
  const attrs = [`palette="${m.colors ? m.colors.join(', ') : m.palette}"`, ...(m.feeling ? [`emotion="${m.feeling}"`] : [])];
  const sets = ["marble.state = 'listening';   // whatever your agent is doing", 'marble.audio = agentStream;    // its voice'];
  if (hasLook(m)) sets.push(`const mine = ${lookJs(m.look)};`, `marble.presets = { ${STATES.map(s => `${s}: mine`).join(', ')} };`);
  return `<talking-marble ${attrs.join(' ')}></talking-marble>\n\n<script type="module">\n  import 'https://esm.sh/talking-marble/element';\n  const marble = document.querySelector('talking-marble');\n${sets.map(s => `  ${s}`).join('\n')}\n</script>`;
}
export function promptText(m: Made): string {
  return [
    'Add Talking Marble to my app: a living glass marble that shows what my voice agent is doing and moves with its voice.',
    '',
    `Install it with: ${INSTALL}`,
    '',
    'If my app uses React, use it like this:',
    reactCode(m),
    '',
    'Otherwise use the <talking-marble> element from "talking-marble/element", with the same names as attributes and properties.',
    '',
    "Set `state` from my voice agent's events: idle, connecting, listening, thinking, searching (while it looks something up), speaking or error.",
    "Pass the agent's voice as `audio` (a MediaStream, an audio element or a Web Audio node), or a `level` from 0 to 1.",
    'To let the glass bend a picture, canvas or video behind it, pass that element as `backdrop`.',
    `The full guide: ${DOCS}`,
  ].join('\n');
}
