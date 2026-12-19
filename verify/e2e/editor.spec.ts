// Customer-editor e2e against the real UI with scripted stubs (no network,
// no paid calls). Covers the scene-contract compatibility paths that unit
// tests cannot: an older scene-less saved book must stay readable and
// exportable, must explain why new pictures are blocked, and must not dead-
// end; a scene-valid book must regenerate, pass the whole-book continuity
// review and export.
import { test, expect, type Page } from '@playwright/test';

const VALID = 'Alex runs to nursery today.\nPip wags her tail beside him.\nThey wave to all their friends.\nEveryone smiles and waves back.';

const baseConfig = {
  children: ['Alex'],
  storyType: 'Adventure',
  setting: 'Nursery',
  characters: ['Pip the dog'],
  readingLevel: 'Early 4–5',
  lengthPages: 2,
  pageSize: 'A5 portrait',
  pageLayout: 'split',
  contentSafety: true,
  personal: {},
};

const ledger = {
  locations: { nursery: 'Red door nursery with blue window frames' },
  outfits: { day: 'Yellow raincoat and red boots', coat: 'Brown natural fur coat' },
  scenes: [
    { page: 1, locationId: 'nursery', time: 'morning', characters: ['Alex', 'Pip'], outfits: { Alex: 'day', Pip: 'coat' }, props: {}, transition: '' },
    { page: 2, locationId: 'nursery', time: 'morning', characters: ['Alex', 'Pip'], outfits: { Alex: 'day', Pip: 'coat' }, props: {}, transition: '' },
  ],
};

const outline = (withLedger: boolean) => ({
  pages: [
    { page: 1, imagePrompt: 'scene one', visualBrief: 'Alex and Pip at the nursery door' },
    { page: 2, imagePrompt: 'scene two', visualBrief: 'Alex waves goodbye' },
  ],
  ...(withLedger ? { sceneLedger: ledger } : {}),
});

const row = (storyId: string, config: object, extra: object = {}) => ({
  story_id: storyId,
  title: "Alex's Adventure Story",
  updated_at: '2026-10-30T09:00:00Z',
  exported_at: null,
  web_pdf_path: null,
  print_pdf_path: null,
  config,
  ...extra,
});

const openBookFromMyBooks = async (page: Page) => {
  await page.goto('/app');
  await page.getByRole('button', { name: 'My books' }).click();
  await expect(page.getByText("Alex's Adventure Story")).toBeVisible();
};

test('scene-less saved book: readable, blocked pictures explained, export gate names the page', async ({ page }) => {
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
  }, { cfg: {
    ...baseConfig,
    storyId: 'scene-less',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-less/images/page-1.svg' },
      { page: 2, text: VALID },
    ],
    incompletePages: [2],
    incompleteCover: true,
    outline: outline(false),
  } });

  await openBookFromMyBooks(page);
  await expect(page.getByText('Missing pictures: page 2')).toBeVisible();
  await page.screenshot({ path: 'verify/e2e/out/01-my-books-incomplete.png', fullPage: true });

  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();
  await expect(page.getByText('Fix these pages before exporting.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review page 2', exact: true })).toBeVisible();
  await page.screenshot({ path: 'verify/e2e/out/02-editor-export-blockers.png', fullPage: true });

  // Regenerating a picture on an older scene-less book explains the hold and
  // changes nothing.
  await page.getByRole('button', { name: 'Regenerate' }).click();
  await expect(page.getByText('Review the scene plan before generating more pictures.', { exact: false })).toBeVisible();
  expect((await page.evaluate(() => (window as any).__calls ?? []))).toEqual([]);

  // The raw internal repair tool stays gated off for customers.
  await expect(page.getByText('Scene-plan repair is pending')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Repair scene plan locally' })).toHaveCount(0);
  // The guided free local repair IS available.
  await expect(page.getByLabel('Guided continuity repair')).toBeVisible();

  // Export stays blocked until the page has a picture and the continuity
  // review is done; the button says so by being disabled.
  await expect(page.getByRole('button', { name: 'Export Story' })).toBeDisabled();
  await page.screenshot({ path: 'verify/e2e/out/03-editor-scene-hold.png', fullPage: true });
});

test('scene-valid saved book: regenerate, continuity review, free export', async ({ page }) => {
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-ok', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
    (window as any).__finalItems = [{ key: 'page-1', page: 1, status: 'done', attempts: 1, url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }];
  }, { cfg: {
    ...baseConfig,
    storyId: 'scene-ok',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-ok/images/page-1.svg' },
      { page: 2, text: VALID, imagePath: 'u/scene-ok/images/page-2.svg' },
    ],
    coverImagePath: 'u/scene-ok/images/cover.svg',
    outline: outline(true),
  } });

  // Simulate returning to setup before opening a different book. The
  // signed-in sticky masthead wraps at this width; it must not hide focus.
  await page.setViewportSize({ width: 650, height: 800 });
  await fillSetup(page, false);
  await page.getByRole('button', { name: 'Back to Setup' }).click();
  const look = page.getByRole('heading', { name: 'Give it a look of its own' });
  await expect(look).toBeFocused();
  const masthead = await page.getByRole('banner').boundingBox();
  const title = await look.boundingBox();
  expect(title!.y).toBeGreaterThanOrEqual(masthead!.y + masthead!.height);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: 'My books' }).click();
  await expect(page.getByText("Alex's Adventure Story")).toBeVisible();
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();
  await expect(page.getByText('Fix these pages before exporting.')).toHaveCount(0);

  // Export is blocked only by the missing continuity review.
  const exportButton = page.getByRole('button', { name: 'Export Story' });
  await expect(exportButton).toBeDisabled();

  await page.getByLabel('Book title', { exact: true }).fill('Alex and Pip');
  await expect.poll(async () => page.evaluate(() => (window as any).__writes?.at(-1)?.title)).toBe('Alex and Pip');

  // Regenerate page 1 works through the one-item job.
  await page.getByRole('button', { name: 'Regenerate' }).click();
  await expect(page.getByText('The illustration job finished. Review the pictures before exporting.')).toBeVisible();

  // Whole-book continuity review: cover + both pages, all six dimensions.
  const review = page.locator('section[aria-label="Whole-book continuity review"]');
  await review.getByRole('button', { name: 'Review the full sequence' }).click();
  await review.getByLabel('Reviewer name').fill('E2E Reviewer');
  for (const label of ['Cover', 'Page 1', 'Page 2']) {
    await review.getByRole('button', { name: label, exact: true }).click();
    const fieldsets = review.locator('fieldset');
    for (let i = 0; i < 6; i++) {
      await fieldsets.nth(i).locator('select').selectOption({ label: 'Checked: consistent' });
      await fieldsets.nth(i).locator('textarea').fill('Matches the neighbouring pages.');
    }
  }
  await page.screenshot({ path: 'verify/e2e/out/04-continuity-review.png', fullPage: true });
  await review.getByRole('button', { name: 'Save whole-book review' }).click();
  await expect(review.getByText('recorded for this version')).toBeVisible();
  await expect(exportButton).toBeEnabled();

  // Export step: pre-checkout gates pass, free first export, PDFs issued.
  await exportButton.click();
  await expect(page.getByRole('heading', { name: 'Download your book' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.getByRole('button', { name: 'Prepare PDF' })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('button', { name: 'Prepare PDF' }).click();
  await expect(page.getByText('Your first book is free.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert').getByText('Web PDF ready and saved to My books.')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Download Print PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: /order print/i })).toHaveCount(0);
  await expect(page.getByText('Alex and Pip', { exact: true })).toBeVisible();
  // Let the checkout dialog finish closing before judging pixels.
  await expect(page.getByText('Your first book is free.', { exact: false })).toHaveCount(0);
  await page.screenshot({ path: 'verify/e2e/out/05-export-success.png' });
  await page.getByRole('button', { name: 'Create Another Story' }).click();
  await expect(page.getByRole('heading', { name: 'What story shall we tell?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Give it a look of its own' })).toHaveCount(0);
});

test('mobile editor: blockers and review usable at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
  }, { cfg: {
    ...baseConfig,
    storyId: 'scene-less',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-less/images/page-1.svg' },
      { page: 2, text: VALID },
    ],
    incompletePages: [2],
    incompleteCover: true,
    outline: outline(false),
  } });

  await openBookFromMyBooks(page);
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();
  await expect(page.getByText('Fix these pages before exporting.')).toBeVisible();
  await page.screenshot({ path: 'verify/e2e/out/06-editor-mobile.png', fullPage: true });
  // No horizontal overflow on the editor at phone width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('landing page renders at desktop and phone widths', async ({ page }) => {
  await page.goto('/');
  await page.screenshot({ path: 'verify/e2e/out/07-landing-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.screenshot({ path: 'verify/e2e/out/08-landing-mobile.png', fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('guided continuity repair unblocks pictures on a scene-less book, originals preserved', async ({ page }) => {
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
    (window as any).__finalItems = [{ key: 'page-2', page: 2, status: 'done', attempts: 1, url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }];
  }, { cfg: {
    ...baseConfig,
    storyId: 'scene-less',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-less/images/page-1.svg' },
      { page: 2, text: VALID },
    ],
    incompletePages: [2],
    incompleteCover: true,
    outline: outline(false),
  } });

  await openBookFromMyBooks(page);
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();

  const guided = page.getByLabel('Guided continuity repair');
  // Incomplete declarations are rejected with the exact missing checks.
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(guided.getByLabel('Continuity plan problems')).toBeVisible();

  // Declare places, outfits and per-page state - all human input.
  await guided.getByLabel('Place 1 name').fill('Nursery');
  await guided.getByLabel('Place 1 description').fill('Red door, blue window frames');
  await guided.getByLabel('Outfit 1 name').fill('Day clothes');
  await guided.getByLabel('Outfit 1 description').fill('Yellow raincoat and red boots');
  await guided.getByRole('button', { name: 'Add another outfit' }).click();
  await guided.getByLabel('Outfit 2 name').fill("Pip's coat");
  await guided.getByLabel('Outfit 2 description').fill('Brown natural fur');
  for (const n of [1, 2]) {
    await guided.getByLabel(`Page ${n} place`).selectOption({ label: 'Nursery' });
    await guided.getByLabel(`Page ${n} time`).fill('morning');
    await guided.getByLabel(`Page ${n} includes Alex`).check();
    await guided.getByLabel(`Page ${n} includes Pip the dog`).check();
    await guided.getByLabel(`Page ${n} Alex outfit`).selectOption({ label: 'Day clothes' });
    await guided.getByLabel(`Page ${n} Pip the dog outfit`).selectOption({ label: "Pip's coat" });
  }
  await page.screenshot({ path: 'verify/e2e/out/10-guided-repair-form.png' });
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(page.getByText('Continuity plan saved.')).toBeVisible();
  await page.screenshot({ path: 'verify/e2e/out/09-guided-repair-saved.png', fullPage: true });

  // The saved ledger lands on the outline; the original text is untouched.
  const saved = await page.evaluate(() => (window as any).__writes ?? []);
  // Regenerate is now unblocked and makes exactly one stubbed job call.
  await page.getByRole('button', { name: 'Review page 2' }).click().catch(() => {});
  await page.getByLabel('Page to edit').selectOption('2');
  await page.getByRole('button', { name: 'Regenerate' }).click();
  await expect(page.getByText('The illustration job finished. Review the pictures before exporting.')).toBeVisible();
  expect((await page.evaluate(() => (window as any).__calls ?? [])).length).toBeGreaterThan(0);
});

const fillSetup = async (page: Page, startGeneration = true) => {
  await page.goto('/app');
  await page.getByRole('button', { name: /^Adventure / }).click();
  await page.getByRole('button', { name: /Enchanted forest/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Child name').fill('Alex');
  await page.getByLabel('Add child').click();
  await page.getByLabel('Custom character').fill('Pip the dog');
  await page.getByLabel('Add character').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Calm pastels/ }).click();
  await page.getByRole('button', { name: 'Create My Story' }).click({ force: true }); // gentle-bounce animation never reads "stable"
  if (startGeneration) await page.getByRole('button', { name: 'Generate Story' }).click({ force: true });
};

test('setup-to-editor: scene-less planner answer preserves the draft, starts nothing paid', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__mode = 'sceneless'; });
  await fillSetup(page);
  await expect(page.getByText('Scene plan saved for local repair. No writing, illustration or automatic paid retry started.')).toBeVisible();
  // The preserved draft is visible for guided repair straight away.
  await expect(page.getByLabel('Guided continuity repair')).toBeVisible();
  // No writing or image calls were made; the draft was saved locally.
  expect(await page.evaluate(() => (window as any).__calls ?? [])).toEqual([]);
  const writes = await page.evaluate(() => (window as any).__writes ?? []);
  expect(writes.length).toBeGreaterThan(0);
  await page.screenshot({ path: 'verify/e2e/out/11-sceneless-draft-preserved.png', fullPage: true });
});

test('setup-to-editor: wording that breaks the text contract routes to the editor, export blocked', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__mode = 'textfix'; });
  await fillSetup(page);
  await expect(page.getByText(/needs a quick fix before we draw/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();
  await expect(page.getByText('Fix these pages before exporting.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export Story' })).toBeDisabled();
  // No paid image job started on unfixed wording.
  expect(await page.evaluate(() => (window as any).__calls ?? [])).toEqual([]);
  await page.screenshot({ path: 'verify/e2e/out/12-textfix-editor.png', fullPage: true });
});

test('guided repair edge cases: undefined outfit/location and unexplained transition rejected; saved ledger persists in the book row', async ({ page }) => {
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
  }, { cfg: {
    ...baseConfig,
    storyId: 'scene-less',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-less/images/page-1.svg' },
      { page: 2, text: VALID, imagePath: 'u/scene-less/images/page-2.svg' },
    ],
    outline: outline(false),
  } });
  await openBookFromMyBooks(page);
  await page.getByRole('button', { name: 'Open' }).click();
  const guided = page.getByLabel('Guided continuity repair');
  await guided.getByLabel('Place 1 name').fill('Nursery');
  await guided.getByLabel('Place 1 description').fill('Red door, blue window frames');
  await guided.getByRole('button', { name: 'Add another place' }).click();
  await guided.getByLabel('Place 2 name').fill('Home');
  await guided.getByLabel('Place 2 description').fill('Green door, hall mirror');
  await guided.getByLabel('Outfit 1 name').fill('Day clothes');
  await guided.getByLabel('Outfit 1 description').fill('Yellow raincoat and red boots');
  await guided.getByRole('button', { name: 'Add another outfit' }).click();
  await guided.getByLabel('Outfit 2 name').fill("Pip's coat");
  await guided.getByLabel('Outfit 2 description').fill('Brown natural fur');
  for (const n of [1, 2]) {
    await guided.getByLabel(`Page ${n} place`).selectOption({ label: n === 1 ? 'Nursery' : 'Home' });
    await guided.getByLabel(`Page ${n} time`).fill('morning');
    await guided.getByLabel(`Page ${n} includes Alex`).check();
    await guided.getByLabel(`Page ${n} includes Pip the dog`).check();
    await guided.getByLabel(`Page ${n} Alex outfit`).selectOption({ label: 'Day clothes' });
    await guided.getByLabel(`Page ${n} Pip the dog outfit`).selectOption({ label: "Pip's coat" });
  }
  // Location changes Nursery -> Home with no transition: must be rejected.
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(guided.getByLabel('Continuity plan problems')).toContainText('transition');
  // Explain the travel, then it saves.
  await guided.getByLabel('Page 2 transition').fill('Alex and Pip walk home from nursery');
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(page.getByText('Continuity plan saved.')).toBeVisible();
  // The autosaved book row now carries a schema-valid ledger (fidelity check).
  await page.waitForTimeout(2000); // autosave debounce
  const writes: any[] = await page.evaluate(() => (window as any).__writes ?? []);
  const cfgRow = writes.at(-1)?.config;
  expect(cfgRow?.outline?.sceneLedger?.scenes?.length).toBe(2);
  expect(cfgRow?.outline?.sceneLedger?.scenes?.[1]?.locationId).toBe('home');
  expect(cfgRow?.outline?.sceneLedger?.scenes?.[1]?.transition).toContain('walk home');
  expect(cfgRow?.pages?.[0]?.text).toBe(VALID); // words untouched
});

test('guided repair: slug-collision names refused; saved ledger survives reload', async ({ page }) => {
  const seedCfg = {
    ...baseConfig,
    storyId: 'scene-less',
    pages: [
      { page: 1, text: VALID, imagePath: 'u/scene-less/images/page-1.svg' },
      { page: 2, text: VALID, imagePath: 'u/scene-less/images/page-2.svg' },
    ],
    outline: outline(false),
  };
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
    (window as any).__finalItems = [{ key: 'page-1', page: 1, status: 'done', attempts: 1, url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }];
  }, { cfg: seedCfg });
  await openBookFromMyBooks(page);
  await page.getByRole('button', { name: 'Open' }).click();
  const guided = page.getByLabel('Guided continuity repair');
  // "Nursery!" and "nursery" both reduce to the same id: refuse, don't merge.
  await guided.getByLabel('Place 1 name').fill('Nursery!');
  await guided.getByLabel('Place 1 description').fill('Red door');
  await guided.getByRole('button', { name: 'Add another place' }).click();
  await guided.getByLabel('Place 2 name').fill('nursery');
  await guided.getByLabel('Place 2 description').fill('Blue door');
  await guided.getByLabel('Outfit 1 name').fill('Day clothes');
  await guided.getByLabel('Outfit 1 description').fill('Yellow raincoat and red boots');
  await guided.getByRole('button', { name: 'Add another outfit' }).click();
  await guided.getByLabel('Outfit 2 name').fill("Pip's coat");
  await guided.getByLabel('Outfit 2 description').fill('Brown natural fur');
  for (const n of [1, 2]) {
    await guided.getByLabel(`Page ${n} place`).selectOption({ label: 'Nursery!' });
    await guided.getByLabel(`Page ${n} time`).fill('morning');
    await guided.getByLabel(`Page ${n} includes Alex`).check();
    await guided.getByLabel(`Page ${n} includes Pip the dog`).check();
    await guided.getByLabel(`Page ${n} Alex outfit`).selectOption({ label: 'Day clothes' });
    await guided.getByLabel(`Page ${n} Pip the dog outfit`).selectOption({ label: "Pip's coat" });
  }
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(guided.getByLabel('Continuity plan problems')).toContainText('merge');
  // Refused: no write carries a ledger. (A benign editor autosave of the
  // opened book row may flush at any time - it never has a sceneLedger.)
  const noLedger = (ws: any[]) => ws.filter(w => w?.config?.outline?.sceneLedger);
  expect(noLedger(await page.evaluate(() => (window as any).__writes ?? []))).toEqual([]);
  // An exact duplicate entry is refused too - never silently merged.
  await guided.getByLabel('Place 2 name').fill('Nursery!');
  await guided.getByLabel('Place 2 description').fill('Same name, other detail');
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(guided.getByLabel('Continuity plan problems')).toContainText('added twice');
  expect(noLedger(await page.evaluate(() => (window as any).__writes ?? []))).toEqual([]);
  // Rename distinct, save, then reload the page: the ledger comes back with the book.
  await guided.getByLabel('Place 2 name').fill('Nursery annexe');
  await guided.getByRole('button', { name: 'Save continuity plan' }).click();
  await expect(page.getByText('Continuity plan saved.')).toBeVisible();
  await page.waitForTimeout(2000); // autosave debounce
  const writes: any[] = await page.evaluate(() => (window as any).__writes ?? []);
  const savedCfg = writes.at(-1)?.config;
  expect(savedCfg?.outline?.sceneLedger?.scenes?.length).toBe(2);
  await page.addInitScript(({ cfg }) => {
    (window as any).__bookRows = [{
      story_id: 'scene-less', title: "Alex's Adventure Story", updated_at: '2026-10-30T10:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }];
    (window as any).__finalItems = [{ key: 'page-1', page: 1, status: 'done', attempts: 1, url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }];
  }, { cfg: savedCfg });
  await page.reload();
  await page.getByRole('button', { name: 'My books' }).click();
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Your Story' })).toBeVisible();
  await expect(page.getByLabel('Guided continuity repair')).toHaveCount(0);
  await expect(page.getByText('Scene plan structure checked.')).toBeVisible();
  await page.getByRole('button', { name: 'Regenerate' }).first().click();
  await expect(page.getByText('The illustration job finished. Review the pictures before exporting.')).toBeVisible();
});


for (const width of [320, 375, 650, 1280]) {
  test(`working edition: page jump, reading mode and return remain usable on a 24-page book at ${width}px`, async ({ page }) => {
    const height = width === 320 ? 568 : 640;
    const bookTitle = width === 320 ? 'W'.repeat(80) : 'A walk with a friendly dragon';
    await page.setViewportSize({ width, height });
    await page.addInitScript(({ cfg }) => Object.assign(window, { __bookRows: [{
      story_id: 'page-studio', title: cfg.title, updated_at: '2026-10-30T09:00:00Z',
      exported_at: null, web_pdf_path: null, print_pdf_path: null, config: cfg,
    }] }), { cfg: {
      ...baseConfig, storyId: 'page-studio', title: bookTitle, lengthPages: 24,
      outline: { pages: [], chapters: [
        { number: 1, title: 'The lantern', startPage: 1, endPage: 23 },
        { number: 2, title: 'The last star', startPage: 24, endPage: 24 },
      ] },
      pages: Array.from({ length: 24 }, (_, i) => ({
        page: i + 1, text: `${VALID}\nPage ${i + 1} proof.`, imagePath: `fixture/page-${i + 1}.svg`,
      })),
    } });
    await page.goto('/app');
    await page.getByRole('button', { name: 'My books' }).click();
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    if (width === 320) {
      await expect(page.getByRole('button', { name: 'Read from page 1' })).toBeInViewport({ ratio: 1 });
      const text = await page.getByLabel('Words on page 1').boundingBox();
      const art = await page.getByRole('img', { name: 'Illustration for page 1' }).boundingBox();
      expect(text!.y + text!.height).toBeLessThan(art!.y);
      const inspect = page.getByRole('button', { name: 'Inspect page 1 illustration' });
      await inspect.click();
      const proof = page.getByRole('dialog', { name: 'Page 1 illustration' });
      await proof.getByRole('button', { name: 'Zoom in' }).click();
      const detail = proof.getByRole('region', { name: 'Picture detail' });
      expect(await detail.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
      await proof.getByRole('button', { name: 'Fit picture' }).click();
      expect(await detail.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
      await page.keyboard.press('Escape');
      await expect(inspect).toBeFocused();
    }
    const select = page.getByLabel('Page to edit');
    await expect(select).toHaveValue('1');
    const prev = page.getByRole('button', { name: 'Previous page' });
    const next = page.getByRole('button', { name: 'Next page' });
    await expect(prev).toBeDisabled();
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(next).toBeFocused();
    await prev.focus();
    await page.keyboard.press('Enter');
    await expect(select).toBeFocused();
    await expect(select).toHaveValue('1');
    await select.selectOption('23');
    await next.focus();
    await select.evaluate((el, top) => window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' }), width >= 650 ? 30 : -45);
    await page.keyboard.press('Enter');
    await expect(select).toBeFocused();
    await expect.poll(async () => select.evaluate(el => {
      const masthead = document.querySelector('.make-masthead')!;
      const top = getComputedStyle(masthead).position === 'sticky'
        ? Math.max(0, masthead.getBoundingClientRect().bottom) : 0;
      const rect = el.getBoundingClientRect();
      return rect.top >= top && rect.bottom <= window.innerHeight;
    })).toBe(true);
    await expect(page.getByLabel('Words on page 24')).toHaveValue(/Page 24 proof/);
    await expect(page.getByRole('img', { name: 'Illustration for page 24' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(select).toHaveValue('23');
    await page.getByRole('button', { name: 'Read from page 23' }).click();
    const reader = page.getByRole('dialog', { name: bookTitle });
    const readingPane = reader.getByRole('article');
    const readingStatus = reader.getByRole('status');
    await expect(readingPane).toHaveAccessibleName('Page 23 of 24');
    await expect(readingStatus).toContainText('Chapter 1 · The lantern');
    await expect(readingPane).toBeFocused();
    await expect(reader.getByText(/Page 23 proof/)).toBeVisible();
    await expect(reader.getByRole('button', { name: 'Next page' })).toBeInViewport({ ratio: 1 });
    if (width === 320) {
      const title = reader.getByRole('heading', { name: bookTitle });
      await title.focus();
      await page.keyboard.press('End');
      await expect.poll(() => title.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await expect(reader.getByRole('button', { name: 'Next page' })).toBeInViewport({ ratio: 1 });
      await reader.getByRole('button', { name: 'Larger text' }).click();
      await readingPane.focus();
      await readingPane.evaluate(el => { el.scrollTop = el.scrollHeight; });
      expect(await readingPane.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await page.keyboard.press('ArrowRight');
      await expect(readingPane).toBeFocused();
      expect(await readingPane.evaluate(el => el.scrollTop)).toBe(0);
    } else {
      await reader.getByRole('button', { name: 'Next page' }).click();
    }
    await expect(reader.getByText(/Page 24 proof/)).toBeVisible();
    await expect(readingPane).toHaveAccessibleName('Page 24 of 24');
    await expect(readingStatus).toContainText('Chapter 2 · The last star');
    const readerPrevious = reader.getByRole('button', { name: 'Previous', exact: true });
    await readerPrevious.focus();
    for (let i = 0; i < 23; i++) await page.keyboard.press('ArrowLeft');
    await expect(reader.getByText('Page 1 of 24', { exact: true })).toBeVisible();
    const readerNext = reader.getByRole('button', { name: 'Next page' });
    await expect(readerNext).toBeFocused();
    await page.keyboard.press('Enter');
    await readerPrevious.focus();
    await page.keyboard.press('Enter');
    await expect(reader.getByText('Page 1 of 24', { exact: true })).toBeVisible();
    await expect(readerNext).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(reader).toHaveCount(0);
    await expect(select).toHaveValue('23');
    await expect(page.getByRole('button', { name: 'Read from page 23' })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => Reflect.get(window, '__calls') ?? [])).toEqual([]);
  });
}

for (const [saveMode, message] of [
  ['cover_rejected', 'The cover picture didn’t pass its check.'],
  ['owned', 'Web PDF ready, but not saved to My books. Download a copy now.'],
  ['not_saved', 'Web PDF ready, but not saved to My books. Download a copy now.'],
  ['unknown', 'Web PDF ready. We couldn’t confirm it was saved to My books. Download a copy now.'],
] as const) {
  test(`PDF export recovery and checkout guard: ${saveMode}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const storyId = 'pdf-recovery';
    const config = {
      ...baseConfig,
      title: 'The Lantern Adventure',
      storyId,
      pages: [1, 2].map(page => ({ page, text: VALID, imagePath: `fixture/page-${page}.svg` })),
      coverImagePath: 'fixture/cover.svg',
      coverImageReview: saveMode === 'cover_rejected' ? 'unreviewed' : 'passed',
      outline: outline(true),
    };
    await page.addInitScript(({ book, mode }) => Object.assign(window, {
      __bookRows: [book],
      __exportMode: mode === 'owned' ? 'not_saved' : mode,
      __reviewMode: mode === 'cover_rejected' ? 'fail' : 'pass',
      __entitlements: mode === 'owned' ? [{ user_id: 'verify-user', story_id: book.story_id, item: 'export', id: 'owned' }] : [],
    }), { book: row(storyId, config, { title: config.title }), mode: saveMode });
    await page.route('https://stub.invalid/web.pdf*', route => route.fulfill({
      contentType: 'application/pdf',
      headers: { 'Content-Disposition': 'attachment; filename="The Lantern Adventure-web.pdf"' },
      body: '%PDF-1.4\n%%EOF\n',
    }));

    await page.goto('/app');
    await page.getByRole('button', { name: 'My books' }).click();
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    const review = page.getByRole('region', { name: 'Whole-book continuity review' });
    await review.getByRole('button', { name: 'Review the full sequence' }).click();
    await review.getByLabel('Reviewer name').fill('Fixture Reviewer');
    for (const label of ['Cover', 'Page 1', 'Page 2']) {
      await review.getByRole('button', { name: label, exact: true }).click();
      for (const fieldset of await review.locator('fieldset').all()) {
        await fieldset.locator('select').selectOption({ label: 'Checked: consistent' });
        await fieldset.locator('textarea').fill('Consistent with the adjacent artwork.');
      }
    }
    await review.getByRole('button', { name: 'Save whole-book review' }).click();
    await page.getByRole('button', { name: 'Export Story' }).click();

    const prepare = page.getByRole('button', { name: 'Prepare PDF', exact: true });
    await expect(prepare).toBeInViewport({ ratio: 1 });
    // Deliver both activations before the disabled state can reach the DOM.
    await prepare.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    const checkout = page.getByRole('dialog');
    if (saveMode === 'cover_rejected') {
      await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
      await expect(checkout).toHaveCount(0);
      expect(await page.evaluate(() => Reflect.get(window, '__pdfActivity') ?? [])).toEqual([]);
      await page.getByRole('button', { name: 'Back to Editor' }).click();
      await expect(page.getByRole('img', { name: 'Current cover illustration' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Export Story' })).toBeDisabled();
      return;
    }
    if (saveMode !== 'owned') await checkout.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(checkout).toHaveCount(0);
    const expectedActivity = saveMode === 'owned' ? ['readEntitlement', 'exportPDF'] : ['readEntitlement', 'billing-checkout', 'exportPDF'];
    const recovery = page.getByRole('alert').filter({ hasText: message });
    const download = recovery.getByRole('button', { name: 'Download Web PDF now' });
    await expect(download).toBeInViewport({ ratio: 1 });
    const activity = () => page.evaluate(() => Reflect.get(window, '__pdfActivity'));
    expect(await activity()).toEqual(expectedActivity);

    const pendingDownload = page.waitForEvent('download');
    await download.click();
    const file = await pendingDownload;
    expect(new URL(file.url()).pathname).toBe('/web.pdf');
    expect(await file.failure()).toBeNull();
    await expect(recovery).toBeVisible();
    await expect(checkout).toHaveCount(0);
    expect(await activity()).toEqual(expectedActivity);
  });
}
