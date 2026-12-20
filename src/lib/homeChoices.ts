import type { StoryConfig } from '../types';
import { themePresets } from './presets.ts';

// The fast path offers three illustrated starters and additional genres.
// A suggested setting is always visible and editable before planning.
export const settings = new Map([
  ['Adventure', 'Sunny meadow'], ['Bedtime', 'Cozy bedroom'], ['Friendship', 'Garden adventure'],
  ['Fantasy', 'Enchanted forest'], ['Learning', 'Library corner'], ['Problem solving', 'Treehouse hideout'],
]);
export const genres = Array.from(settings.keys());
export const characters = ['Clever rabbit', 'Dancing bear', 'Curious cat'];
export const themes = ['Nature earth', 'Calm pastels', 'Adventure bright', 'Magical wonder', 'Ocean breeze'];
export const choices = [genres, characters, themes];
export type Picks = [string, string, string];

// Never trust history.state or a restored tab to provide book IDs, custom
// content, payment flags or auth state. Only preset labels can cross over.
export function readPicks(value: unknown): Picks {
  const valid = (i: number) => Array.isArray(value) && choices[i].includes(value[i]) ? value[i] : '';
  return [valid(0), valid(1), valid(2)];
}

export function manualChoices(value: unknown): Partial<StoryConfig> {
  const [storyType, character, theme] = readPicks(value);
  const setting = settings.get(storyType);
  const preset = themePresets.find(t => t.name === theme);
  return {
    ...(setting ? { storyType, setting } : {}),
    ...(character ? { characters: [character] } : {}),
    ...(preset ? { themePreset: preset.name, palette: preset.palette } : {}),
  };
}

export function starterConfig(value: unknown): Partial<StoryConfig> | null {
  const config = manualChoices(value);
  return config.setting && config.characters?.length && config.themePreset ? config : null;
}
