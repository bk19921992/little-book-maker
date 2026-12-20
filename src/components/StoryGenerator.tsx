import type { SetupChapter } from './StoryChoices';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, BookOpen, LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Beginnings } from './Beginnings';
import { manualChoices, starterConfig } from '../lib/homeChoices';
import { homeMilestone, resumeHome } from '../lib/homeExperiment';
import { useAppState } from '../state';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { clearCheckpoint, loadCheckpoint, type GenerationCheckpoint } from '../lib/generationCheckpoint';
import { clearSetupRecovery } from '../lib/setupRecovery';
import { saveBook } from '../lib/savedBooks';
import { api } from '../api';
import { supabase } from '@/integrations/supabase/client';
import { MyBooks } from './MyBooks';
import type { StoryConfig } from '../types';
import { SetupForm } from './SetupForm';
import { PreviewGenerate } from './PreviewGenerate';
import { PageEditor } from './PageEditor';
import { ExportPanel } from './ExportPanel';
import heroImage from '../assets/storybook-hero.jpg';
import { PRINT_ORDERS_ENABLED } from '../lib/pricing';

interface StoryGeneratorProps {
  // Guest mode: called when a visitor without an account reaches the paid
  // steps, so the host can show the sign-in/sign-up wall.
  onRequestAuth?: (mode: 'sign-in' | 'sign-up') => void;
}

export const StoryGenerator: React.FC<StoryGeneratorProps> = ({ onRequestAuth }) => {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // A book whose illustrations were still being made when the page closed
  // or reloaded (see lib/generationCheckpoint.ts).
  const [savedBook, setSavedBook] = useState<GenerationCheckpoint | null>(() => loadCheckpoint());
  const [starter] = useState(() => savedBook ? null : starterConfig(location.state?.quickPicks));
  const {
    state,
    updateConfig,
    updateSetupChoices,
    restorePreviousPlan,
    setStep,
    canProceedToNext,
    resetState,
  } = useAppState(
    user?.id ?? null, starter,
    !savedBook && location.state?.manualPicks ? manualChoices(location.state.manualPicks) : undefined,
    !savedBook && !user ? location.key : undefined,
  );

  const { currentStep, config } = state;

  useEffect(() => {
    // Consume the shortcut once. Direct visits start with a shared 'default'
    // key, so give their review a distinct history entry without adding a
    // Back step. No story data or choices go into the URL.
    const firstReview = !user && !savedBook && location.key === 'default' &&
      currentStep === 'preview' && !config.scenePlanDraft && !config.storyId;
    if (firstReview || location.state?.quickPicks || location.state?.manualPicks) {
      navigate(location.pathname + location.search + location.hash, { replace: true, state: null });
    }
  }, [location, navigate, currentStep, config.scenePlanDraft, config.storyId, user, savedBook]);

  const [restoredReview] = useState(() => !starter && !savedBook && currentStep === 'preview');
  useEffect(() => {
    if (restoredReview) resumeHome();
  }, [restoredReview]);

  const [opening, setOpening] = useState(() => {
    const params = new URLSearchParams(location.search);
    return !user && !savedBook && currentStep === 'setup' && !config.storyType && !config.setting &&
      !config.characters.length && !config.themePreset && !location.hash &&
      !['mode', 'setup', 'code', 'token_hash'].some(key => params.has(key));
  });
  const showBeginning = opening && !user && currentStep === 'setup' && !savedBook;
  const [resuming, setResuming] = useState<GenerationCheckpoint | null>(null);
  const resumeSavedBook = () => {
    if (!savedBook) return;
    updateConfig(savedBook.config);
    setResuming(savedBook);
    setSavedBook(null);
    setStep('preview');
  };
  const [discardingSavedBook, setDiscardingSavedBook] = useState(false);
  const [discardError, setDiscardError] = useState('');
  const discardSavedBook = async () => {
    if (!savedBook || discardingSavedBook) return;
    setDiscardingSavedBook(true);
    setDiscardError('');
    try {
      await api.cancelImageJob(savedBook.jobId);
      clearCheckpoint();
      setSavedBook(null);
    } catch {
      setDiscardError('Could not confirm cancellation. Try again before starting a new job.');
    } finally {
      setDiscardingSavedBook(false);
    }
  };

  // My books: reopen a saved book in the editor, replacing whatever is open.
  const [setupChapter, setSetupChapter] = useState<SetupChapter | null>(null);
  const [editingChoice, setEditingChoice] = useState(false);
  const [myBooksOpen, setMyBooksOpen] = useState(false);
  const shelfTrigger = useRef<HTMLButtonElement>(null);
  const [editorBusy, setEditorBusy] = useState(false);
  const masthead = useRef<HTMLElement>(null);
  useEffect(() => {
    setEditingChoice(false);
  }, [user?.id]);

  useEffect(() => {
    const header = masthead.current;
    if (!header) return;
    const update = () => {
      const height = getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
      header.parentElement?.style.setProperty('--masthead-height', height + 'px');
    };
    const observer = new ResizeObserver(update);
    observer.observe(header);
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [showBeginning]);

  const savingBook = useRef<Promise<unknown>>(Promise.resolve());
  const queueBookSave = (userId: string, book: StoryConfig) => {
    const save = savingBook.current.catch(() => {}).then(() => saveBook(supabase, userId, book));
    savingBook.current = save;
    return save;
  };
  const openSavedBook = (book: StoryConfig) => {
    setSetupChapter(null);
    setEditingChoice(false);
    updateConfig({ ...book, exports: undefined, coverImageUrl: book.coverImageUrl, coverImageReview: book.coverImageReview, coverStyle: book.coverStyle, continuityReview: book.continuityReview, illustrationRepair: book.illustrationRepair });
    setStep(book.scenePlanDraft ? 'preview' : 'edit');
  };

  // Autosave while editing and exporting (text edits, redone pictures), so
  // the book on the account matches what the customer sees. Debounced; the
  // export step also saves explicitly before checkout.
  const lastSaved = useRef<string>('');
  useEffect(() => {
    if (!user || !config.storyId || (!config.pages?.length && !config.scenePlanDraft)) return;
    if (currentStep !== 'edit' && currentStep !== 'export' && !config.scenePlanDraft) return;
    // Cheap change fingerprint: title and text plus each picture's length and tail.
    const pic = (url?: string) => (url ? `${url.length}:${url.slice(-24)}` : '');
    const snapshot = JSON.stringify([config.storyId, config.title, (config.pages || []).map((p) => [p.page, p.text, pic(p.imageUrl), p.imageLocked]), pic(config.coverImageUrl),config.outline?.sceneLedger,config.scenePlanDraft, config.illustrationRepair]);
    if (snapshot === lastSaved.current) return;
    const timer = setTimeout(() => {
      if (editorBusy) return;
      queueBookSave(user.id, config)
        .then(() => { lastSaved.current = snapshot; })
        .catch((error) => console.error('Autosave failed', error));
    }, 1500);
    return () => clearTimeout(timer);
  }, [user, config, currentStep, editorBusy]);

  useEffect(() => {
    if (currentStep === 'setup' && (setupChapter !== null || location.hash === '#make-setup-title')) {
      const heading = document.getElementById('make-setup-title');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo(0, 0);
    }
  }, [currentStep, setupChapter, location.hash]);

  // Milestones reflect an actual transition. Opening a saved book in the
  // editor is not a new plan, and a PDF link is not a verified purchase.
  useEffect(() => {
    if (currentStep === 'preview' && !config.scenePlanDraft && !config.pages?.length) {
      homeMilestone('review');
      const title = document.querySelector<HTMLElement>('.make-preview h1');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    }
  }, [currentStep, config.scenePlanDraft, config.pages?.length]);

  const handleNext = () => {
    switch (currentStep) {
      case 'setup':
        setEditingChoice(false);
        setSetupChapter(null);
        setStep('preview');
        break;
      case 'preview':
        homeMilestone('editor');
        setStep('edit');
        break;
      case 'edit':
        setStep('export');
        break;
    }
  };

  const handleBack = () => {
    switch (currentStep) {
      case 'preview':
        setSetupChapter(2);
        setStep('setup');
        break;
      case 'edit':
        setStep('preview');
        break;
      case 'export':
        setStep('edit');
        break;
    }
  };

  if (showBeginning) {
    return <Beginnings
      onFullSetup={picks => { updateConfig(manualChoices(picks)); setOpening(false); setSetupChapter(0); }}
      onReview={picks => {
        const selected = starterConfig(picks);
        setOpening(false);
        if (!selected) { setSetupChapter(0); return; }
        updateConfig(selected);
        setStep('preview');
      }}
    />;
  }

  return (
    <div className="make-studio min-h-screen" data-signed-in={!!user}>
      {/* Header */}
      <header ref={masthead} className="make-masthead sm:sticky sm:top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <img src="/favicon.svg" alt="" className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg" />
              <div>
                <p className="text-lg sm:text-xl font-display font-bold leading-tight">Make</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">The Children's Library</p>
              </div>
            </div>

            {user && (
              <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-start">
                <Button ref={shelfTrigger} variant="outline" size="sm" disabled={editorBusy} onClick={() => setMyBooksOpen(true)} className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  My books
                </Button>
                <div className="hidden sm:block text-xs sm:text-sm text-muted-foreground text-right min-w-0">
                  <div className="font-medium text-foreground truncate max-w-[14rem]">{user.email}</div>
                  <div>Signed in</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={editorBusy}
                  onClick={() => {
                    clearSetupRecovery();
                    signOut().catch((err) => console.error('Failed to sign out', err));
                  }}
                  className="flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </Button>
              </div>
            )}

            <nav aria-label="Book progress" className="make-book-progress w-full sm:w-auto">
              <ol className="flex items-center gap-1 sm:gap-2">
                {[
                  { key: 'setup', label: 'Set up' },
                  { key: 'preview', label: 'Create' },
                  { key: 'edit', label: 'Edit' },
                  { key: 'export', label: 'Download' },
                ].map((step, index, steps) => {
                  const isActive = step.key === currentStep;
                  const isComplete = steps.findIndex(({ key }) => key === currentStep) > index;
                  return (
                    <li
                      key={step.key}
                      aria-current={isActive ? 'step' : undefined}
                      className={`flex-1 sm:flex-none text-center px-1.5 sm:px-3 py-2 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap ${
                        isActive ? 'bg-primary text-primary-foreground' :
                        isComplete ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <span className="sr-only">Step </span>{index + 1}<span aria-hidden="true">. </span>
                      <span className="sr-only">: </span>{step.label}
                      {isComplete && <span className="sr-only">, completed</span>}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </div>
      </header>

      {user && (
        <MyBooks key={user.id} open={myBooksOpen} userId={user.id} onOpenChange={setMyBooksOpen} onOpenBook={openSavedBook}
          onReturnFocus={() => shelfTrigger.current?.focus()} />
      )}

      {/* Main Content */}
      <main className="py-6 sm:py-8">
        {currentStep === 'setup' && (
          <section aria-labelledby="make-hero-title" className="make-hero">
            <p className="make-kicker">The Children’s Library · Book studio</p>
            <h1 id="make-hero-title">Little books.<br />Big adventures.</h1>
            <p className="make-hero-description">Choose a world and its characters. Make a picture book to read together.</p>
            <figure className="make-hero-art">
              <img src={heroImage} width="1429" height="804" alt="Two little dragons meet above an open storybook" fetchPriority="high" />
            </figure>
            <a className="make-hero-cta" href="#make-setup-title">Make my book <ArrowDown aria-hidden="true" size={18} /></a>
            <p className="make-hero-price">
              <strong>First book free.</strong> Additional books £2.99, PDF included.
              {!PRINT_ORDERS_ENABLED && <span className="block">Printed orders aren’t available yet.</span>}
            </p>
          </section>
        )}
        {currentStep === 'setup' && savedBook && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-6">
            <Alert>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Your book{savedBook.config.children?.length ? ` for ${savedBook.config.children.join(' & ')}` : ''} was still being illustrated. Pick up where it left off?
                </span>
                <span className="flex gap-2">
                  <Button size="sm" disabled={discardingSavedBook} onClick={resumeSavedBook}>Resume</Button>
                  <Button size="sm" variant="outline" disabled={discardingSavedBook} onClick={discardSavedBook}>Cancel job</Button>
                  {discardError && <p role="status">{discardError}</p>}
                </span>
              </AlertDescription>
            </Alert>
          </div>
        )}
        {currentStep === 'setup' && (
          <SetupForm
            key={user?.id ?? 'guest'}
            config={config}
            onConfigChange={savedBook ? updateConfig : updateSetupChoices}
            onNext={handleNext}
            canProceed={canProceedToNext()}
            userId={user?.id ?? null}
            initialChapter={setupChapter ?? 0}
            editingChoice={editingChoice}
          />
        )}
        
        {currentStep === 'preview' && (
          <PreviewGenerate
            config={config}
            onConfigChange={updateConfig}
            onNext={handleNext}
            onBack={handleBack}
            onEditChapter={chapter => {
              setEditingChoice(true);
              setSetupChapter(chapter);
              setStep('setup');
            }}
            resume={resuming}
            onResumeHandled={() => setResuming(null)}
            onRestoreGuestPlan={restorePreviousPlan}
            onRequestAuth={mode => { homeMilestone('join'); onRequestAuth?.(mode); }}
          />
        )}
        
        {currentStep === 'edit' && (
          <PageEditor
            key={config.storyId}
            onIllustrationBusy={setEditorBusy}
            saveIllustrationCheckpoint={async book => {
              if (!user) throw new Error('Sign in to save your illustration job.');
              await queueBookSave(user.id, book);
            }}
            config={config}
            onConfigChange={updateConfig}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {currentStep === 'export' && (
          <ExportPanel
            config={config}
            onConfigChange={updates => {
              if (updates.exports?.webPdfUrl) homeMilestone('pdf');
              updateConfig(updates);
            }}
            onReset={() => {
              setSetupChapter(null);
              resetState();
            }}
            onBack={handleBack}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="make-footer border-t py-6 sm:py-8 mt-12 sm:mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center text-muted-foreground">
          <p className="text-sm sm:text-base">Little books. Made for reading together.</p>
        </div>
      </footer>
    </div>
  );
};
