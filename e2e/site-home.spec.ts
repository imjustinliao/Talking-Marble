// The home page (F-120): one world of stone and glass, travelled by scrolling. Its words are ordinary HTML, its
// marbles are the real component, and it holds up without motion, without WebGL and on a phone.
import { createRequire } from 'node:module';
import { devices, expect, test, type Page } from '@playwright/test';
import { trackErrors } from './site-helpers';

const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');
const SHOTS = ['top', 'speak', 'styles', 'make', 'palantir', 'guide'];

const ready = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-world', 'on', { timeout: 20_000 });
/** Scrolls straight to a share of a shot's hold and waits for the page to say it is there. */
async function at(page: Page, id: string, share = 0.5) {
  await page.evaluate(([id, k]) => { const el = document.getElementById(id as string)!; scrollTo(0, el.offsetTop + (el.offsetHeight - innerHeight) * (k as number)); }, [id, share] as const);
  await expect(page.locator('html')).toHaveAttribute('data-shot', id);
  await expect(page.locator(`#${id} .pane--front`)).toHaveCSS('opacity', '1');
}
const chosen = (page: Page) => page.locator('.ball:not(.ball--palantir)').first().locator('[data-talking-marble]');
const noWebGL = (page: Page) => page.addInitScript(() => {
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
    const original = proto.getContext;
    proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) { return type === 'webgl2' ? null : original.call(this, type, ...rest); };
  }
});

test('it opens on the marble between its two words, and every part of the page is one scroll', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Talking Marble');
  await ready(page);
  await expect(chosen(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await page.locator('main > section').evaluateAll(els => els.map(e => e.id))).toEqual(SHOTS);
  for (const id of SHOTS) await at(page, id);
  expect(errors).toEqual([]);
});

test('the marble stands exactly where the scene draws its shadow: between the words, and never over a control', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const ball = (await page.locator('.ball').first().boundingBox())!;
  expect(Math.abs(ball.x + ball.width / 2 - 720)).toBeLessThan(40);
  expect(ball.width).toBeGreaterThan(280);
  for (const link of await page.locator('.intro a').all()) {
    const b = (await link.boundingBox())!;
    expect(b.x >= ball.x + ball.width || b.x + b.width <= ball.x || b.y >= ball.y + ball.height).toBe(true);
  }
});

test('the nav travels to each part, and any scroll of the visitor’s own takes over', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await ready(page);
  const nav = page.getByRole('navigation', { name: 'Page' });
  await expect(nav.getByRole('link')).toHaveText(['Speak', 'Styles', 'Make', 'Palantir', 'Guide']);
  await nav.getByRole('link', { name: 'Styles' }).click();
  await expect(nav.getByRole('link', { name: 'Styles' })).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });
  await expect(page).toHaveURL(/#styles$/);
  await nav.getByRole('link', { name: 'Guide' }).click();
  await page.waitForTimeout(500);
  await page.mouse.wheel(0, -40);
  await page.waitForTimeout(300);
  const stopped = await page.evaluate(() => scrollY);
  await page.waitForTimeout(600);
  expect(Math.abs((await page.evaluate(() => scrollY)) - stopped)).toBeLessThan(60);
});

test('a fast scroll (F-122): the words never move, one shot’s at a time, none while flying past, then those of the place it lands', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const seen = await page.evaluate(async () => {
    const panes = [...document.querySelectorAll<HTMLElement>('.pane--front')], log: { tops: number[]; ids: string[]; far: boolean }[] = [];
    const end = document.documentElement.scrollHeight - innerHeight, from = performance.now();
    await new Promise<void>(done => {
      const frame = () => {
        const t = Math.min(1, (performance.now() - from) / 900); // the whole page in under a second
        scrollTo(0, end * t);
        const up = panes.filter(p => getComputedStyle(p).visibility === 'visible' && Number(p.style.opacity) > 0.05);
        log.push({ tops: up.map(p => Math.round(p.getBoundingClientRect().top)), ids: up.map(p => p.parentElement!.id), far: t > 0.45 && t < 1 });
        if (t < 1) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    return log;
  });
  expect(seen.flatMap(s => s.tops).every(top => top === 0), 'words stand still').toBe(true);
  expect(Math.max(...seen.map(s => s.ids.length)), 'one shot at a time').toBeLessThanOrEqual(1);
  expect(seen.filter(s => s.far).flatMap(s => s.ids), 'no words on the way').toEqual([]);
  await expect(page.locator('html')).toHaveAttribute('data-shot', 'guide');
  await expect(page.locator('#guide .pane--front')).toHaveCSS('opacity', '1');
});

test('speak: scrolling tells the four states, and the marble does each', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  for (const [i, state] of ['listening', 'thinking', 'searching', 'speaking'].entries()) {
    await at(page, 'speak', i * 0.25 + 0.13);
    await expect(chosen(page)).toHaveAttribute('data-state', state);
    await expect(page.locator('#speak').getByRole('button', { name: state, exact: false })).toHaveAttribute('aria-pressed', 'true');
  }
});

test('styles and make: a chosen marble and a changed one reach the code you copy', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'styles');
  await page.getByRole('button', { name: 'Ember', exact: true }).click();
  await expect(page.locator('.styles__name')).toHaveText('Ember');
  await at(page, 'guide', 1);
  await page.getByRole('button', { name: 'React', exact: true }).click();
  const code = page.getByLabel('React code');
  await expect(code).toContainText('palette="ember"');

  await at(page, 'make');
  await page.getByRole('slider', { name: 'Flow' }).fill('2');
  await page.getByRole('button', { name: 'Happy', exact: true }).click();
  await at(page, 'guide', 1);
  await expect(code).toContainText('speed: 2');
  await expect(code).toContainText('happy');
  await page.getByRole('button', { name: 'Any website', exact: true }).click();
  await expect(page.getByLabel('HTML code')).toContainText('<talking-marble');

  await at(page, 'make');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('slider', { name: 'Flow' })).toHaveValue('1');
});

test('palantir: night falls, the stone obeys its switch, and its own page is one click away', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'palantir', 0.6);
  const stone = page.locator('.ball--palantir [data-talking-marble]');
  await expect(stone).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page.locator('#palantir').getByRole('button', { name: 'Thinking' }).click();
  await expect(stone).toHaveAttribute('data-state', 'thinking');
  await expect(page.getByRole('link', { name: 'Look closer' })).toHaveAttribute('href', '/palantir/');
});

test('the pause button holds everything still', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Pause the motion' }).click();
  await page.waitForTimeout(1200);
  const box = { x: 300, y: 200, width: 600, height: 400 };
  const one = await page.screenshot({ clip: box });
  await page.waitForTimeout(500);
  expect(one.equals(await page.screenshot({ clip: box }))).toBe(true);
});

test('reduced motion: stills instead of travel. No WebGL: every word and marble is still there', async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  await page.getByRole('navigation', { name: 'Page' }).getByRole('link', { name: 'Make' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-shot', 'make', { timeout: 2000 });

  await noWebGL(page);
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-world', 'off');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.ball').first()).toBeVisible();
  await at(page, 'styles');
  for (const name of ['Pearl', 'Ember', 'Lagoon', 'Ink', 'Rose', 'Aurora']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]] as const) {
  test(`axe clean in every part (${name})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    for (const id of SHOTS) {
      await at(page, id);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map(v => `${id}: ${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    }
  });
}

for (const name of ['iPhone 13', 'Pixel 7', 'iPad (gen 7)'] as const) {
  test.describe(name, () => {
    const { defaultBrowserType: _, ...device } = devices[name];
    test.use(device);
    test(`${name}: every part fits the screen, with no sideways scroll and no words under the nav`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto('/');
      await ready(page);
      const { width, height } = page.viewportSize()!;
      for (const id of SHOTS) {
        await at(page, id, id === 'guide' ? 1 : 0.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id).toBe(true);
        for (const el of await page.locator(`#${id} .pane--front :is(h2, p:not(.sr-only), .btn, .pick, .panel)`).all()) {
          const b = await el.boundingBox();
          if (!b) continue;
          expect(b.x, id).toBeGreaterThanOrEqual(-1);
          expect(b.x + b.width, id).toBeLessThanOrEqual(width + 1);
          expect(b.y, id).toBeGreaterThanOrEqual(-1);
          expect(b.y + b.height, id).toBeLessThanOrEqual(height + 1);
        }
      }
      await page.touchscreen.tap(width / 2, height / 2);
      expect(errors).toEqual([]);
    });
  });
}
