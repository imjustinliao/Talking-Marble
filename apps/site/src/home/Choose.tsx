import { useEffect, useMemo, useRef, useState } from 'react';

const W = 132, H = 48, RIM = 20, PULL = 26; // px; PULL: how far the edge bends what is under it

/** How a drop of glass this size bends the picture, as a map for `feDisplacementMap`: nothing in the middle, hard at the edge. */
function lens() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!, img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // From the nearest point of the pill's spine: its ends are round, its sides straight.
    const px = x + 0.5 - W / 2, dy = y + 0.5 - H / 2, dx = px - Math.max(H / 2 - W / 2, Math.min(W / 2 - H / 2, px));
    const far = Math.hypot(dx, dy) || 1, e = Math.min(1, Math.max(0, 1 - (H / 2 - far) / RIM)), bend = 1 - Math.sqrt(1 - e * e);
    img.data.set([128 - (dx / far) * bend * 127, 128 - (dy / far) * bend * 127, 128, 255], (y * W + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

/**
 * Over the six, the mouse turns into a drop of glass that says what a press will do: "Choose one" on the stone, the
 * marble's own name on a marble. It is only the look of the cursor: the marbles are ordinary buttons, for keys too.
 */
export function Choose({ on, names }: { on: boolean; names: string[] }) {
  const el = useRef<HTMLDivElement>(null), at = useRef<{ x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null); // a name, '' for the stone, null while there is no drop
  const [pressed, setPressed] = useState(false);
  // Only Chromium can bend what is behind an element; the others frost it (home.css).
  const map = useMemo(() => ('userAgentData' in navigator ? lens() : null), []);
  useEffect(() => {
    const look = () => {
      const p = at.current, hit = p && document.elementFromPoint(p.x, p.y);
      if (p && el.current) el.current.style.transform = `translate3d(${p.x - W / 2}px, ${p.y - H / 2}px, 0)`;
      const ball = hit?.closest('.ball');
      setOver(!on || !hit || (!ball && hit.closest('a, button, input, .run')) ? null : ball?.getAttribute('aria-label') ?? '');
    };
    const move = (e: PointerEvent) => { at.current = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; if (on) look(); };
    const down = (e: PointerEvent) => { move(e); setPressed(e.pointerType === 'mouse'); }, up = () => setPressed(false);
    const gone = () => { at.current = null; setOver(null); };
    // It forms as the camera settles, and the marbles drift under a resting hand.
    const forming = on ? window.setInterval(look, 400) : 0;
    if (!on) setOver(null);
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down, { passive: true }); addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', gone);
    return () => {
      clearInterval(forming);
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', gone);
    };
  }, [on]);
  const shown = over !== null;
  useEffect(() => { document.documentElement.classList.toggle('choosing', shown); }, [shown]);
  const said = useRef('Choose one'); // it keeps its word while it melts away
  if (over !== null) said.current = over && names.includes(over) ? over : 'Choose one';
  return (
    <div ref={el} className="choose" data-on={shown} aria-hidden="true">
      {map && (
        <svg width="0" height="0"><filter id="drop" filterUnits="userSpaceOnUse" x="0" y="0" width={W} height={H} colorInterpolationFilters="sRGB">
          <feImage href={map} x="0" y="0" width={W} height={H} result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={PULL * 2} xChannelSelector="R" yChannelSelector="G" />
        </filter></svg>
      )}
      <span className={`drop${map ? ' drop--lens' : ''}`} data-pressed={pressed}><b>{said.current}</b></span>
    </div>
  );
}
