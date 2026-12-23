// The home page (F-132): six scenes in one pour of liquid colour, one a gesture. Its words are ordinary HTML, its
// marbles are the real component, and it holds up without motion, without WebGL and on a phone.
import { createRequire } from 'node:module';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { trackErrors } from './site-helpers';

const { default: AxeBuilder } = createRequire(new URL('../apps/site/package.json', import.meta.url))('@axe-core/playwright') as typeof import('@axe-core/playwright');
const SCENES = ['Home', 'Choose', 'Customize', 'Create', 'Guide', 'Palantir'];
const MARBLES = ['Pearl', 'Ember', 'Lagoon', 'Ink', 'Rose', 'Aurora'];
const STATES = ['Idle', 'Listening', 'Thinking', 'Searching', 'Speaking', 'Connecting', 'Error'];
const FEELINGS = ['None', 'Happy', 'Calm', 'Excited', 'Curious', 'Surprised', 'Concerned', 'Sad', 'Muted'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const scene = (page: Page, name: string) => page.locator(`section[aria-label="${name}"]`);
const marble = (page: Page, id: string) => page.locator(`[data-marble="${id}"] [data-talking-marble]`);
/** The page is resting in a scene: it is the only one that can be used, and nothing is on its way. */
async function resting(page: Page, name: string) {
  await expect(page.locator(`section[aria-label="${name}"]:not([inert])`)).toHaveCount(1, { timeout: 12_000 });
  await expect(page.locator('.home')).toHaveAttribute('data-moving', 'false', { timeout: 12_000 });
}
const radio = (page: Page, group: string, name: string) => page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true, includeHidden: true });
/** Presses one choice of a switch, also one that has turned out of sight on a small screen. */
const pick = (page: Page, group: string, name: string) => radio(page, group, name).evaluate(el => (el as HTMLElement).click());
async function at(page: Page, name: string) { await pick(page, 'Scene', name); await resting(page, name); }
async function open(page: Page, path = '/', first = 'Home') { await page.goto(path); await page.locator('.home[data-moving]').waitFor({ timeout: 30_000 }); await resting(page, first); }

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
const noWebGL = (page: Page) => page.addInitScript(() => {
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype] as { getContext: (...a: unknown[]) => unknown }[]) {
    const original = proto.getContext;
    proto.getContext = function (this: unknown, type: unknown, ...rest: unknown[]) { return type === 'webgl2' ? null : original.call(this, type, ...rest); };
  }
});
/** Two frames drawn: whatever was asked for is on the screen (on a busy machine a frame can take a while). */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r())))));
/** How far the lit pill of a switch is from the word it belongs to, and from the edges of its track, in px. */
const pills = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.nav .switch__track, section:not([inert]) .switch__track')].filter(t => t.offsetWidth).map(track => {
  const box = (e: Element) => e.getBoundingClientRect(), t = box(track), p = box(track.querySelector('.switch__pill')!), w = box(track.querySelector('[aria-checked="true"]')!);
  const inside = Math.min(p.left - t.left, t.right - p.right, p.top - t.top, t.bottom - p.bottom);
  return { name: track.getAttribute('aria-label'), across: Math.abs(p.left + p.width / 2 - w.left - w.width / 2), down: Math.abs(p.top - t.top - (t.bottom - p.bottom)), wide: Math.abs(p.width - w.width), inside };
}));

test('it opens on its name with the marble as the dot of the i, and every scene is one step on', async ({ page }) => {
  test.setTimeout(75_000);
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Talking Marble');
  await expect(marble(page, 'pearl')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const dot = page.locator('[data-slot="home"]');
  await expect.poll(async () => { // it has dropped in and come to rest
    const a = (await page.locator('[data-marble="pearl"]').boundingBox())!, b = (await dot.boundingBox())!;
    return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
  }, { timeout: 10_000 }).toBeLessThan(2);
  expect(await page.locator('main > section').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).toEqual(SCENES);
  for (const name of SCENES) {
    await resting(page, name);
    await expect(page.locator('main > section:not([inert])')).toHaveCount(1); // nothing hidden can be reached by keyboard
    await page.keyboard.press('ArrowDown');
  }
  await page.waitForTimeout(400);
  await resting(page, 'Palantir'); // and it stops at the last
  expect(errors).toEqual([]);
});

test('the bar goes to any scene, and the address follows; a link to a scene opens there', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  for (const [name, id] of [['Create', 'create'], ['Palantir', 'palantir'], ['Choose', 'choose']] as const) {
    await radio(page, 'Scene', name).click();
    await resting(page, name);
    await expect(radio(page, 'Scene', name)).toHaveAttribute('aria-checked', 'true');
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
  }
  for (const [name, id] of [['Create', 'create'], ['Guide', 'guide']] as const) {
    await page.goto('about:blank');
    await open(page, `/#${id}`, name);
  }
});

test('the lit pill sits exactly under the chosen word, in every switch and at every window size', async ({ page }) => {
  test.setTimeout(75_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.evaluate(() => document.fonts.ready);
  for (const [w, h] of [[1440, 900], [960, 600], [454, 775], [375, 667]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const name of SCENES) {
      await at(page, name);
      if (name === 'Guide') for (const way of ['React', 'HTML', 'AI prompt']) { await pick(page, 'How to use it', way); await drawn(page); await check(way); }
      if (name === 'Customize') for (const s of ['Idle', 'Connecting']) { await pick(page, 'State', s); await drawn(page); await check(s); }
      await drawn(page);
      await check(name);
    }
    async function check(when: string) {
      for (const p of await pills(page)) {
        const what = `${p.name} at ${w} × ${h}, ${when}: ${JSON.stringify(p)}`;
        expect(p.across, what).toBeLessThan(1.5); expect(p.down, what).toBeLessThan(1.5); expect(p.wide, what).toBeLessThan(2.5); expect(p.inside, what).toBeGreaterThanOrEqual(1.5);
      }
    }
  }
});

test('one gesture, one scene (F-130): soft or wild, with a tail that goes on for seconds, it moves by exactly one', async ({ page }) => {
  test.setTimeout(75_000);
  await open(page);
  for (const [peak, tail, name] of [[20, 0.3, 'Choose'], [700, 0.6, 'Customize'], [250, 0.5, 'Create'], [-700, 0.6, 'Customize'], [-20, 0.3, 'Choose']] as const) {
    await flick(page, peak, tail);
    await resting(page, name);
    await page.waitForTimeout(700);
    await resting(page, name); // and stays there
  }
});

test('flicked again and again as fast as a hand can (F-130): every scene is seen in turn, and the screen is never empty', async ({ page }) => {
  test.setTimeout(75_000);
  await open(page);
  await expect(marble(page, 'pearl')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const seen = await page.evaluate(() => new Promise<{ order: { id: string; ms: number }[]; empty: number }>(done => {
    const order: { id: string; ms: number }[] = [], from = performance.now(), home = document.querySelector<HTMLElement>('.home')!;
    let empty = 0, gap = 0, last = from;
    const turn = () => { // a new flick every 300 ms, on top of the last one's tail
      const t = ((performance.now() - from) % 300) / 1000, size = 400 * (t < 0.08 ? t / 0.08 : Math.exp(-(t - 0.08) / 0.3));
      document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 + size * (0.65 + Math.random() * 0.7), bubbles: true }));
    };
    let turning = 0;
    const frame = (now: number) => {
      const dt = now - last; last = now;
      turning ||= window.setInterval(turn, 14); // from the first frame on, so the scene it starts in is seen too
      // Something to look at: a marble in the window, not faint.
      const there = [...document.querySelectorAll<HTMLElement>('[data-marble]')].some(m => {
        if (m.style.display === 'none' || Number(m.style.opacity || 1) < 0.5) return false;
        const r = m.getBoundingClientRect();
        return Math.min(r.right, innerWidth) - Math.max(r.left, 0) > r.width * 0.5 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > r.height * 0.5;
      });
      gap = there ? 0 : gap + dt; empty = Math.max(empty, gap);
      if (home.dataset.moving === 'false') {
        const id = document.querySelector('section:not([inert])')!.getAttribute('aria-label')!;
        if (order.at(-1)?.id !== id) order.push({ id, ms: 0 });
        order.at(-1)!.ms += dt;
      }
      const end = order.at(-1);
      if ((end?.id === 'Palantir' && end.ms > 600) || now - from > 40_000) { clearInterval(turning); done({ order, empty }); } else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
  expect(seen.order.map(s => s.id)).toEqual(SCENES);
  for (const s of seen.order.slice(1)) expect(s.ms, s.id).toBeGreaterThan(550);
  expect(seen.empty, 'ms with no marble in sight').toBeLessThan(250);
});

test.describe('by finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the page follows the finger (F-130): it peeks, goes back if you let go early, and on by one if you mean it', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(1600);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 370, y }] });
    const pull = async (from: number, to: number, steps = 12) => { await touch('touchStart', from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from + ((to - from) * i) / steps); await page.waitForTimeout(16); } };
    await pull(640, 520);
    await expect(page.locator('.home')).toHaveAttribute('data-moving', 'true');
    expect(Number(await page.locator('.intro .lead').evaluate(e => (e as HTMLElement).style.opacity || 1)), 'the words are already on their way').toBeLessThan(0.95);
    await page.waitForTimeout(150); await touch('touchEnd');
    await resting(page, 'Home');
    await pull(700, 80, 8); await touch('touchEnd'); // the whole screen, hard
    await resting(page, 'Choose');
    await page.waitForTimeout(900);
    await resting(page, 'Choose');
    await pull(200, 520); await touch('touchEnd');
    await resting(page, 'Home');
  });
});

test('choosing a marble takes you to it, and its colour is poured over the page', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/#choose', 'Choose');
  const theme = page.locator('meta[name="theme-color"]');
  await page.getByRole('button', { name: 'Choose Ember' }).click();
  await resting(page, 'Customize'); // by itself
  await expect(scene(page, 'Customize').getByRole('heading')).toHaveText('Ember');
  const [r, g, b] = (await theme.getAttribute('content'))!.match(/\w\w/g)!.map(v => parseInt(v, 16)) as [number, number, number];
  expect(r, 'red, for ember').toBeGreaterThan(Math.max(g, b) * 1.3);
  // The next one rolls in, round and round.
  for (const name of ['Lagoon', 'Ink', 'Rose', 'Aurora', 'Pearl']) {
    await page.getByRole('button', { name: 'Next marble' }).click();
    await expect(scene(page, 'Customize').getByRole('heading')).toHaveText(name);
  }
  await page.getByRole('button', { name: 'Previous marble' }).click();
  await expect(scene(page, 'Customize').getByRole('heading')).toHaveText('Aurora');
  await expect.poll(async () => (await page.locator('[data-marble="aurora"]').boundingBox())?.width ?? 0).toBeGreaterThan(300);
});

test('customize and palantir: every state and every emotion is there and works', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '/#customize', 'Customize');
  for (const [name, state, emotion, id] of [['Customize', 'State', 'Emotion', 'pearl'], ['Palantir', 'Palantir state', 'Palantir emotion', 'palantir']] as const) {
    if (name === 'Palantir') await at(page, name);
    await expect(marble(page, id)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
    const all = (group: string) => page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { includeHidden: true });
    await expect(all(state)).toHaveText(STATES);
    await expect(all(emotion)).toHaveText(FEELINGS);
    for (const s of STATES) { await pick(page, state, s); await expect(marble(page, id)).toHaveAttribute('data-state', s.toLowerCase()); }
    for (const f of FEELINGS) { await pick(page, emotion, f); await expect(radio(page, emotion, f)).toHaveAttribute('aria-checked', 'true'); }
  }
  await expect(page.getByRole('link', { name: 'Get it' })).toHaveAttribute('href', '/palantir/');
});

test('customize: seen in a chat and on a call the marble moves into its place there, and hanging up brings it back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/#customize', 'Customize');
  const away = async (slot: string) => {
    const a = (await page.locator('[data-marble="pearl"]').boundingBox())!, b = (await page.locator(`[data-slot="${slot}"]`).boundingBox())!;
    return Math.max(Math.abs(a.x + a.width / 2 - b.x - b.width / 2), Math.abs(a.y + a.height / 2 - b.y - b.height / 2), Math.abs(a.width - Math.min(b.width, b.height)));
  };
  await pick(page, 'Seen in', 'Chat');
  await expect.poll(() => away('chat')).toBeLessThan(2);
  await expect(page.getByText('Find me a quiet café nearby.')).toBeVisible();
  await pick(page, 'Seen in', 'Call');
  await expect.poll(() => away('call')).toBeLessThan(2);
  await page.getByRole('button', { name: 'Mute', exact: true }).click();
  await expect(page.getByText('You are muted')).toBeVisible();
  await page.getByRole('button', { name: 'Hang up' }).click();
  await expect.poll(() => away('marble')).toBeLessThan(2);
  const halo = page.getByRole('switch', { name: 'Halo' });
  await expect(halo).toHaveAttribute('aria-checked', 'true');
  await halo.click();
  await expect(halo).toHaveAttribute('aria-checked', 'false');
});

test('create: colour and motion reach the prompt and the code you copy, and Reset starts over', async ({ page, context }) => {
  test.setTimeout(60_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, '/#create', 'Create');
  const reset = page.getByRole('button', { name: 'Reset' });
  await expect(reset).toBeDisabled();
  await page.getByRole('radio', { name: /^Second/ }).click();
  await page.getByRole('slider', { name: 'Hue' }).fill('150');
  const color = (await page.getByRole('radio', { name: /^Second/ }).getAttribute('aria-label'))!.split(', ')[1]!;
  expect(color).toMatch(/^#[0-9a-f]{6}$/);
  await pick(page, 'What to change', 'Motion');
  await page.getByRole('slider', { name: 'Speed' }).fill('2');
  await page.getByRole('button', { name: 'Use it' }).click();
  await resting(page, 'Guide');
  for (const [way, what, has] of [['AI prompt', 'prompt', 'npm i talking-marble'], ['React', 'code', '<TalkingMarble'], ['HTML', 'code', '<talking-marble']] as const) {
    await pick(page, 'How to use it', way);
    const text = page.getByRole('region', { name: way });
    for (const part of [has, color, 'speed']) await expect(text, `${way}: ${part}`).toContainText(part);
    await page.getByRole('button', { name: `Copy ${what}` }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await text.textContent());
  }
  await at(page, 'Create');
  await reset.click();
  await expect(reset).toBeDisabled();
  await page.getByRole('button', { name: 'Shuffle' }).click();
  await expect(reset).toBeEnabled();
});

test('by keyboard: arrows turn a switch or a slider without leaving the scene, and Tab reaches everything in it', async ({ page }) => {
  await open(page, '/#create', 'Create');
  const hue = page.getByRole('slider', { name: 'Hue' });
  await hue.focus(); await hue.press('ArrowUp'); await hue.press('ArrowRight');
  await page.waitForTimeout(300);
  await resting(page, 'Create');
  await page.getByRole('radio', { name: 'Color', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Motion', exact: true })).toBeFocused();
  await expect(page.getByRole('radio', { name: 'Motion', exact: true })).toHaveAttribute('aria-checked', 'true');
  await at(page, 'Guide');
  await page.getByRole('radio', { name: 'AI prompt' }).focus();
  const stops: string[] = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); stops.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!)); }
  expect(stops).toEqual(['AI prompt', 'Copy prompt', 'Docs']);
});

test('choose: over a marble the pointer becomes a round piece of glass that says what a press will do, and only there', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const lens = page.locator('.lens');
  await page.mouse.move(300, 500);
  await expect(lens).toBeHidden();
  await at(page, 'Choose');
  await page.getByRole('button', { name: 'Choose Ember' }).hover();
  await expect(lens).toBeVisible();
  await expect(lens).toHaveText('Choose');
  expect(await page.getByRole('button', { name: 'Choose Ember' }).evaluate(e => getComputedStyle(e).cursor)).toBe('none');
  await page.mouse.move(720, 880);
  await expect(lens).toBeHidden();
  await page.getByRole('button', { name: 'Choose Rose' }).hover();
  await page.mouse.down(); await page.mouse.up();
  await resting(page, 'Customize');
  await expect(lens).toBeHidden();
});

test('reduced motion: a new scene is simply there, and the page then holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await radio(page, 'Scene', 'Guide').click();
  await expect(page.locator('section[aria-label="Guide"]:not([inert])')).toHaveCount(1, { timeout: 2000 });
  await page.waitForTimeout(2500);
  const one = await page.screenshot(); await page.waitForTimeout(500);
  expect(one.equals(await page.screenshot())).toBe(true);
});

test('without WebGL every word, marble and control is still there', async ({ page }) => {
  const errors = trackErrors(page);
  await noWebGL(page);
  await open(page);
  await expect(page.locator('html')).toHaveClass(/plain/);
  await expect(page.locator('h1 .title')).toBeVisible();
  expect(await page.locator('h1 .title').evaluate(e => getComputedStyle(e).color)).toBe('rgb(255, 255, 255)');
  await at(page, 'Choose');
  for (const name of MARBLES) await expect(page.getByRole('button', { name: `Choose ${name}` })).toBeVisible();
  await page.getByRole('button', { name: 'Choose Ink' }).click();
  await resting(page, 'Customize');
  expect(errors).toEqual([]);
});

/** What is wrong with a scene's controls and words: off the screen, under something else, or on top of each other. */
const faults = (section: Locator) => section.evaluate(root => {
  const out: string[] = [], name = (e: Element) => e.getAttribute('aria-label') ?? e.textContent!.trim().slice(0, 30);
  const shown = (e: Element) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 0 && s.visibility !== 'hidden' && !e.closest('.sr') && !e.closest('.demo[style*="hidden"]'); };
  for (const e of root.querySelectorAll('button, a, input')) {
    if (!shown(e) || e.matches(':disabled') || (e.matches('.switch--wheel .switch__item') && e.getAttribute('aria-checked') !== 'true')) continue;
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`off the screen: ${name(e)}`);
    else if (!(e === hit || e.contains(hit))) out.push(`covered: ${name(e)} by ${hit?.className}`);
    if (e.matches('button, a') && Math.min(r.width, r.height) < 24) out.push(`too small to press: ${name(e)}`);
  }
  for (const track of [...root.querySelectorAll('.switch--wheel .switch__track'), ...document.querySelectorAll('.nav .switch__track')]) for (const e of track.children) {
    if (!e.textContent || !shown(e)) continue;
    const range = document.createRange(); range.selectNodeContents(e); const r = range.getBoundingClientRect(), t = track.getBoundingClientRect();
    if (r.left < t.left + 1 || r.right > t.right - 1) out.push(`cut off: ${name(e)}`);
  }
  // And there is always a way on, on both sides of what is chosen.
  for (const track of [...root.querySelectorAll('.switch--wheel .switch__track'), ...document.querySelectorAll('.nav .switch--wheel .switch__track')]) {
    const on = track.querySelector('[data-under]')!.getBoundingClientRect(), rest = [...track.querySelectorAll('.switch__item:not([data-under])')].filter(shown).map(e => e.getBoundingClientRect().left);
    if (shown(track) && (!rest.some(x => x < on.left) || !rest.some(x => x > on.left))) out.push(`nothing beside ${track.querySelector('[data-under]')!.textContent} in ${name(track)}`);
  }
  // The words themselves, not the boxes they are laid out in.
  const words = [...root.querySelectorAll('h1 .title, h2, p, .field__name, .switch__track, .row > *, .turn, .slider'), ...document.querySelectorAll('.top > *, .nav .switch__track')].filter(shown).map(e => {
    const range = document.createRange(); range.selectNodeContents(e); return { e, r: e.matches('h1 .title, h2, p') ? range.getBoundingClientRect() : e.getBoundingClientRect() };
  });
  words.forEach((a, i) => { for (const b of words.slice(i + 1)) {
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const slack = a.e.matches('h1 .title, h2') || b.e.matches('h1 .title, h2') ? 12 : 2, x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > slack && y > slack) out.push(`on top of each other: ${name(a.e)} and ${name(b.e)}`);
  } });
  return out;
});
// The page does not scroll, so anything that falls off a small screen would be lost for good.
for (const [name, w, h] of [['a big screen', 1920, 1080], ['a laptop', 1366, 768], ['a low laptop window', 1280, 620], ['a small window', 960, 600], ['a tablet', 820, 1180], ['a narrow window', 454, 775], ['a small phone', 375, 667], ['a phone on its side', 844, 390]] as const) {
  test(`${name}: every control can be reached, and nothing is on top of anything else`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    for (const id of SCENES) {
      await at(page, id);
      await page.waitForTimeout(150);
      expect(await faults(scene(page, id)), id).toEqual([]);
      if (id === 'Create') { await pick(page, 'What to change', 'Motion'); await page.waitForTimeout(150); expect(await faults(scene(page, id)), 'Create, Motion').toEqual([]); }
      if (id === 'Customize') for (const seen of ['Chat', 'Call']) { await pick(page, 'Seen in', seen); await page.waitForTimeout(150); expect(await faults(scene(page, id)), `Customize, ${seen}`).toEqual([]); }
    }
  });
}

for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]] as const) {
  test(`axe clean in every scene (${name})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    for (const id of SCENES) {
      await at(page, id);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations.map(v => `${id}: ${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    }
  });
}

// axe cannot see what a canvas paints, so the words are measured against the pixels really behind them.
for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]] as const) {
  test(`every word can be read on every marble's colour (${name})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const weak: string[] = [];
    for (const m of MARBLES) {
      await at(page, 'Choose');
      await page.getByRole('button', { name: `Choose ${m}` }).evaluate(e => (e as HTMLElement).click());
      await resting(page, 'Customize');
      for (const id of m === 'Pearl' ? SCENES : ['Home', 'Choose', 'Customize']) {
        await at(page, id);
        await page.waitForTimeout(600);
        const words = await page.evaluate(() => {
          const out: { text: string; at: [number, number, number, number]; ink: number[]; big: boolean }[] = [], walk = document.createTreeWalker(document.querySelector('.home')!, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const n = walk.currentNode, e = n.parentElement!, s = getComputedStyle(e);
            if (!n.textContent!.trim() || e.closest('.sr, .skip, .title, .lens, [inert]') || s.visibility === 'hidden') continue;
            let solid = 1; for (let x: Element | null = e; x; x = x.parentElement) solid *= Number(getComputedStyle(x).opacity);
            const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect(), [red, green, blue, alpha = 1] = s.color.match(/[\d.]+/g)!.map(Number) as [number, number, number, number?];
            if (r.width < 2 || r.left < 0 || r.right > innerWidth || solid < 0.02) continue;
            out.push({ text: n.textContent!.trim().slice(0, 24), at: [r.x, r.y, r.width, r.height], ink: [red, green, blue, alpha * solid], big: parseFloat(s.fontSize) >= 24 });
          }
          return out;
        });
        const hide = await page.addStyleTag({ content: '* { color: transparent !important; transition: none !important } svg { opacity: 0 !important }' });
        await page.waitForTimeout(100);
        const png = (await page.screenshot({ scale: 'css' })).toString('base64');
        await hide.evaluate(e => (e as unknown as HTMLElement).remove());
        weak.push(...await page.evaluate(async ([png, words, where]) => {
          const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode();
          const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!; c.drawImage(img, 0, 0);
          const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), light = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          return words.flatMap(({ text, at: [x, y, w, h], ink, big }) => {
            const d = c.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data, all: number[] = [], a = ink[3]!;
            for (let i = 0; i < d.length; i += 4) { const back = light(d[i]!, d[i + 1]!, d[i + 2]!), front = light(...[0, 1, 2].map(k => ink[k]! * a + d[i + k]! * (1 - a)) as [number, number, number]); all.push((Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05)); }
            all.sort((p, q) => p - q); const worst = all[Math.floor(all.length * 0.05)]!; // all but the odd speck
            return worst < (big ? 3 : 4.5) ? [`${worst.toFixed(2)} ${where}: ${text}`] : [];
          });
        }, [png, words, `${m}, ${id}`] as const));
      }
    }
    expect(weak).toEqual([]);
  });
}

for (const name of ['iPhone 13', 'Pixel 7', 'iPad (gen 7)'] as const) {
  test.describe(name, () => {
    const { defaultBrowserType: _, ...device } = devices[name];
    test.use(device);
    test(`${name}: every scene fits, with no sideways scroll`, async ({ page }) => {
      test.setTimeout(75_000);
      const errors = trackErrors(page);
      await open(page);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1800); // the opening: the words are still rising into place
      for (const id of SCENES) {
        await at(page, id);
        await page.waitForTimeout(150);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id).toBe(true);
        expect(await faults(scene(page, id)), id).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  });
}
