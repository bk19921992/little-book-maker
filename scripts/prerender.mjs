// Runs after `vite build`. Gives the sample and guide pages their own HTML, so search engines
// and link previews see the right title, address and words without running the app. React
// replaces the #root content when it loads. The home page body is left alone: it is under
// trial (docs/HOME_EXPERIMENT.md) and draws one of four designs in the browser.
import { BEDTIME_STORIES, MOON_STORY, READING_SHEET, STORY_PACK } from '../src/lib/bedtimeStories.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDE_PAGES, GUIDE_PRICE, GUIDE_PRINT, SAMPLE_GIFTS, SAMPLE_META, SITE, samplePages } from '../src/lib/publicPages.ts';

const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function renderPage(template, meta, body, data) {
  const url = SITE + meta.path;
  const swaps = [
    [/<title>[\s\S]*?<\/title>/, `<title>${escape(meta.title)}</title>`],
    [/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escape(meta.description)}" />`],
    [/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`],
    [/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escape(meta.title)}" />`],
    [/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escape(meta.description)}" />`],
    [/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`],
    [/<\/head>/, `${data.map((item) => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>\n  `).join('')}</head>`],
    [/<div id="root"><\/div>/, `<div id="root"><div class="sprout-landing"><main class="sprout-wrap">${body}</main></div></div>`],
  ];
  if (meta.shareImage) {
    swaps.push(
      [/https:\/\/make\.thechildrenslibrary\.uk\/og-image\.jpg/g, SITE + meta.shareImage.path],
      [/<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${escape(meta.shareImage.alt)}" />`],
    );
  }
  return swaps.reduce((html, [pattern, value]) => {
    if (!pattern.test(html)) throw new Error(`prerender: index.html is missing ${pattern}`);
    return html.replace(pattern, () => value);
  }, template);
}

const breadcrumb = (meta, name) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Make', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name, item: SITE + meta.path },
  ],
});

const bedtimeLink = `<p><a href="${MOON_STORY.path}">Read a free bedtime story with two endings</a></p>`;

export function bedtimeBody(story) {
  const mainStory = story === MOON_STORY;
  const next = BEDTIME_STORIES.filter(item => item !== story).map(item => {
    const prefix = mainStory ? `${item.preference} · ` : item === MOON_STORY ? 'Read ' : '';
    return `<li><a class="inline-flex min-h-11 underline" href="${item.path}">${escape(prefix + item.name)}</a></li>`;
  }).join('');
  return `<h1>${escape(story.name)}</h1>` +
    `<p class="flex flex-wrap gap-4"><a class="inline-flex min-h-11 items-center font-bold underline" href="#story">Read together</a><a class="inline-flex min-h-11 items-center underline" href="#all-four-stories">All four stories</a><a class="inline-flex min-h-11 items-center underline" href="#offline">Read offline</a></p>` +
    `<img class="max-w-full h-auto" src="${story.art}" alt="${escape(story.alt)}" width="480" />` +
    `<p id="story" tabindex="-1">${escape(story.text[0])}</p>` +
    story.text.slice(1).map(line => `<p>${escape(line)}</p>`).join('') +
    `<h2>${escape(story.question)}</h2>` +
    story.choices.map(([label, ending]) => `<details><summary>${escape(label)}</summary><p>${escape(ending)}</p></details>`).join('') +
    `<p><a href="/app">Start a picture book</a></p><p>${escape(GUIDE_PRICE)}</p>` +
    `<p><a class="inline-flex min-h-11 items-center underline" href="${SAMPLE_META.path}">Read the sample book, Fern and the Moon Lantern</a></p>` +
    `<section aria-labelledby="all-four-stories"><h2 id="all-four-stories" tabindex="-1">All four stories</h2>` +
    (mainStory ? '<p>For grown-ups · Optional feedback. We use page visit totals to help decide what to write next.</p>' : '') +
    `<ul>${next}<li aria-current="page">Reading now · ${escape(story.name)}</li></ul>` +
    '</section>' +
    `<h2 id="offline" tabindex="-1">${escape(STORY_PACK.heading)}</h2><p>${escape(STORY_PACK.intro)}</p>` +
    `<p><a href="${STORY_PACK.path}" download>${escape(STORY_PACK.label)}</a></p>` +
    `<p>${escape(READING_SHEET.intro)}</p><a href="${READING_SHEET.path}" download>${escape(READING_SHEET.label)}</a>`;
}

export function guideBody(guide) {
  return `<h1>${escape(guide.heading)}</h1><p>${escape(guide.intro)}</p>` +
    `<p><a href="/app">${escape(guide.cta.label)}</a> <a href="/sample">See a sample story</a></p>` +
    `<p>${escape(GUIDE_PRICE)}</p>` +
    guide.steps.map((s) => `<h2>${escape(s.title)}</h2><p>${escape(s.text)}</p>`).join('') +
    `<p>${escape(GUIDE_PRINT)}</p>` + bedtimeLink +
    guide.faq.map((f) => `<h2>${escape(f.question)}</h2><p>${escape(f.answer)}</p>`).join('') +
    `<h2>${escape(guide.library.heading.join(' '))}</h2><ul>${guide.library.links.map(([label, url]) => `<li><a href="${escape(url)}">${escape(label)}</a></li>`).join('')}</ul>`;
}

export function guideData(guide) {
  const data = [breadcrumb(guide, guide.heading)];
  if (guide.faq.length) data.push({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: guide.faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  });
  return data;
}

export function sampleBody() {
  const gifts = SAMPLE_GIFTS.ideas.map(({ guide, label, prompt }) =>
    `<li><div class="flex items-center gap-4"><img class="rounded-lg" src="${guide.art}" width="72" height="54" loading="lazy" alt="" />` +
    `<a class="inline-flex min-h-11 items-center underline underline-offset-4 font-bold" href="${guide.path}">${escape(label)}</a></div>` +
    `<p>${escape(prompt)}</p></li>`
  ).join('');
  return `<p>Sample story</p><h1>Fern and the Moon Lantern</h1>` +
    samplePages.map(p => `<p>${escape(p.text)}</p>`).join('') +
    `<nav class="mt-4" aria-labelledby="sample-gifts-title"><h2 id="sample-gifts-title">${escape(SAMPLE_GIFTS.heading)}</h2>` +
    `<ul class="grid gap-6 mt-4">${gifts}</ul></nav>` +
    `<p class="mt-4"><a href="/app">Create your first book</a></p>` + bedtimeLink;
}

export function sitemap() {
  const paths = ['/', SAMPLE_META.path, ...[...GUIDE_PAGES, ...BEDTIME_STORIES].map(page => page.path)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>\n`).join('')}</urlset>\n`;
}

async function main(dist) {
  const template = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
  // A folder with its own index.html is served before the app rewrite in vercel.json.
  const write = async (route, html) => {
    const file = path.join(dist, route, 'index.html');
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, html);
  };
  await write(SAMPLE_META.path, renderPage(template, SAMPLE_META, sampleBody(), [breadcrumb(SAMPLE_META, 'Sample story')]));
  for (const guide of GUIDE_PAGES) await write(guide.path, renderPage(template, guide, guideBody(guide), guideData(guide)));
  for (const story of BEDTIME_STORIES) {
    const data = [breadcrumb(story, story.name), {
      '@context': 'https://schema.org', '@type': 'ShortStory',
      name: story.name, url: SITE + story.path, inLanguage: 'en-GB', image: SITE + story.art,
    }];
    await write(story.path, renderPage(template, story, bedtimeBody(story), data));
  }
  await fs.writeFile(path.join(dist, 'sitemap.xml'), sitemap());
  console.log(`prerender: wrote ${GUIDE_PAGES.length + BEDTIME_STORIES.length + 1} pages and sitemap.xml`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(path.resolve(process.argv[2] ?? 'dist'));
