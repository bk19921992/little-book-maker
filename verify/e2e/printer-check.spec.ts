import { expect, test, type Page } from '@playwright/test';

const listRequest = { action: 'list', countryCode: 'GB', currency: 'GBP' };
const quoteRequest = (offeringId: number, numberOfPages: number) => ({
  action: 'quote', countryCode: 'GB', currency: 'GBP', offeringId, numberOfPages, quantity: 1,
});

const scope = { ok: true, environment: 'test', country: 'GB', currency: 'GBP' };
const squareHardback = {
  binding: 'HC', dimensionWidth: 210, dimensionHeight: 210, dynamicSize: false,
  minNumberOfPages: 26, maxNumberOfPages: 101, minimumQuantity: 1,
};
const catalogueResult = {
  data: {
    ...scope,
    offerings: [
      { ...squareHardback, id: 101 },
      { ...squareHardback, id: 102, minNumberOfPages: 24 },
      { ...squareHardback, id: 103, binding: 'SC' },
      { ...squareHardback, id: 104, dimensionWidth: 200 },
      { ...squareHardback, id: 105, minimumQuantity: 2 },
    ],
  },
  error: null,
};
const quoteResult = (offeringId: number, numberOfPages: number) => ({
  data: {
    ...scope,
    items: [{
      offeringId, numberOfPages, quantity: 1, productPrice: 10.25, shippingWholesale: 2,
      totalQuantityDiscount: 0.5, vat: 1.25, totalItemPrice: 13,
    }],
  },
  error: null,
});

const calls = (page: Page) => page.evaluate(() => Reflect.get(window, '__printerCalls') ?? []);
const noHorizontalOverflow = (page: Page) => expect.poll(
  () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
).toBeLessThanOrEqual(0);

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.protocol === 'http:' && url.hostname === '127.0.0.1'
      ? route.continue() : route.abort();
  });
});

test('signed-out visitors cannot load or see printer data', async ({ page }) => {
  // Leave a successful response in the queue to prove the page never asks for it.
  await page.addInitScript(result => Object.assign(window, {
    __makeGuest: true, __printerResults: [result],
  }), catalogueResult);
  await page.goto('/printer-check');

  await expect(page.getByRole('heading', { name: 'Printer check' })).toBeVisible();
  await expect(page.getByText('This tool is available to authorised users.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to Make' })).toHaveAttribute('href', '/app');
  await expect(page.getByRole('button', { name: 'Check catalogue' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Wholesale quote' })).toHaveCount(0);
  await expect(page.getByText('SKU 101', { exact: false })).toHaveCount(0);
  expect(await calls(page)).toEqual([]);
});

test('signed-in non-owners see an access message without sensitive response details', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, {
    __printerResults: [{
      data: null,
      error: { context: { status: 403 }, message: 'Private printer connection detail' },
    }],
  }));
  await page.goto('/printer-check');

  expect(await calls(page)).toEqual([]);
  await page.getByRole('button', { name: 'Check catalogue' }).click();
  await expect(page.getByRole('alert')).toHaveText('Only an authorised Make owner can check the printer.');
  await expect(page.getByText('Private printer connection detail')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Wholesale quote' })).toHaveCount(0);
  expect(await calls(page)).toEqual([listRequest]);
});

test('sandbox catalogue quotes the selected UK hardback and clears stale results', async ({ page }) => {
  await page.addInitScript(results => Object.assign(window, { __printerResults: results }), [
    catalogueResult, quoteResult(101, 28), quoteResult(101, 32), quoteResult(102, 32),
    { data: null, error: { context: { status: 503 } } },
  ]);
  await page.goto('/printer-check');

  const catalogue = page.getByRole('region', { name: 'Catalogue' });
  const quote = page.getByRole('region', { name: 'Wholesale quote' });
  const checkCatalogue = catalogue.getByRole('button', { name: 'Check catalogue' });
  const checkQuote = quote.getByRole('button', { name: 'Check quote' });
  const pages = quote.getByRole('spinbutton', { name: 'Final PDF page count' });
  const summary = quote.getByRole('status').filter({ hasText: 'Wholesale total' });
  await checkCatalogue.click();
  await expect(catalogue.getByRole('status')).toContainText('Sandbox catalogue');
  await expect(catalogue.getByRole('listitem')).toHaveText(['SKU 101 · 28–100 pages', 'SKU 102 · 24–100 pages']);
  await expect(quote).toContainText('The quote will use 28 pages.');
  expect(await calls(page)).toEqual([listRequest]);

  await checkQuote.click();
  await expect(summary).toContainText('One copy · SKU 101 · 28 pages · GBP · Sandbox');
  for (const [label, amount] of [
    ['Product', '£10.25'], ['Shipping', '£2.00'], ['Discount', '-£0.50'],
    ['VAT', '£1.25'], ['Wholesale total', '£13.00'],
  ]) {
    await expect(summary.getByText(label, { exact: true }).locator('..').locator('dd')).toHaveText(amount);
  }

  await pages.fill('29');
  await expect(summary).toHaveCount(0);
  await expect(quote).toContainText('The quote will use 32 pages.');
  await checkQuote.click();
  await expect(summary).toContainText('SKU 101 · 32 pages');

  await quote.getByLabel('SKU', { exact: true }).selectOption('102');
  await expect(summary).toHaveCount(0);
  await checkQuote.click();
  await expect(summary).toContainText('SKU 102 · 32 pages');

  await checkCatalogue.click();
  await expect(catalogue.getByRole('alert')).toHaveText('Printer check unavailable. Check the server configuration and try again.');
  await expect(catalogue.getByText('Sandbox catalogue')).toHaveCount(0);
  await expect(quote).toHaveCount(0);
  await expect(page.getByRole('button', { name: /order|checkout|pay/i })).toHaveCount(0);
  expect(await calls(page)).toEqual([
    listRequest, quoteRequest(101, 28), quoteRequest(101, 32), quoteRequest(102, 32), listRequest,
  ]);
});

for (const [width, height] of [[320, 568], [375, 667], [650, 800], [1280, 900]]) {
  test(`catalogue and quote fit the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(results => Object.assign(window, { __printerResults: results }), [
      catalogueResult, quoteResult(101, 28),
    ]);
    await page.goto('/printer-check');

    const checkCatalogue = page.getByRole('button', { name: 'Check catalogue' });
    await expect(checkCatalogue).toBeInViewport({ ratio: 1 });
    await noHorizontalOverflow(page);
    await checkCatalogue.click();
    await expect(page.getByText('Sandbox catalogue')).toBeVisible();
    await noHorizontalOverflow(page);

    const checkQuote = page.getByRole('button', { name: 'Check quote' });
    await expect(page.getByRole('heading', { name: 'Wholesale quote' })).toBeFocused();
    await expect(checkQuote).toBeInViewport({ ratio: 1 });
    await checkQuote.click();
    await expect(page.getByText('£13.00', { exact: true })).toBeVisible();
    await noHorizontalOverflow(page);
    expect(await calls(page)).toEqual([listRequest, quoteRequest(101, 28)]);
  });
}
