import { validateStoryConfig } from '../../supabase/functions/_shared/validation.ts';
import type { StoryConfig } from '../types';

// Guest planning can surface provider diagnostics as well as guidance written
// for a parent. Keep known validation and safety messages, never the raw error.
export function guestPlanError(error: unknown, config: StoryConfig): string {
  const message = error instanceof Error ? error.message.replace(/^\[story-plan\]\s*/, '') : '';
  if (message && message === validateStoryConfig({ ...config })) return message;
  switch (message) {
    case "Some of the story details aren't suitable for a children's book. Please adjust them and try again.":
    case 'Could not check story details right now. Please try again.':
    case 'Story previews are unavailable right now. Please try again in a little while.':
    case 'You have made a few story plans already today. Create a free account to keep going.':
      return message;
    default:
      return 'We couldn’t show your plan. Your choices are still here. Please try again later.';
  }
}
