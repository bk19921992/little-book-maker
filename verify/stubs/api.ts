// Harness stub for src/api: scripted plan/write responses and a scripted
// image job driven by window.__mode / __steps / __finalItems.
const w = () => window as any;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const VALID = 'Alex runs to nursery today.\nPip wags her tail beside him.\nThey wave to all their friends.\nEveryone smiles and waves back.';
// A valid guest response for checking the ordinary path separately from repair.
function bedtimePlan() {
  const moments = [
    'The bear hears a tap at the window. A tiny moth is waiting outside.',
    'Together they look up at a sky with one bright star missing.',
    'The moth spots a glimmer in the folds of the curtain.',
    'Bear gently lifts the curtain and finds a sleepy little star.',
    'The star peeks out between Bear’s paws.',
    'The moth whirls around the lamp to show the way.',
    'Bear holds the star up to the open window.',
    'A little breeze carries the star back into the sky.',
    'The missing light twinkles just above the rooftop.',
    'Bear curls up under the quilt and the moth settles beside the bed.',
  ];
  return {
    pages: moments.map((visualBrief, i) => ({ page: i + 1, visualBrief, imagePrompt: 'stub' })),
    sceneLedger: {
      locations: { room: 'Cosy room with a round window' }, outfits: { fur: 'Brown fur', wings: 'Silver wings' },
      scenes: moments.map((_, i) => ({
        page: i + 1, locationId: 'room', time: 'night', characters: ['bear', 'moth'],
        outfits: { bear: 'fur', moth: 'wings' }, props: {}, transition: '',
      })),
    },
  };
}

export const api = {
  planStory: async (config: { themePreset?: string }, storyId: string) => {
    (w().__plans ??= []).push({ theme: config.themePreset, storyId });
    if (w().__mode === 'guest-plan-error') throw new Error('[story-plan] Failed to send a request to the Edge Function');
    return {
      outline: w().__mode === 'guest-plan' ? bedtimePlan() : { pages: [
        { page: 1, imagePrompt: 'scene one', visualBrief: 'one' },
        { page: 2, imagePrompt: 'scene two', visualBrief: 'two' },
      ] },
      styleBible: { summary: 'stub bible' },
      format: undefined,
      // window.__mode === 'sceneless' replays the server's 422 recovery shape:
      // the draft comes back for local repair, nothing paid starts.
      ...(w().__mode === 'sceneless' ? { needsSceneRepair: true, issues: ['A structured whole-book scene plan is missing.'] } : {}),
    };
  },
  writeStory: async () => ({
    pages: w().__mode === 'textfix'
      ? [{ page: 1, text: VALID }, { page: 2, text: 'Pip naps.' }] // no server flags: the client gate must catch page 2
      : [{ page: 1, text: VALID }, { page: 2, text: VALID }],
  }),
  // The client only trusts a job whose id echoes the saved start key
  // (idempotent starts, 6 Dec), so the stub returns the key it was given.
  startImageJob: async (...args: unknown[]) => {
    (w().__calls ??= []).push('startImageJob');
    const startKey = args[9];
    return { jobId: typeof startKey === 'string' ? startKey : 'job-1', items: [] };
  },
  cancelImageJob: async () => { (w().__calls ??= []).push('cancelImageJob'); },
  stepImageJob: async () => {
    const steps = w().__steps ?? [];
    return steps.length ? steps.shift() : { jobStatus: 'done', outcome: 'finished' };
  },
  imageJobStatus: async () => ({ jobStatus: 'done', items: w().__finalItems ?? [] }),
  regenerateImage: async () => ({ imageUrl: PNG }),
  // Pre-checkout QA re-check: window.__reviewMode = 'fail' rejects every image.
  reviewImages: async (items: { label: string }[]) => ({
    reviews: items.map((t) => ({ label: t.label, pass: w().__reviewMode !== 'fail', issues: [] })),
  }),
  // Recovery modes leave the temporary web PDF available even if saving fails.
  exportPDF: async () => {
    (w().__pdfActivity ??= []).push('exportPDF');
    if (w().__exportMode === 'not_saved') {
      return { webPdfUrl: 'https://stub.invalid/web.pdf', saved: false, saveStatus: 'not_saved' };
    }
    if (w().__exportMode === 'unknown') {
      return { webPdfUrl: 'https://stub.invalid/web.pdf', saved: false };
    }
    if (w().__exportMode === 'block') throw new Error('Page 2 needs a picture before exporting.');
    return { webPdfUrl: 'https://stub.invalid/web.pdf', printPdfUrl: 'https://stub.invalid/print.pdf', saved: true, saveStatus: 'saved' };
  },
  createPrintOrder: async () => { throw new Error('Print ordering is not available yet.'); },
};
export const JOB_FIXTURES = {
  failSteps: () => [
    { jobStatus: 'running', outcome: 'worked', item: { key: 'page-1', page: 1, status: 'done', attempts: 1, url: PNG } },
    { jobStatus: 'running', outcome: 'worked', item: { key: 'page-2', page: 2, status: 'failed', attempts: 3, error: 'QA' } },
    { jobStatus: 'running', outcome: 'worked', item: { key: 'cover', page: null, status: 'failed', attempts: 3, error: 'QA' } },
    { jobStatus: 'done', outcome: 'finished' },
  ],
  failItems: () => [
    { key: 'page-1', page: 1, status: 'done', attempts: 1, url: PNG },
    { key: 'page-2', page: 2, status: 'failed', attempts: 3 },
    { key: 'cover', page: null, status: 'failed', attempts: 3 },
  ],
  okSteps: () => [
    { jobStatus: 'running', outcome: 'worked', item: { key: 'page-1', page: 1, status: 'done', attempts: 1, url: PNG } },
    { jobStatus: 'running', outcome: 'worked', item: { key: 'page-2', page: 2, status: 'done', attempts: 1, url: PNG } },
    { jobStatus: 'running', outcome: 'worked', item: { key: 'cover', page: null, status: 'done', attempts: 1, url: PNG } },
    { jobStatus: 'done', outcome: 'finished' },
  ],
  okItems: () => [
    { key: 'page-1', page: 1, status: 'done', attempts: 1, url: PNG },
    { key: 'page-2', page: 2, status: 'done', attempts: 1, url: PNG },
    { key: 'cover', page: null, status: 'done', attempts: 1, url: PNG },
  ],
};
