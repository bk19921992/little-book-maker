import { expect, test } from '@playwright/test';

test('guest setup works at phone width, including keyboard focus and draft choices', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByRole('heading', { level: 1, name: /Little books/ })).toBeVisible();
  await expect(page.getByText('First book free.')).toBeVisible();
  await expect(page.getByText('Printed orders aren’t available yet.')).toBeVisible();
  await noOverflow();
  await page.getByRole('link', { name: 'Make my book' }).click();
  await expect(page.getByRole('heading', { name: 'What story shall we tell?' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Add child' })).toBeHidden();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('Story type is required');
  await expect(page.getByRole('alert')).toContainText('Setting is required');
  await page.getByRole('button', { name: /^Bedtime / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Who is in the story?' })).toBeFocused();
  await noOverflow();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('At least one character is required');
  await page.getByRole('textbox', { name: 'Custom character' }).fill('Pip the pup');
  await page.getByRole('textbox', { name: 'Child name' }).fill('Rowan');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Give it a look of its own' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Create My Story' })).toBeDisabled();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await expect(page.getByRole('button', { name: /^Calm pastels/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Reading level')).toBeHidden();
  await page.getByText('Book options and personal touches').click();
  await expect(page.getByLabel('Reading level')).toBeVisible();
  await noOverflow();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Remove Rowan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Pip the pup' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: /^Bedtime / })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'See your story plan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'See your story plan' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Rowan', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, '__calls') || [])).toEqual([]);
  await noOverflow();
});


test('return from Create preserves the step and reveals custom values', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  await page.getByRole('button', { name: 'Custom story type' }).click();
  await page.getByRole('textbox', { name: 'Describe your story type' }).fill('First bicycle ride');
  await page.getByRole('button', { name: 'Custom setting' }).click();
  await page.getByRole('textbox', { name: 'Describe your story setting' }).fill('Canal towpath');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Friendly dog/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Custom theme' }).click();
  await page.getByRole('textbox', { name: 'Describe your colour theme and mood' }).fill('Copper and mist');
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeVisible();
  await page.getByRole('button', { name: /back to setup/i }).click();
  await expect(page.getByRole('heading', { name: 'Give it a look of its own' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Describe your colour theme and mood' })).toHaveValue('Copper and mist');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Describe your story type' })).toHaveValue('First bicycle ride');
  await expect(page.getByRole('textbox', { name: 'Describe your story setting' })).toHaveValue('Canal towpath');
});


test('cast Continue does not duplicate already-added names or characters', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  await page.getByRole('button', { name: /^Adventure / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  for (const [field, add, value] of [
    ['Child name', 'Add child', 'Rowan'], ['Custom character', 'Add character', 'Pip the pup'],
  ]) {
    const input = page.getByRole('textbox', { name: field, exact: true });
    await input.fill(value);
    await page.getByRole('button', { name: add, exact: true }).click();
    await input.fill(` ${value} `);
  }
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Rowan', exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Remove Pip the pup', exact: true })).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Child name' })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'Custom character' })).toHaveValue('');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await expect(page.getByText('Rowan', { exact: true })).toBeVisible();
});

test('review links return directly to each setup chapter without starting a job', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
  await button(/^Adventure /).click();
  await button(/^Library corner/).click();
  await button('Continue').click();
  await button(/^Friendly dog/).click();
  await button('Continue').click();
  await button(/^Calm pastels/).click();
  await button('Create My Story').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Friendly dog');
  await button('Edit the idea').click();
  await expect(page.getByRole('heading', { name: 'What story shall we tell?' })).toBeFocused();
  await button(/^Bedtime /).click();
  await button('Return to review').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Bedtime');
  await button('Edit the cast').click();
  await expect(page.getByRole('heading', { name: 'Who is in the story?' })).toBeFocused();
  await button('Remove Friendly dog').click();
  await expect(button('Return to review')).toBeDisabled();
  await page.getByRole('textbox', { name: 'Custom character' }).fill('A tiny moth');
  await page.getByRole('textbox', { name: 'Child name' }).fill('Test reader');
  await button('Return to review').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('A tiny moth');
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Test reader');
  await button('Edit the look').click();
  await expect(page.getByRole('heading', { name: 'Give it a look of its own' })).toBeFocused();
  await expect(button(/^Calm pastels/)).toHaveAttribute('aria-pressed', 'true');
  await button(/^Magical wonder/).click();
  await button('Return to review').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Magical wonder');
  await expect(page.getByRole('button', { name: 'See your story plan' })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
});
