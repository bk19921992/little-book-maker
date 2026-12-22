// Isolated test merchant only. The live key, order URL and customer data
// are deliberately never read. Do not log request URLs, errors or bodies.
import { pathToFileURL } from 'node:url';
import { destination, quoteItem, readCatalogue, readQuote } from '../src/lib/printerSpec.ts';
import {
  PEECHO_TEST_ORDER_URL, parsePeechoQuoteTotalMinor, peechoOfferingListUrl, peechoQuoteUrl,
} from '../supabase/functions/create-print-order/print.ts';

export async function sandboxCheck(key, args, send = fetch) {
  if (!key?.trim()) throw new Error('Sandbox access is missing. Supply PEECHO_TEST_API_KEY through a secure runner.');
  if (args.length > 2 || args.some(arg => !/^[1-9]\d{0,14}$/.test(arg))) {
    throw new Error('Expected optional numeric offering ID and PDF page count.');
  }
  const [id, pages = 24] = args.map(Number);
  const request = async (url, options) => {
    try {
      const res = await send(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (res.status === 200) return await res.json();
    } catch { /* Errors can echo the key, including inside a URL. */ }
    throw new Error('Sandbox unavailable. Check test access and connectivity.');
  };
  const list = await request(peechoOfferingListUrl(PEECHO_TEST_ORDER_URL, key, 'GB', 'GBP'), { method: 'GET' });
  if (!list?.BO || typeof list.BO !== 'object' || Array.isArray(list.BO)) throw new Error('No book catalogue returned.');
  const offerings = Object.entries(list.BO).flatMap(([binding, entries]) =>
    Array.isArray(entries) ? entries.map(o => ({ ...o, binding, dynamicSize: o?.dynamicSize === undefined ? false : o.dynamicSize })) : []);
  const envelope = { ok: true, environment: 'test', country: 'GB', currency: 'GBP' };
  const catalogue = readCatalogue({ ...envelope, offerings });
  if (id === undefined) return catalogue;
  const item = quoteItem(catalogue, id, pages);
  const reply = await request(peechoQuoteUrl(PEECHO_TEST_ORDER_URL), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: key, ...destination, items: [item] }),
  });
  if (parsePeechoQuoteTotalMinor(reply, { ...destination, ...item }) === null) throw new Error('Unverified sandbox quote.');
  const items = reply.quotedItems.filter(q => q.offeringId === id && q.numberOfPages === item.numberOfPages && q.quantity === 1);
  return { environment: 'test', offeringId: id, currency: 'GBP', pence: readQuote({ ...envelope, items }, 'test', item) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await sandboxCheck(process.env.PEECHO_TEST_API_KEY, process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
  } catch {
    console.error(process.env.PEECHO_TEST_API_KEY?.trim()
      ? 'No verified result. Check sandbox access, active hardbacks, SKU and page count.'
      : 'Sandbox check blocked. No PEECHO_TEST_API_KEY in this runner.');
    process.exitCode = 1;
  }
}
