import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Download, CheckCircle, AlertCircle } from 'lucide-react';
import { webPdfSaveMessage, type PdfSaveStatus } from '../lib/exportSave';

export function PdfSaveNotice({ status, onDownload }: {status: PdfSaveStatus; onDownload: () => void}) {
  const Icon = status === 'saved' ? CheckCircle : AlertCircle;
  return (
    <Alert>
      <Icon className="h-4 w-4" />
      <AlertDescription>
        <p>{webPdfSaveMessage(status)}</p>
        {status !== 'saved' && (
          <Button type="button" variant="outline" className="mt-3" onClick={onDownload}>
            <Download className="mr-2 h-4 w-4" />Download Web PDF now
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
