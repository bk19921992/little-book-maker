import { expect, test, type Locator, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
});

async function follow(link: Locator) {
  await link.focus();
  await link.press('Enter');
}

async function checkEntry(page: Page, action: Locator) {
  await expect(page.locator('main h1')).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  await expect(action).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth])).toEqual([0, page.viewportSize()!.width]);
  expect(await action.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.height >= 44 && el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
}

async function checkGuide(page: Page, occasion: string) {
  await expect(page.locator('#guide-title')).toHaveText('A personalised ' + occasion + ' book');
  const art = page.locator('.guide-art img');
  await art.evaluate((img: HTMLImageElement) => img.decode());
  const title = await page.locator('#guide-title').boundingBox();
  const picture = await art.boundingBox();
  expect(title!.y + title!.height <= picture!.y || title!.x + title!.width <= picture!.x).toBe(true);
  await checkEntry(page, page.getByRole('link', { name: 'Start a ' + occasion + ' book' }));
  const price = page.locator('.guide-intro .sprout-note');
  await expect(price).toContainText('First book free');
  await expect(price).toContainText('£2.99');
  await expect(price).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.guide-sample')).toBeInViewport({ ratio: 1 });
}

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`public links open at the heading with reachable actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/sample');
    await follow(page.getByRole('link', { name: 'Plan a personalised Christmas book' }));
    await checkGuide(page, 'Christmas');
    await follow(page.locator('.guide-sample'));
    await follow(page.getByRole('link', { name: 'Plan a personalised birthday book' }));
    await checkGuide(page, 'birthday');
    await follow(page.locator('.sprout-footer .sprout-brand'));
    await expect(page.locator('.beginnings main h1')).toBeVisible();
    await checkEntry(page, page.locator('.beginnings main .cta, .beginnings main .tile').first());
    await follow(page.locator('.sprout-footer a[href*=christmas]'));
    await checkGuide(page, 'Christmas');
    await follow(page.locator('.guide-sample'));
    await expect(page.locator('#sample-title')).toBeVisible();
    await checkEntry(page, page.getByRole('button', { name: 'Read together' }));
    await expect(page.getByRole('link', { name: 'Create your first book' }).first()).toBeInViewport({ ratio: 1 });
  });
}

for (const [occasion, idea] of [['christmas', 'The last letter to the North Pole'], ['birthday', 'The mystery of the missing birthday cake']]) {
  test(`the ${occasion} guide instructions lead to review without a plan request`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/guides/personalised-' + occasion + '-book');
    await expect(page.locator('.guide-steps')).toContainText(idea);
    await page.locator('.guide-intro .sprout-button').click();
    const button = (name: string | RegExp) => page.getByRole('button', { name });
    await button('All setup options').click();
    await button('Custom story type').click();
    await page.getByRole('textbox', { name: 'Describe your story type' }).fill(idea);
    await button(/^Library corner/).click();
    await button('Continue').click();
    await button(/^Friendly dog/).click();
    await button('Continue').click();
    await button(/^Calm pastels/).click();
    await button('Create My Story').click();
    await expect(page.locator('.story-choices')).toContainText(idea);
    await expect(button('See your story plan')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => ['__plans', '__calls', '__pdfActivity'].flatMap(key => Reflect.get(window, key) ?? []))).toEqual([]);
  });
}
