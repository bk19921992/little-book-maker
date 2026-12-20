import { expect, test, type Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

function choose(scope: Locator, name: string) {
  return scope.locator('.choice').filter({ hasText: name }).click();
}

test('Back keeps the prior step, stack and preset picks through reload', async ({ page }) => {
  await page.goto('/?home=A');
  const flow = page.locator('.beginnings .flow');
  await page.getByRole('button', { name: /Make my first book/ }).click();
  await choose(flow, 'Adventure');
  await expect(page.getByRole('heading', { name: 'Who’s in the story?' })).toBeVisible();

  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('heading', { name: 'What kind of story?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'What kind of story?' })).toBeVisible();
  await expect(page.locator('.flow .choice').filter({ hasText: 'Adventure' })).toHaveAttribute('aria-pressed', 'true');

  await choose(page.locator('.flow'), 'Adventure');
  await choose(page.locator('.flow'), 'Clever rabbit');
  await expect(page.getByRole('heading', { name: 'How should it look?' })).toBeVisible();
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('heading', { name: 'Who’s in the story?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Who’s in the story?' })).toBeVisible();
  await expect(page.locator('.flow .choice').filter({ hasText: 'Clever rabbit' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.locator('.flow .choice').filter({ hasText: 'Adventure' })).toHaveAttribute('aria-pressed', 'true');
});

test('C restores its complete preset sentence through reload', async ({ page }) => {
  await page.goto('/?home=C');
  const studio = page.locator('.beginnings .studio');
  const slots = studio.locator('.slot');
  await expect(slots).toHaveText([/^friendship$/i, /^curious cat$/i, /^calm pastels$/i]);
  await slots.nth(1).click();
  await choose(page.getByRole('dialog'), 'Clever rabbit');
  await page.reload();
  await expect(page.locator('.beginnings .studio .slot')).toHaveText([/^friendship$/i, /^clever rabbit$/i, /^calm pastels$/i]);
});

test('B and D direct starts back up to their home choices and reload there', async ({ page }) => {
  await page.goto('/?home=B');
  await page.locator('.beginnings .shelf .tile').first().click();
  await expect(page.getByRole('heading', { name: 'Who’s in the story?' })).toBeVisible();
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('heading', { name: 'What shall we read tonight?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'What shall we read tonight?' })).toBeVisible();

  await page.goto('/?home=D');
  await page.getByRole('button', { name: /Start a bedtime book/ }).click();
  await expect(page.getByRole('heading', { name: 'Who’s in the story?' })).toBeVisible();
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('heading', { name: /Make tonight’s bedtime story/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Make tonight’s bedtime story/ })).toBeVisible();
});
