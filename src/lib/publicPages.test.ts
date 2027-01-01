import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PUBLIC_PATHS, ALLOWED_CUSTOM_EVENTS } from './analyticsPrivacy.ts';
import { GUIDE_PAGES, GUIDE_PRICE, GUIDE_PRINT, HOME_META, SAMPLE_META, SITE, samplePages } from './publicPages.ts';
import { BEDTIME_STORIES, MOON_STORY, NEXT_READS, READING_SHEET, STORY_PACK } from './bedtimeStories.ts';
import { bedtimeBody, guideBody, renderPage, sampleBody, sitemap } from '../../scripts/prerender.mjs';

const template = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const pages = [HOME_META, SAMPLE_META, ...GUIDE_PAGES, ...BEDTIME_STORIES];

test('index.html carries the home page details and one canonical link', () => {
  assert.ok(template.includes(`<title>${HOME_META.title}</title>`));
  assert.ok(template.includes(`content="${HOME_META.description}"`));
  assert.equal(template.match(/rel="canonical"/g)?.length, 1);
  assert.ok(template.includes(`<link rel="canonical" href="${SITE}/" />`));
});

test('public pages have unique details, are routed and are allowed through the analytics gate', () => {
  const app = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  for (const key of ['path', 'title', 'description'] as const) assert.equal(new Set(pages.map(p => p[key])).size, pages.length, key);
  assert.deepEqual(pages.map(p => p.path).sort(), [...PUBLIC_PATHS].sort());
  assert.deepEqual(GUIDE_PAGES.map(g => g.cta.event).sort(), [...ALLOWED_CUSTOM_EVENTS].sort());
  assert.match(app, /GUIDE_PAGES\.map/);
});

test('each static page keeps the app scripts and shows its own words', () => {
  for (const guide of GUIDE_PAGES) {
    const html = renderPage(template, guide, guideBody(guide));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${guide.path}" />`));
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.ok(html.includes('src="/src/main.tsx"'));
    assert.ok(html.includes(`<h1>${guide.heading}</h1>`));
    assert.ok(html.includes(`<a href="/app">${guide.cta.label}</a>`));
    assert.ok(html.includes(GUIDE_PRICE));
    assert.ok(html.includes(GUIDE_PRINT));
    assert.ok(fs.existsSync(new URL(`../../public${guide.art}`, import.meta.url)));
    for (const f of guide.faq) assert.ok(html.includes(f.question));
  }
  const sample = renderPage(template, SAMPLE_META, sampleBody(), []);
  assert.equal(samplePages.length, 6);
  assert.ok(sample.includes('Fern the fox found a silver lantern'));
  assert.match(sample, /ready to help the next traveller\.[\s\S]*Make it a gift/);
  for (const [occasion, clue] of [['birthday', 'trail of icing'], ['Christmas', 'North Pole']]) {
    const href = `href="/guides/personalised-${occasion.toLowerCase()}-book"`;
    assert.equal(sample.split(href).length - 1, 1);
    assert.ok(sample.includes(`${href}>Plan a personalised ${occasion} book</a>`));
    assert.ok(sample.includes(clue));
  }
  assert.equal(sample.match(/href="\/bedtime-stories"/g)?.length, 1);
});

test('text cannot break out of the page or its structured data', () => {
  const html = renderPage(template, { ...SAMPLE_META, title: '<b>"x"' }, '', [{ name: '</script><script>alert(1)' }]);
  assert.ok(html.includes('<title>&lt;b&gt;&quot;x&quot;</title>'));
  assert.ok(!html.includes('</script><script>alert(1)'));
});

test('sitemap lists every public page once', () => {
  assert.equal(sitemap().match(/<loc>/g)?.length, pages.length);
});

test('the public stories are readable and linked before JavaScript runs', () => {
  for (const story of BEDTIME_STORIES) {
    const html = renderPage(template, story, bedtimeBody(story), []);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${story.path}"`));
    assert.ok(html.includes(story.name));
    assert.ok(html.includes(story.question));
    assert.equal(html.match(/<details>/g)?.length, 2);
    for (const [label, ending] of story.choices) {
      assert.ok(html.includes(label) && html.includes(ending));
    }
    assert.ok(fs.existsSync(new URL(`../../public${story.art}`, import.meta.url)));
    assert.ok(sitemap().includes(`<loc>${SITE}${story.path}</loc>`));
  }
  const opening = renderPage(template, MOON_STORY, bedtimeBody(MOON_STORY), []);
  assert.equal(opening.match(/bedtime-share.jpg/g)?.length, 2);
  assert.ok(opening.includes(READING_SHEET.intro));
  assert.ok(opening.includes(`name="description" content="${MOON_STORY.description}"`));
  assert.ok(opening.includes(`property="og:description" content="${MOON_STORY.description}"`));
  assert.ok(opening.includes(`href="${READING_SHEET.path}" download`));
  assert.ok(fs.existsSync(new URL(`../../public${READING_SHEET.path}`, import.meta.url)));
  for (const next of NEXT_READS) assert.ok(opening.includes(`href="${next.path}"`));
  for (const html of [sampleBody(), ...GUIDE_PAGES.map(guideBody)]) assert.ok(html.includes(`href="${MOON_STORY.path}"`));
});

test('each story links to the sample outside the four reading choices without JavaScript', () => {
  for (const story of BEDTIME_STORIES) {
    const html = bedtimeBody(story);
    const link = `href="${SAMPLE_META.path}"`;
    assert.equal(html.split(link).length, 2);
    assert.ok(html.includes(`${link}>Read the sample book, Fern and the Moon Lantern</a>`));
    assert.ok(html.indexOf(link) < html.indexOf('<section aria-labelledby="all-four-stories">'));
  }
});

test('all stories link to the complete book and the separate one-page sheet without scripting', () => {
  assert.notEqual(STORY_PACK.path, READING_SHEET.path);
  for (const download of [STORY_PACK, READING_SHEET]) {
    const pdf = fs.readFileSync(new URL(`../../public${download.path}`, import.meta.url));
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    for (const story of BEDTIME_STORIES) {
      const html = bedtimeBody(story);
      assert.ok(html.includes('href="#offline"') && html.includes('id="offline"'));
      assert.equal(html.split(`href="${download.path}" download`).length, 2);
      assert.ok(html.includes(download.label));
    }
  }
});

test('each free story has its own share image in both social tags', () => {
  const images = new Set<string>();
  for (const story of BEDTIME_STORIES) {
    const { shareImage } = story;
    assert.ok(shareImage?.alt.includes(story.name));
    assert.ok(fs.existsSync(new URL(`../../public${shareImage.path}`, import.meta.url)));
    const html = renderPage(template, story, bedtimeBody(story), []);
    assert.ok(html.includes(`property="og:image" content="${SITE}${shareImage.path}"`));
    assert.ok(html.includes(`name="twitter:image" content="${SITE}${shareImage.path}"`));
    assert.ok(html.includes(`property="og:image:alt" content="${shareImage.alt}"`));
    images.add(shareImage.path);
  }
  assert.equal(images.size, BEDTIME_STORIES.length);
});

test('each public page owns only its own structured data in the initial HTML', () => {
  for (const meta of pages) {
    const html = renderPage(template, meta, '');
    const entries = [...html.matchAll(/<script type="application\/ld\+json" data-make-page>(.*?)<\/script>/g)]
      .map(match => JSON.parse(match[1]));
    const story = BEDTIME_STORIES.find(s => s.path === meta.path);
    const guide = GUIDE_PAGES.find(g => g.path === meta.path);
    const types = meta === HOME_META ? [] : ['BreadcrumbList'];
    if (story) types.push('ShortStory');
    if (guide?.faq.length) types.push('FAQPage');
    assert.deepEqual(entries.map(e => e['@type']), types);
    if (entries.length) assert.equal(entries[0].itemListElement.at(-1).item, SITE + meta.path);
    if (story) assert.equal(entries[1].url, SITE + story.path);
    if (guide?.faq.length) assert.equal(entries[1].mainEntity.length, guide.faq.length);
  }
});
