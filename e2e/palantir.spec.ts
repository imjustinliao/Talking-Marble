// The Palantir special edition (F-119): the element beside the marble on one engine, and its page.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../packages/react/test/page/fixture';
import { axe, fits, open, pasted, pick, resting, scene, SIZES, trackErrors, weakWords } from './site-helpers';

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

test('its page: the stone tells its own story, then obeys the dial; one press copies the code for React or HTML', async ({ page, context }) => {
  test.setTimeout(60_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = trackErrors(page);
  await open(page, SITE, 'Palantir');
  const stone = page.getByTestId('palantir').locator('[data-talking-marble]');
  await expect(stone).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(stone).toHaveAttribute('data-state', 'connecting', { timeout: 10_000 });
  await expect(page.getByText('A haze gathers')).toBeVisible();
  await pick(page, 'Palantir', 'State', 'Speaking');
  await expect(stone).toHaveAttribute('aria-label', /^Palantir, speaking/);
  await expect(page.getByText('The Eye is on you')).toBeVisible();
  await scene(page, 'Palantir').getByRole('radio', { name: 'Emotion' }).click();
  await pick(page, 'Palantir', 'Emotion', 'Surprised');
  await expect(stone).toHaveAttribute('aria-label', /surprised/);
  await page.waitForTimeout(6000); // it no longer goes on by itself
  await expect(stone).toHaveAttribute('data-state', 'speaking');
  await page.getByRole('button', { name: 'Install' }).click();
  await resting(page, 'Install');
  for (const [name, has] of [['Prompt', 'seeing-stone'], ['React', "from 'talking-marble/palantir'"], ['HTML', '<palantir-marble']] as const) {
    await scene(page, 'Install').getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(has);
  }
  expect(pasted(await page.evaluate(() => navigator.clipboard.readText())).state).toBe('listening'); // the HTML, the last one copied, runs as it is
  await expect(page.getByText(/Not affiliated/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('its page: axe clean and every word can be read, on a laptop and a phone', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const [path, name] of [[SITE, 'Palantir'], [`${SITE}#install`, 'Install']] as const) {
      await page.goto('about:blank'); await open(page, path, name); await page.waitForTimeout(1200);
      await axe(page, `${name} ${w}`); expect(await weakWords(page, `${name} ${w}`)).toEqual([]);
    }
  }
});

for (const [name, w, h] of SIZES) {
  test(`its page on ${name} (${w} × ${h}): everything fits, whatever is chosen`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [path, id] of [[SITE, 'Palantir'], [`${SITE}#install`, 'Install']] as const) { await page.goto('about:blank'); await open(page, path, id); await fits(page, id); }
  });
}
