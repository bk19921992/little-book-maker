import { expect, test, type Locator, type Page } from '@playwright/test';

const homeViewports = [
  { width: 1280, height: 900 },
  { width: 650, height: 800 },
  { width: 375, height: 667 },
  { width: 320, height: 568 },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function checkHome(page: Page, url: string, entry: Locator) {
  for (const viewport of homeViewports) {
    await test.step(`Entry is fully visible at ${viewport.width}×${viewport.height}`, async () => {
      await page.setViewportSize(viewport);
      await page.goto(url);
      await expect(entry).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(entry).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    });
  }
}

function choose(scope: Locator, name: string) {
  return scope.locator('.choice').filter({ hasText: name }).click();
}

async function chooseCastAndLook(home: Locator) {
  const flow = home.locator('.flow');
  await choose(flow, 'Clever rabbit');
  await choose(flow, 'Calm pastels');
}

async function expectNoGenerationOrCheckout(page: Page) {
  await expect(page.getByRole('button', { name: /Generate Story|Write and illustrate this plan|Edit & Export/i })).toHaveCount(0);
  expect(await page.evaluate(() => ({
    imageJobs: Reflect.get(window, '__calls') ?? [],
    pdfActivity: Reflect.get(window, '__pdfActivity') ?? [],
  }))).toEqual({ imageJobs: [], pdfActivity: [] });
}

async function expectReview(page: Page, story: string, character: string) {
  await expect(page).toHaveURL(/\/app(?:[?#]|$)/);
  const review = page.getByRole('region', { name: 'Your choices' });
  for (const choice of [story, character, 'Calm pastels']) {
    await expect(review.getByText(choice, { exact: true })).toBeVisible();
  }
  await expect(review.getByRole('button', { name: 'Edit the cast' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'See your story plan' })).toBeVisible();
  await expectNoGenerationOrCheckout(page);
}

test('A opens the cover sample and carries the selected choices into Create', async ({ page }) => {
  const home = page.locator('.beginnings');
  const hero = home.locator('.hero');
  const start = hero.locator('.cta').filter({ hasText: 'Make my first book' });
  await checkHome(page, '/?home=A', start);

  await hero.getByRole('button', { name: 'Look inside the sample' }).click();
  const sample = page.getByRole('dialog');
  await expect(sample.getByRole('heading', { name: 'Up, Up, Little Rabbit' })).toBeVisible();
  await sample.getByRole('button', { name: 'Next sample page' }).click();
  await expect(sample.getByText('Sample 2 / 3', { exact: true })).toBeVisible();
  await sample.getByRole('button', { name: 'Close' }).click();
  await expect(sample).toBeHidden();

  await start.click();
  await choose(home.locator('.flow'), 'Adventure');
  await chooseCastAndLook(home);
  await expectReview(page, 'Adventure', 'Clever rabbit');
});

test('B starts setup with the first shelf tile’s story type', async ({ page }) => {
  const home = page.locator('.beginnings');
  const start = home.locator('.shelf .tile').first();
  await checkHome(page, '/?home=B', start);
  await expect(start).toContainText('Adventure');
  await start.click();
  await chooseCastAndLook(home);
  await expectReview(page, 'Adventure', 'Clever rabbit');
});

test('C carries the edited sentence and its remaining defaults into Create', async ({ page }) => {
  const studio = page.locator('.beginnings .studio');
  const review = studio.locator('.cta').filter({ hasText: 'Review my choices' });
  await checkHome(page, '/?home=C', review);
  const slots = studio.locator('.slot');
  await expect(slots).toHaveText([/^friendship$/i, /^curious cat$/i, /^calm pastels$/i]);
  await slots.filter({ hasText: /curious cat/i }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await choose(dialog, 'Clever rabbit');
  await expect(dialog).toBeHidden();
  await expect(slots).toHaveText([/^friendship$/i, /^clever rabbit$/i, /^calm pastels$/i]);

  await review.click();
  await expectReview(page, 'Friendship', 'Clever rabbit');
});

test('D takes a guest from the bedtime home through planning to the sign-up prompt', async ({ page }) => {
  const home = page.locator('.beginnings');
  const start = home.locator('.hero .cta').filter({ hasText: 'Start a bedtime book' });
  await checkHome(page, '/?home=D', start);
  await page.goto('/app?home=D');
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();
  await chooseCastAndLook(home);
  await expectReview(page, 'Bedtime', 'Clever rabbit');

  await page.getByRole('button', { name: 'See your story plan' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Review your plan before continuing.' })).toBeVisible();
  const account = page.getByRole('button', { name: 'Create an account to continue' });
  await expect(account).toBeInViewport({ ratio: 1 });
  await account.click();
  await expect(page.getByRole('dialog', { name: 'Create your account' })).toBeVisible();
  await expectNoGenerationOrCheckout(page);
});

for (const url of ['/?home=D', '/app?home=D']) {
  test('expand quick setup without losing the genre or character at ' + url, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(url);
    await page.getByRole('button', { name: 'Start a bedtime book' }).click();
    await choose(page.locator('.flow'), 'Dancing bear');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'How should it look?' })).toBeVisible();
    await page.getByRole('button', { name: 'All setup options' }).click();
    await expect(page.locator('#make-setup-title')).toBeFocused();
    await expect(page.getByRole('button', { name: /^Bedtime / })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('button', { name: 'Remove Dancing bear' })).toBeVisible();
    await expectNoGenerationOrCheckout(page);
  });
}

test('ordinary visits keep one edition across reload and never show prototype controls', async ({ page }) => {
  await page.goto('/');
  const entry = page.locator('.beginnings');
  const edition = await entry.getAttribute('data-edition');
  expect(edition).toMatch(/^[ABCD]$/);
  await page.reload();
  await expect(entry).toHaveAttribute('data-edition', edition!);
  await page.goto('/app');
  await expect(entry).toHaveAttribute('data-edition', edition!);
  await expect(page.getByText(/Compare designs|Test details|Prototype/i)).toHaveCount(0);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(entry).toHaveAttribute('data-edition', edition!);
});
