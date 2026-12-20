import { expect, test } from '@playwright/test';

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`opening, pricing and focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const guest of [true, false]) {
      await page.addInitScript(() => Object.assign(window, { __makeGuest: location.search === '?setup=full' }));
      await page.goto(guest ? '/app?setup=full' : '/app');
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
      await expect.poll(() => heading.evaluate(el => el.parentElement!.getBoundingClientRect().top -
        document.querySelector('.make-masthead')!.getBoundingClientRect().bottom)).toBeGreaterThan(0);
    }
  });
}

test('reload keeps preset choices private to this tab and omits child names', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  await page.getByRole('button', { name: /^Bedtime / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Friendly dog/ }).click();
  await page.getByRole('textbox', { name: 'Child name' }).fill('PrivateFixture');
  await page.getByRole('button', { name: 'Add child' }).click();
  await expect(page.getByRole('button', { name: 'Remove PrivateFixture' })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('PrivateFixture');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Bedtime / })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Remove Friendly dog' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove PrivateFixture' })).toHaveCount(0);
});
