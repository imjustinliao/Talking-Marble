// A piece of code on glass: tinted, scrollable by keyboard, with its own Copy.
import { Copy } from './kit';
import { highlight } from './highlight';

export function Code({ code, title, glass = true }: { code: string; title: string; glass?: boolean }) {
  return (
    <figure className="code" data-glass={glass ? 'panel' : undefined}>
      <figcaption><span>{title}</span><Copy text={code} what={title} small /></figcaption>
      <pre tabIndex={0} role="region" aria-label={title}><code>{highlight(code)}</code></pre>
    </figure>
  );
}
