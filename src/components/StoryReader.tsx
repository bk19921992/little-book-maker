import './page-studio.css';
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { chapterForPage } from '@/lib/chapters';
import type { StoryOutline, StoryPage } from '@/types';

interface StoryReaderProps {
  title?: string;
  pages: StoryPage[];
  outline?: StoryOutline;
  startPage?: number;
  children: ReactElement;
}

// Read the current draft in place. Turning pages never edits or saves the book.
export function StoryReader({ title, pages, outline, startPage = 1, children }: StoryReaderProps) {
  const [index, setIndex] = useState(0);
  const [large, setLarge] = useState(false);
  const previousPageButton = useRef<HTMLButtonElement>(null);
  const nextPageButton = useRef<HTMLButtonElement>(null);
  const readingPane = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (readingPane.current) readingPane.current.scrollTop = 0;
  }, [index]);
  if (!pages.length) return null;

  const last = pages.length - 1;
  const position = Math.min(index, last);
  const page = pages[position];
  const illustration = page.imageLocked ? undefined : page.imageUrl;
  const chapter = chapterForPage(outline, page.page);
  const pageLabel = `Page ${position + 1} of ${pages.length}`;
  const turn = (next: number) => {
    const destination = Math.max(0, Math.min(next, last));
    if (destination === 0 && document.activeElement === previousPageButton.current) {
      nextPageButton.current?.focus();
    }
    setIndex(destination);
  };

  return (
    <Dialog onOpenChange={open => {
      if (open) turn(pages.findIndex(p => p.page === startPage));
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="make-reading-copy w-[96vw] max-w-5xl h-[min(92dvh,46rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:p-0"
        onOpenAutoFocus={event => {
          event.preventDefault();
          readingPane.current?.focus();
        }}
        onKeyDown={event => {
          if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
          event.preventDefault();
          turn(position + (event.key === 'ArrowRight' ? 1 : -1));
        }}
      >
        <div className="make-reading-header flex min-w-0 items-center gap-2 border-b py-2 pl-4 pr-16 sm:pl-6">
          <DialogTitle tabIndex={0} className="make-reading-title min-w-0 flex-1 font-serif text-xl [overflow-wrap:anywhere]">{title || 'Your story'}</DialogTitle>
          <DialogDescription className="sr-only">Use the previous and next buttons or the left and right arrow keys to turn pages.</DialogDescription>
          <Button type="button" variant="ghost" className="h-11 px-3" aria-label="Larger text" aria-pressed={large}
            onClick={() => setLarge(value => !value)}>
            <Type aria-hidden="true" /><span className="hidden sm:inline">Larger text</span>
          </Button>
        </div>
        <div className="min-h-0 min-w-0">
          <article ref={readingPane} aria-label={pageLabel} tabIndex={0} className="make-read-spread h-full overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px]">
            <div className={`make-read-leaves ${illustration ? 'make-read-with-art' : ''}`} >
              {illustration && (
                <figure className="make-read-plate">
                  <img src={illustration} alt={`Illustration for page ${page.page}`} referrerPolicy="no-referrer"
                    className="mx-auto max-h-[24dvh] object-contain md:max-h-[55dvh]" />
                </figure>
              )}
              <div className="make-read-words min-w-0 [overflow-wrap:anywhere]">
                {chapter?.startPage === page.page && <h3 className="mb-5 font-serif text-2xl font-semibold">Chapter {chapter.number} · {chapter.title}</h3>}
                <p className={`whitespace-pre-line font-serif leading-relaxed ${large ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
                  {page.text}
                </p>
              </div>
            </div>
          </article>
        </div>
        <div className="make-reading-footer border-t">
          <p role="status" aria-atomic="true" className="make-reading-label pt-2 text-center">
            <span>{pageLabel}</span>
            {chapter && <span className="sr-only">, Chapter {chapter.number} · {chapter.title}</span>}
          </p>
          <div className="flex items-center justify-between gap-2 p-3 sm:px-6">
            <Button ref={previousPageButton} type="button" className="h-11 px-3" variant="outline" disabled={!position} onClick={() => turn(position - 1)}>
              <ArrowLeft aria-hidden="true" /> Previous
            </Button>
            <Button ref={nextPageButton} type="button" className="h-11 px-3" onClick={() => turn(position === last ? 0 : position + 1)}>
              {position === last ? <>Read again <RotateCcw aria-hidden="true" /></> : <>Next page <ArrowRight aria-hidden="true" /></>}
            </Button>
          </div>
          <div aria-hidden="true" className="h-1 bg-[#e3e8d9]"><div className="h-full bg-[#52704f]" style={{ width: `${100 * (position + 1) / pages.length}%` }} /></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
