// Words and head details for the public pages outside the homepage trial. The React pages and
// scripts/prerender.mjs both read this file, so the static HTML and the app say the same thing.
import { ADDITIONAL_BOOK_POLICY } from './pricing.ts';

export const SITE = 'https://make.thechildrenslibrary.uk';

export interface PageMeta { path: string; title: string; description: string }

export const HOME_META: PageMeta = {
  path: '/',
  title: "Make a personalised children's book · The Children's Library",
  description: "Create a personalised illustrated bedtime story book for your child from your ideas. Review your story and download a PDF to read together. Make, from The Children's Library.",
};

export const SAMPLE_META: PageMeta = {
  path: '/sample',
  title: 'Sample story: Fern and the Moon Lantern | Make',
  description: "Read a short sample story from Make, The Children's Library picture-book maker. Turn the pages together, then create a book of your own. The first is free.",
};

export const samplePages = [
  'Fern the fox found a silver lantern at the bottom of the garden. It glowed whenever someone told the truth kindly.',
  '"We should find its owner," said Pip the wren. So they followed the moonlit footprints past the vegetable patch.',
  'At the old apple tree, a hedgehog was searching for his way home. Fern lifted the lantern, and the path lit up one step at a time.',
  '"I was worried I would be lost all night," said the hedgehog. "You do not have to do it alone," Fern replied.',
  'They walked together until the hedgehog\'s little round door appeared beneath the rose bush. Inside, a warm light was waiting.',
  'The lantern belonged to no one and everyone. From that night on, it hung by the garden gate, ready to help the next traveller.',
].map((text, index) => ({ page: index + 1, text }));

export interface GuidePageContent extends PageMeta {
  eyebrow: string;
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
  eyebrow: 'A Christmas story with their name in it',
  heading: 'A personalised Christmas book, made from their ideas.',
  intro: 'Make writes and illustrates a Christmas story around your child: their name, their favourite toy, and the adventure you choose together. A moonlit trip with Father Christmas, a lost reindeer, the North Pole postal service. You review every page before anyone reads it.',
  steps: [
    { title: 'Tell us about them', text: "Pick the child's name, a favourite toy or pet, and the Christmas setting. No blank page: a few choices and the story begins." },
    { title: 'Review and edit every page', text: 'Read the story and check the illustrations. Edit the words until it sounds like something your family would actually say.' },
    { title: 'Read it together on Christmas Eve', text: 'Download your finished book as a PDF to read aloud or print at home. Your first book and PDF are free.' },
  ],
  cta: { label: 'Create your Christmas book', event: 'christmas-guide-cta' },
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
  description: 'Make a birthday picture book starring your child, with their name, town and favourite toy. Check every page, then download the PDF. Your first book is free.',
  eyebrow: 'A birthday present with their name in it',
  heading: 'A personalised birthday book, made from what they love.',
  intro: 'Make writes and illustrates a picture book with your child as the main character. Give it their name, a favourite toy and the town you live in, then choose the adventure. You check every page before they see it.',
  steps: [
    { title: 'Put them in the story', text: 'Add their name, a favourite toy and colour, and a pet or a friend. Pick a reading level, from read-aloud for babies up to age 8.' },
    { title: 'Choose the adventure', text: 'Pick the kind of story, where it happens and the picture style. Books run from 6 to 20 pages, and you can see the plan before you create an account.' },
    { title: 'Check it, then wrap it', text: 'Edit the words, ask for a new picture if one is not right, and add a dedication. Download the PDF and print it at home.' },
  ],
  cta: { label: 'Create your birthday book', event: 'birthday-guide-cta' },
  faq: [
    { question: 'How much does it cost?', answer: `Your first book and its PDF are free. ${ADDITIONAL_BOOK_POLICY}` },
    { question: 'Can you print and post it?', answer: 'Not yet. Printed books are in preparation. For now you download a PDF, which you can print at home or read on a tablet.' },
    { question: 'How long should I allow?', answer: 'Give yourself an evening for the first one. The pictures take longer than the words, and you will want time to read it through and change things.' },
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

export const GUIDE_PAGES = [CHRISTMAS_GUIDE, BIRTHDAY_GUIDE];
