import type { SceneLedger } from '../../supabase/functions/_shared/sceneLedger.ts';
import type { StoryConfig, StoryPage } from '../types';

// Only the config fields generate-images reads. Sending the full config would
// also send every page's data-URL illustration, making a single-page request
// several megabytes.
export type ImageConfig = Pick<StoryConfig, 'children' | 'characters' | 'setting' | 'palette' | 'imageStyle' | 'storyType' | 'educationalFocus'> & {
  personal: Pick<StoryConfig['personal'], 'favouriteColour' | 'pets' | 'favouriteToy' | 'town'>;
};

export const imageConfig = (config: StoryConfig): ImageConfig => ({
  children: config.children,
  characters: config.characters,
  setting: config.setting,
  palette: config.palette,
  imageStyle: config.imageStyle,
  storyType: config.storyType,
  educationalFocus: config.educationalFocus,
  personal: {
    favouriteColour: config.personal?.favouriteColour,
    pets: config.personal?.pets,
    favouriteToy: config.personal?.favouriteToy,
    town: config.personal?.town,
  },
});

// A single-page redraw should not import absent characters or the wrong
// outfit. Prefer the largest matching subset, then the earliest page.
export function pickReferenceImage(
  pages: StoryPage[], pageNumber: number, ledger?: SceneLedger,
): string | undefined {
  const target = ledger?.scenes?.find(scene => scene.page === pageNumber);
  const candidates = pages.filter(p => p.page !== pageNumber && !p.imageLocked &&
    p.imageReview === 'passed' && p.imageUrl?.startsWith('data:image/'));
  let best: StoryPage | undefined;
  let bestCount = -1;
  for (const page of candidates) {
    const scene = ledger?.scenes?.find(s => s.page === page.page);
    if (target) {
      if (!scene?.characters?.length || !scene.characters.every(id =>
        target.characters?.includes(id) && scene.outfits?.[id] &&
        scene.outfits[id] === target.outfits?.[id])) continue;
    }
    const count = target ? scene!.characters.length : 0;
    if (count > bestCount || (count === bestCount && best && page.page < best.page)) {
      best = page;
      bestCount = count;
    }
  }
  return best?.imageUrl;
}
