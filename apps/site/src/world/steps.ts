// One gesture, one scene. The page itself never scrolls: a wheel turn, a trackpad flick, a swipe or a key asks for the
// next scene, and the engine starts it once this one has been seen. So no scene can be flown past.
export interface Steps { by(n: 1 | -1): void; end(last: boolean): void }

const ENOUGH = 20; // px of wheel before it counts as meant
const SWIPE = 36; // px of finger

/** Something under the pointer that can still scroll that way itself, such as a long piece of code. */
function scrolls(target: EventTarget | null, down: boolean) {
  for (let el = target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 1) return true;
  }
  return false;
}

export function listenForSteps(steps: Steps) {
  let last = 0, tail = 0, sum = 0, spent = false, inside = false;
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return; // a pinch, or sideways
    const now = performance.now(), size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1);
    // A flick keeps sending ever smaller turns after the fingers have left. Those belong to the flick; a pause, or a turn
    // no smaller than the ones before it, is a hand asking again.
    const fresh = now - last > 140 || (size > 12 && size >= tail);
    if (now - last > 140) { sum = 0; tail = 0; inside = scrolls(e.target, e.deltaY > 0); spent = false; }
    last = now; tail = tail ? tail * 0.8 + size * 0.2 : size;
    if (inside) return;
    if (spent && fresh) { spent = false; sum = 0; }
    if (spent) return;
    sum += Math.sign(e.deltaY) * size;
    if (Math.abs(sum) < ENOUGH) return;
    spent = true; steps.by(sum > 0 ? 1 : -1);
  };

  let y0: number | null = null, x0 = 0;
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0]!;
    y0 = e.touches.length > 1 || (e.target as Element).closest?.('input, .cpick__pop') ? null : t.clientY; x0 = t.clientX;
  };
  const onMove = (e: TouchEvent) => {
    if (y0 === null) return;
    const dy = y0 - e.touches[0]!.clientY, dx = x0 - e.touches[0]!.clientX;
    if (Math.abs(dy) < SWIPE || Math.abs(dx) > Math.abs(dy)) return;
    if (!scrolls(e.target, dy > 0)) steps.by(dy > 0 ? 1 : -1);
    y0 = null; // one swipe, one scene
  };

  const onKey = (e: KeyboardEvent) => {
    const at = e.target as Element;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || at.closest?.('input, pre, [role="slider"], [role="dialog"]')) return;
    if (e.key === ' ' && at.closest?.('button, a')) return;
    const way = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === ' ' ? -1 : 0;
    if (way) { e.preventDefault(); steps.by(way); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); steps.end(e.key === 'End'); }
  };
  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('touchstart', onTouch, { passive: true });
  addEventListener('touchmove', onMove, { passive: true });
  addEventListener('keydown', onKey);
  return () => { removeEventListener('wheel', onWheel); removeEventListener('touchstart', onTouch); removeEventListener('touchmove', onMove); removeEventListener('keydown', onKey); };
}
