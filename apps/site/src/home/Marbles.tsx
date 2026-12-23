// The marbles themselves: the real component, one for each palette and one for the visitor's own. The stage moves them;
// here each is only told what it is doing.
import { lazy, memo, Suspense, useEffect, useState } from 'react';
import { TalkingMarble, type PaletteName } from 'talking-marble';
import { calm } from '../kit/tick';
import { useSimulatedLevel } from '../simulated';
import { BUILT_INS, CHOOSE, colorsOf, CREATE, CUSTOMIZE, GUIDE, HOME, PALANTIR, ui } from './scenes';

const Palantir = lazy(() => import('talking-marble/palantir').then(m => ({ default: m.PalantirMarble })));
const HERO = [['listening', 3800], ['thinking', 3200], ['speaking', 5200]] as const;

/** On Home the marble has a conversation by itself: it listens, thinks, speaks. Asked for less motion, it just listens. */
export function useHero() {
  const { scene, hero } = ui.use(), on = scene === HOME;
  useEffect(() => {
    if (!on || calm()) return;
    const i = Math.max(0, HERO.findIndex(([s]) => s === hero)), t = setTimeout(() => ui.set({ hero: HERO[(i + 1) % HERO.length]![0] }), HERO[i]![1]);
    return () => clearTimeout(t);
  }, [on, hero]);
}

const Built = memo(function Built({ id, state, emotion, halo, hold }: { id: PaletteName; state: string; emotion: string | null; halo: boolean; hold: boolean }) {
  const level = useSimulatedLevel(state === 'speaking' || state === 'listening');
  return <div className="marble" data-marble={id}><TalkingMarble palette={colorsOf(id)} state={state} emotion={emotion ?? undefined} level={level} halo={halo} paused={hold} decorative /></div>;
});
const LOOK_STATES = ['idle', 'listening', 'thinking', 'searching', 'speaking'];
function Mine() {
  const { mine, look, scene, hold } = ui.use(), on = scene === CREATE || scene === GUIDE, state = on ? 'speaking' : 'idle', level = useSimulatedLevel(on);
  const presets = Object.fromEntries(LOOK_STATES.map(s => [s, look]));
  return <div className="marble" data-marble="mine"><TalkingMarble palette={mine} state={state} level={level} presets={presets} paused={hold.includes('mine')} decorative /></div>;
}
function Globe() {
  const { scene, night, nightFeeling, hold } = ui.use(), [near, setNear] = useState(false), on = scene === PALANTIR;
  useEffect(() => { if (scene >= GUIDE) setNear(true); }, [scene]); // its shader is heavy: fetched one scene early, never before
  const level = useSimulatedLevel(on && (night === 'speaking' || night === 'listening'));
  return <div className="marble" data-marble="palantir">{near && <Suspense fallback={null}><Palantir state={night} emotion={nightFeeling ?? undefined} level={level} paused={hold.includes('palantir')} watch decorative /></Suspense>}</div>;
}
export function Marbles() {
  const s = ui.use();
  const doing = (id: PaletteName) => (s.scene === CHOOSE ? (s.over === id ? 'speaking' : 'idle') : id !== s.lead ? 'idle' : s.scene === HOME ? s.hero : s.scene === CUSTOMIZE ? s.state : 'idle');
  return <>
    {BUILT_INS.map(id => <Built key={id} id={id} state={doing(id)} emotion={id === s.lead && s.scene === CUSTOMIZE ? s.emotion : null} halo={s.scene !== CUSTOMIZE || s.halo} hold={s.hold.includes(id)} />)}
    <Mine /><Globe />
  </>;
}
