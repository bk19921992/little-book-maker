// Private pilot for the newest OpenAI models. This is never selected by a
// client request, for anonymous plans, or for a different signed-in account.
export const NEXT_STORY_MODEL = 'gpt-6.3-astra';
export const NEXT_IMAGE_MODEL = 'gpt-image-2.6-sunburst';
export const DEFAULT_STORY_MODEL = 'gpt-4.1';
export const TRIAL_STORY_PAGES = 6;
export const TRIAL_IMAGE_CALLS = TRIAL_STORY_PAGES + 1; // six pages and one cover
export const TRIAL_ATTEMPTS_PER_IMAGE = 1;
const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useNextModels(getEnv: (key: string) => string | undefined, userId?: string | null): boolean {
  const allowed = getEnv('OPENAI_NEXT_MODELS_TEST_USER_ID')?.trim();
  return !!userId && !!allowed && USER_ID.test(allowed) && userId === allowed;
}

export function storyModelOptions(next: boolean): { model: string; reasoning_effort?: 'low' } {
  return next ? { model: NEXT_STORY_MODEL, reasoning_effort: 'low' } : { model: DEFAULT_STORY_MODEL };
}
