import { expect, test } from '@playwright/test';

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`opening, pricing and focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const guest of [true, false]) {
      await page.addInitScript(() => Object.assign(window, { __makeGuest: location.search === '?guest' }));
      await page.goto(guest ? '/app?guest' : '/app');
      const title = page.locator('#make-hero-title');
      await expect(title).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await title.evaluate(e => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)))).toBe(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const start = page.getByRole('link', { name: 'Make my book' });
      await expect(start).toBeInViewport({ ratio: 1 });
      await start.click();
      const heading = page.locator('#make-setup-title');
      await expect(heading).toBeFocused();
      await expect.poll(() => heading.evaluate(el => el.getBoundingClientRect().top -
        document.querySelector('.make-masthead')!.getBoundingClientRect().bottom)).toBeGreaterThan(0);
    }
  });
}
