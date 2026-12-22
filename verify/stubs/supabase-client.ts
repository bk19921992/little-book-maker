// Harness stub: no network. Reads resolve to scripted rows from
// window.__bookRows, downloads resolve to generated placeholder art, and
// writes are recorded, not sent.
const w = () => window as any;
export const supabaseConfigError: string | null = null;
export const formatSupabaseConnectionError = (e: unknown) => String(e);
// Distinct flat-colour placeholder art per storage path, so sequence-review
// screenshots show which picture sits on which page.
const artFor = (path: string): Blob => {
  let h = 0; for (const c of path) h = (h * 31 + c.charCodeAt(0)) % 360;
  const label = path.split('/').pop() || path;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="hsl(${h},60%,80%)"/><rect x="24" y="24" width="592" height="432" fill="hsl(${h},60%,70%)" rx="24"/><text x="320" y="250" font-family="sans-serif" font-size="40" text-anchor="middle" fill="hsl(${h},50%,30%)">${label}</text></svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
};
export const supabase = {
  storage: {
    from: () => ({
      upload: async () => ({ error: null }),
      download: async (path: string) => ({ data: artFor(path), error: null }),
      createSignedUrl: async () => ({ data: { signedUrl: 'https://stub.invalid/file.pdf' }, error: null }),
      list: async () => ({ data: [], error: null }),
      remove: async () => ({ error: null }),
    }),
  },
  from: (table: string) => ({
    select: () => {
      // Chainable filters: books read from window.__bookRows, entitlements
      // (owned-export check) from window.__entitlements, default none.
      const rows = (): any[] => (table === 'entitlements' ? w().__entitlements : w().__bookRows) ?? [];
      const filters: [string, unknown][] = [];
      const matching = () => rows().filter((r) => filters.every(([f, v]) => r[f] === v));
      const query = {
        order: async () => {
          if (table === 'books' && w().__shelfLoadFailures > 0) {
            w().__shelfLoadFailures -= 1;
            return { data: null, error: new Error('stub: shelf unavailable') };
          }
          return { data: rows(), error: null };
        },
        eq: (field: string, value: unknown) => { filters.push([field, value]); return query; },
        limit: async (n: number) => {
          if (table === 'entitlements') (w().__pdfActivity ??= []).push('readEntitlement');
          return { data: matching().slice(0, n), error: null };
        },
        single: async () => {
          const row = matching()[0];
          return row ? { data: row, error: null } : { data: null, error: new Error('stub: row not found') };
        },
      };
      return query;
    },
    upsert: async (row: unknown) => { (w().__writes ??= []).push(row); return { error: null }; },
    delete: () => ({ eq: async (field: string, value: unknown) => {
      if (table === 'books' && field === 'story_id' && Array.isArray(w().__bookRows)) {
        w().__bookRows = w().__bookRows.filter((r: { story_id: unknown }) => r.story_id !== value);
        (w().__shelfDeletes ??= []).push(value);
      }
      return { error: null };
    } }),
  }),
  auth: { getUser: async () => ({ data: { user: { id: 'verify-user' } } }) },
  functions: {
    invoke: async (name: string, options?: { body?: unknown }) => {
      if (name === 'peecho-quote') {
        (w().__printerCalls ??= []).push(options?.body);
        return w().__printerResults?.shift() ?? { data: null, error: { context: { status: 403 } } };
      }
      // The durable billing-checkout endpoint answers the first book as a
      // free claim the account now owns.
      if (name === 'billing-checkout') {
        (w().__pdfActivity ??= []).push('billing-checkout');
        return { data: { state: 'owned', free: true }, error: null };
      }
      if (name === 'billing-intent') return { data: { clientSecret: null, amount: 0, currency: 'gbp', free: true }, error: null };
      return { data: { success: true, approved: true, free: true }, error: null };
    },
  },
};
