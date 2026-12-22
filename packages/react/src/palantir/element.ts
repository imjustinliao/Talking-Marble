import { TalkingMarbleElement } from '../element';
import { palantir } from './edition';

/**
 * `<palantir-marble>`: the special edition as a Web Component. The same attributes and properties as
 * `<talking-marble>`, plus `watch` (the Eye follows the pointer).
 */
export class PalantirMarbleElement extends TalkingMarbleElement {
  static override edition = palantir;
  static override observedAttributes = [...TalkingMarbleElement.observedAttributes, 'watch'];
}

/** Registers the element under `tag` (default `palantir-marble`), once; safe to call on a server, where it does nothing. */
export function definePalantirMarble(tag = 'palantir-marble'): void {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  customElements.define(tag, tag === 'palantir-marble' ? PalantirMarbleElement : class extends PalantirMarbleElement {});
}

definePalantirMarble();

declare global {
  interface HTMLElementTagNameMap { 'palantir-marble': PalantirMarbleElement }
}
