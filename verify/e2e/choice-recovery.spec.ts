import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const entry of ['/?home=D', '/app?home=D']) {
  test('reloading preset review keeps every choice and waits for a click from ' + entry, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(entry);
    await page.getByRole('button', { name: 'Start a bedtime book' }).click();
    for (const preset of ['Clever rabbit', 'Ocean breeze']) {
      await page.locator('.flow .choice').filter({ hasText: preset }).click();
    }
    const review = page.getByRole('region', { name: 'Your choices' });
    await expect(review).toBeVisible();
    for (let i = 0; i < 2; i++) {
      await page.reload();
      for (const text of ['Bedtime', 'Cozy bedroom', 'Clever rabbit', 'Ocean breeze']) {
        await expect(review.getByText(text, { exact: true })).toBeVisible();
      }
      await expect(page.getByRole('button', { name: 'See your story plan' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
    }
    await page.goto('/app?setup=full');
    await expect(page.getByRole('heading', { name: 'What story shall we tell?' })).toBeVisible();
    await expect(review).toHaveCount(0);
  });
}

test('a private addition stays out of tab storage and a reload returns to setup', async ({ page }) => {
  await page.goto('/?home=C');
  await page.getByRole('button', { name: 'Review my choices' }).click();
  await page.getByRole('button', { name: 'Edit the cast' }).click();
  await page.getByRole('textbox', { name: 'Child name' }).fill('Test name');
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await expect(page.getByText('Test name', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Test name');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'What story shall we tell?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'See your story plan' })).toHaveCount(0);
});
