// This page is only included in the protected Vercel preview for the T-006
// review branch. It never imports the account client, checkout or print APIs.
import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Button } from '@/components/ui/button';
import { PdfSaveNotice } from '@/components/PdfSaveNotice';
import { ExportBlockerNotice } from '@/components/ExportBlockerNotice';
import { readWebPdfResult } from '@/lib/exportSave';

const scenarios = [
  {key:'saved', label:'1. Confirmed save'},
  {key:'not_saved', label:'2. PDF ready, not saved'},
  {key:'unknown', label:'3. Save status unknown'},
  {key:'failed', label:'4. Export failed'},
] as const;

type Scenario = typeof scenarios[number]['key'];

function Case({ id, label }: {id: Scenario; label: string}) {
  const [output, setOutput] = useState<ReturnType<typeof readWebPdfResult> | null>(null);
  const [error, setError] = useState('');
  async function run() {
    setError('');
    try {
      const response = id === 'failed' ? {success:false, error:'Synthetic export failure. No PDF was produced.'} :
        {success:true, webPdfUrl:'synthetic.pdf', ...(id === 'unknown' ? {} : {saved:id === 'saved', saveStatus:id})};
      setOutput(readWebPdfResult(response));
    } catch (e) {
      setOutput(null);
      setError(e instanceof Error ? e.message : 'Synthetic export failed.');
    }
  }
  async function download() {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 250]).drawText(`T-006 synthetic proof: ${id}`, {x:20, y:170, size:13});
    const url = URL.createObjectURL(new Blob([await pdf.save() as unknown as BlobPart], {type:'application/pdf'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `t006-${id}.pdf`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
  return <section className="space-y-3 rounded-xl border bg-card p-4" aria-label={label}>
    <h2 className="font-semibold">{label}</h2>
    <Button variant="outline" onClick={() => void run()}>Run {label.slice(3)}</Button>
    {output && <PdfSaveNotice status={output.status} onDownload={() => void download()} />}
    {output?.status === 'saved' && <Button variant="ghost" onClick={() => void download()}>Download Web PDF</Button>}
    {error && <ExportBlockerNotice message={error} />}
  </section>;
}

export default function PdfSaveProof() {
  return <main className="mx-auto max-w-5xl space-y-4 p-5">
    <h1 className="text-2xl font-bold">T-006: PDF save proof</h1>
    <p>Synthetic data only. These fixtures do not sign in to Make, save real books, use checkout, or contact a printer.</p>
    <p className="break-all text-sm">Commit: {__PDF_SAVE_PREVIEW_SHA__}</p>
    <div className="grid gap-4 md:grid-cols-2">{scenarios.map(s => <Case key={s.key} id={s.key} label={s.label} />)}</div>
  </main>;
}
