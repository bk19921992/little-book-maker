export type PdfSaveStatus = 'saved' | 'not_saved' | 'unknown';

// Only an explicit server confirmation proves the PDF is in My books. A
// legacy false may mean an upload, DB write or link failed after partial work.
export function pdfSaveOutcome(response: {saved?: unknown; saveStatus?: unknown}): PdfSaveStatus {
  if (response.saveStatus === 'saved' && response.saved === true) return 'saved';
  if (response.saveStatus === 'not_saved' && response.saved === false) return 'not_saved';
  if (response.saveStatus === undefined && response.saved === true) return 'saved';
  return 'unknown';
}

export function webPdfSaveMessage(status: PdfSaveStatus) {
  if (status === 'saved') return 'Web PDF ready and saved to My books.';
  if (status === 'not_saved') return 'Web PDF ready, but not saved to My books. Download a copy now.';
  return 'Web PDF ready. We couldn’t confirm it was saved to My books. Download a copy now.';
}

export function readWebPdfResult(response: { success?: boolean; error?: string; webPdfUrl?: string; saved?: unknown; saveStatus?: unknown } | null | undefined) {
  if (!response || response.success === false || typeof response.webPdfUrl !== 'string' || !response.webPdfUrl.trim()) {
    throw new Error(response?.error || 'The web PDF could not be prepared. Please try again.');
  }
  return { url: response.webPdfUrl, status: pdfSaveOutcome(response) };
}
