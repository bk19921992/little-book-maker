import { ScenePlanRepair } from './ScenePlanRepair';
import { StoryReader } from './StoryReader';
import { sceneLedgerIssues } from '../../supabase/functions/_shared/sceneLedger';
import { pageTextChangeUpdates } from '../lib/backMatter';
import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  Edit3, 
  Image, 
  Lock, 
  Unlock, 
  RefreshCw, 
  CheckCircle, 
  AlertTriangle,
  BookOpen,
  Download
} from 'lucide-react';
import { StoryConfig, StoryPage } from '../types';
import { imageConfig, pickReferenceImage } from '../lib/imageRequest';
import { applyJobItems, runImageJob } from '../lib/imageJob';
import { editorExportIssues, fitPageLines, pagesNeedingTextFix, countWords, getPageTextStatus, getWordCountStatus, pageFitAdvice, wordCountTargets } from '../lib/validation';
import { chapterStartingAt } from '../lib/chapters';
import { api } from '../api';
import { ContinuityReview } from './ContinuityReview';
import { editorIllustrationFailures, illustrationInputsFingerprint, missingIllustrationPages } from '../lib/editorIllustrations';

interface PageEditorProps {
  config: StoryConfig;
  onConfigChange: (updates: Partial<StoryConfig>) => void;
  onNext: () => void;
  onBack: () => void;
  onIllustrationBusy: (busy: boolean) => void;
  saveIllustrationCheckpoint: (book: StoryConfig) => Promise<void>;
}

export const PageEditor: React.FC<PageEditorProps> = ({
  config,
  onConfigChange,
  onNext,
  onBack,
  saveIllustrationCheckpoint,
  onIllustrationBusy,
}) => {
  const [continuityReady, setContinuityReady] = useState(false);
  const [selectedPage, setSelectedPage] = useState(1);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);

  const [illustrationMessage, setIllustrationMessage] = useState('');
  const [illustrationFailures, setIllustrationFailures] = useState<string[]>([]);
  const illustrationLock = useRef(false);
  const latestBook = useRef(config);
  latestBook.current = config;
  const pages = config.pages || [];
  const currentPage = pages.find(p => p.page === selectedPage);
  const targets = wordCountTargets(config.readingLevel, config.pageSize);
  const currentTextStatus = currentPage ? getPageTextStatus(currentPage.text, config.readingLevel, config.pageSize) : null;
  const currentFitAdvice = currentPage ? pageFitAdvice(currentPage.text, config.readingLevel, config.pageSize) : null;

  const updatePageText = (pageNumber: number, text: string) => {
    // Editing the wording settles the generation-time contract flag: the
    // editor's own gate recomputes the shared contract from the current
    // text, so the stale flag must not linger on the page object. A text
    // change also voids the back-cover blurb written from the old words,
    // and clears the title when the thing it names is edited out.
    onConfigChange(pageTextChangeUpdates(config, pageNumber, text));
  };

  const toggleImageLock = (pageNumber: number) => {
    const updatedPages = pages.map(page =>
      page.page === pageNumber 
        ? { ...page, imageLocked: !page.imageLocked } 
        : page
    );
    onConfigChange({ pages: updatedPages });
  };

  // Keep the job ID on the saved book before stepping it. Switching away or
  // closing the tab cannot start a second job when the customer returns.
  const runIllustrationRepair = async (requestedPages: number[], includeCover = false) => {
    if (illustrationLock.current) return;
    const book = config;
    const outline = book.outline;
    const storyId = book.storyId;
    if (!outline || !storyId || sceneLedgerIssues(outline.sceneLedger, book.lengthPages).length) {
      setIllustrationMessage('Review the scene plan before generating more pictures. Your existing book is unchanged.');
      return;
    }
    const badText = pagesNeedingTextFix(pages, book.readingLevel, book.pageSize);
    if (badText.length) {
      setIllustrationMessage(`Fix the text on page${badText.length === 1 ? '' : 's'} ${badText.join(', ')} before drawing pictures.`);
      return;
    }
    const previous = book.illustrationRepair;
    const targetPages = previous?.requestedPages ?? requestedPages;
    const targetCover = previous?.includeCover ?? includeCover;
    const prompts = targetPages.flatMap(page => {
      const plan = outline.pages.find(p => p.page === page);
      const story = pages.find(p => p.page === page && !p.imageLocked);
      return plan && story ? [{ page, prompt: plan.imagePrompt || plan.visualBrief || 'storybook illustration', text: story.text, visualBrief: plan.visualBrief }] : [];
    });
    if (prompts.length !== targetPages.length || (!prompts.length && !targetCover && !previous?.jobId)) return;
    illustrationLock.current = true;
    setIsRegeneratingImage(true);
    onIllustrationBusy(true);
    setIllustrationFailures([]);
    setIllustrationMessage('Connecting to the illustration job…');
    let repair = previous;
    try {
      const fingerprint = await illustrationInputsFingerprint(book);
      if (repair && repair.fingerprint !== fingerprint) {
        setIllustrationMessage('The title, text or other illustration settings changed after this job began. Cancel the old job before starting another.');
        return;
      }
      if (!repair) {
        const prepared = { startKey: crypto.randomUUID(), fingerprint, requestedPages: targetPages, includeCover: targetCover };
        await saveIllustrationCheckpoint({ ...book, illustrationRepair: prepared });
        repair = prepared;
        onConfigChange({ illustrationRepair: repair });
      }
      if (!repair.jobId) {
        if (!repair.startKey) throw new Error('The drawing job has no saved request key.');
        const reference = pickReferenceImage(pages.filter(p => p.imageReview === 'passed'), targetPages.length === 1 ? targetPages[0] : -1);
        const { jobId } = await api.startImageJob(book.pageSize, book.pageLayout, prompts, targetCover, imageConfig(book), storyId, reference, outline.sceneLedger, book.title, repair.startKey);
        if (jobId !== repair.startKey) throw new Error('Server did not confirm the saved illustration request.');
        repair = { ...repair, jobId };
        await saveIllustrationCheckpoint({ ...book, illustrationRepair: repair });
        onConfigChange({ illustrationRepair: repair });
      }
      const items = await runImageJob(api, repair.jobId, {
        onItem: item => setIllustrationMessage(item.page === null
          ? 'Cover attempt finished; checking the result…'
          : `Page ${item.page} finished; checking the result…`),
      });
      const current = latestBook.current;
      if (await illustrationInputsFingerprint(current) !== fingerprint) {
        setIllustrationMessage('The book changed while the job was running; the new pictures were not applied.');
        return;
      }
      const result = applyJobItems(current.pages || [], items);
      const failures = editorIllustrationFailures(items);
      const updates = {
        pages: result.pages,
        ...(result.coverImageUrl ? { coverImageUrl: result.coverImageUrl, coverImageReview: result.coverImageReview, coverStyle: result.coverStyle } : {}),
        illustrationRepair: undefined,
      };
      await saveIllustrationCheckpoint({ ...current, ...updates });
      onConfigChange(updates);
      setIllustrationFailures(failures);
      setIllustrationMessage(failures.length
        ? 'The job finished. Existing pictures were kept wherever a new one did not pass.'
        : 'The illustration job finished. Review the pictures before exporting.');
    } catch (error) {
      console.error('Editor illustration job interrupted', error);
      setIllustrationMessage(repair
        ? 'We lost contact with the drawing job. Choose Resume illustrations to continue the same job.'
        : 'Could not save the drawing job. No drawing request was sent.');
    } finally {
      illustrationLock.current = false;
      setIsRegeneratingImage(false);
      onIllustrationBusy(false);
    }
  };

  const cancelIllustrationRepair = async () => {
    const repair = config.illustrationRepair;
    if (illustrationLock.current || !repair) return;
    const id = repair.jobId ?? repair.startKey;
    if (!id) return;
    illustrationLock.current = true;
    setIsRegeneratingImage(true);
    onIllustrationBusy(true);
    try {
      await api.cancelImageJob(id);
      await saveIllustrationCheckpoint({ ...config, illustrationRepair: undefined });
      onConfigChange({ illustrationRepair: undefined });
      setIllustrationMessage('Drawing job cancelled. An illustration already being drawn may still finish. Existing pictures are unchanged.');
    } catch {
      setIllustrationMessage('Could not confirm cancellation. Try cancelling again before starting another job.');
    } finally {
      illustrationLock.current = false;
      setIsRegeneratingImage(false);
      onIllustrationBusy(false);
    }
  };

  const missingPages = missingIllustrationPages(config);
  const missingCover = !config.coverImageUrl && pages.some(page => !page.imageLocked);
  const hasIllustrationRepair = !!config.illustrationRepair;
  const illustrationControlsLocked = isRegeneratingImage || hasIllustrationRepair;

  const getPageStatus = (page: StoryPage) => {
    const wordStatus = getPageTextStatus(page.text, config.readingLevel, config.pageSize);
    const hasImage = !!page.imageUrl || page.imageLocked;
    
    return {
      text: wordStatus.status === 'good' ? 'complete' : 'warning',
      image: hasImage ? 'complete' : 'warning',
      overall: wordStatus.status === 'good' && hasImage ? 'complete' : 'warning',
    };
  };

  const exportIssues = editorExportIssues(pages, config.readingLevel, config.pageSize);
  const canExport = pages.length > 0 && exportIssues.length === 0;
  const fitLinesForPage = (pageNumber: number) => {
    if (illustrationControlsLocked) return;
    const page = pages.find(p => p.page === pageNumber);
    if (!page) return;
    const fitted = fitPageLines(page.text, config.readingLevel, config.pageSize);
    if (fitted !== null) updatePageText(pageNumber, fitted);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-4 sm:p-6 space-y-8 animate-fade-in">
      <div className="make-stage-head">
        <p className="make-kicker">03 · Review</p>
        <h1>
          Edit Your Story
        </h1>
        <p className="text-lg text-muted-foreground">
          Read the book through, then polish the words and pictures.
        </p>
        <StoryReader title={config.title} pages={pages} outline={config.outline} startPage={selectedPage}>
          <Button type="button" variant="outline"><BookOpen aria-hidden="true" /> Read from page {selectedPage}</Button>
        </StoryReader>
      </div>

      <section aria-label="Book title and cover" className="story-card grid gap-4 p-4 sm:grid-cols-2 sm:gap-6">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="editor-book-title">Book title</Label>
          <Input
            id="editor-book-title"
            value={config.title ?? ''}
            maxLength={80}
            disabled={illustrationControlsLocked}
            onChange={(event) => onConfigChange({ title: event.target.value, exports: undefined })}
            aria-describedby="editor-book-title-hint"
          />
          <p id="editor-book-title-hint" className="text-sm text-muted-foreground">
            Changes the front cover and title page. Review the updated book before exporting a new PDF.
          </p>
        </div>
        {config.coverImageUrl && (
          <figure className="make-cover-proof">
            <figcaption className="make-kicker">Cover artwork</figcaption>
            <p>{config.title || 'Your story'}</p>
            <img src={config.coverImageUrl} alt="Current cover illustration" referrerPolicy="no-referrer" />
          </figure>
        )}
      </section>

      {(missingPages.length > 0 || missingCover || hasIllustrationRepair || illustrationMessage) && (
        <section className="story-card space-y-3 p-4" aria-label="Illustration jobs">
          <h2 className="font-semibold">Finish illustrations</h2>
          <p>{missingPages.length} page{missingPages.length === 1 ? '' : 's'} missing art{missingCover ? '; the cover also needs a picture' : ''}.</p>
          {illustrationMessage && <p role="status">{illustrationMessage}</p>}
          {illustrationFailures.length > 0 && <ul className="list-disc pl-6" aria-label="Pictures not completed">
            {illustrationFailures.map(message => <li key={message}>{message}</li>)}
          </ul>}
          {hasIllustrationRepair ? <div className="flex flex-wrap gap-2">
            <Button disabled={isRegeneratingImage} onClick={() => runIllustrationRepair([])}>Resume illustrations</Button>
            <Button variant="outline" disabled={isRegeneratingImage} onClick={cancelIllustrationRepair}>Cancel old job</Button>
          </div> : (missingPages.length > 0 || missingCover) && (
            <Button disabled={isRegeneratingImage} onClick={() => runIllustrationRepair(missingPages, missingCover)}>
              Draw missing illustrations
            </Button>
          )}
        </section>
      )}

      {!canExport && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="space-y-3">
            <p>Fix these pages before exporting. Fit lines changes line breaks only, not the words.</p>
            {!pages.length && <p>Add story pages before exporting.</p>}
            <ul className="space-y-3">
              {exportIssues.map((issue, index) => (
                <li key={`${issue.page}-${index}`} className="space-y-2">
                  <p>{issue.message}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => setSelectedPage(issue.page)}>
                      Review page {issue.page}
                    </Button>
                    {issue.canFitLines && (
                      <Button variant="outline" size="sm" onClick={() => fitLinesForPage(issue.page)} disabled={illustrationControlsLocked}>
                        Fit lines on page {issue.page}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Page List */}
        <div className="lg:col-span-1">
          <Card className="story-card lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                Pages
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {pages.map((page) => {
                const status = getPageStatus(page);
                const wordCount = countWords(page.text);
                
                return (
                  <button
                    key={page.page}
                    onClick={() => setSelectedPage(page.page)}
                    aria-current={selectedPage === page.page ? 'page' : undefined}
                    className={`
                      w-full p-3 rounded-lg text-left transition-all
                      ${selectedPage === page.page 
                        ? 'bg-primary text-primary-foreground' 
                        : 'bg-muted hover:bg-muted/80'
                      }
                    `}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        Page {page.page}
                        {chapterStartingAt(config.outline, page.page) && (
                          <span className="block text-xs font-normal opacity-80">
                            Chapter {chapterStartingAt(config.outline, page.page)!.number}: {chapterStartingAt(config.outline, page.page)!.title}
                          </span>
                        )}
                      </span>
                      <div className="flex gap-1">
                        {status.text === 'complete' ? (
                          <CheckCircle className="w-4 h-4 text-story-nature" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-destructive" />
                        )}
                        {status.image === 'complete' ? (
                          <CheckCircle className="w-4 h-4 text-story-nature" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-destructive" />
                        )}
                      </div>
                    </div>
                    <div className="text-xs opacity-70 mt-1">
                      {wordCount} words • {page.imageUrl ? 'Image ready' : page.imageLocked ? 'Text only' : 'Image needed'}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Page Editor */}
        <div className="lg:col-span-3">
          {currentPage ? (
            <div className="space-y-6">
              {/* Text Editor */}
              <Card className="story-card">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Edit3 className="w-5 h-5 text-primary" />
                      Page {currentPage.page} Text
                      {chapterStartingAt(config.outline, currentPage.page) && (
                        <Badge variant="outline" className="ml-2 text-story-nature border-story-nature">
                          Chapter {chapterStartingAt(config.outline, currentPage.page)!.number}: {chapterStartingAt(config.outline, currentPage.page)!.title}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {countWords(currentPage.text)} / {targets.min}-{targets.max} words
                      </Badge>
                      <Badge 
                        variant={currentTextStatus?.status === 'good' ? 'default' : 'destructive'}
                      >
                        {currentTextStatus?.status}
                      </Badge>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    disabled={illustrationControlsLocked}
                    value={currentPage.text}
                    onChange={(e) => updatePageText(currentPage.page, e.target.value)}
                    placeholder="Write your story text here..."
                    className="min-h-[200px] text-base leading-relaxed"
                  />
                  
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Target: {targets.min}-{targets.max} words for {config.readingLevel}</span>
                    <span 
                      className={getWordCountStatus(countWords(currentPage.text), config.readingLevel, config.pageSize).color}
                    >
                      Current: {countWords(currentPage.text)} words
                    </span>
                  </div>
                  {currentFitAdvice && (
                    <Alert>
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="space-y-2">
                        <p>{currentFitAdvice.message}</p>
                        {currentFitAdvice.canFitLines && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={illustrationControlsLocked}
                            onClick={() => fitLinesForPage(currentPage.page)}
                          >
                            Fit lines
                          </Button>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* Image Editor */}
              <Card className="story-card">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center justify-between gap-y-2">
                    <div className="flex items-center gap-2">
                      <Image className="w-5 h-5 text-primary" />
                      Page {currentPage.page} Illustration
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center space-x-2">
                        <Switch
                          id={`lock-${currentPage.page}`}
                          disabled={illustrationControlsLocked}
                          checked={currentPage.imageLocked || false}
                          onCheckedChange={() => toggleImageLock(currentPage.page)}
                        />
                        <Label htmlFor={`lock-${currentPage.page}`} className="flex items-center gap-1">
                          {currentPage.imageLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          {currentPage.imageLocked ? 'Text-only page (no picture)' : 'Illustrated page'}
                        </Label>
                      </div>
                      
                      {!currentPage.imageLocked && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => runIllustrationRepair([currentPage.page])}
                          disabled={illustrationControlsLocked}
                        >
                          <RefreshCw className={`w-4 h-4 mr-2 ${isRegeneratingImage ? 'animate-spin' : ''}`} />
                          Regenerate
                        </Button>
                      )}
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {currentPage.imageLocked ? (
                    <div className="text-center p-8 border-2 border-dashed border-muted rounded-lg">
                      <Lock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-muted-foreground">This page will not have an illustration</p>
                    </div>
                  ) : currentPage.imageUrl ? (
                    <div className="rounded-lg overflow-hidden">
                      <img
                        src={currentPage.imageUrl}
                        alt={`Illustration for page ${currentPage.page}`}
                        className="w-full h-auto"
                      />
                    </div>
                  ) : (
                    <div className="text-center p-8 border-2 border-dashed border-muted rounded-lg">
                      <Image className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-muted-foreground">Image will be generated</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => runIllustrationRepair([currentPage.page])}
                        disabled={isRegeneratingImage}
                        className="mt-2"
                      >
                        Generate Image
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>


            </div>
          ) : (
            <Card className="story-card">
              <CardContent className="text-center p-8">
                <p className="text-muted-foreground">Select a page to edit</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ContinuityReview config={config} onConfigChange={onConfigChange} onReady={setContinuityReady} />

      {!illustrationControlsLocked && <ScenePlanRepair config={config} onConfigChange={onConfigChange} />}
      {/* Action Buttons */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button variant="outline" disabled={illustrationControlsLocked} onClick={onBack} className="w-full sm:w-auto">
          Back to Preview
        </Button>
        
        <Button
          onClick={onNext}
          disabled={!canExport || !continuityReady || illustrationControlsLocked}
          size="lg"
          className="px-4 sm:px-8 py-3 text-base sm:text-lg font-medium w-full sm:w-auto"
        >
          <Download className="w-5 h-5 mr-2" />
          Export Story
        </Button>
      </div>
    </div>
  );
};
