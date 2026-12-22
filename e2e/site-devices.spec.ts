import { devices, expect, test } from '@playwright/test';
import { trackErrors } from './site-helpers';

// The docs page on real devices (the home page's are in site-home.spec.ts):
// real devices' screens, pixel ratios and touch (Chromium engine; the Playwright project is Chromium only).
const DEVICES = ['iPhone 13', 'Pixel 7', 'iPad (gen 7)'] as const;

for (const name of DEVICES) {
  const { defaultBrowserType: _, ...device } = devices[name];
  test.describe(name, () => {
    test.use(device);

    test(`${name}: the docs page fits, its glass bar stays on top, no errors`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto('/docs/');
      await expect(page.locator('.docs__title')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.evaluate(() => scrollTo(0, 2000));
      const bar = (await page.locator('.topbar').boundingBox())!;
      expect(Math.abs(bar.y)).toBeLessThan(1);
      expect(errors).toEqual([]);
    });
  });
}
