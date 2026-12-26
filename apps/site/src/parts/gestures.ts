// What the visitor's hands do, told to the pager (pager.ts).
import type { Pager } from './pager';

/** Something under the pointer that can still scroll that way itself, such as a long piece of code. */
function scrolls(target: EventTarget | null, down: boolean) {
  for (let el = target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 1) return true;
  }
  return false;
}

export function listen(pager: Pager, count: number) {
  let last = -999, own = false; // `own`: this gesture belongs to something that scrolls by itself
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.target as Element).closest?.('dialog')) return; // a pinch, sideways, or over the menu
    if (e.timeStamp - last > 130) own = scrolls(e.target, e.deltaY > 0);
    last = e.timeStamp;
    if (!own) pager.wheel(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1), e.timeStamp / 1000);
  };

  let finger: { x: number; y: number; ours: boolean | null } | null = null, speed = 0, was = { y: 0, at: 0 };
  const reach = () => innerHeight * 0.62; // a swipe this long is a whole scene
  const onTouch = (e: TouchEvent) => {
    const a = e.touches[0]!, off = e.touches.length > 1 || (e.target as Element).closest?.('input, dialog, [data-own]');
    if (off && finger?.ours) pager.release(0);
    finger = off ? null : { x: a.clientX, y: a.clientY, ours: null };
    was = { y: a.clientY, at: e.timeStamp }; speed = 0;
  };
  const onMove = (e: TouchEvent) => {
    if (!finger || finger.ours === false) return;
    const a = e.touches[0]!, dy = finger.y - a.clientY, dx = finger.x - a.clientX;
    if (finger.ours === null) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || scrolls(e.target, dy > 0) || !pager.grab()) { finger.ours = false; return; }
      finger.ours = true; finger.y -= Math.sign(dy) * 8; // all the rest of the way counts: a busy phone may report a whole flick as this one move
    }
    if (e.cancelable) e.preventDefault();
    const ms = Math.max(1, e.timeStamp - was.at);
    speed += ((was.y - a.clientY) / reach() / (ms / 1000) - speed) * Math.min(1, ms / 40);
    was = { y: a.clientY, at: e.timeStamp };
    pager.drag((finger.y - a.clientY) / reach());
  };
  const onLift = (e: TouchEvent) => { if (finger?.ours) pager.release(e.timeStamp - was.at > 90 ? 0 : speed); finger = null; };

  const onKey = (e: KeyboardEvent) => {
    const at = e.target as Element;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || at.closest?.('input, dialog, [role="slider"]')) return;
    if (e.key === ' ' && at.closest?.('button, a')) return;
    const way = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === ' ' ? -1 : 0;
    if (way) { e.preventDefault(); pager.by(way); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pager.go(e.key === 'End' ? count - 1 : 0); }
  };
  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('touchstart', onTouch, { passive: true });
  addEventListener('touchmove', onMove, { passive: false });
  addEventListener('touchend', onLift); addEventListener('touchcancel', onLift);
  addEventListener('keydown', onKey);
  return () => {
    removeEventListener('wheel', onWheel); removeEventListener('touchstart', onTouch); removeEventListener('touchmove', onMove);
    removeEventListener('touchend', onLift); removeEventListener('touchcancel', onLift); removeEventListener('keydown', onKey);
  };
}
