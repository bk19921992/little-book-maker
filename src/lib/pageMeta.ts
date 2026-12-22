import { DEFAULT_SHARE_IMAGE, HOME_META, SITE, type PageMeta } from './publicPages.ts';

function set(meta: PageMeta) {
  const url = SITE + meta.path;
  const image = meta.shareImage ?? DEFAULT_SHARE_IMAGE;
  document.title = meta.title;
  document.querySelector('meta[property="og:image"]')?.setAttribute('content', SITE + image.path);
  document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', SITE + image.path);
  document.querySelector('meta[property="og:image:alt"]')?.setAttribute('content', image.alt);
  document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', meta.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', meta.description);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
}

// Use as an effect. Leaving the page puts the home page details back, so a visitor who
// moves from a guide to the home page or the app doesn't keep the guide's title.
export function applyPageMeta(meta: PageMeta) {
  set(meta);
  return () => set(HOME_META);
}
