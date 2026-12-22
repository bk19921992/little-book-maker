import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteItem, readCatalogue, readQuote } from './printerSpec.ts';
import { sandboxCheck } from '../../scripts/printer-sandbox.mjs';

const product = { id: 7, binding: 'HC', minimumQuantity: 1, minNumberOfPages: 25, maxNumberOfPages: 101,
  dimensionWidth: 210, dimensionHeight: 210, dynamicSize: false };
const response = { ok: true, environment: 'test', country: 'GB', currency: 'GBP' };
const catalogue = readCatalogue({ ...response, offerings: [product] });
const item = quoteItem(catalogue, 7, 24);
const price = { ...item, productPrice: 10.15, shippingWholesale: 3, totalQuantityDiscount: 1, vat: 0.2, totalItemPrice: 12.35 };

test('square hardback only, one copy, with fixed trim and printable page count', () => {
  assert.deepEqual(catalogue.products, [{ id: 7, minPages: 28, maxPages: 100 }]);
  const variable = { ...product, dynamicSize: true, minDimensionWidth: 200, minDimensionHeight: 210, dimensionHeight: 297 };
  assert.deepEqual(readCatalogue({ ...response, offerings: [variable] }).products, []);
  for (const changes of [{ binding: 'SC' }, { binding: null }, { minimumQuantity: 2 }, { minimumQuantity: null },
    { minNumberOfPages: 30, maxNumberOfPages: 31 }, { dimensionWidth: 209 }, { dynamicSize: true },
    { ...variable, minDimensionWidth: 211 }, { dynamicSize: null }, { id: -1 }]) {
    assert.deepEqual(readCatalogue({ ...response, offerings: [{ ...product, ...changes }] }).products, []);
  }
  for (const changes of [{ offerings: [{ id: 7 }] }, { offerings: [product, product] }, { country: 'US' },
    { environment: 'unknown' }, { ok: false }, { currency: 'USD' }]) {
    assert.throws(() => readCatalogue({ ...response, offerings: [product], ...changes }));
  }
});

test('only quote the padded page count of a known product', () => {
  assert.deepEqual(item, { offeringId: 7, numberOfPages: 28, quantity: 1 });
  assert.equal(quoteItem(catalogue, 7, 33).numberOfPages, 36);
  assert.throws(() => quoteItem(catalogue, 8, 24));
  for (const pages of [0, 1.1, NaN, 101]) assert.throws(() => quoteItem(catalogue, 7, pages));
});

test('quote binds currency, GB, environment, exact SKU, pages, quantity and penny arithmetic', () => {
  const data = { ...response, items: [price] };
  assert.deepEqual(readQuote(data, 'test', item), { pages: 28, product: 1015, shipping: 300, discount: 100, vat: 20, total: 1235 });
  for (const changes of [{ quantity: 2 }, { offeringId: 8 }, { numberOfPages: 24 }, { shippingWholesale: -1 },
    { totalItemPrice: 12.34 }, { vat: 0.201 }, { productPrice: null }]) {
    assert.throws(() => readQuote({ ...data, items: [{ ...price, ...changes }] }, 'test', item));
  }
  for (const changes of [{ environment: 'live' }, { country: 'FR' }, { currency: 'EUR' }, { items: [price, price] }]) {
    assert.throws(() => readQuote({ ...data, ...changes }, 'test', item));
  }
});

test('sandbox drill is test-only, sends no order, follows no redirects and returns only numeric results', async () => {
  const calls: string[] = [];
  const key = 'dummy-test-key';
  const send = async (input: string, init: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://test.www.peecho.com');
    assert.equal(init.redirect, 'error');
    calls.push(init.method + ' ' + url.pathname);
    if (init.method === 'GET') {
      assert.equal(url.searchParams.get('merchantApiKey'), key);
      return Response.json({ BO: { HC: [{ ...product, name: key }], SC: [{ ...product, id: 8 }] } });
    }
    assert.deepEqual(JSON.parse(String(init.body)), { apiKey: key, countryCode: 'GB', currency: 'GBP', items: [item] });
    return Response.json({ quoteDetails: { countryCode: 'GB', currency: 'GBP' },
      quotedItems: [price, { ...price, quantity: 2 }], quoteSummary: { numberOfItems: 2 }, note: key });
  };
  await assert.rejects(sandboxCheck(undefined, [], send));
  await assert.rejects(sandboxCheck(key, ['--live'], send));
  assert.deepEqual(calls, []);
  assert.deepEqual(await sandboxCheck(key, [], send), catalogue);
  await assert.rejects(sandboxCheck(key, ['8'], send));
  const result = await sandboxCheck(key, ['7', '24'], send);
  assert.equal(result.pence.total, 1235);
  assert.ok(!JSON.stringify(result).includes(key));
  assert.deepEqual(calls, [...Array(3).fill('GET /rest/v3/offering/list'), 'POST /rest/v3/quote']);
  await assert.rejects(sandboxCheck(key, [], async () => { throw new Error(key); }), /^Error: Sandbox unavailable\./);
});
