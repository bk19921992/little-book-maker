import { useState, useCallback, useLayoutEffect, useMemo } from 'react';
import { AppState, StoryConfig, AppStep, ValidationError } from './types';
import { validateStoryConfig } from './lib/validation';
import { sceneLedgerIssues } from '../supabase/functions/_shared/sceneLedger';
import { clearSetupRecovery, loadSetupRecovery, saveSetupRecovery } from './lib/setupRecovery';

// Initial state for the app
const createInitialConfig = (): StoryConfig => ({
  children: [],
  storyType: '',
  themePreset: null,
  themeCustom: null,
  palette: [],
  characters: [],
  setting: '',
  educationalFocus: 'none',
  readingLevel: 'Early 4–5',
  lengthPages: 10,
  narrationStyle: 'Simple prose',
  personal: {},
  // Every story is child-safe by design (the setup screen says so); since
  // 76d4210 there is no waiver checkbox, so this can no longer start false or
  // "Create My Story" stays disabled for everyone.
  contentSafety: true,
  bookType: 'picture',
  chapterCount: 3,
  imageStyle: 'Picture-book',
  formatMode: 'auto',
  pageSize: 'A5 portrait',
  pageLayout: 'split',
  formatReason: null,
  imageSeed: null,
});

// Deferred sign-up: a guest's planned story is parked in localStorage before
// the account wall, so it survives the email-confirmation round trip. It is
// loaded once, then cleared; drafts older than a day are abandoned.
const GUEST_DRAFT_KEY = 'sprout-guest-draft';

const loadGuestDraft = (): { config: StoryConfig; savedAt: number } | null => {
  try {
    const raw = localStorage.getItem(GUEST_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft?.config?.scenePlanDraft || !Number.isFinite(draft.savedAt) ||
        Date.now() < draft.savedAt || Date.now() - draft.savedAt > 24 * 60 * 60 * 1000) return null;
    return { config: draft.config, savedAt: draft.savedAt };
  } catch {
    return null;
  }
};

export const saveGuestDraft = (config: StoryConfig) => {
  try {
    // Reopening the account prompt on an unchanged plan doesn't extend
    // the draft's lifetime. Replace older choices only for a changed plan.
    const parked = loadGuestDraft();
    if (parked && JSON.stringify(parked.config) === JSON.stringify(config)) return;
    localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), config }));
  } catch { /* storage full or unavailable: the in-memory draft still works */ }
};

const createSetupState = (choices?: Partial<StoryConfig>): AppState => ({
  currentStep: 'setup',
  config: { ...createInitialConfig(), ...choices },
  isGenerating: false,
  errors: [],
});

export const useAppState = (owner: string | null, starter?: Partial<StoryConfig> | null, manual?: Partial<StoryConfig>, reviewEntry?: string) => {
  const [previousOwner, setPreviousOwner] = useState(owner);
  const [state, setState] = useState<AppState & { previousPlan?: StoryConfig }>(() => {
    const draft = loadGuestDraft();
    const recovery = loadSetupRecovery(owner, reviewEntry);
    if (draft) {
      // Reloading an in-progress edit must not silently replace the new
      // presets with the earlier outline. Leave the original available for
      // Restore until a new plan succeeds. Only the same tab has this marker.
      if (!owner && !starter && !manual && reviewEntry && draft.config.storyId &&
          recovery?.editingPlanAt === draft.savedAt) {
        const edited = createSetupState({ ...recovery.choices, storyId: draft.config.storyId });
        return {
          ...edited, previousPlan: draft.config,
          currentStep: recovery.resumeReview && !validateStoryConfig(edited.config).length ? 'preview' : 'setup',
        };
      }
      try { localStorage.removeItem(GUEST_DRAFT_KEY); } catch { /* ignore */ }
      return { currentStep: 'preview', config: draft.config, isGenerating: false, errors: [] };
    }
    // A parked plan above always wins over an incoming shortcut.
    if (starter) {
      const quick = createSetupState(starter);
      if (validateStoryConfig(quick.config).length === 0) return { ...quick, currentStep: 'preview' };
    }
    const restored = createSetupState({ ...recovery?.choices, ...manual });
    if (recovery?.resumeReview && !manual && !validateStoryConfig(restored.config).length) {
      return { ...restored, currentStep: 'preview' };
    }
    return restored;
  });

  if (previousOwner !== owner) {
    setPreviousOwner(owner);
    // The guest's completed plan is part of the existing sign-up flow.
    if (previousOwner !== null || !state.config.scenePlanDraft) {
      setState(createSetupState());
    }
  }

  const { config, currentStep, previousPlan } = state;
  const editingPlanAt = useMemo(() => {
    if (owner || !previousPlan?.storyId) return undefined;
    const parked = loadGuestDraft();
    return parked && JSON.stringify(parked.config) === JSON.stringify(previousPlan) ? parked.savedAt : undefined;
  }, [owner, previousPlan]);
  useLayoutEffect(() => {
    if ((currentStep === 'setup' || currentStep === 'preview') &&
        !config.scenePlanDraft && !config.outline && !config.pages?.length) {
      saveSetupRecovery(owner, config, createInitialConfig(), currentStep === 'preview' ? reviewEntry : undefined, editingPlanAt);
    } else {
      clearSetupRecovery();
    }
  }, [owner, config, currentStep, reviewEntry, editingPlanAt]);

  const updateConfig = useCallback((updates: Partial<StoryConfig>) => {
    setState(prev => ({
      ...prev,
      previousPlan: prev.previousPlan && updates.scenePlanDraft &&
        !updates.scenePlanDraft.issues?.length &&
        !sceneLedgerIssues(updates.scenePlanDraft.outline.sceneLedger, prev.config.lengthPages).length
        ? undefined : prev.previousPlan,
      config: { ...prev.config, ...updates },
      errors: [], // Clear errors when config changes
    }));
  }, []);

  // A plan belongs to the exact choices that produced it. Detach it on an
  // actual guest edit, never on Back alone. No planner or payment calls here.
  const updateSetupChoices = (updates: Partial<StoryConfig>) => {
    if (!owner && config.scenePlanDraft && !config.outline && !config.pages?.length) {
      const keys = Object.keys(updates) as (keyof StoryConfig)[];
      if (keys.some(key => JSON.stringify(config[key]) !== JSON.stringify(updates[key]))) {
        setState(prev => ({
          ...prev, previousPlan: prev.previousPlan ?? prev.config,
          config: { ...prev.config, ...updates, scenePlanDraft: undefined }, errors: [],
        }));
        return;
      }
    }
    updateConfig(updates);
  };

  const restorePreviousPlan = previousPlan && !owner ? () => {
    saveGuestDraft(previousPlan);
    setState(prev => ({ ...prev, config: previousPlan, previousPlan: undefined, errors: [] }));
  } : undefined;

  const setStep = useCallback((step: AppStep) => {
    setState(prev => ({ ...prev, currentStep: step }));
  }, []);

  const setGenerating = useCallback((isGenerating: boolean) => {
    setState(prev => ({ ...prev, isGenerating }));
  }, []);

  const setErrors = useCallback((errors: string[]) => {
    setState(prev => ({ ...prev, errors }));
  }, []);

  const addError = useCallback((error: string) => {
    setState(prev => ({ ...prev, errors: [...prev.errors, error] }));
  }, []);

  const clearErrors = useCallback(() => {
    setState(prev => ({ ...prev, errors: [] }));
  }, []);

  const resetState = useCallback(() => {
    try { localStorage.removeItem(GUEST_DRAFT_KEY); } catch { /* ignore */ }
    clearSetupRecovery();
    setState(createSetupState());
  }, []);

  // Validation helpers
  const validateConfig = useCallback((): ValidationError[] => {
    return validateStoryConfig(state.config);
  }, [state.config]);

  const canProceedToNext = useCallback(() => {
    return validateConfig().length === 0;
  }, [validateConfig]);

  return {
    state,
    updateConfig,
    updateSetupChoices,
    restorePreviousPlan,
    setStep,
    setGenerating,
    setErrors,
    addError,
    clearErrors,
    validateConfig,
    canProceedToNext,
    resetState,
  };
};
