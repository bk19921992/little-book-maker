import { expect, test } from '@playwright/test';

const title = 'The unforgettable adventure of a very tiny dragon with an extraordinarily long book title';
const shortTitle = 'The sleepy fox';
const bookRows = [
  { story_id: 'saved-1', title, updated_at: '2026-12-18T10:00:00Z', exported_at: '2026-12-18T10:00:00Z',
    web_pdf_path: 'fixture/web.pdf', print_pdf_path: null, config: { pages: Array.from({ length: 12 }, (_, i) => ({ page: i + 1 })), pageSize: 'A5 portrait' } },
  { story_id: 'saved-2', title: shortTitle, updated_at: '2026-12-17T10:00:00Z', exported_at: null,
    web_pdf_path: null, print_pdf_path: null, config: { pages: Array.from({ length: 6 }, (_, i) => ({ page: i + 1 })), incompletePages: [2], incompleteCover: true } },
];

for (const width of [320, 1280]) {
  test(`shelf at ${width}px shows available PDF and draft status with keyboard return`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.addInitScript((rows) => Object.assign(window, { __bookRows: rows }), bookRows);
    await page.route('https://stub.invalid/file.pdf', route => route.fulfill({
      contentType: 'application/pdf', headers: { 'content-disposition': 'attachment; filename="fixture.pdf"' }, body: '%PDF-1.4',
    }));
    await page.goto('/app');
    const shelfButton = page.getByRole('button', { name: 'My books', exact: true });
    await shelfButton.click();
    const shelf = page.getByRole('dialog', { name: 'My books' });
    await expect(shelf.getByText('2 saved books')).toBeVisible();
    await expect(shelf.getByRole('heading', { name: 'My books' })).toBeFocused();
    expect(await shelf.locator('.make-shelf-content').evaluate(el => el.scrollTop)).toBe(0);
    const finished = shelf.getByRole('listitem', { name: title, exact: true });
    const draft = shelf.getByRole('listitem', { name: shortTitle, exact: true });
    await expect(finished.getByText('PDF ready')).toBeVisible();
    await expect(draft.getByText(/Missing pictures: page 2/)).toBeVisible();
    await expect(draft.getByRole('button', { name: 'PDF', exact: true })).toHaveCount(0);
    expect(await shelf.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `verify/e2e/out/shelf-${width}.png`, animations: 'disabled' });
    const [download] = await Promise.all([
      page.waitForEvent('download'), finished.getByRole('button', { name: 'PDF', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('fixture.pdf');
    page.once('dialog', confirm => confirm.dismiss());
    await draft.getByRole('button', { name: `Delete ${shortTitle}`, exact: true }).click();
    await expect(draft).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(shelf).toHaveCount(0);
    await expect(shelfButton).toBeFocused();
  });
}

test('empty shelf has an honest empty state and returns to the story', async ({ page }) => {
  await page.goto('/app');
  const shelfButton = page.getByRole('button', { name: 'My books', exact: true });
  await shelfButton.click();
  const shelf = page.getByRole('dialog', { name: 'My books' });
  await expect(shelf.getByText(/No saved books yet/)).toBeVisible();
  await shelf.getByRole('button', { name: 'Back to your story' }).click();
  await expect(shelf).toHaveCount(0);
  await expect(shelfButton).toBeFocused();
});
