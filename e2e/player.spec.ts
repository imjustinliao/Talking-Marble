// The films (F-142): one pop-up with both (one of them until the Palantir is out, F-145), opened from beside the name of what each is about.
import { expect, test, type Page } from '@playwright/test';
import { PALANTIR_OUT } from '../apps/site/src/release';
import { axe, open, resting, scene, trackErrors } from './site-helpers';

const films = (page: Page) => page.getByRole('dialog', { name: 'Films' }), reel = (page: Page, chosen = true) => films(page).locator(chosen ? 'video[data-chosen]' : 'video:not([data-chosen])');
const at = (page: Page) => reel(page).evaluate(v => (v as HTMLVideoElement).currentTime), still = (page: Page, chosen = true) => reel(page, chosen).evaluate(v => (v as HTMLVideoElement).paused);
async function watch(page: Page, where: string, title: string) {
  await scene(page, where).getByRole('button', { name: 'Watch the film' }).click(); await expect(films(page)).toHaveAttribute('data-open', '');
  await expect(reel(page)).toHaveAttribute('aria-label', title); await expect.poll(() => at(page), { timeout: 15_000 }).toBeGreaterThan(0.3);
}

test('the films: it plays, the other, once it is out, is one press away in the same player, and closing gives the page back', async ({ page }) => {
  test.setTimeout(60_000); const errors = trackErrors(page); await open(page, '/', 'Home');
  expect(await page.locator('.cinema video[src]').count(), 'nothing is fetched before it is wanted').toBe(0);
  await watch(page, 'Home', 'Marble Weather');
  await expect(page.locator('html')).toHaveAttribute('data-film', 'still'); await expect(page.locator('.marble > *').first()).toBeHidden(); await axe(page, 'player');
  await films(page).getByRole('button', { name: 'Pause' }).click(); await expect.poll(() => still(page)).toBe(true); const left = await at(page);
  if (!PALANTIR_OUT) { await expect(films(page).locator('video')).toHaveCount(1); await expect(films(page).getByRole('radio')).toHaveCount(0); await expect(films(page).getByText('Marble Weather')).toBeVisible(); } else {
  await films(page).getByRole('radio', { name: 'Palantir' }).click(); await expect(reel(page)).toHaveAttribute('aria-label', 'Palantir Awakens');
  await expect.poll(() => at(page), { timeout: 15_000 }).toBeGreaterThan(0.3); expect(await still(page, false), 'never two at once').toBe(true);
  await films(page).getByRole('radio', { name: 'Marble' }).click(); await expect.poll(() => still(page, false)).toBe(true); expect(await at(page), 'it waited where it was').toBeGreaterThanOrEqual(left);
  }
  await films(page).getByRole('button', { name: 'Close' }).click(); await expect(films(page)).toBeHidden(); await expect(page.locator('html')).not.toHaveAttribute('data-film');
  await expect(page.locator('.marble > *').first()).toBeVisible(); await expect(page.getByRole('button', { name: 'Watch the film' }).first()).toBeFocused();
  await expect.poll(() => page.locator('.cinema video').evaluateAll(all => all.every(v => (v as HTMLVideoElement).paused))).toBe(true); await resting(page, 'Home'); expect(errors).toEqual([]);
});

test('the line under the film: press it, drag it or use the arrows; Space stops it, and the sound goes off', async ({ page }) => {
  await open(page, '/', 'Home'); await watch(page, 'Home', 'Marble Weather');
  const line = films(page).getByRole('slider', { name: 'Time' }), box = (await line.boundingBox())!, y = box.y + box.height / 2;
  await page.keyboard.press('Space'); await expect.poll(() => still(page)).toBe(true); await expect(films(page).getByRole('button', { name: 'Play' })).toBeVisible();
  await page.mouse.click(box.x + box.width / 2, y); await expect.poll(() => at(page)).toBeGreaterThan(16); expect(await at(page)).toBeLessThan(19); await expect(line).toHaveAttribute('aria-valuetext', /^0:17 of 0:34$/);
  await page.mouse.move(box.x + box.width / 2, y); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.8, y, { steps: 6 }); await page.mouse.up(); expect(await at(page)).toBeGreaterThan(26);
  const was = await at(page); await line.focus(); await page.keyboard.press('ArrowLeft'); await expect.poll(() => at(page)).toBeCloseTo(was - 2, 0);
  await films(page).getByRole('button', { name: 'Sound' }).click(); expect(await reel(page).evaluate(v => (v as HTMLVideoElement).muted)).toBe(true);
  await page.mouse.wheel(0, 900); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await expect(films(page)).toBeHidden(); await resting(page, 'Home');
});

test('beside the Palantir it opens on its own film, on both pages, and a press outside closes it', async ({ page }) => {
  test.skip(!PALANTIR_OUT, 'hidden until its launch (F-145)');
  test.setTimeout(60_000);
  for (const path of ['/#palantir', '/palantir/']) { await open(page, path, 'Palantir'); await watch(page, 'Palantir', 'Palantir Awakens'); await page.waitForTimeout(700); await page.mouse.click(8, 450); await expect(films(page)).toBeHidden(); }
});

for (const [w, h] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1440, 900]] as const) test(`the player fits ${w} × ${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page, '/', 'Home'); await watch(page, 'Home', 'Marble Weather'); await page.waitForTimeout(900);
  for (const part of await films(page).locator('button, video[data-chosen], time, [role="slider"]').all()) { const q = (await part.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(-1); expect(q.y).toBeGreaterThanOrEqual(-1); expect(q.x + q.width).toBeLessThanOrEqual(w + 1); expect(q.y + q.height).toBeLessThanOrEqual(h + 1); }
  const v = (await reel(page).boundingBox())!; expect(v.width / v.height).toBeCloseTo(16 / 9, 1);
});
