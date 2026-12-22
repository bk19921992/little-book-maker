// Read-only UK estimates. Reuse Make's physical bounds and money parsers.
// This module has no credentials, provider calls, order creation or checkout.
import { majorToMinorUnits, paddedPageCount, parsePeechoOfferingBounds } from '../../supabase/functions/create-print-order/print.ts';

export type Catalogue = {
  environment: 'test' | 'live';
  products: { id: number; minPages: number; maxPages: number }[];
};
export type Quote = {
  pages: number; product: number; shipping: number; discount: number; vat: number; total: number;
};
export const destination = { countryCode: 'GB', currency: 'GBP' } as const;
const square = { width: 210, height: 210 };
const row = (v: unknown): Record<string, unknown> => v && typeof v === 'object' ? v as Record<string, unknown> : {};
const invalidCatalogue = () => new Error('Could not verify the UK hardback catalogue. Check the printer connection.');

export function readCatalogue(raw: unknown): Catalogue {
  const { ok, environment, country, currency, offerings } = row(raw);
  if (ok !== true || (environment !== 'test' && environment !== 'live') || country !== 'GB' ||
      currency !== 'GBP' || !Array.isArray(offerings)) throw invalidCatalogue();
  const entries = offerings.map(row);
  // An older quote function drops the binding. Never guess from a title or trim.
  if (entries.some(o => !('binding' in o))) throw invalidCatalogue();
  const seen = new Set<number>();
  const products: Catalogue['products'] = [];
  for (const item of entries) {
    const id = item.id;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) continue;
    if (seen.has(id)) throw invalidCatalogue();
    seen.add(id);
    // The quote request has no trim field. Dynamic offerings cannot bind
    // a price to this exact size, even when their range includes 210 mm.
    if (item.binding !== 'HC' || item.dynamicSize !== false) continue;
    const bounds = parsePeechoOfferingBounds({ BO: { HC: [item] } }, id, square);
    if (!bounds || bounds.minimumQuantity > 1) continue;
    const minPages = paddedPageCount(24, bounds.minNumberOfPages, 4);
    const maxPages = Math.floor(Math.min(bounds.maxNumberOfPages, 2000) / 4) * 4;
    if (minPages <= maxPages) products.push({ id, minPages, maxPages });
  }
  return { environment, products };
}

export function quoteItem(catalogue: Catalogue, offeringId: number, pages: number) {
  const product = catalogue.products.find(p => p.id === offeringId);
  if (!product) throw new Error('Choose a verified hardback from this catalogue.');
  if (!Number.isSafeInteger(pages) || pages < 1 || pages > product.maxPages) {
    throw new Error('Enter a whole PDF page count between 1 and ' + product.maxPages + '.');
  }
  return { offeringId, numberOfPages: paddedPageCount(pages, product.minPages, 4), quantity: 1 };
}

export function readQuote(raw: unknown, environment: Catalogue['environment'], item: ReturnType<typeof quoteItem>): Quote {
  const { ok, environment: source, country, currency, items } = row(raw);
  const invalid = () => new Error('The UK quote did not match this request. Check the catalogue again.');
  if (ok !== true || source !== environment || country !== 'GB' || currency !== 'GBP' ||
      !Array.isArray(items) || items.length !== 1) throw invalid();
  const q = row(items[0]);
  if (q.quantity !== 1 || q.offeringId !== item.offeringId || q.numberOfPages !== item.numberOfPages) throw invalid();
  const product = majorToMinorUnits(q.productPrice);
  const shipping = majorToMinorUnits(q.shippingWholesale);
  const vat = majorToMinorUnits(q.vat);
  const discount = majorToMinorUnits(q.totalQuantityDiscount);
  const total = majorToMinorUnits(q.totalItemPrice);
  if (product === null || shipping === null || vat === null || discount === null || total === null ||
      total <= 0 || product + shipping + vat - discount !== total) throw invalid();
  return { pages: item.numberOfPages, product, shipping, vat, discount, total };
}
