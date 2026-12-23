import { memo, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { TalkingMarble, type OrbPreset } from 'talking-marble';
import { PalantirMarble } from 'talking-marble/palantir';
import { useSimulatedLevel } from '../simulated';
import { startStage, type Cast, type Scene } from './stage';

export interface Role { state: string; emotion?: string | null; presets?: Record<string, OrbPreset>; talks: boolean }

/** One of the six: the real component. */
const Marble = memo(function Marble({ role, palette, paused }: { role: Role; palette: string[]; paused: boolean }) {
  const level = useSimulatedLevel(role.talks && !paused);
  return <TalkingMarble state={role.state} emotion={role.emotion} presets={role.presets} level={level} palette={palette as [string, string, string, string]} halo={false} paused={paused} decorative />;
});
const Stone = memo(function Stone({ state, emotion, talks, paused }: { state: string; emotion: string | null; talks: boolean; paused: boolean }) {
  const level = useSimulatedLevel(talks && !paused);
  return <PalantirMarble state={state} emotion={emotion} level={level} watch paused={paused} decorative />;
});

/** The page's one world: the stone, and the marbles standing in it. */
export function World({ scene, cast, hero, palantirState, palantirEmotion, names, onScene, onPick, onHero, children }: {
  scene: Scene; cast: Cast; hero: Role; palantirState: string; palantirEmotion: string | null; names: string[];
  onScene: (s: Scene) => void; onPick: (i: number) => void; onHero: () => void; children?: ReactNode;
}) {
  const world = useRef<HTMLCanvasElement>(null), palantir = useRef<HTMLDivElement>(null);
  const balls = useRef<HTMLElement[]>([]);
  const stage = useRef<ReturnType<typeof startStage> | null>(null);
  useLayoutEffect(() => {
    stage.current = startStage({ world: world.current!, balls: balls.current, palantir: palantir.current! }, onScene);
    return () => stage.current?.dispose();
    // Started once; the cast below keeps it in step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { stage.current?.setCast(cast); }, [cast]);
  const rest: Role = { state: 'idle', talks: false };
  const picking = scene.shot === 'styles';
  return (
    <>
      <canvas ref={world} className="world" aria-hidden="true" />
      <div className="balls">
        {cast.colors.map((colors, i) => {
          const chosen = i === cast.chosen;
          return (
            <button
              key={names[i]} type="button" className="ball" ref={el => { if (el) balls.current[i] = el; }}
              tabIndex={picking || (chosen && scene.home) ? 0 : -1}
              aria-label={picking ? names[i] : 'Hear it speak'} aria-pressed={picking ? chosen : hero.talks}
              onClick={() => (picking ? onPick(i) : onHero())}
            >
              <Marble role={chosen ? hero : rest} palette={colors} paused={cast.paused || !(chosen ? scene.home : scene.six)} />
            </button>
          );
        })}
        <div className="ball ball--palantir" ref={palantir}>
          <Stone state={palantirState} emotion={palantirEmotion} talks={palantirState === 'speaking' || palantirState === 'listening'} paused={cast.paused || !scene.palantir} />
        </div>
      </div>
      {children}
    </>
  );
}
