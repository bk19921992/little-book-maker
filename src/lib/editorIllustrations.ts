import type { StoryConfig } from '../types';
import type { ImageJobItem } from './imageJob';

// Postgres stores book config as JSONB and may reorder object keys.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, child]) => [key, canonical(child)]));
  }
  return value;
}

// Never use a queued result on edited wording, a changed scene plan, or a
// different book. Local image bytes aren't part of the input fingerprint.
export async function illustrationInputsFingerprint(book: StoryConfig): Promise<string> {
  const input = JSON.stringify(canonical([
    book.storyId, book.pageSize, book.pageLayout, book.title, book.outline,
    book.children, book.setting, book.characters, book.palette, book.imageStyle,
    book.storyType, book.educationalFocus, book.personal, book.pages?.map(p => [p.page, p.text, p.imageLocked]),
  ]));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
}

export function missingIllustrationPages(book: StoryConfig): number[] {
  return (book.pages || []).filter(p => !p.imageLocked && !p.imageUrl).map(p => p.page);
}

export function editorIllustrationFailures(items: ImageJobItem[]): string[] {
  return items.filter(item => item.status === 'failed').map(item => {
    const label = item.page === null ? 'Cover' : `Page ${item.page}`;
    const issues = item.review?.pass === false ? item.review.issues.filter(Boolean).slice(0, 3).map(issue => issue.slice(0, 220)) : [];
    // Transport failures may include upstream errors or diagnostic details.
    // Don't display arbitrary provider error bodies to the user.
    return issues.length
      ? `${label}: the picture did not pass review. ${issues.join('; ')}`
      : `${label}: the picture could not be completed after ${item.attempts} attempts.`;
  });
}
