import { expect, test } from '@playwright/test';

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`a family can read both endings and choose another story at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => Object.assign(window, { __makeGuest: true }));
    await page.goto('/sample');
    await page.getByRole('link', { name: /bedtime story with two endings/ }).click();
    const title = page.locator('#bt-title');
    await expect(title).toBeFocused();
    await expect(title).toHaveText('The Moon’s Missing Yawn');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /bedtime-share.jpg$/);
    await page.evaluate(() => document.fonts.ready);
    const read = page.getByRole('button', { name: 'Read together' });
    await expect(read).toBeInViewport({ ratio: 1 });
    await page.locator('.bt-art').evaluate((img: HTMLImageElement) => img.decode());
    const heading = await title.boundingBox();
    const art = await page.locator('.bt-art').boundingBox();
    expect(heading!.y + heading!.height <= art!.y || heading!.x + heading!.width <= art!.x).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await read.press('Enter');
    await expect(page.locator('#story')).toBeFocused();
    for (const summary of await page.locator('summary').all()) {
      await summary.press('Enter');
      await expect(summary.locator('..').locator('p')).toBeVisible();
    }
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.bt-paper-endings p')).toHaveCount(2);
    await expect(page.getByRole('link', { name: 'make.thechildrenslibrary.uk/bedtime-stories' })).toBeVisible();
    const printed = await page.locator('article').ariaSnapshot();
    expect(printed).toContain('Into the clouds');
    expect(printed).toContain('Into your room');
    await expect(page.locator('.bt-paper-endings')).toBeVisible();
    await expect(page.locator('.bt-next')).toBeHidden();
    await expect(page.locator('.bt-create')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    for (const [name, expected] of [['Keep it cosy', 'Bear’s Paper Boat'], ['Make it shorter', 'One Small Cloud'], ['More giggles', 'The Cat Who Said Moo']]) {
      await page.getByRole('link', { name: new RegExp(name) }).click();
      await expect(title).toHaveText(expected);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-image.jpg$/);
      await expect(read).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.getByRole('link', { name: 'Read The Moon’s Missing Yawn' }).click();
    }
    await page.getByRole('link', { name: 'Start a picture book' }).click();
    await expect(page.locator('.beginnings main h1')).toBeVisible();
    expect(await page.evaluate(() => ['__plans', '__calls', '__pdfActivity'].flatMap(key => Reflect.get(window, key) ?? []))).toEqual([]);
  });
}

test('copy shares only the public story and has a manual fallback', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (url: string) => { Reflect.set(window, 'copiedStory', url); } },
    configurable: true,
  }));
  await page.goto('/bedtime-stories?example=synthetic#unshared');
  await page.getByRole('button', { name: 'Copy story link' }).click();
  const url = 'https://make.thechildrenslibrary.uk/bedtime-stories';
  expect(await page.evaluate(() => Reflect.get(window, 'copiedStory'))).toBe(url);
  await expect(page.getByText('Link copied', { exact: true })).toBeVisible();
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
  await page.getByRole('button', { name: 'Copy story link' }).click();
  await expect(page.getByRole('link', { name: url })).toHaveAttribute('href', url);
});
