import { devices, expect, test } from '@playwright/test';
import { trackErrors } from './site-helpers';

// The docs page on real devices (the home page's are in site-home.spec.ts):
// real devices' screens, pixel ratios and touch (Chromium engine; the Playwright project is Chromium only).
const DEVICES = ['iPhone 13', 'Pixel 7', 'iPad (gen 7)'] as const;

for (const name of DEVICES) {
  const { defaultBrowserType: _, ...device } = devices[name];
  test.describe(name, () => {
    test.use(device);

    test(`${name}: the docs page fits however far it is scrolled, no errors`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto('/docs/');
      await expect(page.getByRole('heading', { level: 1, name: 'Docs' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.evaluate(() => scrollTo(0, 2000));
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
