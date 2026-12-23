import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

// A site dev dependency, so resolved from apps/site/.
export const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');

/** Collects console errors and warnings (Chromium's own GPU driver notes are not the page's). */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', m => {
    if (m.text().includes('GL Driver Message')) return;
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', e => errors.push(e.message));
  return errors;
}
export async function axe(page: Page, where = '') {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(v => `${where} ${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
export const noWebGL = (page: Page) => page.addInitScript(() => {
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
    const original = proto.getContext;
    proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) { return type === 'webgl2' ? null : original.call(this, type, ...rest); };
  }
});

/* A page of scenes (parts/film.ts): the home page and the Palantir's. */
export const scene = (page: Page, name: string) => page.locator(`main > section[aria-label="${name}"]`);
/** The page is resting in a scene: it is the only one that can be used, and nothing is on its way. */
export async function resting(page: Page, name: string) {
  await expect(page.locator(`main > section[aria-label="${name}"]:not([inert])`)).toHaveCount(1, { timeout: 12_000 });
  await expect(page.locator('.root')).toHaveAttribute('data-moving', 'false', { timeout: 12_000 });
}
export async function open(page: Page, path: string, first: string) { await page.goto(path); await page.locator('.root[data-moving]').waitFor({ timeout: 30_000 }); await resting(page, first); await page.evaluate(() => document.fonts.ready); }
export const radio = (page: Page, scope: string, group: string, name: string) => scene(page, scope).getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true, includeHidden: true });
/** Presses one choice, also one that has turned out of sight on a small screen. */
export const pick = (page: Page, scope: string, group: string, name: string) => radio(page, scope, group, name).evaluate(el => (el as HTMLElement).click());

/** What is wrong with the scene on the screen: words cut off, on top of each other or on the marble, controls that cannot be pressed. */
const faults = (page: Page) => page.evaluate(() => {
  type Box = { name: string; el: Element; l: number; t: number; r: number; b: number; round?: [number, number, number] };
  const out = new Set<string>(), here = document.querySelector('main > section:not([inert])')!, texts: Box[] = [], things: Box[] = [];
  const seen = (e: Element) => { let o = 1; for (let x: Element | null = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return o > 0.15 && getComputedStyle(e).clipPath === 'none' && (e as HTMLElement).offsetWidth > 0; };
  for (const part of [document.querySelector('.nav')!, here]) {
    const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode as Text, e = n.parentElement!; if (!n.data.trim() || e.closest('dialog') || !seen(e)) continue;
      const range = document.createRange(), big = parseFloat(getComputedStyle(e).fontSize) > 34; range.selectNodeContents(n);
      for (const q of range.getClientRects()) texts.push({ name: n.data.trim().slice(0, 24), el: e, l: q.left, t: q.top + (big ? q.height * 0.14 : 0), r: q.right, b: q.bottom - (big ? q.height * 0.1 : 0) });
    }
  }
  for (const e of here.querySelectorAll('.index button, .slab, .frame, .play, .disc, .rule__line, .flute')) if (seen(e)) { const q = e.getBoundingClientRect(); things.push({ name: `<${e.className || 'bead'}>`, el: e, l: q.left, t: q.top, r: q.right, b: q.bottom }); }
  for (const e of here.querySelectorAll('[data-slot]')) { const q = e.getBoundingClientRect(); things.push({ name: 'the marble', el: e, l: q.left, t: q.top, r: q.right, b: q.bottom, round: [q.left + q.width / 2, q.top + q.height / 2, q.width / 2 - 3] }); }
  const all = [...texts, ...things];
  for (const a of all) if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) out.add(`cut off: ${a.name}`);
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) {
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const m = a.round ? a : b.round ? b : null, o = m === a ? b : a;
    if (m) { const [x, y, r] = m.round!; if (Math.hypot(Math.max(o.l, Math.min(x, o.r)) - x, Math.max(o.t, Math.min(y, o.b)) - y) < r) out.add(`${o.name} on the marble`); }
    else if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) out.add(`${a.name} on ${b.name}`);
  } });
  for (const e of here.querySelectorAll('button, a')) {
    if (!seen(e)) continue; const q = e.getBoundingClientRect(), hit = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
    if (hit && !(e === hit || e.contains(hit))) out.add(`covered: ${e.textContent || e.getAttribute('aria-label')} by ${hit.className}`); if (Math.min(q.width, q.height) < 24) out.add(`too small to press: ${e.textContent}`);
  }
  return [...out];
});
/** The scene on the screen, with everything it can show: each choice of its dial, each side of its switch. */
export async function fits(page: Page, where: string) {
  await page.waitForTimeout(250); expect(await faults(page), where).toEqual([]);
  const here = page.locator('main > section:not([inert])'), sides = here.locator('.words [role="radio"]');
  for (let i = 0; i < await sides.count(); i++) {
    await sides.nth(i).evaluate(e => (e as HTMLElement).click()); const choices = here.locator('.dial [role="radio"]'), side = await sides.nth(i).textContent(), n = await choices.count();
    if (!n) { await page.waitForTimeout(80); expect(await faults(page), `${where}, ${side}`).toEqual([]); }
    for (let k = 0; k < n; k++) { await choices.nth(k).evaluate(e => (e as HTMLElement).click()); await page.waitForTimeout(50); expect(await faults(page), `${where}, ${side}: ${await choices.nth(k).textContent()}`).toEqual([]); }
  }
}
/** Every window the site should hold up in, from a small phone to a big screen. */
export const SIZES = [['a small phone', 320, 568], ['a phone', 390, 844], ['a phone on its side', 844, 390], ['a narrow window', 454, 775], ['half a laptop', 700, 760], ['a tablet', 820, 1180], ['a small laptop window', 1024, 600], ['a laptop', 1366, 768], ['a big screen', 1920, 1080]] as const;

/** axe cannot see what a canvas paints, so words are measured against the pixels really behind them. */
export async function weakWords(page: Page, where: string) {
  const words = await page.evaluate(() => {
    const out: { text: string; at: [number, number, number, number]; ink: number[]; big: boolean }[] = [], walk = document.createTreeWalker(document.querySelector('.root')!, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode, e = n.parentElement!, s = getComputedStyle(e); if (!n.textContent!.trim() || e.closest('dialog, [inert], .slab') || s.visibility === 'hidden' || s.clipPath !== 'none') continue;
      let solid = 1; for (let x: Element | null = e; x; x = x.parentElement) solid *= Number(getComputedStyle(x).opacity);
      const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect(); if (r.width < 2 || solid < 0.1) continue;
      const g = new OffscreenCanvas(1, 1).getContext('2d')!; g.fillStyle = s.color; g.fillRect(0, 0, 1, 1); const [red, green, blue, alpha] = g.getImageData(0, 0, 1, 1).data;
      out.push({ text: n.textContent!.trim().slice(0, 24), at: [r.x, r.y, r.width, r.height], ink: [red!, green!, blue!, (alpha! / 255) * solid], big: parseFloat(s.fontSize) >= 24 });
    }
    return out;
  });
  const hide = await page.addStyleTag({ content: '.root * { color: transparent !important; transition: none !important } .speech, .plan, .dial canvas { opacity: 0 !important }' });
  await page.waitForTimeout(300);
  const png = (await page.screenshot({ scale: 'css' })).toString('base64'); await hide.evaluate(e => (e as unknown as HTMLElement).remove());
  return page.evaluate(async ([png, words, where]) => {
    const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!; c.drawImage(img, 0, 0);
    const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), light = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return words.flatMap(({ text, at: [x, y, w, h], ink, big }) => {
      const d = c.getImageData(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).data, all: number[] = [], a = ink[3]!;
      for (let i = 0; i < d.length; i += 4) { const back = light(d[i]!, d[i + 1]!, d[i + 2]!), front = light(...[0, 1, 2].map(k => ink[k]! * a + d[i + k]! * (1 - a)) as [number, number, number]); all.push((Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05)); }
      all.sort((p, q) => p - q); const worst = all[Math.floor(all.length * 0.1)]!; // all but the odd glint
      return worst < (big ? 3 : 4.5) ? [`${worst.toFixed(2)} ${where}: ${text}`] : [];
    });
  }, [png, words, where] as const);
}
/** A flick as a Mac really sends it: ragged, swelling under the fingers, then a long uneven tail after they have left. */
export const flick = (page: Page, peak: number, tail = 0.4) => page.evaluate(([peak, tail]) => new Promise<void>(done => {
  const from = performance.now();
  const go = () => {
    const t = (performance.now() - from) / 1000, size = Math.abs(peak!) * (t < 0.12 ? t / 0.12 : Math.exp(-(t - 0.12) / tail!)); if (t > 0.12 && size < 0.6) return done();
    const d = Math.round(size * (0.65 + Math.random() * 0.7)) * Math.sign(peak!); if (d) document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: d, bubbles: true }));
    setTimeout(go, 8 + Math.random() * 14);
  };
  go();
}), [peak, tail]);
/** A finger on the screen. */
export async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page), touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return { async pull(a: readonly [number, number], b: readonly [number, number], steps = 12, lift = true) { await touch('touchStart', ...a); for (let i = 1; i <= steps; i++) { await touch('touchMove', a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps); await page.waitForTimeout(16); } if (lift) await touch('touchEnd'); }, lift: () => touch('touchEnd') };
}

/** Opens one of the ways in an Install scene, copies its last step from the sheet, closes it, and hands back what was copied. */
export async function take(page: Page, name: 'Prompt' | 'React' | 'HTML') {
  await scene(page, 'Install').getByRole('button', { name: new RegExp(`^${name}`) }).click();
  const sheet = page.getByRole('dialog', { name: 'How to use it' }); await expect(sheet).toHaveAttribute('data-open', '');
  await expect(sheet.getByRole('radio', { name, exact: true })).toHaveAttribute('aria-checked', 'true');
  const shown = await sheet.locator('pre').last().textContent(), copy = sheet.getByRole('button', { name: /^Copy/ }).last();
  await copy.click(); await expect(copy).toHaveText('Copied');
  const text = await page.evaluate(() => navigator.clipboard.readText()); expect(text, 'what you see is what you copy').toBe(shown);
  await page.keyboard.press('Escape'); await expect(sheet).toBeHidden(); return text;
}
/** Runs copied HTML's script just as it was pasted, on a stand-in for the element, and hands back what it set. It throws if a line does. */
export function pasted(html: string): Record<string, any> {
  const script = /<script type="module">([\s\S]*)<\/script>/.exec(html)![1]!, element = {};
  new Function('document', script.replace(/^\s*import .*$/m, ''))({ querySelector: () => element });
  return element;
}
