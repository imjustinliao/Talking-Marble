import { memo, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { TalkingMarble, type OrbPreset } from 'talking-marble';
import { PalantirMarble } from 'talking-marble/palantir';
import { useSimulatedLevel } from '../simulated';
import { startEngine, type Cast, type Scene } from './engine';

export interface Role { state: string; emotion?: string | null; presets?: Record<string, OrbPreset>; talks: boolean }

/** One of the six: the real component, bending the world and the words behind it. */
const Glass = memo(function Glass({ role, palette, paused, backdrop }: { role: Role; palette: string[]; paused: boolean; backdrop: RefObject<HTMLCanvasElement | null> }) {
  const level = useSimulatedLevel(role.talks && !paused);
  return <TalkingMarble state={role.state} emotion={role.emotion} presets={role.presets} level={level} palette={palette as [string, string, string, string]} halo={false} backdrop={backdrop} paused={paused} decorative />;
});
const Stone = memo(function Stone({ state, talks, paused }: { state: string; talks: boolean; paused: boolean }) {
  const level = useSimulatedLevel(talks && !paused);
  return <PalantirMarble state={state} level={level} watch paused={paused} decorative />;
});

/** The page's one world: the stone, the picture the glass bends, and the marbles standing in it. */
export function World({ scene, cast, hero, palantirState, names, onScene, onPick, onHero, children }: {
  scene: Scene; cast: Cast; hero: Role; palantirState: string; names: string[];
  onScene: (s: Scene) => void; onPick: (i: number) => void; onHero: () => void; children?: ReactNode;
}) {
  const world = useRef<HTMLCanvasElement>(null), mirror = useRef<HTMLCanvasElement>(null), palantir = useRef<HTMLDivElement>(null);
  const balls = useRef<HTMLElement[]>([]);
  const engine = useRef<ReturnType<typeof startEngine> | null>(null);
  useLayoutEffect(() => {
    engine.current = startEngine({ world: world.current!, mirror: mirror.current!, balls: balls.current, palantir: palantir.current! }, onScene);
    return () => engine.current?.dispose();
    // Started once; the cast below keeps it in step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { engine.current?.setCast(cast); }, [cast]);
  const rest: Role = { state: 'idle', talks: false };
  const picking = scene.shot === 'styles';
  return (
    <>
      <canvas ref={world} className="world" aria-hidden="true" />
      <canvas ref={mirror} className="mirror" aria-hidden="true" />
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
              <Glass role={chosen ? hero : rest} palette={colors} backdrop={mirror} paused={cast.paused || !(chosen ? scene.home : scene.six)} />
            </button>
          );
        })}
        <div className="ball ball--palantir" ref={palantir}>
          <Stone state={palantirState} talks={palantirState === 'speaking' || palantirState === 'listening'} paused={cast.paused || !scene.palantir} />
        </div>
      </div>
      {children}
    </>
  );
}
