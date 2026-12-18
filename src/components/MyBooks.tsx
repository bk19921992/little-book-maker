import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Download, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { deleteBook, incompleteNotes, listBooks, openBook, pdfDownloadLink, type SavedBookSummary } from '../lib/savedBooks';
import type { StoryConfig } from '../types';

const shelfDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function coverColour(id: string) {
  const shades = ['pine', 'clay', 'plum'] as const;
  const seed = Array.from(id).reduce((hash, char) => (hash + (char.codePointAt(0) ?? 0)) % shades.length, 0);
  return shades[seed];
}

interface MyBooksProps {
  open: boolean;
  userId: string;
  onOpenChange: (open: boolean) => void;
  onOpenBook: (config: StoryConfig) => void;
  onReturnFocus: () => void;
}

// The customer's saved books: reopen one to edit or export again, download
// its PDF, or delete it.
export const MyBooks: React.FC<MyBooksProps> = ({ open, userId, onOpenChange, onOpenBook, onReturnFocus }) => {
  // null = loading, 'error' = the load failed (never shown as an empty list).
  const [books, setBooks] = useState<SavedBookSummary[] | 'error' | null>(null);
  const shelfTitle = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setBooks(await listBooks(supabase));
    } catch (error) {
      console.error('Loading saved books failed', error);
      toast.error("We couldn't load your books. Please try again.");
      setBooks('error');
    }
  }, []);

  useEffect(() => {
    if (open) {
      setBooks(null);
      refresh();
    }
  }, [open, refresh]);

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const reopen = (book: SavedBookSummary) => run(`open:${book.storyId}`, async () => {
    try {
      onOpenBook(await openBook(supabase, book.storyId));
      onOpenChange(false);
    } catch (error) {
      console.error('Opening book failed', error);
      toast.error("We couldn't open that book. Please try again.");
    }
  });

  const download = (book: SavedBookSummary) => run(`pdf:${book.storyId}`, async () => {
    try {
      window.location.href = await pdfDownloadLink(supabase, book.webPdfPath!, `${book.title}.pdf`);
    } catch (error) {
      console.error('PDF link failed', error);
      toast.error("We couldn't fetch that PDF. Please try again.");
    }
  });

  const remove = (book: SavedBookSummary) => run(`del:${book.storyId}`, async () => {
    if (!window.confirm(`Delete "${book.title}"? This removes its pictures and PDFs for good.`)) return;
    try {
      await deleteBook(supabase, userId, book.storyId);
      await refresh();
    } catch (error) {
      console.error('Delete failed', error);
      toast.error("We couldn't delete that book. Please try again.");
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="make-shelf max-w-4xl gap-0 overflow-hidden p-0 sm:p-0" onOpenAutoFocus={event => {
        event.preventDefault();
        shelfTitle.current?.focus({ preventScroll: true });
      }} onCloseAutoFocus={event => {
        event.preventDefault();
        onReturnFocus();
      }}>
        <DialogHeader className="make-shelf-header">
          <p className="make-shelf-kicker">The Children’s Library</p>
          <DialogTitle ref={shelfTitle} tabIndex={-1}>My books</DialogTitle>
          <DialogDescription>Open a book to edit it, or download an available PDF.</DialogDescription>
        </DialogHeader>
        <div className="make-shelf-content">
          {books === null ? (
            <p role="status" className="make-shelf-empty"><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Loading your books…</p>
          ) : books === 'error' ? (
            <section className="make-shelf-empty">
              <p role="alert">We couldn’t load your books.</p>
              <Button size="sm" variant="outline" onClick={() => { setBooks(null); void refresh(); }}>Try again</Button>
            </section>
          ) : books.length === 0 ? (
            <section className="make-shelf-empty">
              <span aria-hidden="true" className="make-shelf-empty-icon"><BookOpen /></span>
              <h3>A little space for big stories</h3>
              <p>No saved books yet. Books you save will appear on this shelf.</p>
              <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>Back to your story</Button>
            </section>
          ) : (
            <>
              <p className="make-shelf-count">{books.length} {books.length === 1 ? 'saved book' : 'saved books'}</p>
              <ul className="make-shelf-books" aria-label="Saved books">
                {books.map((book, index) => {
                  const bits = incompleteNotes(book);
                  const date = new Date(book.updatedAt);
                  const hasDate = Number.isFinite(date.valueOf());
                  const titleId = `shelf-book-${index}`;
                  return (
                    <li key={book.storyId} className="make-shelf-book" aria-labelledby={titleId}>
                      <div className="make-shelf-spine" data-colour={coverColour(book.storyId)} aria-hidden="true">
                        <BookOpen />
                      </div>
                      <div className="make-shelf-book-detail">
                        <h3 id={titleId}>{book.title}</h3>
                        <p className="make-shelf-meta">
                          {book.pageCount} {book.pageCount === 1 ? 'page' : 'pages'}{book.pageSize ? ` · ${book.pageSize}` : ''}
                          {hasDate && <> · Saved <time dateTime={date.toISOString()}>{shelfDate.format(date)}</time></>}
                        </p>
                        {book.webPdfPath && <p className="make-shelf-available">PDF ready</p>}
                        {bits.length > 0 && <p className="make-shelf-incomplete">{bits.join(' · ')}</p>}
                        <div className="make-shelf-actions">
                          <Button size="sm" aria-describedby={titleId} onClick={() => reopen(book)} disabled={!!busy}>
                            {busy === `open:${book.storyId}` ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <BookOpen className="w-4 h-4" aria-hidden="true" />}Open
                          </Button>
                          {book.webPdfPath && (
                            <Button size="sm" variant="outline" aria-describedby={titleId} onClick={() => download(book)} disabled={!!busy}>
                              <Download className="w-4 h-4" aria-hidden="true" />PDF
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" aria-label={`Delete ${book.title}`} onClick={() => remove(book)} disabled={!!busy}>
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
