// Create: four drops of colour and six ways to move, mixed straight into the marble and the page around it.
import { useState } from 'react';
import { resolveState } from 'talking-marble';
import { ResetIcon, ShuffleIcon } from '../kit/icons';
import { Button, Slider, Switch } from '../kit/kit';
import type { Colors } from '../palettes';
import { hexToLch, lchToHex } from '../stone/worlds';
import { CLAY, GUIDE, made, ui } from './scenes';
import type { Stage } from './stage';

const DROPS = ['Ground', 'First', 'Second', 'Third'];
/** The six dials that change a marble the most (packages/core/spec.md › Parameters); untouched, each is as `speaking` has it. */
const DIALS = [
  { key: 'speed', label: 'Speed', max: 4 }, { key: 'turbulence', label: 'Folds', max: 1 }, { key: 'veins', label: 'Veins', max: 1 },
  { key: 'breath', label: 'Breath', max: 1 }, { key: 'glow', label: 'Glow', max: 1 }, { key: 'reactivity', label: 'Voice', max: 1 },
] as const;
const REST = resolveState('speaking');
const MOST = 0.24;
const ramp = (at: (t: number) => string) => `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => at(i / 12)).join(', ')})`;

/** Four colours that belong together: one hue, two others at a pleasing distance round the wheel, and a light ground. */
function anyColors(): Colors {
  const h = Math.random() * 360, gap = [30, 60, 120, 150, 180][Math.floor(Math.random() * 5)]!, r = (a: number, b: number) => a + Math.random() * (b - a);
  return [lchToHex([r(0.94, 0.98), 0.02, h]), lchToHex([r(0.6, 0.72), r(0.15, 0.21), h]), lchToHex([r(0.32, 0.5), r(0.09, 0.15), h + gap]), lchToHex([r(0.8, 0.88), r(0.1, 0.16), h - gap * 0.6])];
}

export function Create({ stage }: { stage: Stage | null }) {
  const { mine, look, ...rest } = ui.use(), [tab, setTab] = useState<'color' | 'motion'>('color'), [drop, setDrop] = useState(1);
  // The drop's own hue is remembered, so a colour taken to grey and back does not lose it.
  const [hue, setHue] = useState(0), lch = hexToLch(mine[drop]!), [l, c] = lch, h = c < 0.012 ? hue : (lch[2] + 360) % 360;
  const mix = (L: number, C: number, H: number) => { setHue(H); const next = [...mine] as Colors; next[drop] = lchToHex([L, C, H]); ui.set({ mine: next, mixing: true }); };
  const turn = (H: number) => mix(Math.min(0.9, Math.max(0.3, l)), Math.max(0.1, c), H); // a hue shows only with some colour in it
  return <>
    <div className="show"><i className="show__marble" data-slot="mine" /></div>
    <div className="side" data-read>
      <h2 className="title" data-in="0" data-glass="type">Create</h2>
      <div className="tabs" data-in="1"><Switch label="What to change" options={[{ value: 'color', label: 'Color' }, { value: 'motion', label: 'Motion' }]} value={tab} onPick={setTab} /></div>
      <div className={`mixer mixer--${tab}`} data-in="2">
        {tab === 'color' ? <>
          <div className="drops" role="radiogroup" aria-label="Color to change">
            {DROPS.map((name, i) => <button key={name} type="button" role="radio" aria-checked={i === drop} aria-label={`${name}, ${mine[i]}`} className="drop" style={{ background: mine[i] }} onClick={() => setDrop(i)} />)}
          </div>
          <Slider label="Hue" min={0} max={360} step={1} value={h} onChange={turn} track={ramp(t => lchToHex([0.7, 0.16, t * 360]))} />
          <Slider label="Vivid" min={0} max={MOST} step={0.002} value={Math.min(MOST, c)} onChange={v => mix(l, v, h)} track={ramp(t => lchToHex([Math.min(0.85, Math.max(0.45, l)), t * MOST, h]))} say={`${Math.round((c / MOST) * 100)}%`} />
          <Slider label="Light" min={0.12} max={0.98} step={0.005} value={l} onChange={v => mix(v, c, h)} track={ramp(t => lchToHex([0.12 + t * 0.86, Math.min(c, 0.14), h]))} say={`${Math.round(l * 100)}%`} />
        </> : DIALS.map(d => <Slider key={d.key} label={d.label} min={0} max={d.max} value={look[d.key] ?? REST[d.key]} onChange={v => ui.set({ look: { ...look, [d.key]: Math.round(v * 100) / 100 } })} />)}
      </div>
      <div className="row" data-in="3">
        <Button lit onClick={() => stage?.pager.go(GUIDE)}>Use it</Button>
        <Button icon={<ShuffleIcon />} onClick={() => ui.set({ mine: anyColors(), mixing: false })}>Shuffle</Button>
        <Button round label="Reset" icon={<ResetIcon />} disabled={!made({ mine, look })} onClick={() => ui.set({ mine: CLAY, look: {}, mixing: false })} />
      </div>
    </div>
    <span className="sr" aria-live="polite">{rest.scene === 3 && tab === 'color' ? `${DROPS[drop]} ${mine[drop]}` : ''}</span>
  </>;
}
