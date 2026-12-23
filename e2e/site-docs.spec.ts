import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { axe, noWebGL, trackErrors } from './site-helpers';

const core = (file: string) => readFileSync(new URL(`../packages/core/${file}`, import.meta.url), 'utf8');
/** Every preset field, its range and its default, straight from packages/core (spec.md › Parameters and states.json). */
const BASE = (JSON.parse(core('presets/states.json')) as { base: Record<string, unknown> }).base;
const SPEC_RANGES = Object.fromEntries([...core('spec.md').matchAll(/^\| `(\w+)` \| ([^|]+) \|/gm)].map(m => [m[1]!, m[2]!.trim().replace(/`/g, '')]));
/** Every prop of `TalkingMarbleProps`, straight from the source. */
const PROPS = [.../export interface TalkingMarbleProps \{([\s\S]*?)\n\}/.exec(readFileSync(new URL('../packages/react/src/TalkingMarble.tsx', import.meta.url), 'utf8'))![1]!
  .matchAll(/^\s+'?([\w-]+)'?\?:/gm)].map(m => m[1]!);

const SECTIONS = [
  ['install', 'Install'], ['quick-start', 'Quick start'], ['web-component', 'Web Component'], ['palettes', 'Palettes'], ['props', 'Props'], ['states', 'States and emotions'],
  ['presets', 'Preset format'], ['audio', 'Audio'], ['accessibility', 'Accessibility'], ['performance', 'Performance'], ['recipes', 'Recipes'],
];

test('the docs page: real HTML, an index, every section, no console errors', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/docs/');
  await expect(page).toHaveTitle(/Docs/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://talking-marble.vercel.app/docs/');
  await expect(page.getByRole('heading', { level: 1, name: 'Docs' })).toBeVisible();
  const index = page.getByRole('navigation', { name: 'On this page' });
  await expect(index.getByRole('link')).toHaveText(SECTIONS.map(([, name]) => name!));
  for (const [id, name] of SECTIONS) await expect(page.locator(`h2#${id}`)).toHaveText(name!);
  for (const name of ['OpenAI Realtime', 'ElevenLabs Agents', 'LiveKit Agents']) await expect(page.getByRole('heading', { level: 3, name })).toBeVisible();
  await index.getByRole('link', { name: 'Recipes' }).click();
  await expect(page).toHaveURL(/#recipes$/);
  // The name at the top goes back to the home page (F-31), and the way round is the same as everywhere.
  await expect(page.getByRole('link', { name: 'Talking Marble', exact: true })).toHaveAttribute('href', '/');
  await expect(page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Docs' })).toHaveAttribute('aria-current', 'page');
  expect(errors).toEqual([]);
});

test('a link to a section opens the docs at that section (the Install shot links to #recipes)', async ({ page }) => {
  await page.goto('/docs/#recipes');
  await expect(page.locator('h2#recipes')).toBeInViewport();
  await page.goto('about:blank');
  await page.goto('/docs/#presets');
  await expect(page.locator('h2#presets')).toBeInViewport();
});

test.describe('on a sharp screen', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  test('the ruler beside the index is as long as the index, and stops before the foot of the page (F-144)', async ({ page }) => {
    await page.goto('/docs/'); await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.documentElement.scrollHeight); }); await page.waitForTimeout(600);
    const [ruler, index, foot] = await page.evaluate(() => ['.contents canvas', '.contents', '.docs__foot'].map(s => { const r = document.querySelector(s)!.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width }; }));
    expect(ruler!.width).toBeCloseTo(30, 0); expect(ruler!.top).toBeCloseTo(index!.top, 0); expect(ruler!.bottom).toBeCloseTo(index!.bottom, 0);
    expect(ruler!.bottom).toBeLessThan(foot!.top);
  });
});

test('the preset format lists every field in packages/core, with its range and default (SITE-06)', async ({ page }) => {
  await page.goto('/docs/');
  const table = page.getByRole('region', { name: 'Preset fields' });
  const rows = await table.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent!.trim())));
  const byName = new Map(rows.map(r => [r[0]!, r]));
  const fields = [...Object.keys(BASE), 'colors', 'label'];
  expect(rows.map(r => r[0])).toEqual(fields);
  for (const [name, value] of Object.entries(BASE)) {
    const [, range, def] = byName.get(name)!;
    expect(range, `${name} range`).toBe(SPEC_RANGES[name]);
    expect(def, `${name} default`).toBe(JSON.stringify(value));
  }
  // The resting values block carries every numeric field too.
  const base = page.getByRole('region', { name: 'Resting values' });
  for (const [name, value] of Object.entries(BASE)) await expect(base).toContainText(`${name}: ${JSON.stringify(value)}`);
});

test('the props table lists every prop of TalkingMarbleProps, with a description', async ({ page }) => {
  await page.goto('/docs/');
  const rows = await page.getByRole('region', { name: 'Props' }).locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent!.trim())));
  expect(PROPS.length).toBeGreaterThan(10);
  expect(rows.map(r => r[0])).toEqual(PROPS);
  for (const [name, type, , what] of rows) {
    expect(type, `${name} type`).not.toBe('');
    expect(what, `${name} description`).not.toBe('');
  }
  // The aliases are spelled out, and the defaults come from the component.
  const row = (name: string) => rows.find(r => r[0] === name)!;
  expect(row('state')[1]).toBe("'idle' | 'connecting' | 'listening' | 'thinking' | 'searching' | 'speaking' | 'error' | string");
  expect(row('state')[2]).toBe("'idle'");
  expect(row('palette')[1]).toContain("'pearl' | 'ember'");
  expect(row('halo')[2]).toBe('true');
  expect(row('audio')[1]).toBe('MediaStream | HTMLMediaElement | AudioNode');
});

test('the window in the sheet shows the marble you try, in its own place; long code opens on request; copying says so', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/#palettes');
  const hole = page.locator('.hole');
  for (const name of ['Ember', 'Ink']) { await hole.getByRole('radio', { name }).click(); await expect(hole.locator('.hole__name')).toHaveText(name); }
  const code = page.getByRole('region', { name: 'LiveKit Agents' }), more = page.locator('figure', { has: code }).getByRole('button', { name: 'All of it' }), short = (await code.boundingBox())!.height;
  await more.click();
  expect((await code.boundingBox())!.height).toBeGreaterThan(short * 1.5);
  await page.getByRole('button', { name: 'Copy LiveKit Agents' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await code.textContent());
});

test('without WebGL the docs keep their photographs and every word', async ({ page }) => {
  await noWebGL(page);
  await page.goto('/docs/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => page.locator('canvas.sky').evaluate(e => getComputedStyle(e).backgroundImage)).toContain('/places/columns');
});

test('docs: axe clean, one column with the index on the side (top on phones), nothing scrolls sideways', async ({ page }) => {
  test.setTimeout(60_000);
  for (const [w, h] of [[1280, 800], [820, 1180], [375, 812], [320, 568]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // no transitions, so colours are final
    await page.goto('/docs/');
    await page.waitForTimeout(400);
    await axe(page, String(w));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    // No box on the page scrolls by itself either: code wraps, and tables become cards.
    expect(await page.evaluate(() => [...document.querySelectorAll('main pre, main .table')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.getAttribute('aria-label')))).toEqual([]);
    const index = (await page.getByRole('navigation', { name: 'On this page' }).boundingBox())!, body = (await page.locator('.prose').boundingBox())!;
    if (w > 1024) expect(index.x + index.width).toBeLessThan(body.x); else expect(index.y + index.height).toBeLessThanOrEqual(body.y);
    await page.screenshot({ path: `test-results/site/docs-${w}.png` });
  }
});
