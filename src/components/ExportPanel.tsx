import { PdfSaveNotice } from './PdfSaveNotice';
import { readWebPdfResult } from '../lib/exportSave';
import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Download,
  FileText,
  Printer,
  ExternalLink,
  CheckCircle,
  Loader2,
  Package,
  CreditCard,
  AlertCircle
} from 'lucide-react';
import { StoryConfig } from '../types';
import { api } from '../api';
import { toast } from 'sonner';
import { PRINT_ORDERS_ENABLED, CHAPTER_BOOKS_PAID_ENABLED, CHAPTER_BOOK_PAID_NOTICE } from '@/lib/pricing';
import { CheckoutSheet } from '@/components/CheckoutSheet';
import { recheckUnreviewedImages } from '../lib/reviewGate';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { validateAddress, type ShippingAddress } from '../../supabase/functions/create-print-order/print.ts';
import { saveBook, withDownloadName } from '../lib/savedBooks';
import { displayTitle, exportErrorMessage } from '../lib/backMatter';
import { ExportBlockerNotice } from './ExportBlockerNotice';
import { createExportOperationLock, routeExistingExport, type ExportOperation } from '../lib/ownedExport';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { continuityReadiness } from '../../supabase/functions/_shared/bookContinuity';
import './ExportPanel.css';

// Print stays hidden until Phase 5 - the server refuses orders while the flag is off too.
const PRINT_ENABLED = PRINT_ORDERS_ENABLED;

interface ExportPanelProps {
  config: StoryConfig;
  onConfigChange: (updates: Partial<StoryConfig>) => void;
  onBack: () => void;
  onReset: () => void;
}


export const ExportPanel: React.FC<ExportPanelProps> = ({
  config,
  onConfigChange,
  onBack,
  onReset,
}) => {
  const { user } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  // One busy flag covering the entire click -> gate -> save -> ownership ->
  // export action. The operation lock owns it: captured before the first
  // await, released only by its own token.
  const [isExportBusy, setIsExportBusy] = useState(false);
  const [imageCheckMessage, setImageCheckMessage] = useState<string | null>(null);
  // The server's plain-language export refusal, kept on the page (a toast
  // alone disappears in seconds and reads as a silent dead button).
  const [exportError, setExportError] = useState<string | null>(null);
  // Assigned on EVERY render, so the lock's identity getter always reads the
  // latest user/story - a getter closing over first-render props would freeze
  // the identity forever.
  const latestIdentityRef = useRef({ userId: '', storyId: '' });
  latestIdentityRef.current = { userId: user?.id || '', storyId: config.storyId || '' };
  const exportOperationLockRef = useRef<ReturnType<typeof createExportOperationLock> | null>(null);
  if (!exportOperationLockRef.current) {
    exportOperationLockRef.current = createExportOperationLock(() => latestIdentityRef.current);
  }
  const [isPrinting, setIsPrinting] = useState(false);
  const [address, setAddress] = useState<ShippingAddress>({ name: '', email: user?.email || '', line1: '', line2: '', city: '', postcode: '', country: 'GB' });
  const [addressErrors, setAddressErrors] = useState<string[]>([]);
  const [printResult, setPrintResult] = useState<{
    ok: boolean;
    provider: string;
    orderId?: string;
    checkoutUrl?: string;
    error?: string;
  } | null>(null);
  const [showExportCheckout, setShowExportCheckout] = useState(false);
  const [showPrintCheckout, setShowPrintCheckout] = useState(false);

  const exportPDF = async (operation: ExportOperation) => {
    const lock = exportOperationLockRef.current!;
    const current = () => lock.isCurrent(operation);
    try {
      if (!config.pages || config.pages.length === 0) {
        toast.error('No pages to export');
        return;
      }
      if (!config.storyId) {
        toast.error('This book is missing its id - please go back and generate again.');
        return;
      }

      const continuity = await continuityReadiness({...config, pages:config.pages || []}, config.continuityReview);
      if (!current()) return;
      if (!continuity.ready) { toast.error('Whole-book continuity review is missing, stale or has unresolved issues. Return to the editor.'); return; }
      setIsExporting(true);
      setExportError(null);
      const response = await api.exportPDF(config, config.pages, config.storyId, true, config.coverImageUrl);
      if (!current()) return;
      const {url, status: saveStatus} = readWebPdfResult(response);
      onConfigChange({
        exports: {
          webPdfSaveStatus: saveStatus,
          webPdfUrl: url,
          printPdfUrl: response.printPdfUrl ?? undefined,
          printBlockers: response.printBlockers,
        },
      });
      if (saveStatus === 'saved') toast.success('Web PDF ready and saved to My books.');
    } catch (error) {
      if (current()) {
        const message = exportErrorMessage(error);
        setExportError(message);
        toast.error(message);
      }
      console.error('Export error:', error);
    } finally {
      if (current()) {
        setIsExporting(false);
        setShowExportCheckout(false);
      }
      lock.finish(operation);
      setIsExportBusy(lock.isBusy());
    }
  };

  const handleExportClick = async () => {
    const lock = exportOperationLockRef.current!;
    // One token for the whole action, captured synchronously before the
    // first await so a re-click cannot interleave and a user/story switch
    // invalidates every deferred branch below.
    const operation = lock.begin();
    if (!operation) return;
    setIsExportBusy(true);
    setExportError(null);
    const current = () => lock.isCurrent(operation);
    try {
      // Illustrations the QA reviewer could not check when they were made are
      // re-checked BEFORE checkout, so nobody pays for (or exports) unverified
      // art. Then billing (free first export or payment) is settled with the
      // server as before.
      const continuity = await continuityReadiness({...config, pages:config.pages || []}, config.continuityReview);
      if (!current()) return;
      if (!continuity.ready) { toast.error('Whole-book continuity review is missing, stale or has unresolved issues. Return to the editor.'); return; }
      setImageCheckMessage(null);
      let imageUpdates: Partial<StoryConfig> = {};
      try {
        const { updates, blockMessage } = await recheckUnreviewedImages(api, config);
        if (!current()) return;
        imageUpdates = updates;
        if (blockMessage) {
          setImageCheckMessage(blockMessage);
          toast.error(blockMessage);
          return;
        }
      } catch (error) {
        console.error('Image re-check failed', error);
        if (!current()) return;
        const message = "We couldn't check your illustrations just now. Please try again in a moment.";
        setImageCheckMessage(message);
        toast.error(message);
        return;
      }
      if (!current()) return;
      if (Object.keys(imageUpdates).length) onConfigChange(imageUpdates);
      // Save the book to the account before the customer pays, so a paid book
      // survives a closed tab. A save failure is not a reason to block them.
      if (user && config.storyId) {
        try {
          await saveBook(supabase, user.id, config);
        } catch (saveError) {
          console.error('Saving the book before checkout failed', saveError);
        }
      }
      if (!current()) return;
      // Re-exporting an owned book never enters checkout. Do not trust a
      // config flag or a stale PDF URL as proof that this account owns it:
      // a fresh owner-scoped read decides which UI shows, and the export
      // endpoint still authenticates the caller and checks the entitlement.
      try {
        await routeExistingExport(supabase, operation.userId, operation.storyId,
          async () => {
            if (!current()) return;
            await exportPDF(operation);
          },
          () => {
            if (!current()) return;
            // Chaptered books stay free-first-book only until their price is set.
            if (config.bookType === 'chaptered' && !CHAPTER_BOOKS_PAID_ENABLED) {
              setExportError(CHAPTER_BOOK_PAID_NOTICE);
              return;
            }
            setShowExportCheckout(true);
          });
      } catch (error) {
        if (current()) {
          toast.error(error instanceof Error ? error.message : 'Your book download could not be checked.');
        }
      }
    } finally {
      lock.finish(operation);
      setIsExportBusy(lock.isBusy());
    }
  };

  const handleExportSuccess = () => {
    setShowExportCheckout(false);
    const lock = exportOperationLockRef.current!;
    const operation = lock.begin();
    if (!operation) return;
    setIsExportBusy(true);
    void exportPDF(operation);
  };

  const createPrintOrder = async () => {
    if (!config.storyId) return;
    setIsPrinting(true);
    try {
      const response = await api.createPrintOrder(config.storyId, address);
      setPrintResult(response);
      if (response.ok) {
        toast.success('Your printed book is ordered!');
      } else {
        toast.error(response.error ?? "We couldn't place the order. Please try again.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "We couldn't place the order. Please try again.";
      setPrintResult({ ok: false, provider: 'PEECHO', error: message });
      toast.error(message);
      console.error('Print error:', error);
    } finally {
      setIsPrinting(false);
      setShowPrintCheckout(false);
    }
  };

  // Check the delivery address first (the same rules the server applies),
  // then take payment, then place the order.
  const handlePrintClick = async () => {
    if (!(await continuityReadiness({...config,pages:config.pages || []},config.continuityReview)).ready) { toast.error('Resolve whole-book continuity before printing.'); return; }
    const checked = validateAddress(address);
    if ('errors' in checked) {
      setAddressErrors(checked.errors);
      return;
    }
    setAddressErrors([]);
    setShowPrintCheckout(true);
  };

  const handlePrintSuccess = () => {
    setShowPrintCheckout(false);
    createPrintOrder();
  };

  const downloadFile = (url: string, filename: string) => {
    const link = document.createElement('a');
    // Stored PDFs come back as signed storage links: ask the server for an
    // attachment so the browser downloads instead of leaving the app.
    link.href = withDownloadName(url, filename);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const storyTitle = displayTitle(config);
  const webPdfStatus = config.exports?.webPdfSaveStatus ?? 'unknown';

  const handleCreateAnother = () => {
    onReset();
    toast.success('Start a fresh story whenever you are ready!');
  };

  return (
    <div className="export-page max-w-4xl mx-auto px-4 py-4 sm:p-6 space-y-8 animate-fade-in">
      <div className="make-stage-head export-heading flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="make-kicker">04 · Your story is ready</p>
          <h1>Keep this story close.</h1>
          <p className="text-lg text-muted-foreground">Make a digital copy to read together now and revisit whenever you like.</p>
          <p className="export-print-note">Printed books are coming soon.</p>
        </div>
        <Button variant="ghost" onClick={handleCreateAnother} disabled={isExportBusy} className="self-center sm:self-auto">
          <Package className="w-4 h-4 mr-2" />
          Create Another Story
        </Button>
      </div>

      {/* PDF Export */}
      <Card className="story-card export-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Your keepsake
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="export-intro space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="max-w-full whitespace-normal">Digital download</Badge>
              <Badge variant="outline" className="text-story-nature border-story-nature">
                Owned books can be exported again
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Your story downloads as a PDF for reading on a screen. If a separate print-layout file is available and passes its checks, it will appear as an additional download.
            </p>
          </div>

          {imageCheckMessage && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{imageCheckMessage}</AlertDescription>
            </Alert>
          )}

          {exportError && <ExportBlockerNotice message={exportError} />}

          {!exportError && config.exports?.webPdfUrl && (
            <PdfSaveNotice
              status={webPdfStatus}
              onDownload={() => downloadFile(config.exports!.webPdfUrl!, `${storyTitle}-web.pdf`)}
            />
          )}

          {config.exports?.webPdfUrl && !config.exports.printPdfUrl && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {config.exports.printBlockers?.length ? (
                  <details>
                    <summary>Print-layout PDF did not pass the print checks</summary>
                    <ul className="mt-2 list-disc pl-5">
                      {config.exports.printBlockers.map(({ where, check }, i) => <li key={i}>{where}: {check}</li>)}
                    </ul>
                  </details>
                ) : 'A print-layout PDF is not available for this export. Do not use the web PDF for printing.'}
              </AlertDescription>
            </Alert>
          )}

          <div className="export-actions flex flex-wrap items-center gap-3 justify-between">
            <Button variant="outline" onClick={onBack} disabled={isExportBusy} className="w-full sm:w-auto">
              Back to Editor
            </Button>

            <div className="export-download-actions flex flex-col gap-3 sm:flex-row">
              {(!config.exports?.webPdfUrl || webPdfStatus === 'saved') && <Button
                variant="ghost"
                onClick={() => {
                  if (config.exports?.webPdfUrl) {
                    downloadFile(config.exports.webPdfUrl, `${storyTitle}-web.pdf`);
                  }
                }}
                disabled={!!exportError || !config.exports?.webPdfUrl}
              >
                <Download className="w-4 h-4 mr-2" />
                Download Web PDF
              </Button>}
              {config.exports?.printPdfUrl && (
                <Button variant="outline" onClick={() => {
                  if (config.exports?.printPdfUrl) downloadFile(config.exports.printPdfUrl, `${storyTitle}-print.pdf`);
                }}>
                  <Download className="w-4 h-4 mr-2" />
                  Download Print PDF
                </Button>
              )}
              <Button
                onClick={handleExportClick}
                disabled={isExportBusy}
              >
                {isExportBusy && !isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Checking illustrations...
                  </>
                ) : isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Preparing PDFs...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 mr-2" />
                    Generate PDFs
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Story Summary */}
      <Card className="story-card">
        <CardHeader>
          <CardTitle>Story Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <div className="text-sm font-medium">Title</div>
              <div className="text-sm text-muted-foreground break-words">{storyTitle}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-medium">Pages</div>
              <div className="text-sm text-muted-foreground">{config.lengthPages} pages</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-medium">Page Size</div>
              <div className="text-sm text-muted-foreground">{config.pageSize}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-medium">Reading Level</div>
              <div className="text-sm text-muted-foreground">{config.readingLevel}</div>
            </div>
          </div>
          {config.personal.dedication && (
            <div className="mt-4 p-3 bg-muted rounded-lg">
              <div className="text-sm font-medium mb-1">Dedication</div>
              <div className="text-sm text-muted-foreground italic">
                {config.personal.dedication}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Print Order - hidden until Phase 5 */}
      {PRINT_ENABLED && (
      <Card className="story-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-primary" />
            Order Printed Books
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-muted-foreground">
            We print and post a 210 x 210 mm hardcover of your book. Generate your PDFs first, then tell us where to send it.
          </p>

          {config.pageSize !== 'A5 portrait' && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Printed books are 210 x 210 mm square. At {config.pageSize} the pictures print less sharply.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ['name', 'Full name', 'Sam Smith'],
              ['email', 'Email for delivery updates', 'you@example.com'],
              ['line1', 'Address line 1', '1 High Street'],
              ['line2', 'Address line 2 (optional)', ''],
              ['city', 'Town or city', 'Leeds'],
              ['postcode', 'Postcode', 'LS1 1AA'],
            ] as const).map(([field, label, placeholder]) => (
              <div key={field} className="space-y-1">
                <Label htmlFor={`ship-${field}`}>{label}</Label>
                <Input
                  id={`ship-${field}`}
                  value={address[field] || ''}
                  placeholder={placeholder}
                  autoComplete={field === 'name' ? 'name' : field === 'email' ? 'email' : field === 'postcode' ? 'postal-code' : field === 'city' ? 'address-level2' : field === 'line1' ? 'address-line1' : 'address-line2'}
                  onChange={(e) => setAddress({ ...address, [field]: e.target.value })}
                />
              </div>
            ))}
            <div className="space-y-1">
              <Label htmlFor="ship-country">Country</Label>
              <Select value={address.country} onValueChange={(country) => setAddress({ ...address, country })}>
                <SelectTrigger id="ship-country"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GB">United Kingdom</SelectItem>
                  <SelectItem value="IE">Ireland</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {addressErrors.length > 0 && (
            <p className="text-sm text-destructive">Please check: {addressErrors.join(', ')}.</p>
          )}

          <div className="flex justify-end">
            <Button onClick={handlePrintClick} disabled={!config.exports?.printPdfUrl || isPrinting}>
              {isPrinting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Placing your order...
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4 mr-2" />
                  Order printed book
                </>
              )}
            </Button>
          </div>

          {printResult && (
            <Alert variant={printResult.ok ? 'default' : 'destructive'}>
              {printResult.ok ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              <AlertDescription>
                {printResult.ok ? (
                  <div className="space-y-2">
                    <p>
                      Your book is ordered and on its way to the printer.
                      {printResult.orderId && ` Order reference: ${printResult.orderId}.`}
                    </p>
                    {printResult.checkoutUrl && (
                      <Button variant="link" asChild className="px-0">
                        <a href={printResult.checkoutUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1">
                          <ExternalLink className="w-4 h-4" /> Complete checkout
                        </a>
                      </Button>
                    )}
                  </div>
                ) : (
                  <p>{printResult.error || 'We couldn’t place the order. Please try again - your payment is kept for this book.'}</p>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
      )}

      <Dialog open={showExportCheckout} onOpenChange={setShowExportCheckout}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Download this book PDF
            </DialogTitle>
          </DialogHeader>
          <CheckoutSheet
            item="export"
            storyId={config.storyId}
            onSuccess={handleExportSuccess}
            onCancel={() => setShowExportCheckout(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showPrintCheckout} onOpenChange={setShowPrintCheckout}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Printer className="w-4 h-4" />
              Printed book checkout
            </DialogTitle>
          </DialogHeader>
          <CheckoutSheet
            item="print"
            storyId={config.storyId}
            onSuccess={handlePrintSuccess}
            onCancel={() => setShowPrintCheckout(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};
