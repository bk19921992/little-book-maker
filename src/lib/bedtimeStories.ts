import type { PageMeta } from './publicPages.ts';
import { BEDTIME_PATHS } from './publicPages.ts';

export interface BedtimeStory extends PageMeta {
  name: string;
  art: string;
  alt: string;
  text: string[];
  question: string;
  choices: [string, string][];
  preference?: string;
}

export const STORY_PACK = {
  heading: 'Four nights, eight endings',
  intro: 'Save all four illustrated stories to read offline. Each fits on one page with two endings to choose from.',
  path: '/guides/four-bedtime-stories.pdf',
  label: 'Download all four stories (PDF)',
};

export const READING_SHEET = {
  path: '/guides/four-nights-four-stories.pdf',
  label: 'Download the four-night reading sheet (PDF)',
  intro: 'For a one-page list of links and QR codes, choose the reading sheet.',
};

export const MOON_STORY: BedtimeStory = {
  path: BEDTIME_PATHS[0],
  name: 'The Moon’s Missing Yawn',
  title: 'Free bedtime story with two endings | The Moon’s Missing Yawn',
  description: 'Help a dormouse find the moon’s yawn and choose an ending together. Download four free bedtime stories to read offline. No sign-in needed.',
  shareImage: { path: '/guides/bedtime-share.jpg', alt: 'The Moon’s Missing Yawn, a free bedtime story with a dormouse beneath a yellow moon.' },
  art: '/guides/moon-yawn.svg',
  alt: 'A dormouse on a hazel branch blows a golden curl towards a big yellow moon.',
  text: [
    'Three taps on the window. Tap. Tap. Tap.',
    'Dormouse opened one eye. The moon was peeping in.',
    '“I’ve lost my yawn,” whispered the moon. “I can’t go to sleep without it.”',
    'Dormouse knew all about losing things. Under his pillow he found a button, half a biscuit and a very surprised beetle.',
    '“Try making a new one,” said the beetle.',
    'So Dormouse climbed to the tip of the highest branch, opened his mouth as wide as a teacup and let out a long, soft …',
    '“Aaaaaaaaah.”',
    'The yawn curled up like a ribbon. A little breeze caught it. Away it went!',
  ],
  question: 'Where did the yawn go?',
  choices: [
    ['Into the clouds', 'A cloud caught it and yawned. The next cloud yawned too. One by one, all the way across the sky, the clouds passed it along. By the time it reached the moon, the yawn was big enough to tuck the whole world in.'],
    ['Into your room', 'It slipped through a crack in your window and settled on the very tip of your nose. Can you feel it? Give a little yawn. There it goes, out of the window and up to the moon. “Thank you,” she murmured. “I knew you’d find it.”'],
  ],
};

export const NEXT_READS: BedtimeStory[] = [
  {
    path: BEDTIME_PATHS[1],
    shareImage: { path: '/guides/bedtime-boat.jpg', alt: 'Bear’s Paper Boat, a free bedtime story about a bear sailing under a crescent moon.' },
    preference: 'Keep it cosy',
    name: 'Bear’s Paper Boat',
    title: 'Bear’s Paper Boat | A gentle bedtime story to read aloud',
    description: 'A little bear sails a folded boat across a pond, collecting sounds for a lullaby. Choose the last sound together.',
    art: '/beginnings/1.jpg',
    alt: 'A bear in a folded paper boat under a crescent moon.',
    text: [
      'Bear had forgotten the tune of his bedtime song. He could remember the first note. “Hmmmm.” But what came next?',
      'He folded the sheet of music into a boat, stepped in and pushed off from the bank.',
      '“Shush, shush,” sang the reeds as he sailed past. Bear hummed along.',
      '“Plip, plop,” sang the little fish under his boat. Bear added that too.',
      '“Hmmmm. Shush, shush. Plip, plop.” He was nearly home. His song needed just one more sound.',
    ],
    question: 'Who sang the last note?',
    choices: [
      ['A frog', '“Croooak,” sang the frog, so low and so slow that Bear felt the sound right down to his toes. He tied up his boat and went to bed with his toes still humming.'],
      ['The wind', '“Whoooo,” sang the wind. It blew the little boat all the way to Bear’s front door. He unfolded his sheet of music and there was his song, with a little ripple on every note.'],
    ],
  },
  {
    path: BEDTIME_PATHS[2],
    shareImage: { path: '/guides/bedtime-cloud.jpg', alt: 'One Small Cloud, a free bedtime story about a rabbit in a hot-air balloon.' },
    preference: 'Make it shorter',
    name: 'One Small Cloud',
    title: 'One Small Cloud | A very short bedtime story for children',
    description: 'Float up in a balloon with Rabbit and decide how a pocket-sized cloud gets home. A tiny story for a busy bedtime.',
    art: '/beginnings/0.jpg',
    alt: 'A white rabbit floats above a flower meadow in a striped balloon.',
    text: [
      'High above the meadow, Rabbit found a cloud no bigger than a sock.',
      '“I’m too small to float home,” it sniffed.',
      '“Hop in,” said Rabbit. “We’ll go together.”',
    ],
    question: 'Where does a tiny cloud sleep?',
    choices: [
      ['On the hill', 'Rabbit landed on the hill. The little cloud curled up among the sheep. Nobody could tell which one it was.'],
      ['In the sky', 'Rabbit flew up to the biggest cloud of all. “There you are,” it said, wrapping the little one in a great big cuddle.'],
    ],
  },
  {
    path: BEDTIME_PATHS[3],
    shareImage: { path: '/guides/bedtime-cat.jpg', alt: 'The Cat Who Said Moo, a free bedtime story about a black cat at sunset.' },
    preference: 'More giggles',
    name: 'The Cat Who Said Moo',
    title: 'The Cat Who Said Moo | A funny read-aloud bedtime story',
    description: 'Help a cat find her missing meow in this silly animal story. Make the sounds together and choose who has the last word.',
    art: '/beginnings/2.jpg',
    alt: 'A wide-eyed black cat in front of the setting sun.',
    text: [
      'Cat sat on the garden wall to sing her usual evening song.',
      '“MOOOO!”',
      'She looked behind her. No cow. She looked under her tail. No cow there either.',
      '“Excuse me,” said a small voice from the field. “I think you’ve got my moo.”',
      'It was Cow. She took a deep breath and gave the tiniest “meow” you ever heard.',
      'They swapped sounds over the fence, just in time to say goodnight.',
    ],
    question: 'Who spoke first?',
    choices: [
      ['Cat', '“Meow,” said Cat. “Moo,” said Cow. “Perfect,” said Cat. Then she sneezed. “QUACK!” Somewhere down by the pond, a duck sat up in bed.'],
      ['Cow', '“Moo,” said Cow. “Meow,” said Cat. They were both so pleased they sang it as a duet. The moon clapped twice. You can do that too. Two very quiet claps.'],
    ],
  },
];

export const BEDTIME_STORIES = [MOON_STORY, ...NEXT_READS];
