// The pieces of glass on the page, found by `data-glass`, and how each answers a hand: something to press fills with ink
// from the very point it was touched (`data-ink`), and any other glass glows there.
import { calm, ease } from '../kit/tick';
import type { Piece } from './stone';

/** How visible a scene, or a part of one (`data-in`), is, 0–1. The stage sets it. */
export const shown = new WeakMap<Element, number>();
const PART = '[data-in], [data-scene]';
const chain = (el: Element) => { const up: Element[] = []; for (let a: Element | null = el.closest(PART); a; a = a.parentElement?.closest(PART) ?? null) up.push(a); return up; };

export function createPieces() {
  let list: (Piece & { up: Element[]; litTo: () => boolean })[] = [], stale = true;
  const kept = new Map<HTMLElement, (typeof list)[number]>(), hand: [number, number] = [-999, -999];
  const watch = new MutationObserver(() => { stale = true; });
  watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-glass', 'class'] });
  const resized = () => { stale = true; };
  const refresh = () => {
    stale = false; list = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-glass]')) {
      const old = kept.get(el), kind = el.dataset.glass!;
      const piece = old ?? { el, kind, round: 0, alpha: 1, lit: el.hasAttribute('data-lit') ? 1 : 0, ink: { x: 0, y: 0, spread: 0, to: 0, glow: 0, glowTo: 0 }, up: [], litTo: () => el.hasAttribute('data-lit') };
      piece.kind = kind; piece.round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; piece.up = chain(el);
      kept.set(el, piece); list.push(piece);
    }
    for (const el of kept.keys()) if (!el.isConnected) kept.delete(el);
  };
  const at = (e: Event) => { const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-glass]'); return el ? kept.get(el) : undefined; };
  const drop = (p: Piece, x?: number, y?: number) => {
    const r = p.el.getBoundingClientRect();
    p.ink.x = (x ?? r.left + r.width / 2) - r.left - r.width / 2; p.ink.y = (y ?? r.top + r.height / 2) - r.top - r.height / 2;
    p.ink.glowTo = 1; if ('ink' in p.el.dataset) p.ink.to = 1;
  };
  const dry = (p: Piece) => { p.ink.to = 0; p.ink.glowTo = 0; };
  const on = (e: PointerEvent) => { const p = at(e); if (!p || e.pointerType === 'touch') return; if (!(e.relatedTarget as Element | null) || !p.el.contains(e.relatedTarget as Element)) drop(p, e.clientX, e.clientY); };
  const off = (e: PointerEvent) => { const p = at(e); if (!p) return; if (!(e.relatedTarget as Element | null) || !p.el.contains(e.relatedTarget as Element)) { const r = p.el.getBoundingClientRect(); p.ink.x = e.clientX - r.left - r.width / 2; p.ink.y = e.clientY - r.top - r.height / 2; dry(p); } };
  const down = (e: PointerEvent) => { const p = at(e); if (p && e.pointerType === 'touch') { drop(p, e.clientX, e.clientY); setTimeout(() => dry(p), 420); } };
  const focus = (e: FocusEvent) => { const p = at(e); if (p && (e.target as Element).matches(':focus-visible')) drop(p); };
  const blur = (e: FocusEvent) => { const p = at(e); if (p) dry(p); };
  const move = (e: PointerEvent) => { if (e.pointerType !== 'touch') { hand[0] = e.clientX; hand[1] = e.clientY; } };
  addEventListener('pointerover', on); addEventListener('pointerout', off); addEventListener('pointerdown', down);
  addEventListener('focusin', focus); addEventListener('focusout', blur); addEventListener('pointermove', move, { passive: true }); addEventListener('resize', resized);
  return {
    hand,
    /** The pieces as they are now; `busy` while any is still changing. */
    step(dt: number) {
      if (stale) refresh();
      const still = calm(); let busy = false;
      for (const p of list) {
        p.alpha = p.up.reduce((a, el) => a * (shown.get(el) ?? 1), 1);
        const was = p.ink.spread + p.ink.glow + p.lit;
        p.ink.spread = still ? p.ink.to : ease(p.ink.spread, p.ink.to, p.ink.to ? 5.2 : 7.5, dt); p.ink.glow = ease(p.ink.glow, p.ink.glowTo, 9, dt);
        p.lit = still ? +p.litTo() : ease(p.lit, +p.litTo(), 10, dt);
        if (p.ink.spread < 0.004 && !p.ink.to) p.ink.spread = 0;
        if (p.ink.spread > 0 || Math.abs(was - p.ink.spread - p.ink.glow - p.lit) > 1e-4) busy = true;
      }
      return { list: list as readonly Piece[], busy };
    },
    stop() {
      watch.disconnect(); removeEventListener('pointerover', on); removeEventListener('pointerout', off); removeEventListener('pointerdown', down);
      removeEventListener('focusin', focus); removeEventListener('focusout', blur); removeEventListener('pointermove', move); removeEventListener('resize', resized);
    },
  };
}
