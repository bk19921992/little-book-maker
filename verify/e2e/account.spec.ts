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

test('guest plan survives account mode switch and Escape, with focus restored', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?setup=full');
  await page.getByRole('button', { name: /^Bedtime / }).click();
  await page.getByRole('button', { name: /^Library corner/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Friendly dog/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click();
  await page.getByRole('button', { name: 'See your story plan' }).click();
  const open = page.getByRole('button', { name: 'Create an account to continue' });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Create your account' });
  await expect(dialog.getByRole('heading', { name: 'Create your account' })).toBeFocused();
  await expect(dialog.getByText('Sign in or create an account to keep working on your story plan.')).toBeVisible();
  await expect(dialog.getByLabel('Password')).toHaveAttribute('autocomplete', 'new-password');
  await dialog.getByRole('button', { name: 'Have an account? Sign in' }).click();
  const signIn = page.getByRole('dialog', { name: 'Sign in' });
  await expect(signIn.getByRole('heading')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(signIn.getByLabel('Email')).toBeFocused();
  await expect(signIn.getByLabel('Password')).toHaveAttribute('autocomplete', 'current-password');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(await page.evaluate(() => Reflect.get(window, '__calls') || [])).toEqual([]);
});


test('account dialog descendants respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.goto('/app?mode=sign-in');
  const motion = await page.getByRole('dialog').getByRole('button', { name: 'Sign In', exact: true }).evaluate(button => {
    const spinner = document.createElement('span');
    spinner.className = 'animate-spin';
    button.append(spinner);
    const style = getComputedStyle(spinner);
    const result = { iterations: style.animationIterationCount, duration: parseFloat(style.animationDuration) };
    spinner.remove();
    return result;
  });
  expect(motion.iterations).toBe('1');
  expect(motion.duration).toBeLessThan(.01);
});
