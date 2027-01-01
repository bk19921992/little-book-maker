import type { BedtimeStory } from './bedtimeStories.ts';
import { SAMPLE_META, SITE, type GuidePageContent, type PageMeta } from './publicPages.ts';

const breadcrumb = (meta: PageMeta, name: string) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Make', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name, item: SITE + meta.path },
  ],
});

// Use the same public data for a fresh HTML response and for client navigation.
export function publicPageData(meta: PageMeta | GuidePageContent | BedtimeStory) {
  if ('faq' in meta) {
    const trail = breadcrumb(meta, meta.heading);
    if (!meta.faq.length) return [trail];
    return [trail, {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: meta.faq.map(f => ({
        '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    }];
  }
  if ('choices' in meta) {
    return [breadcrumb(meta, meta.name), {
      '@context': 'https://schema.org', '@type': 'ShortStory',
      name: meta.name, url: SITE + meta.path, inLanguage: 'en-GB', image: SITE + meta.art,
    }];
  }
  return meta.path === SAMPLE_META.path ? [breadcrumb(meta, 'Sample story')] : [];
}
