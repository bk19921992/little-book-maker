// Words and head details for the public pages outside the homepage trial. The React pages and
// scripts/prerender.mjs both read this file, so the static HTML and the app say the same thing.
import { ADDITIONAL_BOOK_POLICY, PRICES } from './pricing.ts';

export const SITE = 'https://make.thechildrenslibrary.uk';

export const BEDTIME_PATHS = [
  '/bedtime-stories',
  '/bedtime-stories/bears-paper-boat',
  '/bedtime-stories/one-small-cloud',
  '/bedtime-stories/the-cat-who-said-moo',
] as const;

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  shareImage?: { path: string; alt: string };
}

export const DEFAULT_SHARE_IMAGE = {
  path: '/og-image.jpg',
  alt: 'Two picture books made with Make, beside the words: A picture book starring your child',
};

export const HOME_META: PageMeta = {
  path: '/',
  title: "Make a personalised children's book · The Children's Library",
  description: "Create a personalised illustrated bedtime story book for your child from your ideas. Review your story and download a PDF to read together. Make, from The Children's Library.",
};

export const SAMPLE_META: PageMeta = {
  path: '/sample',
  title: 'Fern and the Moon Lantern – a free fox bedtime story | Make',
  description: "Can Fern the fox and Pip the wren help a lost hedgehog get home? Read this free six-page bedtime story together. No sign-in needed.",
};

export const samplePages = [
  'Fern the fox found a silver lantern at the bottom of the garden. It glowed whenever someone told the truth kindly.',
  '"We should find its owner," said Pip the wren. So they followed the moonlit footprints past the vegetable patch.',
  'At the old apple tree, a hedgehog was searching for his way home. Fern lifted the lantern, and the path lit up one step at a time.',
  '"I was worried I would be lost all night," said the hedgehog. "You do not have to do it alone," Fern replied.',
  'They walked together until the hedgehog\'s little round door appeared beneath the rose bush. Inside, a warm light was waiting.',
  'The lantern belonged to no one and everyone. From that night on, it hung by the garden gate, ready to help the next traveller.',
].map((text, index) => ({ page: index + 1, text }));

const extraBook = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(PRICES.exportSingle / 100);
export const GUIDE_PRICE = `First book free, including the PDF. Each extra book costs ${extraBook}, paid before generation.`;
export const GUIDE_PRINT = 'Printed books are coming soon. For now, download the PDF to read together or print at home.';
export const GUIDE_PRINT_ON_SALE = 'A printed 210 x 210 mm hardcover is £19.99 including UK delivery, ordered after you have reviewed every page.';

export interface GuidePageContent extends PageMeta {
  art: string;
  heading: string;
  intro: string;
  steps: { title: string; text: string }[];
  cta: { label: string; event: 'christmas-guide-cta' | 'birthday-guide-cta' };
  faq: { question: string; answer: string }[];
  library: { eyebrow: string; heading: [string, string]; text: string; links: [string, string][] };
  footerLink: [string, string];
}

export const CHRISTMAS_GUIDE: GuidePageContent = {
  path: '/guides/personalised-christmas-book',
  title: "A personalised Christmas book for children | Make, by The Children's Library",
  description: 'Make a personalised Christmas story for your child: their name, favourite toy and a Christmas adventure you choose. Review every page, then download the PDF. Your first book is free.',
  art: '/guides/christmas.svg',
  heading: 'A personalised Christmas book',
  intro: 'Who will deliver the last letter to the North Pole? Choose the cast and add a name if you like.',
  steps: [
    { title: 'Choose a Christmas idea', text: 'Open All setup options, then Custom story type. Try “The last letter to the North Pole”. Names are optional.' },
    { title: 'Review and edit every page', text: 'Preview the plan before you sign in. Check the words and pictures, then edit the story together.' },
    { title: 'Read it on Christmas Eve', text: 'Download your finished picture book as a PDF and keep it for next Christmas.' },
  ],
  cta: { label: 'Start a Christmas book', event: 'christmas-guide-cta' },
  faq: [],
  library: {
    eyebrow: 'Prefer a book that already exists?',
    heading: ['Christmas picks from', "The Children's Library."],
    text: 'Our bookshop guides list the Christmas books we rate for each age, with notes on what to expect and where to buy them.',
    links: [
      ['Christmas books for children: the full guide', 'https://thechildrenslibrary.uk/guides/christmas-books-for-children.html'],
      ['Christmas books for 3 year olds', 'https://thechildrenslibrary.uk/guides/christmas-books-for-3-year-olds.html'],
      ['Christmas books for 5 year olds', 'https://thechildrenslibrary.uk/guides/christmas-books-for-5-year-olds.html'],
      ['Christmas books for 7 to 10 year olds', 'https://thechildrenslibrary.uk/guides/christmas-books-for-7-to-10-year-olds.html'],
    ],
  },
  footerLink: ["Christmas book ideas at The Children's Library", 'https://thechildrenslibrary.uk/guides/christmas-books-for-children.html'],
};

export const BIRTHDAY_GUIDE: GuidePageContent = {
  path: '/guides/personalised-birthday-book',
  title: "A personalised birthday book for children | Make, by The Children's Library",
  description: 'Create a personalised birthday book for a child. Try a missing cake mystery and two birthday dedication ideas. Download the PDF. Your first book is free.',
  art: '/guides/birthday.svg',
  heading: 'A personalised birthday book',
  intro: 'Who took the birthday cake? Add a favourite toy and let your child solve the mystery.',
  steps: [
    { title: 'Choose a birthday idea', text: 'At the bottom of the next page, choose All setup options, then Custom story type. Try “The mystery of the missing birthday cake”. Names are optional.' },
    { title: 'Meet the cast', text: 'Choose a setting, characters and picture style. Add a dedication if you like. Preview the plan before you sign in.' },
    { title: 'Check it, then wrap it', text: 'Check the words and pictures, then download the PDF. Read it together on a screen or print it at home.' },
  ],
  cta: { label: 'Start a birthday book', event: 'birthday-guide-cta' },
  faq: [
    { question: 'How much does it cost?', answer: ADDITIONAL_BOOK_POLICY },
    { question: 'Can you print and post it?', answer: 'Not yet. Printed books are in preparation. For now you download a PDF, which you can print at home or read on a tablet.' },
    { question: 'How long should I allow?', answer: 'Give yourself an evening for the first one. The pictures take longer than the words, and you will want time to read it through and change things.' },
    { question: 'What can I write in a child’s birthday book?', answer: 'Pick one little thing you love doing together. Try “For my favourite puddle jumper. I’ll always bring my wellies.” Or “Happy birthday to the only detective who can find the cake before I’ve iced it.” In The look, open Book options and personal touches to find Dedication.' },
    { question: 'What could the story be about?', answer: "Start with something only your family would know. The toy that goes everywhere, a grandparent's allotment, the first day at a new school, or the pet who thinks the party is for them." },
  ],
  library: {
    eyebrow: 'Want something to go with it?',
    heading: ['Birthday books by age from', "The Children's Library."],
    text: 'Three picks to start with for each age, plus notes on what to expect and where to buy them.',
    links: [
      ['Books for 3 year olds', 'https://thechildrenslibrary.uk/age/3-year-olds.html'],
      ['Books for 5 year olds', 'https://thechildrenslibrary.uk/age/5-year-olds.html'],
      ['Books for 7 year olds', 'https://thechildrenslibrary.uk/age/7-year-olds.html'],
      ['Books for 9 year olds', 'https://thechildrenslibrary.uk/age/9-year-olds.html'],
    ],
  },
  footerLink: ["Book picks by age at The Children's Library", 'https://thechildrenslibrary.uk/'],
};

export const SAMPLE_GIFTS = {
  heading: 'Make it a gift',
  ideas: [
    {
      guide: BIRTHDAY_GUIDE,
      label: 'Plan a personalised birthday book',
      prompt: 'A trail of icing leads to the toy box. Which toy will help your child find the cake?',
    },
    {
      guide: CHRISTMAS_GUIDE,
      label: 'Plan a personalised Christmas book',
      prompt: 'The last post has gone. How will your child get one more letter to the North Pole?',
    },
  ],
};

export const GUIDE_PAGES = [CHRISTMAS_GUIDE, BIRTHDAY_GUIDE];
