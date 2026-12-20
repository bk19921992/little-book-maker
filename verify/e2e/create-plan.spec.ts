import { expect, test, type Page } from '@playwright/test';

async function openGuestPlan(page: Page) {
  await page.goto('/app?setup=full');
  await page.getByRole('button', { name: /^Bedtime / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Friendly dog/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await page.getByRole('button', { name: 'See your story plan' }).click();
}

test('guest plan status does not cover the account action on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await openGuestPlan(page);
  await expect(page.getByRole('status').filter({ hasText: 'Review your plan before continuing.' })).toBeVisible();
  const account = page.getByRole('button', { name: 'Create an account to continue' });
  await expect(account).toBeInViewport({ ratio: 1 });
  expect(await account.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return [rect.top + 6, (rect.top + rect.bottom) / 2, rect.bottom - 6]
      .every(y => el.contains(document.elementFromPoint((rect.left + rect.right) / 2, y)));
  })).toBe(true);
  await account.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, '__calls') || [])).toEqual([]);
});


test('scene-plan repair stays blocked and auth makes no readiness claim', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true, __mode: 'sceneless' }));
  await openGuestPlan(page);
  const repair = page.getByText('Scene plan saved for local repair. No writing or illustration started.', { exact: true });
  const guidedRepair = page.getByLabel('Guided continuity repair');
  await expect(repair).toBeVisible();
  await expect(guidedRepair).toBeVisible();
  const account = page.getByRole('button', { name: 'Create an account to continue' });
  await account.click();
  const dialog = page.getByRole('dialog', { name: 'Create your account' });
  await expect(dialog.getByText('Sign in or create an account to keep working on your story plan.', { exact: true })).toBeVisible();
  await expect(dialog.getByText(/your story plan is (ready|saved)/i)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(account).toBeFocused();
  await expect(repair).toBeVisible();
  await expect(guidedRepair).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, '__calls') || [])).toEqual([]);
});
