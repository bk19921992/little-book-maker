import { supabase } from '@/integrations/supabase/client';
import { type Catalogue, destination, quoteItem, readCatalogue, readQuote } from './printerSpec.ts';
export type { Catalogue, Quote } from './printerSpec.ts';

async function request(body: { action: 'list' | 'quote' }) {
  // The server enforces OWNER_USER_IDS. Never render upstream errors or raw data.
  const response = await supabase.functions.invoke('peecho-quote', { body }).catch(() => null);
  const status = response?.error?.context?.status;
  if (status === 401 || status === 403) throw new Error('Only an authorised Make owner can check the printer.');
  if (!response || response.error) throw new Error('Printer check unavailable. Check the server configuration and try again.');
  return response.data;
}

export async function loadCatalogue() {
  return readCatalogue(await request({ action: 'list', ...destination }));
}

export async function loadQuote(catalogue: Catalogue, offeringId: number, pages: number) {
  const item = quoteItem(catalogue, offeringId, pages);
  const data = await request({ action: 'quote', ...destination, ...item });
  return readQuote(data, catalogue.environment, item);
}
