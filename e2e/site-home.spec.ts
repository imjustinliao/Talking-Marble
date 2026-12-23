// The home page (F-120): one world of stone and glass, one scene a scroll. Its words are ordinary HTML, its
// marbles are the real component, and it holds up without motion, without WebGL and on a phone.
import { createRequire } from 'node:module';
import { devices, expect, test, type Page } from '@playwright/test';
import { trackErrors } from './site-helpers';

const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');
const SHOTS = ['top', 'listening', 'thinking', 'searching', 'speaking', 'styles', 'create', 'palantir', 'guide'];

const ready = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-world', 'on', { timeout: 20_000 });
/** Goes to a scene by the marble's tube and waits for its words. */
async function at(page: Page, id: string) {
  await page.locator(`.run a[href="#${id}"]`).click();
  await up(page, id);
}
async function up(page: Page, id: string) {
  await expect(page.locator('html')).toHaveAttribute('data-shot', id, { timeout: 12_000 });
  await expect(page.locator(`#${id} .pane--front`)).toHaveCSS('opacity', '1', { timeout: 12_000 }); // the camera takes its time
}
/** A trackpad flick: a hard start, then the long tail a Mac goes on sending after the fingers have left. */
const flick = (page: Page, peak: number) => page.evaluate(peak => new Promise<void>(done => {
  const send = (d: number) => document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: d, bubbles: true }));
  const from = performance.now(), end = Math.log(1 / Math.abs(peak)) / Math.log(0.955) * 16;
  const go = () => { const t = performance.now() - from; send(peak * (t < 40 ? (t + 8) / 48 : 0.955 ** ((t - 40) / 16))); if (t < end) setTimeout(go, 12); else done(); };
  go();
}), peak);
const chosen = (page: Page) => page.locator('.ball:not(.ball--palantir)').first().locator('[data-talking-marble]');
const noWebGL = (page: Page) => page.addInitScript(() => {
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
    const original = proto.getContext;
    proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) { return type === 'webgl2' ? null : original.call(this, type, ...rest); };
  }
});

test('it opens on the marble between its two words, and every scene is one step on', async ({ page }) => {
  test.setTimeout(75_000);
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Talking Marble');
  await ready(page);
  await expect(chosen(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await page.locator('main > section').evaluateAll(els => els.map(e => e.id))).toEqual(SHOTS);
  for (const id of SHOTS) {
    await up(page, id);
    await expect(page.locator('main > section:not([inert])')).toHaveCount(1); // nothing hidden can be reached by keyboard
    await page.waitForTimeout(700);
    await page.keyboard.press('ArrowDown');
  }
  await up(page, 'guide'); // and it stops at the last
  expect(errors).toEqual([]);
});

test('the marble stands exactly where the scene draws its shadow: between the words, and never over a control', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const ball = (await page.locator('.ball').first().boundingBox())!;
  expect(Math.abs(ball.x + ball.width / 2 - 720)).toBeLessThan(40);
  expect(ball.width).toBeGreaterThan(280);
  for (const link of await page.locator('.top a, .top button, .run').all()) {
    const b = (await link.boundingBox())!;
    expect(b.x >= ball.x + ball.width || b.x + b.width <= ball.x || b.y >= ball.y + ball.height).toBe(true);
  }
});

test('the tube of the marble goes to any scene, and the address follows', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await ready(page);
  const nav = page.getByRole('navigation', { name: 'Page' });
  await expect(nav.getByRole('link')).toHaveText(['Start', 'Listening', 'Thinking', 'Searching', 'Speaking', 'Styles', 'Create', 'Palantir', 'Guide']);
  for (const [name, id] of [['Styles', 'styles'], ['Guide', 'guide'], ['Listening', 'listening']] as const) {
    await nav.getByRole('link', { name }).click();
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });
    await up(page, id);
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
  }
});

test('a link to one part of the page opens there', async ({ page }) => {
  for (const id of ['create', 'guide']) {
    await page.goto('about:blank');
    await page.goto(`/#${id}`);
    await expect(page.locator('html')).toHaveAttribute('data-shot', id);
    await expect(page.locator(`#${id} .pane--front`)).toHaveCSS('opacity', '1');
  }
});

test('one gesture, one scene (F-127): a gentle flick and a wild one both move by exactly one, there and back', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await up(page, 'top');
  await page.waitForTimeout(800);
  for (const [peak, id] of [[30, 'listening'], [600, 'thinking'], [-600, 'listening'], [-30, 'top']] as const) {
    await flick(page, peak);
    await up(page, id);
    await page.waitForTimeout(900);
    await expect(page.locator('html'), 'and stays there').toHaveAttribute('data-shot', id);
  }
});

test('a wheel that never stops still shows every scene, each long enough to see, and the screen is never left empty (F-127)', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await up(page, 'top');
  const seen = await page.evaluate(() => new Promise<{ order: { id: string; ms: number }[]; empty: number }>(done => {
    const order: { id: string; ms: number }[] = [];
    let empty = 0, gap = 0, last = performance.now(), turned = 0;
    const from = last;
    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      if (now - turned > 90) { turned = now; document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true })); }
      let any = false;
      for (const s of document.querySelectorAll('.shot')) {
        const light = [...s.querySelectorAll<HTMLElement>('.pane')].map(p => (getComputedStyle(p).visibility === 'visible' ? Number(p.style.opacity || 1) : 0));
        any ||= Math.max(...light) > 0.2;
        if (Math.min(...light) < 0.95) continue;
        if (order.at(-1)?.id !== s.id) order.push({ id: s.id, ms: 0 });
        order.at(-1)!.ms += dt;
      }
      gap = any ? 0 : gap + dt; empty = Math.max(empty, gap);
      const end = order.at(-1);
      if ((end?.id === 'guide' && end.ms > 500) || now - from > 45_000) done({ order, empty }); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
  expect(seen.order.map(s => s.id)).toEqual(SHOTS);
  for (const s of seen.order) expect(s.ms, s.id).toBeGreaterThan(450);
  expect(seen.empty, 'ms with no words').toBeLessThan(1100);
});

test('a film camera (F-126): even across the whole room it is one slow move that starts softly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.waitForTimeout(3000); // the opening picture settles
  const track = await page.evaluate(async () => {
    const ball = document.querySelector('.ball')!, from = performance.now(), out: [number, number][] = [];
    const x = () => { const b = ball.getBoundingClientRect(); return (b.x + b.width / 2) / innerWidth; };
    document.querySelector<HTMLElement>('.run a[href="#guide"]')!.click();
    await new Promise<void>(done => {
      const frame = () => { const t = (performance.now() - from) / 1000; out.push([t, x()]); if (t < 3.5) requestAnimationFrame(frame); else done(); };
      requestAnimationFrame(frame);
    });
    return out;
  });
  const when = (t: number) => track.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a))[1];
  const all = when(3.4) - when(0);
  expect(Math.abs(all)).toBeGreaterThan(0.1);
  expect(Math.abs(when(0.25) - when(0)), 'it sets off softly').toBeLessThan(Math.abs(all) * 0.15);
  expect(Math.abs(when(1) - when(0)), 'and is still on its way after a second').toBeLessThan(Math.abs(all) * 0.9);
});

test('the four moments: the marble does what each one says', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  for (const state of ['listening', 'thinking', 'searching', 'speaking']) {
    await at(page, state);
    await expect(chosen(page)).toHaveAttribute('data-state', state);
    await expect(page.locator(`#${state}`).getByRole('heading', { name: state })).toBeAttached();
  }
});

test('styles and create: a chosen marble and a changed one reach the code you copy', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await at(page, 'styles');
  await page.getByRole('button', { name: 'Ember', exact: true }).click();
  await expect(page.locator('.styles__name')).toHaveText('Ember');
  await at(page, 'guide');
  await page.getByRole('button', { name: 'React', exact: true }).click();
  const code = page.getByLabel('React code');
  await expect(code).toContainText('palette="ember"');

  await at(page, 'create');
  await page.getByRole('slider', { name: 'Flow' }).fill('2');
  await page.getByRole('button', { name: 'Happy', exact: true }).click();
  await at(page, 'guide');
  await expect(code).toContainText('speed: 2');
  await expect(code).toContainText('happy');
  await page.getByRole('button', { name: 'HTML', exact: true }).click();
  await expect(page.getByLabel('HTML code')).toContainText('<talking-marble');

  await at(page, 'create');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('slider', { name: 'Flow' })).toHaveValue('1');
});

test('the colour picker keeps everything inside its panel, and works by mouse and by keyboard (F-124)', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'create');
  for (const colour of ['Body', 'First', 'Second', 'Third']) {
    const swatch = page.getByRole('button', { name: `${colour}: #` });
    await swatch.click();
    const spill = await page.locator('.cpick__pop').evaluate(pop => {
      const box = pop.getBoundingClientRect();
      return [...pop.querySelectorAll('.cpick__field, input, label')].filter(e => { const r = e.getBoundingClientRect(); return r.left < box.left + 8 || r.right > box.right - 8 || r.bottom > box.bottom - 8; }).map(e => e.className);
    });
    expect(spill, colour).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('.cpick__pop')).toHaveCount(0);
    await swatch.press('Enter');
    await expect(page.getByRole('slider', { name: 'Saturation and brightness' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(swatch).toBeFocused();
  }
});

test('palantir: night falls, the stone obeys its switch, and its own page is one click away', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'palantir');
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
  await page.getByRole('navigation', { name: 'Page' }).getByRole('link', { name: 'Create' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-shot', 'create', { timeout: 2000 });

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

// The page does not scroll, so anything that falls off a small screen would be lost for good.
for (const [name, w, h] of [['a low laptop window', 1280, 620], ['a phone on its side', 844, 390], ['a small phone', 375, 667], ['a laptop', 1366, 768]] as const) {
  test(`${name}: every control can be reached and is not under another`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    for (const id of SHOTS) {
      await at(page, id);
      const lost = await page.locator(`#${id} :is(a, button, input, h2:not(.sr-only), footer span)`).evaluateAll(els => els.filter(el => {
        el.scrollIntoView({ block: 'nearest' });
        const b = el.getBoundingClientRect();
        if (!b.width || el.classList.contains('sr-only') || el.querySelector('h2 .sr-only:only-child')) return false;
        const x = b.x + b.width / 2, y = b.y + b.height / 2, hit = document.elementsFromPoint(x, y)[0];
        const seen = b.top >= -1 && b.bottom <= innerHeight + 1 && b.left >= -1 && b.right <= innerWidth + 1;
        // Headings let the pointer through, so only what can be pressed must be on top.
        return !seen || (el.matches('a, button, input') && !(el === hit || el.contains(hit!)));
      }).map(el => `${el.tagName} ${el.getAttribute('aria-label') ?? el.textContent}`));
      expect(lost, id).toEqual([]);
      const under = await page.locator(`#${id} :is(h2:not(.sr-only), p:not(.sr-only), .title span)`).evaluateAll(els => els.filter(el => {
        el.closest('.create, .guide')?.scrollTo(0, 0);
        const letters = document.createRange();
        letters.selectNodeContents(el); // the words themselves, not the box they are centred in
        const b = letters.getBoundingClientRect();
        return b.width > 0 && getComputedStyle(el).opacity !== '0' && [...document.querySelectorAll('.top > *, .run')].some(t => {
          const a = t.getBoundingClientRect();
          return getComputedStyle(t).visibility === 'visible' && a.left < b.right - 2 && a.right > b.left + 2 && a.top + 10 < b.bottom && a.bottom - 10 > b.top;
        });
      }).map(el => el.textContent));
      expect(under, `${id}: words under the bar or the tube`).toEqual([]);
    }
  });
}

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
    test.setTimeout(75_000);
      const errors = trackErrors(page);
      await page.goto('/');
      await ready(page);
      const { width, height } = page.viewportSize()!;
      for (const id of SHOTS) {
        await at(page, id);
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
