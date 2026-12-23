export interface StateInfo { name: string; kind: 'state' | 'emotion'; line: string }

/** Every state and emotion the page shows, with one plain line each. Emotions layer on a state (`emotion` prop). */
export const STATES: StateInfo[] = [
  { name: 'idle', kind: 'state', line: 'At rest. The pigment flows slowly.' },
  { name: 'connecting', kind: 'state', line: 'A slow whirlpool and a steady beat while the session opens.' },
  { name: 'listening', kind: 'state', line: 'Broad, calm veins. The user’s voice swells it.' },
  { name: 'thinking', kind: 'state', line: 'Fast, fine and turning while the agent works.' },
  { name: 'searching', kind: 'state', line: 'The pattern streams out of a magnified centre while the agent looks something up.' },
  { name: 'speaking', kind: 'state', line: 'The agent’s voice drives the motion and light.' },
  { name: 'error', kind: 'state', line: 'Restless, with a hard beat and a short shake.' },
  { name: 'happy', kind: 'emotion', line: 'Quicker and brighter, with a bounce.' },
  { name: 'calm', kind: 'emotion', line: 'Slow, long swells.' },
  { name: 'excited', kind: 'emotion', line: 'Fast, bright and bouncing, with a quick beat.' },
  { name: 'curious', kind: 'emotion', line: 'Tilts side to side and turns, as if looking closer.' },
  { name: 'surprised', kind: 'emotion', line: 'A start: it grows, brightens and jolts once.' },
  { name: 'concerned', kind: 'emotion', line: 'Slower, softer and a little dimmer, rocking gently.' },
  { name: 'sad', kind: 'emotion', line: 'Small, dim and slow.' },
  { name: 'muted', kind: 'emotion', line: 'Nearly still. It ignores audio.' },
];

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** What stands round a dial: the seven states in the order a conversation meets them, and the feelings, none first. */
export const ON_DIAL = {
  state: STATES.filter(s => s.kind === 'state').map(s => ({ value: s.name, label: cap(s.name) })),
  emotion: ['none', ...STATES.filter(s => s.kind === 'emotion').map(s => s.name)].map(value => ({ value, label: cap(value) })),
};

/** What a dial shows by itself until it is touched: a conversation, from hello to answer. */
export const TOUR = ['idle', 'connecting', 'listening', 'thinking', 'searching', 'speaking'];

/** What the Palantir does in each state, in a line. */
export const PALANTIR_LINES: Record<string, string> = {
  idle: 'Black crystal, asleep. Pale veins drift inside.',
  connecting: 'A haze gathers and an ember wakes in its heart.',
  listening: 'Fire winds inward through the smoke, drawn to your voice.',
  thinking: 'The whole globe storms, and its light slips through the glass.',
  searching: 'The Eye opens and looks about. Move your pointer: it sees you.',
  speaking: 'The Eye is on you. The voice drives its flames.',
  error: 'The slit snaps thin. Lightning, and a shudder.',
};
