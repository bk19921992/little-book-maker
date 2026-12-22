import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { loadCatalogue, loadQuote, type Catalogue, type Quote } from '@/lib/printerCheck';

const pounds = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const formatPrice = (pence: number) => pounds.format(pence / 100);

function PrinterChecks() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [offeringId, setOfferingId] = useState<number | null>(null);
  const [pages, setPages] = useState('24');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [catalogueBusy, setCatalogueBusy] = useState(false);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [catalogueError, setCatalogueError] = useState('');
  const [quoteError, setQuoteError] = useState('');
  const quoteRequest = useRef(0);
  const quoteHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (catalogue?.products.length && quoteHeading.current) {
      quoteHeading.current.focus({ preventScroll: true });
      quoteHeading.current.scrollIntoView({ block: 'start' });
    }
  }, [catalogue]);

  const product = catalogue?.products.find(({ id }) => id === offeringId);
  const enteredPages = Number(pages);
  const roundedPages = product && Number.isSafeInteger(enteredPages) && enteredPages > 0
    ? Math.ceil(Math.max(product.minPages, enteredPages) / 4) * 4
    : null;

  function clearQuote() {
    quoteRequest.current += 1;
    setQuote(null);
    setQuoteError('');
    setQuoteBusy(false);
  }

  async function checkCatalogue() {
    clearQuote();
    setCatalogue(null);
    setOfferingId(null);
    setCatalogueBusy(true);
    setCatalogueError('');
    try {
      const result = await loadCatalogue();
      setCatalogue(result);
      setOfferingId(result.products[0]?.id ?? null);
    } catch (error) {
      setCatalogueError(error instanceof Error ? error.message : 'The catalogue check failed. Try again.');
    } finally {
      setCatalogueBusy(false);
    }
  }

  async function checkQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!catalogue || !product || quoteBusy) return;
    clearQuote();
    if (roundedPages === null) {
      setQuoteError('Enter a positive whole number of pages.');
      return;
    }
    if (roundedPages > product.maxPages) {
      setQuoteError('The rounded page count exceeds the maximum for this SKU.');
      return;
    }

    const request = quoteRequest.current;
    setQuoteBusy(true);
    try {
      const result = await loadQuote(catalogue, product.id, enteredPages);
      if (request === quoteRequest.current) setQuote(result);
    } catch (error) {
      if (request === quoteRequest.current) {
        setQuoteError(error instanceof Error ? error.message : 'The quote check failed. Try again.');
      }
    } finally {
      if (request === quoteRequest.current) setQuoteBusy(false);
    }
  }

  return (
    <>
      <p className="mt-3 text-muted-foreground">
        Check wholesale pricing for one 210 mm square hardback delivered to the United Kingdom (GB).
        Ordering is disabled. Estimates do not check artwork quality.
      </p>
      <section aria-labelledby="printer-catalogue-title" className="mt-8 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 id="printer-catalogue-title" className="font-serif text-2xl font-semibold">Catalogue</h2>
        <Button type="button" onClick={checkCatalogue} disabled={catalogueBusy}>
          {catalogueBusy ? 'Checking catalogue…' : 'Check catalogue'}
        </Button>
        {catalogueBusy && <p role="status" className="text-sm">Checking available SKUs…</p>}
        {catalogueError && <p role="alert" className="text-sm text-destructive">{catalogueError}</p>}
        {catalogue && (
          <div className="space-y-2" role="status">
            <p className="font-semibold">{catalogue.environment === 'live' ? 'Live catalogue' : 'Sandbox catalogue'}</p>
            {catalogue.products.length ? (
              <ul className="space-y-1 text-sm text-muted-foreground">
                {catalogue.products.map(({ id, minPages, maxPages }) => (
                  <li key={id}>SKU {id} · {minPages}–{maxPages} pages</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No matching hardback SKUs are available.</p>
            )}
          </div>
        )}
      </section>

      {catalogue && product && (
        <section aria-labelledby="printer-quote-title" className="mt-4 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <h2 id="printer-quote-title" ref={quoteHeading} tabIndex={-1}
            className="scroll-mt-8 font-serif text-2xl font-semibold">Wholesale quote</h2>
          <form className="space-y-4" onSubmit={checkQuote} noValidate>
            {catalogue.products.length > 1 && (
              <div className="space-y-2">
                <label htmlFor="printer-sku" className="block text-sm font-medium">SKU</label>
                <select id="printer-sku" value={product.id} onChange={event => {
                  setOfferingId(Number(event.target.value));
                  clearQuote();
                }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {catalogue.products.map(({ id, minPages, maxPages }) => (
                    <option key={id} value={id}>SKU {id} ({minPages}–{maxPages} pages)</option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="printer-pages" className="block text-sm font-medium">Final PDF page count</label>
              <Input id="printer-pages" type="number" inputMode="numeric" min={1} step={1} value={pages}
                aria-describedby="printer-page-hint" onChange={event => {
                  setPages(event.target.value);
                  clearQuote();
                }} />
              <p id="printer-page-hint" className="text-sm text-muted-foreground">
                The minimum for this estimate is {product.minPages} pages. Counts round up to a multiple of four.
                {roundedPages !== null && roundedPages <= product.maxPages && ` The quote will use ${roundedPages} pages.`}
              </p>
            </div>
            <Button type="submit" disabled={quoteBusy}>
              {quoteBusy ? 'Checking quote…' : 'Check quote'}
            </Button>
          </form>
          {quoteBusy && <p role="status" className="text-sm">Checking wholesale costs…</p>}
          {quoteError && <p role="alert" className="text-sm text-destructive">{quoteError}</p>}
          {quote && (
            <div role="status" className="space-y-3 rounded-xl bg-muted p-4">
              <p className="text-sm font-medium">One copy · SKU {product.id} · {quote.pages} pages · GBP · {catalogue.environment === 'live' ? 'Live' : 'Sandbox'}</p>
              <dl className="space-y-2 text-sm">
                {([['Product', quote.product], ['Shipping', quote.shipping], ['Discount', quote.discount ? -quote.discount : 0], ['VAT', quote.vat]] as const)
                  .map(([label, amount]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt>{label}</dt><dd className="tabular-nums">{formatPrice(amount)}</dd>
                    </div>
                  ))}
                <div className="flex justify-between gap-4 border-t pt-2 font-semibold">
                  <dt>Wholesale total</dt><dd className="tabular-nums">{formatPrice(quote.total)}</dd>
                </div>
              </dl>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function PrinterCheckInner() {
  const { user, loading } = useAuth();

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-12 pt-8 sm:px-6">
      <Link to="/app" className="inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <BookOpen aria-hidden="true" className="size-5" />
        Back to Make
      </Link>
      <h1 className="mt-5 font-serif text-3xl font-semibold sm:text-4xl">Printer check</h1>
      {loading ? (
        <p className="mt-3 text-muted-foreground" role="status">Checking access…</p>
      ) : user ? (
        <PrinterChecks key={user.id} />
      ) : (
        <p className="mt-3 text-muted-foreground">This tool is available to authorised users.</p>
      )}
    </main>
  );
}

export default function PrinterCheck() {
  return <AuthProvider><PrinterCheckInner /></AuthProvider>;
}
