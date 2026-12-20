import { expect, test, type Locator } from '@playwright/test';

test('phone setup keeps its action visible and leaves room for keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');

  const heading = page.getByRole('heading', { name: 'What story shall we tell?' });
  const next = page.getByRole('button', { name: 'Continue' });
  const create = page.getByRole('button', { name: 'Create My Story' });
  const aboveActions = async (target: Locator, action = next) => {
    await expect.poll(async () => {
      const box = await target.boundingBox();
      const bar = await action.boundingBox();
      return Boolean(box && bar && box.y >= 0 && box.y + box.height < bar.y);
    }).toBe(true);
  };

  await page.getByRole('link', { name: 'Make my book' }).click();
  await expect(heading).toBeFocused();
  await expect(next).toBeInViewport({ ratio: 1 });
  await aboveActions(heading);

  await next.click();
  const error = page.getByRole('alert');
  await expect(error).toBeFocused();
  await expect(error).toContainText('Setting is required');
  await aboveActions(error);

  await page.getByRole('button', { name: /^Bedtime / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await next.click();
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(error).toContainText('At least one character is required');
  await aboveActions(error);
  await page.getByRole('button', { name: /^Friendly dog/ }).click();
  await next.click();
  await expect(create).toBeInViewport({ ratio: 1 });
  await expect(create).toBeDisabled();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await expect(create).toBeEnabled();
  await page.getByText('Book options and personal touches').click();
  const focus = page.getByRole('textbox', { name: /Dedication/ });
  await focus.focus();
  await aboveActions(focus, create);
  await expect(create).toBeInViewport({ ratio: 1 });
  await create.click();
  await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeVisible();
});
