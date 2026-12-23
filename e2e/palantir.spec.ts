// The Palantir special edition (F-119): the element beside the marble on one engine, and its page.
import { createRequire } from 'node:module';
import { devices, type Locator, type Page } from '@playwright/test';
import { expect, test } from '../packages/react/test/page/fixture';
import { trackErrors } from './site-helpers';

// A site dev dependency, so resolved from apps/site/ (as site-page.spec.ts does).
const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');

const SITE = '/palantir/';
/** Mean brightness (0–255) of the middle of an element, as painted. */
async function glow(page: Page, target: Locator) {
  const png = (await target.screenshot()).toString('base64');
  return page.evaluate(async data => {
    const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0, 32, 32);
    const px = ctx.getImageData(6, 6, 20, 20).data;
    let s = 0;
    for (let i = 0; i < px.length; i += 4) s += Math.max(px[i]!, px[i + 1]!, px[i + 2]!);
    return s / (px.length / 4);
  }, png);
}
const pick = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true, includeHidden: true }).evaluate(el => (el as HTMLElement).click());

test('<palantir-marble> and <talking-marble> draw side by side from one WebGL context', async ({ page, testPage }) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    (window as never as { gl: number }).gl = 0;
    for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
      const original = proto.getContext;
      proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) {
        if (type === 'webgl2') (window as never as { gl: number }).gl++;
        return original.call(this, type, ...rest);
      };
    }
  });
  await page.goto(`${testPage}palantir.html`);
  const [a, b, c] = ['#a', '#b', '#c'].map(id => page.locator(id)) as [Locator, Locator, Locator];
  for (const el of [a, b, c]) await expect(el).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(a).toHaveAttribute('data-edition', 'palantir');
  expect(await c.getAttribute('data-edition')).toBeNull();
  expect(await page.evaluate(() => (window as never as { gl: number }).gl)).toBe(1);
  // The size asked for, light and all: nothing spills out of the box.
  expect(await a.evaluate(el => [el.getBoundingClientRect().width, el.getBoundingClientRect().height].map(Math.round))).toEqual([200, 200]);
  await page.waitForTimeout(800);
  // Burning while it speaks, black at rest, burning again; it moves.
  const lit = await glow(page, a);
  const one = await a.screenshot(); await page.waitForTimeout(300);
  expect(one.equals(await a.screenshot())).toBe(false);
  await a.evaluate(el => { el.setAttribute('state', 'idle'); el.removeAttribute('level'); });
  await expect.poll(() => glow(page, a), { timeout: 10_000 }).toBeLessThan(lit * 0.4);
  await a.evaluate(el => el.setAttribute('state', 'thinking'));
  await expect.poll(() => glow(page, a), { timeout: 10_000 }).toBeGreaterThan(lit * 0.5);
  expect(errors).toEqual([]);
});

test('reduced motion holds the stone still; without WebGL2 a picture of it stands in', async ({ page, testPage }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${testPage}palantir.html`);
  const a = page.locator('#a');
  await expect(a).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page.waitForTimeout(2500);
  const still = await a.screenshot(); await page.waitForTimeout(400);
  expect(still.equals(await a.screenshot())).toBe(true);

  await page.addInitScript(() => {
    for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
      const original = proto.getContext;
      proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) { return type === 'webgl2' ? null : original.call(this, type, ...rest); };
    }
  });
  await page.reload();
  await expect(a).toHaveAttribute('data-ready', 'false');
  expect(await glow(page, a)).toBeGreaterThan(20);
});

test('its page: the stone tells its own story, then obeys the switches; the code for React and HTML; axe clean', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(SITE);
  const stone = page.getByTestId('palantir').locator('[data-talking-marble]');
  await expect(stone).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(stone).toHaveAttribute('data-state', 'connecting', { timeout: 10_000 });
  await pick(page, 'State', 'Speaking');
  await expect(stone).toHaveAttribute('aria-label', /^Palantir, speaking/);
  await pick(page, 'Emotion', 'Surprised');
  await expect(stone).toHaveAttribute('aria-label', /surprised/);
  await expect(page.locator('figure.code pre')).toContainText('talking-marble/palantir');
  await page.getByRole('radio', { name: 'HTML', exact: true }).click();
  await expect(page.locator('figure.code pre')).toContainText('<palantir-marble');
  await expect(page.getByText(/Not affiliated/)).toBeVisible();
  await page.waitForTimeout(1000); // the switch has turned, and its words have come and gone
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(errors).toEqual([]);
});

for (const name of ['iPhone 13', 'iPad (gen 7)'] as const) {
  test.describe(name, () => {
    const { defaultBrowserType: _, ...device } = devices[name];
    test.use(device);
    test(`${name}: its page fits, no sideways scroll, the controls on the first screen`, async ({ page }) => {
      await page.goto(SITE);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      const box = (await page.getByRole('radiogroup', { name: 'State', exact: true }).boundingBox())!;
      expect(box.y + box.height).toBeLessThan(page.viewportSize()!.height);
    });
  });
}
