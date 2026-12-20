import type { StoryConfig } from '../types';
import { characterPresets, settingPresets, storyTypePresets, themePresets } from './presets.ts';

const STORAGE_KEY = 'sprout-make-setup';
const VERSION = 1;

function choice<T extends string>(value: unknown, options: readonly T[]): T | undefined {
  return options.find(option => option === value);
}

function integer(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : undefined;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

// Only preset choices and bounded settings are recoverable. Free text can
// contain identifying details. Derive the palette from the selected preset.
export function setupChoices(value: unknown): Partial<StoryConfig> {
  const input = record(value);
  const theme = themePresets.find(preset => preset.name === input.themePreset);
  const characters = Array.isArray(input.characters) ? input.characters : [];
  const bookType = choice(input.bookType, ['picture', 'chaptered']);
  const chapterCount = integer(input.chapterCount, 2, 6);

  return {
    storyType: choice(input.storyType, storyTypePresets.map(preset => preset.name)) ?? '',
    setting: choice(input.setting, settingPresets.map(preset => preset.name)) ?? '',
    themePreset: theme?.name ?? null,
    palette: theme?.palette ?? [],
    characters: characterPresets.filter(preset => characters.includes(preset.name))
      .sort((a, b) => characters.indexOf(a.name) - characters.indexOf(b.name))
      .map(preset => preset.name),
    readingLevel: choice<StoryConfig['readingLevel']>(input.readingLevel, ['Read-aloud 0–2', 'Toddler 2–3', 'Early 4–5', 'Primary 6–8']) ?? 'Early 4–5',
    narrationStyle: choice<StoryConfig['narrationStyle']>(input.narrationStyle, ['Simple prose', 'Rhyming couplets', 'Third-person', 'First-person']) ?? 'Simple prose',
    educationalFocus: choice<StoryConfig['educationalFocus']>(input.educationalFocus, ['none', 'counting', 'letters', 'kindness', 'sharing', 'resilience', 'bedtime wind-down', 'healthy habits']) ?? 'none',
    imageStyle: choice<Extract<StoryConfig['imageStyle'], string>>(input.imageStyle, ['Picture-book', 'Watercolour', 'Crayon', 'Paper cut-out', 'Cartoon line art']) ?? 'Picture-book',
    bookType: bookType ?? 'picture',
    chapterCount: chapterCount ?? 3,
    lengthPages: bookType === 'chaptered' ? (chapterCount ?? 3) * 4 : integer(input.lengthPages, 6, 20) ?? 10,
    formatMode: choice(input.formatMode, ['auto', 'manual']) ?? 'auto',
    pageSize: choice(input.pageSize, ['A5 portrait', 'A4 portrait', '210×210 mm square', 'A4 landscape']) ?? 'A5 portrait',
    pageLayout: choice(input.pageLayout, ['split', 'overlay']) ?? 'split',
  };
}

export function clearSetupRecovery() {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
}

export function loadSetupRecovery(owner: string | null, entry?: string) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = record(JSON.parse(raw));
    if (saved.version === VERSION && saved.owner === owner && saved.choices) {
      return {
        choices: setupChoices(saved.choices),
        editingPlanAt: typeof saved.editingPlanAt === 'number' ? saved.editingPlanAt : undefined,
        // Only the same browser-history entry may reopen a guest review.
        resumeReview: owner === null && !!entry && entry !== 'default' && entry === saved.reviewEntry,
      };
    }
  } catch { /* malformed data or storage unavailable */ }
  clearSetupRecovery();
  return null;
}

export function saveSetupRecovery(
  owner: string | null, config: StoryConfig, initialConfig: StoryConfig, reviewEntry?: string, editingPlanAt?: number,
) {
  const choices = setupChoices(config);
  if (JSON.stringify(choices) === JSON.stringify(setupChoices(initialConfig))) {
    clearSetupRecovery();
    return;
  }
  try {
    // Never silently approve a lossy restore. A name, custom character, photo
    // or other private input means we return to setup with presets only.
    // Only the original, still parked guest plan can supply its book ID.
    // Never write that ID or the old plan into setup storage.
    const restored = { ...initialConfig, ...choices, storyId: editingPlanAt ? config.storyId : undefined };
    const complete = owner === null && reviewEntry && reviewEntry !== 'default' &&
      JSON.stringify(config) === JSON.stringify(restored);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: VERSION, owner, choices, editingPlanAt, reviewEntry: complete ? reviewEntry : undefined,
    }));
  } catch { /* storage unavailable */ }
}
