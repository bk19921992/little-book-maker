import { readFile } from 'node:fs/promises';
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
    const shortcut = page.getByRole('link', { name: 'All four stories', exact: true });
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await shortcut.press('Enter');
    await expect(page.getByRole('heading', { name: 'All four stories', exact: true })).toBeFocused();
    await expect(page.locator('.bt-next li')).toHaveCount(4);
    const offlineLink = page.getByRole('link', { name: 'Read offline' });
    await offlineLink.press('Enter');
    await expect(page.locator('#offline')).toBeFocused();
    const download = page.getByRole('link', { name: 'Download all four stories (PDF)' });
    await expect(download).toBeInViewport({ ratio: 1 });
    await expect(download).toHaveAttribute('href', '/guides/four-bedtime-stories.pdf');
    const pending = page.waitForEvent('download');
    await download.press('Enter');
    const pdf = await pending;
    expect(pdf.suggestedFilename()).toBe('four-bedtime-stories.pdf');
    expect(await pdf.failure()).toBeNull();
    const bytes = await readFile(await pdf.path());
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.equals(await readFile('public/guides/four-bedtime-stories.pdf'))).toBe(true);
    const sample = page.getByRole('link', { name: 'Read the sample book, Fern and the Moon Lantern' });
    await expect(sample).toHaveAttribute('href', '/sample');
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
    await expect(page.locator('.bt-offline')).toBeHidden();
    await expect(page.locator('.bt-create')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await expect(page.getByRole('link', { name: /four-night reading sheet/ })).toHaveAttribute('href', '/guides/four-nights-four-stories.pdf');
    for (const [name, expected, art] of [['Keep it cosy', 'Bear’s Paper Boat', 'boat'], ['Make it shorter', 'One Small Cloud', 'cloud'], ['More giggles', 'The Cat Who Said Moo', 'cat']]) {
      await page.getByRole('link', { name: new RegExp(name) }).click();
      await expect(title).toHaveText(expected);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `https://make.thechildrenslibrary.uk/guides/bedtime-${art}.jpg`);
      await expect(read).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await shortcut.press('Enter');
      await expect(page.getByRole('heading', { name: 'All four stories', exact: true })).toBeFocused();
      await expect(page.locator('.bt-next li[aria-current="page"]')).toContainText(expected);
      await expect(page.locator('.bt-next li a')).toHaveCount(3);
      await expect(sample).toHaveAttribute('href', '/sample');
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

test('the share sheet opens only on request and only for the published story', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (payload: ShareData) => { Reflect.set(window, 'sharedStory', payload); },
    });
  });
  for (const path of ['/bedtime-stories', '/bedtime-stories/bears-paper-boat', '/bedtime-stories/one-small-cloud', '/bedtime-stories/the-cat-who-said-moo']) {
    await page.goto(path + '?example=synthetic#unshared');
    const button = page.getByRole('button', { name: 'Share story' });
    await expect(button).toBeVisible();
    expect(await page.evaluate(() => Reflect.has(window, 'sharedStory'))).toBe(false);
    await page.locator('summary').first().click();
    await button.press('Enter');
    expect(await page.evaluate(() => Reflect.get(window, 'sharedStory'))).toEqual({
      title: await page.locator('#bt-title').textContent(),
      text: 'A free bedtime story with two endings. Which would you choose?',
      url: 'https://make.thechildrenslibrary.uk' + path,
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.emulateMedia({ media: 'print' });
    await expect(button).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
  }
});

test('cancelling share is silent and a blocked share offers the public URL', async ({ page }) => {
  await page.addInitScript(() => {
    let attempts = 0;
    Object.defineProperty(navigator, 'share', {
      value: async () => { throw new DOMException('Synthetic', ++attempts === 1 ? 'AbortError' : 'NotAllowedError'); },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { Reflect.set(window, 'clipboardTouched', true); } },
    });
  });
  await page.goto('/bedtime-stories?example=synthetic');
  const button = page.getByRole('button', { name: 'Share story' });
  await button.click();
  await expect(page.getByRole('status')).toBeEmpty();
  await button.click();
  const url = 'https://make.thechildrenslibrary.uk/bedtime-stories';
  await expect(page.getByRole('link', { name: url })).toHaveAttribute('href', url);
  expect(await page.evaluate(() => Reflect.has(window, 'clipboardTouched'))).toBe(false);
});
