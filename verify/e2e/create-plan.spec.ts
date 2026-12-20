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

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`review, page plan and both account routes stay usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => Object.assign(window, { __makeGuest: true, __mode: 'guest-plan' }));
    await page.goto('/?home=D');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const reachable = async (name: string) => {
      const action = button(name);
      await expect(action).toBeInViewport({ ratio: 1 });
      expect(await action.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
    };
    await button('Start a bedtime book').click();
    await page.locator('.flow .choice').filter({ hasText: 'Dancing bear' }).click();
    await page.locator('.flow .choice').filter({ hasText: 'Calm pastels' }).click();
    await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
    for (const label of ['Edit the idea', 'Edit the cast', 'Edit the look', 'See your story plan']) {
      await reachable(label);
    }
    await expect(page.getByText('First book free.', { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(button('Sign in')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await button('See your story plan').click();
    await expect(page.getByRole('heading', { name: 'Your story plan' })).toBeFocused();
    const plan = page.getByRole('region', { name: 'Page by page' });
    await expect(plan.getByRole('listitem')).toHaveCount(10);
    await expect(plan.getByText(/The bear hears a tap/)).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel('Scene plan repair')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await reachable('Sign in');
    await reachable('Create an account to continue');
    await button('Sign in').click();
    await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
    await button('Back to my plan').click();
    await expect(button('Sign in')).toBeFocused();
    await expect(plan.getByRole('listitem')).toHaveCount(10);
    await button('Create an account to continue').click();
    await expect(page.getByRole('dialog', { name: 'Create your account' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button('Create an account to continue')).toBeFocused();
    await expect(plan.getByRole('listitem').last()).toContainText('under the quilt');
    expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
    expect(await page.evaluate(() => Reflect.get(window, '__pdfActivity') ?? [])).toEqual([]);
  });
}
