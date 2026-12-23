// The home page (F-133): five places and one marble going from each to the next, one a gesture. Its words are ordinary
// HTML, its marbles are the real component, and it holds up without motion, without WebGL and on a phone.
import { devices, expect, test, type Page } from '@playwright/test';
import { PALANTIR_OUT } from '../apps/site/src/release';
import { axe, finger, fits, flick, noWebGL, open as start, pasted, pick, radio, resting, scene, SIZES, take, trackErrors, weakWords } from './site-helpers';

const EXTRA = PALANTIR_OUT ? ['Palantir'] : []; // the special edition, once it is out
const SCENES = ['Home', 'Marbles', 'Create', 'Install', ...EXTRA], HASH = ['', 'marbles', 'create', 'install', 'palantir'];
const MARBLES = ['Pearl', 'Ember', 'Lagoon', 'Ink', 'Rose', 'Aurora'];
const STATES = ['Idle', 'Connecting', 'Listening', 'Thinking', 'Searching', 'Speaking', 'Error'];
const FEELINGS = ['None', 'Happy', 'Calm', 'Excited', 'Curious', 'Surprised', 'Concerned', 'Sad', 'Muted'];
const marble = (page: Page, id = 'one') => page.locator(`[data-marble="${id}"] [data-talking-marble]`);
const open = (page: Page, name = 'Home') => start(page, `/#${HASH[SCENES.indexOf(name)]}`, name);
const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages' });

test('it opens on its name with the marble in its place, and every scene is one step on', async ({ page }) => {
  test.setTimeout(75_000);
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Talking Marble');
  await expect(marble(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await page.locator('main > section').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).toEqual(SCENES);
  for (const [i, name] of SCENES.entries()) {
    await resting(page, name);
    await expect(page.locator('main > section:not([inert])')).toHaveCount(1); // nothing hidden can be reached by keyboard
    const [a, b] = await page.evaluate(([id, slot]) => ['data-marble', 'data-slot'].map((k, n) => { const r = document.querySelector(`[${k}="${n ? slot : id}"]`)!.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }), [name === 'Palantir' ? 'palantir' : 'one', ['home', 'marbles', 'create', 'get', 'palantir'][i]!]);
    for (const k of [0, 1, 2]) expect(Math.abs(a![k]! - b![k]!), `the marble stands in its place in ${name}`).toBeLessThan(2);
    await page.keyboard.press('ArrowDown');
  }
  await page.waitForTimeout(400);
  await resting(page, SCENES.at(-1)!); // and it stops at the last
  expect(errors).toEqual([]);
});

test('the names at the top go to any scene, and the address follows; a link to a scene opens there', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  for (const [name, id] of [['Create', 'create'], [SCENES.at(-1)!, HASH[SCENES.length - 1]!], ['Marbles', 'marbles']] as const) {
    await pages(page).getByRole('link', { name }).click();
    await resting(page, name);
    await expect(pages(page).getByRole('link', { name })).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
  }
  await page.evaluate(() => { location.hash = '#install'; }); // typed into the address
  await resting(page, 'Install');
  await page.goto('about:blank');
  await open(page, 'Create');
  await page.getByRole('link', { name: 'Talking Marble', exact: true }).click();
  await resting(page, 'Home');
  await expect(pages(page).getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs/');
  await expect(pages(page).getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/imjustinliao/Talking-Marble');
  if (PALANTIR_OUT) await expect(page.getByRole('link', { name: 'See it', includeHidden: true })).toHaveAttribute('href', '/palantir/');
  else expect(await page.locator('body').innerHTML(), 'the Palantir waits for its launch').not.toMatch(/palantir/i);
});

test('one gesture, one scene (F-130): soft or wild, with a tail that goes on for seconds, it moves by exactly one', async ({ page }) => {
  test.setTimeout(75_000);
  await open(page);
  for (const [peak, tail, name] of [[20, 0.3, 'Marbles'], [700, 0.6, 'Create'], [250, 0.5, 'Install'], [-700, 0.6, 'Create'], [-20, 0.3, 'Marbles']] as const) {
    await flick(page, peak, tail);
    await resting(page, name);
    await page.waitForTimeout(700);
    await resting(page, name); // and stays there
  }
});

test('flicked again and again as fast as a hand can (F-130): every scene is seen in turn, and the screen is never empty', async ({ page }) => {
  test.setTimeout(75_000);
  await open(page);
  await expect(marble(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const seen = await page.evaluate(last => new Promise<{ order: { id: string; ms: number }[]; empty: number }>(done => {
    const order: { id: string; ms: number }[] = [], from = performance.now(), root = document.querySelector<HTMLElement>('.root')!;
    let empty = 0, gap = 0, before = from, turning = 0;
    const turn = () => { // a new flick every 300 ms, on top of the last one's tail
      const t = ((performance.now() - from) % 300) / 1000, size = 400 * (t < 0.08 ? t / 0.08 : Math.exp(-(t - 0.08) / 0.3));
      document.elementFromPoint(innerWidth / 2, innerHeight / 3)!.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 + size * (0.65 + Math.random() * 0.7), bubbles: true }));
    };
    const frame = (now: number) => {
      const dt = now - before; before = now; turning ||= window.setInterval(turn, 14);
      // Something to look at: a marble in the window, not faint.
      const there = [...document.querySelectorAll<HTMLElement>('[data-marble]')].some(m => {
        if (m.style.display === 'none' || Number(m.style.opacity || 1) < 0.5) return false; const r = m.getBoundingClientRect();
        return Math.min(r.right, innerWidth) - Math.max(r.left, 0) > r.width * 0.5 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > r.height * 0.5;
      });
      gap = there ? 0 : gap + dt; empty = Math.max(empty, gap);
      if (root.dataset.moving === 'false') { const id = document.querySelector('main > section:not([inert])')!.getAttribute('aria-label')!; if (order.at(-1)?.id !== id) order.push({ id, ms: 0 }); order.at(-1)!.ms += dt; }
      const end = order.at(-1);
      if ((end?.id === last && end.ms > 600) || now - from > 40_000) { clearInterval(turning); done({ order, empty }); } else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }), SCENES.at(-1)!);
  expect(seen.order.map(s => s.id)).toEqual(SCENES);
  for (const s of seen.order.slice(1)) expect(s.ms, s.id).toBeGreaterThan(550);
  expect(seen.empty, 'ms with no marble in sight').toBeLessThan(400);
});

test.describe('by finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the page follows the finger (F-130): it peeks, goes back if you let go early, and on by one if you mean it', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(1600);
    const hand = await finger(page);
    await hand.pull([370, 640], [370, 520], 12, false);
    await expect(page.locator('.root')).toHaveAttribute('data-moving', 'true');
    expect(Number(await page.locator('h1').evaluate(e => (e as HTMLElement).style.opacity || 1)), 'the words are already on their way').toBeLessThan(0.95);
    await page.waitForTimeout(150); await hand.lift();
    await resting(page, 'Home');
    await hand.pull([370, 700], [370, 80], 8); // the whole screen, hard
    await resting(page, 'Marbles');
    await page.waitForTimeout(900);
    await resting(page, 'Marbles');
    await hand.pull([370, 200], [370, 520]);
    await resting(page, 'Home');
    await page.waitForTimeout(300);
    await hand.pull([370, 600], [370, 330], 1); // a busy phone reports a whole flick as one move
    await resting(page, 'Marbles');
  });

  test('the dial: it turns by itself until you touch it, a sweep across the marble turns it, and up and down still turns the page', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, 'Marbles');
    const now = () => scene(page, 'Marbles').getByRole('radiogroup', { name: 'State' }).locator('[aria-checked="true"]').textContent();
    const first = await now(); await expect.poll(now, { timeout: 8000 }).not.toBe(first);
    const hand = await finger(page), d = (await scene(page, 'Marbles').locator('.dial').boundingBox())!, x = d.x + d.width / 2, y = d.y + d.height / 2;
    await page.waitForTimeout(1200);
    const before = STATES.indexOf((await now())!);
    await hand.pull([x + 50, y], [x - 60, y]);
    await expect.poll(now).toBe(STATES[(before + 1) % 7]);
    await page.waitForTimeout(4500); // and it is yours now
    expect(await now()).toBe(STATES[(before + 1) % 7]);
    await hand.pull([x, y + 60], [x, y - 160], 8);
    await resting(page, 'Create');
  });

  test('the menu: every page is in it, and it closes by itself, by its button and by Escape', async ({ page }) => {
    await open(page);
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(menu.getByRole('link')).toHaveText(['Marbles', 'Create', 'Install', ...EXTRA, 'Docs', 'Repo', '']);
    await expect(menu.getByRole('link', { name: 'GitHub repo' })).toBeVisible(); await expect(menu.getByRole('link', { name: 'X', exact: true })).toBeVisible();
    await menu.getByRole('link', { name: 'Create' }).click();
    await expect(menu).toBeHidden();
    await resting(page, 'Create');
    for (const close of [() => menu.getByRole('button', { name: 'Close' }).click(), () => page.keyboard.press('Escape')]) {
      await page.getByRole('button', { name: 'Menu' }).click(); await expect(menu).toBeVisible();
      await close(); await expect(menu).toBeHidden();
    }
    await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
  });
});

test('choosing a marble takes you to its place: its name, its colours, its photograph', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'Marbles');
  const bar = page.locator('meta[name="theme-color"]'), seen = new Set<string | null>();
  for (const name of [...MARBLES.slice(1), 'Pearl']) {
    await scene(page, 'Marbles').getByRole('radio', { name, exact: true }).click();
    await expect(scene(page, 'Marbles').getByRole('heading')).toHaveText(name);
    const before = [...seen].at(-1); if (before) await expect(bar).not.toHaveAttribute('content', before, { timeout: 10_000 });
    await page.waitForTimeout(900); seen.add(await bar.getAttribute('content'));
  }
  expect(seen.size, 'every marble has a place of its own').toBe(6);
  await scene(page, 'Marbles').getByRole('button', { name: 'Create' }).click();
  await resting(page, 'Create');
});

test('marbles, and the Palantir once it is out: every state and every emotion is on the dial and works', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [name, id] of [['Marbles', 'one'], ...EXTRA.map(name => [name, 'palantir'] as const)] as const) {
    await page.goto('about:blank'); await open(page, name);
    await expect(marble(page, id)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
    const all = (group: string) => scene(page, name).getByRole('radiogroup', { name: group, exact: true }).getByRole('radio');
    await expect(all('State')).toHaveText(STATES); await expect(all('Emotion')).toHaveText(FEELINGS); // both at once
    for (const s of STATES) { await pick(page, name, 'State', s); await expect(marble(page, id)).toHaveAttribute('data-state', s.toLowerCase()); }
    for (const f of FEELINGS) { await pick(page, name, 'Emotion', f); await expect(radio(page, name, 'Emotion', f)).toHaveAttribute('aria-checked', 'true'); }
    await pick(page, name, 'State', 'Thinking'); await pick(page, name, 'Emotion', 'Happy'); // a pair: neither undoes the other
    await page.waitForTimeout(4500);
    for (const [group, word] of [['State', 'Thinking'], ['Emotion', 'Happy']] as const) await expect(radio(page, name, group, word)).toHaveAttribute('aria-checked', 'true');
  }
});

test('the clock keeps time: its hand sweeps evenly, once a minute, until it is touched, and either hand can be dragged', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'Marbles'); await page.waitForTimeout(1800);
  const at = (ring: string) => scene(page, 'Marbles').locator('.dial').evaluate((el, ring) => { const m = new DOMMatrix(getComputedStyle(el.querySelector(`[data-hand="${ring}"]`)!).transform), R = (el as HTMLElement).offsetWidth / 2; return { deg: (Math.atan2(m.f - R, m.e - R) * 180) / Math.PI, t: performance.now() }; }, ring);
  const seen = [await at('state')]; for (let i = 0; i < 5; i++) { await page.waitForTimeout(700); seen.push(await at('state')); }
  for (let i = 1; i < seen.length; i++) { const speed = (seen[i]!.deg - seen[i - 1]!.deg) / ((seen[i]!.t - seen[i - 1]!.t) / 1000); expect(speed, 'degrees a second').toBeGreaterThan(5); expect(speed).toBeLessThan(7); }
  const box = (await scene(page, 'Marbles').locator('.dial').boundingBox())!, R = box.width / 2, spot = (deg: number) => [box.x + R + Math.cos((deg * Math.PI) / 180) * R, box.y + R + Math.sin((deg * Math.PI) / 180) * R] as const;
  await page.mouse.move(...spot(108)); await page.mouse.down(); for (const d of [120, 140, 160, 179]) await page.mouse.move(...spot(d), { steps: 3 }); await page.mouse.up(); // the left hand, up to nine o'clock
  await expect(radio(page, 'Marbles', 'Emotion', 'Curious')).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(900); const a = await at('state'); await page.waitForTimeout(900); expect(Math.abs((await at('state')).deg - a.deg), 'it holds still now').toBeLessThan(0.5);
});

test('home says how to use it: a line to copy for each way, the guide in full, the code and the docs', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page); const home = scene(page, 'Home');
  await expect(home.getByText('npm i talking-marble')).toBeVisible();
  for (const [name, has] of [['Prompt', 'Install it with: npm i talking-marble'], ['HTML', 'esm.sh/talking-marble/element'], ['React', 'npm i talking-marble']] as const) {
    await home.getByRole('radio', { name }).click(); await home.getByRole('button', { name: /Copy$/ }).click(); await expect(home.getByText('Copied')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(has);
  }
  await expect(home.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/imjustinliao/Talking-Marble');
  await expect(home.getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs/');
  const guide = home.getByRole('button', { name: 'Guide' }), sheet = page.getByRole('dialog', { name: 'How to use it' });
  await guide.click(); await expect(sheet.getByRole('heading')).toHaveText('In React'); await expect(sheet.locator('pre')).toHaveCount(2);
  await page.keyboard.press('Tab'); await expect(sheet.getByRole('radio', { name: 'React' })).toBeFocused(); await page.keyboard.press('ArrowRight'); await expect(sheet.getByRole('heading')).toHaveText('In any page');
  await page.mouse.wheel(0, 600); await page.waitForTimeout(900); await resting(page, 'Home'); // the page behind it stays
  for (const close of [() => sheet.getByRole('button', { name: 'Close' }).click(), () => page.mouse.click(30, 450)]) { await close(); await expect(sheet).toBeHidden(); await expect(guide).toBeFocused(); await guide.click(); await expect(sheet).toBeVisible(); }
});

test('the sheet fits every window, whichever way it shows, and axe finds nothing in it', async ({ page }) => {
  test.setTimeout(75_000); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [name, w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h }); await page.goto('about:blank'); await open(page, 'Install');
    const sheet = page.getByRole('dialog', { name: 'How to use it' });
    for (const way of ['Prompt', 'React', 'HTML']) {
      await scene(page, 'Install').getByRole('button', { name: new RegExp(`^${way}`) }).click(); await expect(sheet).toHaveAttribute('data-open', '');
      expect(await sheet.evaluate(d => { const s = d.firstElementChild!.getBoundingClientRect(); return { wide: d.scrollWidth <= innerWidth, left: s.left >= 0, right: s.right <= innerWidth, all: [...d.querySelectorAll('pre, button')].every(e => { const r = e.getBoundingClientRect(); return r.left >= -0.5 && r.right <= innerWidth + 0.5; }) }; }), `${name}, ${way}`).toEqual({ wide: true, left: true, right: true, all: true });
      if (w === 390 || w === 1366) await axe(page, `${way} ${w}`);
      await page.keyboard.press('Escape'); await expect(sheet).toBeHidden();
    }
  }
});

test('create: colour, motion and feeling reach the prompt and the code you copy', async ({ page, context }) => {
  test.setTimeout(60_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'Create');
  const second = page.getByRole('slider', { name: 'Second colour' }), was = await second.getAttribute('aria-valuetext');
  const at = (await second.boundingBox())!; // taken by the hand to another part of the disc
  await page.mouse.move(at.x + 13, at.y + 13); await page.mouse.down(); await page.mouse.move(at.x - 60, at.y + 90, { steps: 6 }); await page.mouse.up();
  const color = (await second.getAttribute('aria-valuetext'))!;
  expect(color).toMatch(/^#[0-9a-f]{6}$/); expect(color).not.toBe(was);
  await scene(page, 'Create').getByRole('radio', { name: 'Motion' }).click();
  const flow = page.getByRole('slider', { name: 'Flow' }); await flow.focus(); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(flow).toHaveAttribute('aria-valuenow', '2.5');
  await resting(page, 'Create'); // arrows turned the rule, not the page
  await pick(page, 'Create', 'State', 'Thinking'); await expect(marble(page)).toHaveAttribute('data-state', 'thinking'); await pick(page, 'Create', 'Emotion', 'Calm');
  await page.getByRole('button', { name: 'Use it' }).click();
  await resting(page, 'Install');
  for (const [name, has] of [['Prompt', 'npm i talking-marble'], ['React', '<TalkingMarble'], ['HTML', '<talking-marble']] as const) {
    const text = await take(page, name);
    for (const part of [has, color, 'speed: 2.5', 'emotion="calm"']) expect(text, `${name}: ${part}`).toContain(part);
    if (name === 'HTML') { const marble = pasted(text); expect(marble.state).toBe('listening'); expect(marble.presets.speaking).toEqual({ speed: 2.5 }); }
  }
  await pages(page).getByRole('link', { name: 'Create' }).click(); await resting(page, 'Create');
  await page.getByRole('button', { name: 'Shuffle' }).click();
  await scene(page, 'Create').getByRole('radio', { name: 'Colour' }).click();
  await expect(second).not.toHaveAttribute('aria-valuetext', color);
});

test('by keyboard: arrows turn a dial or move a colour without leaving the scene, and Tab stays in the scene', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'Marbles');
  await scene(page, 'Marbles').getByRole('radiogroup', { name: 'State' }).locator('[aria-checked="true"]').focus();
  const from = STATES.indexOf((await page.evaluate(() => document.activeElement!.textContent))!);
  await page.keyboard.press('ArrowRight');
  await expect(radio(page, 'Marbles', 'State', STATES[(from + 1) % 7]!)).toBeFocused();
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
  await resting(page, 'Marbles');
  const stops: string[] = []; for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); stops.push(await page.evaluate(() => document.activeElement!.textContent!)); }
  expect(stops).toEqual(['None', 'Create', 'Pearl']);
  await pages(page).getByRole('link', { name: 'Create' }).click(); await resting(page, 'Create');
  const first = page.getByRole('slider', { name: 'First colour' }), was = await first.getAttribute('aria-valuetext');
  await first.focus(); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight');
  await expect(first).not.toHaveAttribute('aria-valuetext', was!);
  await resting(page, 'Create');
});

test('reduced motion: a new scene is simply there, nothing goes by itself, and the page holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await pages(page).getByRole('link', { name: 'Marbles' }).click();
  await expect(page.locator('section[aria-label="Marbles"]:not([inert])')).toHaveCount(1, { timeout: 2000 });
  await page.waitForTimeout(2500);
  const one = await page.screenshot(); await page.waitForTimeout(4000);
  expect(one.equals(await page.screenshot())).toBe(true);
});

test('without WebGL every word, place and control is still there', async ({ page }) => {
  const errors = trackErrors(page);
  await noWebGL(page);
  await open(page);
  await expect(page.locator('html')).toHaveClass(/plain/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const photo = () => page.evaluate(() => getComputedStyle(document.body).backgroundImage);
  expect(await photo()).toContain('/places/home');
  await pages(page).getByRole('link', { name: 'Marbles' }).click(); await resting(page, 'Marbles');
  await scene(page, 'Marbles').getByRole('radio', { name: 'Ink', exact: true }).click();
  await expect(scene(page, 'Marbles').getByRole('heading')).toHaveText('Ink');
  await expect.poll(photo).toContain('/places/ink');
  expect(errors).toEqual([]);
});

// The page does not scroll, so anything that falls off a small screen would be lost for good.
for (const [name, w, h] of SIZES) {
  test(`${name} (${w} × ${h}): every word and control fits, whatever is chosen, and nothing is on top of anything else`, async ({ page }) => {
    test.setTimeout(75_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const id of SCENES) { await page.goto('about:blank'); await open(page, id); await fits(page, id); }
  });
}

for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]] as const) {
  test(`axe clean in every scene (${name})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const id of SCENES) { await page.goto('about:blank'); await open(page, id); await axe(page, id); }
  });

  test(`every word can be read in every place (${name})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const weak: string[] = [];
    for (const id of SCENES) {
      await page.goto('about:blank'); await open(page, id); await page.waitForTimeout(1200);
      if (id !== 'Marbles') weak.push(...await weakWords(page, id));
      else for (const m of MARBLES) { await scene(page, id).getByRole('radio', { name: m, exact: true }).click(); await page.waitForTimeout(1500); weak.push(...await weakWords(page, m)); }
    }
    expect(weak).toEqual([]);
  });
}

for (const name of ['iPhone 13', 'Pixel 7', 'iPad (gen 7)'] as const) {
  test.describe(name, () => {
    const { defaultBrowserType: _, ...device } = devices[name];
    test.use(device);
    test(`${name}: every scene opens and fits, no errors`, async ({ page }) => {
      test.setTimeout(75_000);
      const errors = trackErrors(page);
      for (const id of SCENES) {
        await page.goto('about:blank'); await open(page, id); await page.waitForTimeout(1800); // the words have risen into place
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id).toBe(true);
        await fits(page, id);
      }
      expect(errors).toEqual([]);
    });
  });
}
