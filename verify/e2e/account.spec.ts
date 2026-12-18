import { expect, test } from '@playwright/test';

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`account overlay fits and returns to setup at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
    await page.goto('/app?mode=sign-in');
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Sign In', exact: true })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    await dialog.getByRole('button', { name: /Keep building/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Make my book' })).toBeVisible();
  });
}
