// The home page (F-120): one world of stone and glass, six scenes, one a scroll. Its words are ordinary HTML, its
// marbles are the real component, and it holds up without motion, without WebGL and on a phone.
import { createRequire } from 'node:module';
import { devices, expect, test, type Page } from '@playwright/test';
import { trackErrors } from './site-helpers';

const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');
const SHOTS = ['top', 'talk', 'styles', 'create', 'guide', 'palantir'];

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
/** A flick as a Mac really sends it: ragged, swelling under the fingers, then a long uneven tail after they have left. */
const flick = (page: Page, peak: number, tail = 0.4) => page.evaluate(([peak, tail]) => new Promise<void>(done => {
  const from = performance.now();
  const go = () => {
    const t = (performance.now() - from) / 1000, size = Math.abs(peak!) * (t < 0.12 ? t / 0.12 : Math.exp(-(t - 0.12) / tail!));
    if (t > 0.12 && size < 0.6) return done();
    const d = Math.round(size * (0.65 + Math.random() * 0.7)) * Math.sign(peak!);
    if (d) document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: d, bubbles: true }));
    setTimeout(go, 8 + Math.random() * 14);
  };
  go();
}), [peak, tail]);
/** Opens one group of a scene's bar. */
async function group(page: Page, scene: string, name: string) {
  await page.locator(`#${scene} .dock__bar`).getByRole('button', { name }).click();
  await expect(page.locator(`#${scene}`).getByRole('dialog', { name })).toBeVisible();
}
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
  await up(page, 'palantir'); // and it stops at the last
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
  await expect(nav.getByRole('link')).toHaveText(['Start', 'States', 'Styles', 'Create', 'Guide', 'Palantir']);
  for (const [name, id] of [['Styles', 'styles'], ['Guide', 'guide'], ['States', 'talk']] as const) {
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

test('one gesture, one scene (F-130): soft or wild, with a tail that goes on for seconds, it moves by exactly one', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await up(page, 'top');
  for (const [peak, tail, id] of [[20, 0.3, 'talk'], [700, 0.6, 'styles'], [250, 0.5, 'create'], [-700, 0.6, 'styles'], [-20, 0.3, 'talk']] as const) {
    await flick(page, peak, tail);
    await up(page, id);
    await page.waitForTimeout(700);
    await expect(page.locator('html'), 'and stays there').toHaveAttribute('data-shot', id);
  }
});

test('flicked again and again as fast as a hand can (F-130): every scene is seen in turn, and the screen is never empty', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await up(page, 'top');
  const seen = await page.evaluate(() => new Promise<{ order: { id: string; ms: number }[]; empty: number }>(done => {
    const order: { id: string; ms: number }[] = [];
    let empty = 0, gap = 0, last = performance.now();
    const from = last;
    const turn = () => { // a new flick every 300 ms, on top of the last one's tail
      const t = ((performance.now() - from) % 300) / 1000, size = 400 * (t < 0.08 ? t / 0.08 : Math.exp(-(t - 0.08) / 0.3));
      document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 + size * (0.65 + Math.random() * 0.7), bubbles: true }));
    };
    const turning = setInterval(turn, 14);
    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      let any = 0;
      for (const s of document.querySelectorAll('.shot')) {
        const light = [...s.querySelectorAll<HTMLElement>('.pane')].map(p => (getComputedStyle(p).visibility === 'visible' ? Number(p.style.opacity || 1) : 0));
        any += Math.max(...light);
        if (Math.min(...light) < 0.95) continue;
        if (order.at(-1)?.id !== s.id) order.push({ id: s.id, ms: 0 });
        order.at(-1)!.ms += dt;
      }
      gap = any > 0.25 ? 0 : gap + dt; empty = Math.max(empty, gap);
      const end = order.at(-1);
      if ((end?.id === 'palantir' && end.ms > 600) || now - from > 40_000) { clearInterval(turning); done({ order, empty }); } else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
  expect(seen.order.map(s => s.id)).toEqual(SHOTS);
  for (const s of seen.order.slice(1)) expect(s.ms, s.id).toBeGreaterThan(550);
  expect(seen.empty, 'ms with hardly a word').toBeLessThan(120);
});

test.describe('by finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the page follows the finger (F-130): it peeks, goes back if you let go early, and on by one if you mean it', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    await page.waitForTimeout(500);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 330, y }] });
    const pull = async (from: number, to: number, steps = 12) => { await touch('touchStart', from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from + ((to - from) * i) / steps); await page.waitForTimeout(16); } };
    const title = page.locator('#top .pane--front');
    await pull(640, 540);
    expect(Number(await title.evaluate(e => e.style.opacity)), 'the words are already on their way').toBeLessThan(0.95);
    await page.waitForTimeout(150); await touch('touchEnd');
    await up(page, 'top');
    await pull(700, 80, 8); await touch('touchEnd'); // the whole screen, hard
    await up(page, 'talk');
    await page.waitForTimeout(900);
    await expect(page.locator('html')).toHaveAttribute('data-shot', 'talk');
    await pull(200, 520); await touch('touchEnd');
    await up(page, 'top');
  });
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

test('talk: it plays through a conversation by itself, until you choose a state (F-129)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await ready(page);
  await at(page, 'talk');
  for (const state of ['thinking', 'searching', 'speaking', 'listening']) {
    await expect(chosen(page)).toHaveAttribute('data-state', state, { timeout: 8000 });
    await expect(page.locator('#talk .word[data-on="true"]')).toHaveText(state, { ignoreCase: true });
  }
  await group(page, 'talk', 'State');
  await page.locator('#talk .dock__pop').getByRole('button', { name: 'Connecting' }).click();
  await page.waitForTimeout(4200);
  await expect(chosen(page), 'and then it stays').toHaveAttribute('data-state', 'connecting');
  await expect(page.locator('#talk .word[data-on="true"]')).toHaveText('Connecting');
});

test('styles and create: choosing a marble takes you to it, and it reaches the code you copy (F-130)', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  await at(page, 'styles');
  await page.getByRole('button', { name: 'Ember', exact: true }).click();
  await up(page, 'create'); // by itself
  await page.locator('#create').getByRole('link', { name: 'Use it' }).click();
  await up(page, 'guide');
  await page.getByRole('button', { name: 'React', exact: true }).click();
  const code = page.getByLabel('React code');
  await expect(code).toContainText('palette="ember"');

  await at(page, 'create');
  await group(page, 'create', 'Motion');
  await page.getByRole('slider', { name: 'Flow' }).fill('2');
  await group(page, 'create', 'Feeling');
  await page.getByRole('button', { name: 'Happy', exact: true }).click();
  await at(page, 'guide');
  await expect(code).toContainText('speed: 2');
  await expect(code).toContainText('happy');
  await page.getByRole('button', { name: 'HTML', exact: true }).click();
  await expect(page.getByLabel('HTML code')).toContainText('<talking-marble');

  await at(page, 'create');
  await page.getByRole('button', { name: 'Start over' }).click();
  await group(page, 'create', 'Motion');
  await expect(page.getByRole('slider', { name: 'Flow' })).toHaveValue('1');
});

test('the colours: everything stays inside the panel, by mouse and by keyboard (F-124)', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'create');
  await group(page, 'create', 'Colours');
  const pop = page.locator('.dock__pop');
  for (const colour of ['Body', 'First', 'Second', 'Third']) {
    const swatch = page.getByRole('button', { name: `${colour}: #` });
    await swatch.click();
    const spill = await pop.evaluate(pop => {
      const box = pop.getBoundingClientRect();
      return [...pop.querySelectorAll('.cpick__field, input, button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < box.left + 8 || r.right > box.right - 8 || r.bottom > box.bottom - 8; }).map(e => e.className);
    });
    expect(spill, colour).toEqual([]);
    const before = await swatch.getAttribute('aria-label');
    await page.locator('.cpick__field').click({ position: { x: 200, y: 40 } });
    await expect(swatch).not.toHaveAttribute('aria-label', before!);
  }
  await page.keyboard.press('Escape');
  await expect(pop).toHaveCount(0);
  const key = page.locator('#create .dock__bar').getByRole('button', { name: 'Colours' });
  await expect(key).toBeFocused();
  await key.press('Enter');
  await expect(page.getByRole('button', { name: 'First: #' })).toBeFocused();
  const field = page.getByRole('slider', { name: 'Saturation and brightness' }), was = await field.getAttribute('aria-valuetext');
  await field.press('Shift+ArrowLeft');
  await expect(field).not.toHaveAttribute('aria-valuetext', was!);
  await expect(page.locator('html'), 'and the arrows did not leave the scene').toHaveAttribute('data-shot', 'create');
});

const STATES = ['Idle', 'Listening', 'Thinking', 'Searching', 'Speaking', 'Connecting', 'Error'];
const FEELINGS = ['None', 'Happy', 'Calm', 'Excited', 'Curious', 'Surprised', 'Concerned', 'Sad', 'Muted'];
test('talk, create and palantir (F-129): nothing but the bar until it is asked for; every state and feeling is there and works', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await ready(page);
  for (const [scene, marble] of [['talk', chosen(page)], ['create', chosen(page)], ['palantir', page.locator('.ball--palantir [data-talking-marble]')]] as const) {
    await at(page, scene);
    const pop = page.locator(`#${scene} .dock__pop`), bar = page.locator(`#${scene} .dock__bar`);
    await expect(pop).toHaveCount(0);
    await expect(marble).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
    await group(page, scene, 'State');
    await expect(pop.getByRole('button')).toHaveText(STATES);
    for (const s of STATES) {
      await pop.getByRole('button', { name: s, exact: true }).click();
      await expect(marble).toHaveAttribute('data-state', s.toLowerCase());
      await expect(bar.getByRole('button', { name: `State ${s}` })).toBeVisible();
    }
    await group(page, scene, 'Feeling');
    await expect(pop, 'one group at a time').toHaveCount(1);
    await expect(pop.getByRole('button')).toHaveText(FEELINGS);
    await pop.getByRole('button', { name: 'Curious' }).click();
    await expect(bar.getByRole('button', { name: 'Feeling Curious' })).toBeVisible();
    await page.mouse.click(4, 300); // a press anywhere else puts it away
    await expect(pop).toHaveCount(0);
  }
});

test('styles: the mouse turns into a drop of glass that says what a press will do, and turns back over the controls (F-128)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.mouse.move(200, 480);
  const drop = page.locator('.choose');
  await expect(drop).toHaveAttribute('data-on', 'false');
  await at(page, 'styles');
  await page.mouse.move(200, 480);
  await expect(drop).toHaveAttribute('data-on', 'true');
  await expect(drop).toHaveText('Choose one');
  expect(await page.evaluate(() => getComputedStyle(document.elementFromPoint(200, 480)!).cursor)).toBe('none');
  await page.getByRole('link', { name: 'Get it' }).hover();
  await expect(drop).toHaveAttribute('data-on', 'false');
  const ember = page.getByRole('button', { name: 'Ember', exact: true });
  await ember.hover();
  await expect(drop).toHaveText('Ember');
  await page.mouse.down(); await page.mouse.up();
  await up(page, 'create');
  await expect(drop).toHaveAttribute('data-on', 'false');
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('none');
});

test('palantir: night falls, and its own page is one click away', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await at(page, 'palantir');
  await expect(page.locator('html')).toHaveClass(/night/);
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
for (const [name, w, h] of [['a low laptop window', 1280, 620], ['a phone on its side', 844, 390], ['a small phone', 375, 667], ['a narrow window', 454, 775], ['a narrow tall window', 520, 900], ['a laptop', 1366, 768]] as const) {
  test(`${name}: every control can be reached and is not under another`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    for (const id of SHOTS) {
      await at(page, id);
      const check = (what: string) => page.locator(`#${id} ${what}`).evaluateAll(els => els.filter(el => {
        el.scrollIntoView({ block: 'nearest' });
        const b = el.getBoundingClientRect();
        if (!b.width || el.classList.contains('sr-only') || el.querySelector('h2 .sr-only:only-child')) return false;
        const x = b.x + b.width / 2, y = b.y + b.height / 2, hit = document.elementsFromPoint(x, y)[0];
        const seen = b.top >= -1 && b.bottom <= innerHeight + 1 && b.left >= -1 && b.right <= innerWidth + 1;
        // Headings let the pointer through, so only what can be pressed must be on top.
        return !seen || (el.matches('a, button, input') && !(el === hit || el.contains(hit!)));
      }).map(el => `${el.tagName} ${el.getAttribute('aria-label') ?? el.textContent}`));
      expect(await check(':is(a, button, input, h2:not(.sr-only), footer a)'), id).toEqual([]);
      for (const name of id === 'create' ? ['State', 'Feeling', 'Colours', 'Motion'] : id === 'palantir' || id === 'talk' ? ['State', 'Feeling'] : []) {
        await group(page, id, name);
        await page.waitForTimeout(300);
        expect(await check('.dock__pop :is(button, input)'), `${id}, ${name}`).toEqual([]);
        await page.keyboard.press('Escape');
      }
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
      for (const name of id === 'create' ? ['State', 'Colours', 'Motion'] : id === 'palantir' || id === 'talk' ? ['Feeling'] : []) {
        await group(page, id, name);
        const open = await new AxeBuilder({ page }).include('.dock').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(open.violations.map(v => `${id}, ${name}: ${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
        await page.keyboard.press('Escape');
      }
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
