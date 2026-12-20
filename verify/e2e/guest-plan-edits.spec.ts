import { test, expect, type Page } from '@playwright/test';

const attempts = (page: Page) => page.evaluate(() => Reflect.get(window, '__plans') ?? []);
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true, __mode: 'guest-plan' }));
  await page.goto('/?home=D');
  await action(page, 'Start a bedtime book').click();
  for (const pick of ['Dancing bear', 'Calm pastels']) {
    await page.locator('.flow .choice').filter({ hasText: pick }).click();
  }
  await action(page, 'See your story plan').click();
  await expect(page.getByRole('heading', { name: 'Your story plan' })).toBeFocused();
  expect(await attempts(page)).toHaveLength(1);
});

async function changePalette(page: Page) {
  await action(page, 'Back to setup').click();
  await page.getByRole('button', { name: /^Ocean breeze/ }).click();
  await action(page, 'Create My Story').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Ocean breeze');
  await expect(page.getByRole('region', { name: 'Page by page' })).toHaveCount(0);
  await expect(action(page, 'Create an account to continue')).toHaveCount(0);
  await expect(action(page, 'Preview new plan')).toBeInViewport({ ratio: 1 });
  await expect(action(page, 'Restore previous choices and plan')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()?.width);
  expect(await attempts(page)).toHaveLength(1);
}

test('reviewing unchanged choices and restoring an earlier plan never replan or start a job', async ({ page }) => {
  await action(page, 'Back to setup').click();
  await page.getByRole('button', { name: /^Calm pastels/ }).click();
  await action(page, 'Create My Story').click();
  await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
  await changePalette(page);
  await action(page, 'Restore previous choices and plan').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
  await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
  await expect(action(page, 'Create an account to continue')).toBeVisible();
  expect(await attempts(page)).toHaveLength(1);
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
});

test('new choices require a click, reuse the book identity and never start chargeable work', async ({ page }) => {
  await changePalette(page);
  await action(page, 'Preview new plan').click();
  await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
  const calls = await attempts(page);
  expect(calls).toEqual([
    { theme: 'Calm pastels', storyId: expect.any(String) },
    { theme: 'Ocean breeze', storyId: calls[0].storyId },
  ]);
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Ocean breeze');
  await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
  expect(await attempts(page)).toHaveLength(0);
});

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`a failed preview keeps the error, retry and restore visible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await changePalette(page);
    await page.evaluate(() => Reflect.set(window, '__mode', 'guest-plan-error'));
    const retry = action(page, 'Preview new plan');
    await retry.click();
    const warning = page.getByRole('alert').filter({ hasText: 'We couldn’t show your plan.' });
    await expect(warning).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeFocused();
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect(action(page, 'Restore previous choices and plan')).toBeInViewport({ ratio: 1 });
    expect(await retry.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 5));
    })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await action(page, 'Restore previous choices and plan').click();
    await expect(warning).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
    await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
    expect(await attempts(page)).toHaveLength(2);
    expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
  });
}

test('reload keeps new presets apart from the original plan, without copying its private data', async ({ page }) => {
  await changePalette(page);
  const stored = await page.evaluate(() => ({
    setup: sessionStorage.getItem('sprout-make-setup')!,
    plan: JSON.parse(localStorage.getItem('sprout-guest-draft')!),
  }));
  expect(stored.setup).not.toContain(stored.plan.config.storyId);
  expect(stored.setup).not.toContain('visualBrief');
  await page.reload();
  await expect(action(page, 'Preview new plan')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Ocean breeze');
  await expect(page.getByRole('region', { name: 'Page by page' })).toHaveCount(0);
  await action(page, 'Restore previous choices and plan').click();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
  await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
  expect(await attempts(page)).toHaveLength(0);
});

test('a replacement needing repair still offers a return to the original guest plan', async ({ page }) => {
  await changePalette(page);
  await page.evaluate(() => Reflect.set(window, '__mode', 'sceneless'));
  await action(page, 'Preview new plan').click();
  await expect(page.getByLabel('Guided continuity repair')).toBeVisible();
  await action(page, 'Restore previous choices and plan').click();
  await expect(page.getByLabel('Guided continuity repair')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Page by page' }).getByRole('listitem')).toHaveCount(10);
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
  expect(await attempts(page)).toHaveLength(2);
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
});

test('the account handoff keeps the current draft, including unfinished scene checks', async ({ page }) => {
  await changePalette(page);
  await page.evaluate(() => Reflect.set(window, '__mode', 'sceneless'));
  await action(page, 'Preview new plan').click();
  await action(page, 'Create an account to continue').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByLabel('Guided continuity repair')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Ocean breeze');
  expect(await attempts(page)).toHaveLength(0);
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
});

test('saving scene checks replaces the old plan and clears the warning through reload', async ({ page }) => {
  await changePalette(page);
  await page.evaluate(() => Reflect.set(window, '__mode', 'sceneless'));
  await action(page, 'Preview new plan').click();
  const guided = page.getByLabel('Guided continuity repair');
  await guided.getByLabel('Place 1 name').fill('Bedroom');
  await guided.getByLabel('Place 1 description').fill('Small room with a round window');
  await guided.getByLabel('Outfit 1 name').fill('Fur');
  await guided.getByLabel('Outfit 1 description').fill('Brown fur');
  for (let n = 1; n <= 10; n++) {
    await guided.getByLabel(`Page ${n} place`, { exact: true }).selectOption({ label: 'Bedroom' });
    await guided.getByLabel(`Page ${n} time`, { exact: true }).fill('night');
  }
  await action(page, 'Save continuity plan').click();
  await expect(guided).toHaveCount(0);
  await expect(page.getByText(/Check the scene details before/)).toHaveCount(0);
  await expect(action(page, 'Restore previous choices and plan')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Ocean breeze');
  await expect(guided).toHaveCount(0);
  expect(await attempts(page)).toHaveLength(0);
  expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
});
