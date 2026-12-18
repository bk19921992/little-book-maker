import { useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';

export function IllustrationProof({ src, label, pending }: { src: string; label: string; pending: boolean }) {
  const [zoom, setZoom] = useState(false);
  return (
    <Dialog onOpenChange={() => setZoom(false)}>
      <div className="art-proof-tools">
        <DialogTrigger asChild>
          <Button variant="outline" type="button" aria-label={`Inspect ${label.toLowerCase()}`}>
            <ZoomIn aria-hidden="true" /> Inspect picture
          </Button>
        </DialogTrigger>
        {pending && <p role="status">Picture check pending</p>}
      </div>
      <DialogContent className="art-proof-dialog">
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>Check faces, hands and character details against the other pages.</DialogDescription>
        <div className="art-proof-scroll" tabIndex={0} role="region" aria-label="Picture detail" data-zoom={zoom}>
          <img src={src} alt={label} referrerPolicy="no-referrer" />
        </div>
        <Button type="button" onClick={() => setZoom(value => !value)}>
          {zoom ? <><ZoomOut aria-hidden="true" /> Fit picture</> : <><ZoomIn aria-hidden="true" /> Zoom in</>}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
