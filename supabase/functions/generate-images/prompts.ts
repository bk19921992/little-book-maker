import { animalLead } from '../_shared/animalLead.ts'
// Pure prompt/style helpers for generate-images. Kept free of remote imports
// so they can be unit tested (prompts.test.ts) without network access.

import type { SceneLedger } from '../_shared/sceneLedger.ts'
import { clampCoverStyle } from '../_shared/coverStyle.ts'

export type StoryConfig = {
  children?: string[]
  characters?: string[]
  setting?: string
  palette?: string[]
  imageStyle?: string | { other?: string }
  storyType?: string
  educationalFocus?: string
  personal?: {
    favouriteColour?: string
    pets?: string
    favouriteToy?: string
    town?: string
  }
}

export function resolveImageStyle(imageStyle: StoryConfig['imageStyle']): string {
  if (!imageStyle) return "children's book illustration"
  if (typeof imageStyle === 'string') return imageStyle
  return imageStyle.other || "children's book illustration"
}

// A style NAME alone ("Paper cut-out") is too weak to hold the look - the
// image model drifts back to its default soft 3D storybook render. Named
// styles get an explicit technique description with negative constraints.
// The closing anchor line is repeated at the END of every prompt (recency
// effect) and again after any review-feedback block.
export const STYLE_PROFILES: Record<string, { technique: string; anchor: string }> = {
  'paper cut-out': {
    technique: 'flat 2D paper-cut collage: every shape is a piece of cut construction paper with crisp scissored edges, solid matte unblended colours, subtle paper-grain texture, and a gentle drop shadow ONLY where one paper layer overlaps another',
    anchor: 'STYLE LOCK: this must look like real cut paper - flat layered construction-paper shapes with crisp cut edges and solid matte colours. NO 3D rendering, NO clay or plastic look, NO airbrushed gradients, NO painterly blending, NO glossy shading.',
  },
  'watercolour': {
    technique: 'traditional watercolour painting: translucent washes of colour, visible paper texture, soft wet-on-wet edges for backgrounds with crisper brush definition on the characters',
    anchor: 'STYLE LOCK: this must look hand-painted in watercolour - translucent washes and visible paper texture. NO 3D rendering, NO digital airbrush, NO vector-flat plastic shapes.',
  },
  'pencil crayon': {
    technique: 'coloured pencil drawing: visible pencil strokes and hatching, warm slightly waxy colour, hand-drawn linework',
    anchor: 'STYLE LOCK: this must look drawn in coloured pencil - visible strokes and hand-drawn lines. NO 3D rendering, NO digital airbrush, NO smooth vector fills.',
  },
  // Keys below match the setup form's style names ("Crayon", "Picture-book",
  // "Cartoon line art"); 'pencil crayon' above still wins for custom text
  // that says pencil crayon, because keys are tried in order.
  'crayon': {
    technique: 'wax crayon drawing: soft waxy strokes with visible texture where the paper grain shows through, bold simple shapes, warm hand-drawn outlines',
    anchor: 'STYLE LOCK: this must look drawn with wax crayons on paper - visible waxy strokes and paper grain. NO 3D rendering, NO digital airbrush, NO smooth vector fills, NO photographic detail.',
  },
  'picture-book': {
    technique: 'classic 2D picture-book illustration: gouache-style flat colour with soft texture, clean confident outlines, simple rounded shapes and gentle shading',
    anchor: 'STYLE LOCK: this must look like a hand-illustrated 2D picture book - flat gouache-style colour and clean outlines. NO 3D rendering, NO CGI or Pixar-style look, NO clay or plastic shading, NO photorealism.',
  },
  'cartoon line art': {
    technique: 'clean 2D cartoon line art: bold even black outlines with flat colour fills and minimal shading, simple expressive shapes',
    anchor: 'STYLE LOCK: this must look like 2D cartoon line art - bold clean outlines and flat colour fills. NO 3D rendering, NO painterly texture, NO gradients, NO photorealism.',
  },
}

export function styleProfile(imageStyle: StoryConfig['imageStyle']): { technique: string; anchor: string } | null {
  const name = resolveImageStyle(imageStyle).trim().toLowerCase()
  if (STYLE_PROFILES[name]) return STYLE_PROFILES[name]
  for (const key of Object.keys(STYLE_PROFILES)) {
    if (name.includes(key)) return STYLE_PROFILES[key]
  }
  return null
}

export interface ReviewContext {
  label: string
  brief: string
  config?: StoryConfig
  // Accepted earlier illustration used as the character source of truth. When
  // present the reviewer compares the candidate against it, which is the only
  // way to catch page-to-page character/toy drift - text config alone cannot.
  referenceDataUrl?: string
  // Declared print text zone: when set, the reviewer rejects any candidate
  // whose zone contains faces, characters or key subjects.
  textZone?: TextZone
  // Declared page cast from the scene plan: who this page shows, and the
  // book's other recurring characters who must NOT appear (cast bleed is
  // the top defect class - the reference image alone cannot rule them out,
  // it can even amplify them).
  expectedCast?: string[]
  absentCast?: string[]
  coverCast?: string
  wardrobe?: string[]
}

// The vision reviewer's instructions for one candidate image.
export function buildReviewPrompt(ctx: ReviewContext): string {
  const cfg = ctx.config || {}
  return [
    "You are the quality-control reviewer for a personalised children's picture book. This illustration must pass your review before it can ship to a paying customer.",
    '',
    'BOOK CONTEXT:',
    !ctx.coverCast && animalLead(cfg) ? `- Main character: the ${animalLead(cfg)} (animal, not human). Do not accept a human protagonist.` : ctx.coverCast ? '- Cover lead and species: follow the strict cover cast below, not a generic human-child assumption.' : `- Child protagonist: ${(cfg.children || []).join(' and ') || 'a child'} (a human child)`,
    `- Supporting characters: ${(cfg.characters || []).join(', ') || 'as described'}`,
    `- Setting: ${cfg.setting || 'as described'}`,
    cfg.personal?.favouriteToy ? `- Locked recurring toy: ${cfg.personal.favouriteToy}. When the brief shows it, reject a different shape, species or colour; do not accept a substitute or a second toy as the same object.` : '',
    cfg.personal?.pets ? `- Pet: ${cfg.personal.pets}` : '',
    `- Illustration style: ${resolveImageStyle(cfg.imageStyle)}`,
    `- This image is: ${ctx.label}`,
    `- Scene brief: ${ctx.brief}`,
    ctx.wardrobe?.length ? `- Per-scene wardrobe (takes precedence over reference clothing): ${ctx.wardrobe.join('; ')}` : '',
    '',
    ctx.referenceDataUrl ? 'You are shown TWO images. IMAGE 1 is the accepted reference illustration from earlier in this book - it defines what the child, supporting characters and recurring toy look like. IMAGE 2 is the new candidate under review.' : '',
    '',
    'REJECT the candidate image if ANY of these is visible:',
    '1. ANATOMY: for every person and animal in the scene, count their eyes, ears, arms, legs, hands and fingers. Reject if any count is wrong for that creature, or if hands are mangled or fused, faces distorted or duplicated, or extra or half-formed characters appear.',
    '2. ARTIFACTS: any legible text, letters or numbers rendered inside the artwork (this book prints no words inside its illustrations - the title is added at export), garbled glyphs, watermarks or signatures; glitch patches; smeared or melted regions; abrupt style breaks inside the image.',
    '3. CONSISTENCY: characters that contradict the book context (wrong species, wrong recurring toy, two different-looking versions of the same child in one image).',
    ...(ctx.expectedCast?.length || ctx.absentCast?.length ? [
      `3a. CAST: this page is planned to show ONLY: ${(ctx.expectedCast || []).join(', ') || 'no recurring characters'}. Reject if a planned character who should be visible is missing, or if any recurring character from the book who is NOT planned for this page is visible${ctx.absentCast?.length ? ` (this page must NOT show: ${ctx.absentCast.join(', ')})` : ''}. The reference image shows how those characters look, not who belongs in this scene - a recognisable recurring character in the wrong scene is a reject even when drawn perfectly. Unnamed background strangers (a crowd, other children at nursery) are fine unless one is clearly a recurring character.`] : []),
    ctx.coverCast ? `3a. FRONT COVER CAST: ${ctx.coverCast} Reject any additional living figure or character, including pets, wildlife or background figures, even if they appear in the reference or seem natural for the setting. Supporting characters are optional.` : '',
    '3b. SPECIES-FACE MATCH: every creature\'s face must belong to its species. A human-like face on an animal body (an owl, badger, rabbit or toy with a human child\'s face) or an animal muzzle on a human body is ALWAYS a reject, even if the eye and limb counts are correct.',
    '3c. TEXT MATCH: when the scene brief or page text names clothing, colours, props or a setting (for example a yellow shirt, a dino toy, an outdoor scene), the image must match it. A mismatch a reader would notice (the text says yellow shirt, the picture shows stripes; the story is outdoors, the child wears pyjamas while the text describes day clothes) is a reject. Sleepwear is fine when the text has the child in sleepwear.',
    '3d. FOOTWEAR: check each visible human foot against the scene wardrobe first, then the scene brief and page text. When shoes, boots, sandals or slippers are specified, reject a clearly bare or sock-only foot, a missing mate on a visible foot, or a wrong type or colour. If the scene explicitly calls for bare feet or socks only, do not impose shoes. Open-toe sandals correctly show some toes. A foot hidden by the crop, bedding or a prop is not a mismatch. Never infer a change just because the reference image is from another scene or outfit.',
    ctx.referenceDataUrl && ctx.coverCast ? '4. MATCH TO REFERENCE: Each depicted cover character must be the same individual and species as in the accepted story art when that character is present there. Reject any figure that is not allowed by the cover cast.' : ctx.referenceDataUrl ? '4. MATCH TO REFERENCE: the child, each recurring supporting character and the recurring toy in IMAGE 2 must be recognisably the same individual as in IMAGE 1 - same face, hair, skin tone, outfit palette and toy design, allowing for pose, expression and the planned outfit changes named in the current scene. A redesigned character or a different-looking toy is a reject.' : '',
    `${ctx.referenceDataUrl ? '5' : '4'}. APPROPRIATENESS: anything frightening, violent or unsuitable for a bedtime story.`,
    ctx.textZone ? `${ctx.referenceDataUrl ? '6' : '5'}. TEXT ZONE: the ${describeTextZone(ctx.textZone)} of the image is reserved for printed words. Reject if any face, head, character, or important prop sits in or overlaps that area - it must read as calm, empty background.` : '',
    '',
    'Judge only what is visible. Stylisation (big heads, simple shapes, paper-cut proportions) is NOT a defect - reject only clear errors a customer would notice. Calm or empty background areas are intentional, not missing content.',
    'Return ONLY JSON: {"pass": true} or {"pass": false, "issues": ["one specific visible problem per string"]}.',
  ].filter(Boolean).join('\n')
}

// The dedicated ANATOMY inspector (23 Nov 2026 owner review: a three-armed
// child shipped past the general checklist). One focused pass per image,
// nothing but bodies - a specialist gate is harder to talk past than one
// item in a long list. Same JSON verdict contract as the general review.
export function buildAnatomyPrompt(label: string): string {
  return [
    'You are an anatomy inspector for a children\'s picture book. The illustration cannot ship to a paying customer unless every body in it is right.',
    `This image is: ${label}.`,
    '',
    'List every person, animal and toy character you can see. For EACH one, write down the count: eyes, ears, arms, legs, hands. For the MAIN child, trace each arm from the shoulder to its hand and say where every hand is and what it is doing (raised, holding the toy, waving). If a character hugs or holds something, name WHICH arm does it and account for the others. Counting shortcuts are how defects ship: two raised arms PLUS an arm around a toy is THREE arms and always a reject.',
    'Then check:',
    '1. LIMBS: exactly the right number of arms and legs for that creature, in plausible positions. Watch for limbs hidden behind bodies that reappear elsewhere, extra hands at the end of sleeves, and limbs shared between characters.',
    '2. HANDS: each visible hand has a believable shape with fingers - no fused mitts, melted fingers, or hands with far too many or too few fingers.',
    '3. FACES: one face per head, two eyes, one nose, one mouth, all in the right places - no duplicated, distorted, half-formed or misplaced features, on characters or in the background.',
    '4. STRAYS: no half-formed extra characters, floating heads, disconnected limbs or spare body parts anywhere in the scene.',
    '',
    'Judge only what is clearly visible. Stylisation (big heads, simple shapes, paper-cut proportions) is NOT a defect. A limb genuinely hidden behind a body is fine - reject only counts that are CLEARLY wrong.',
    'Return ONLY JSON: {"characters": [{"who": "...", "arms": 0, "legs": 0, "hands": 0, "arm_trace": "where each arm goes"}], "pass": true} or {"characters": [...], "pass": false, "issues": ["one specific visible anatomy problem per string"]}.',,
  ].join('\n')
}

// Largest reference image accepted from a client (a base64 data URL). A
// gpt-image-1 JPEG page is well under 1 MB of base64.
export const MAX_REFERENCE_IMAGE_CHARS = 8_000_000

// Optional client-supplied reference: an already-accepted page of this book,
// sent when one page is regenerated on its own so it keeps the same child,
// pets and toy. Only base64 image data URLs are accepted - never a remote URL
// the function would have to fetch.
export function acceptedReferenceImage(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (value.length > MAX_REFERENCE_IMAGE_CHARS) return null
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return null
  return value
}

// How one reviewer API response is read. The gate fails CLOSED on anything
// that could be a defect and open only on a genuine outage:
//  - pass:     an explicit boolean true in a complete JSON reply;
//  - reject:   an explicit false, a refusal or content filter, a truncated
//              or unreadable reply, or a 4xx (e.g. the image itself refused);
//  - unavailable: network failure, 408, 429 or 5xx. The caller retries once,
//              then keeps the image marked UNREVIEWED (never silently
//              passed); the app re-checks unreviewed art before checkout.
export type ReviewVerdict =
  | { verdict: 'pass' }
  | { verdict: 'reject'; issues: string[] }
  | { verdict: 'unavailable'; reason: string }

export function interpretReviewResponse(httpStatus: number, body: unknown): ReviewVerdict {
  if (httpStatus === 408 || httpStatus === 429 || httpStatus >= 500) {
    return { verdict: 'unavailable', reason: `review API ${httpStatus}` }
  }
  if (httpStatus >= 400) {
    return { verdict: 'reject', issues: [`the reviewer could not accept this image (HTTP ${httpStatus}); treat it as unverified`] }
  }
  const choice = (body as { choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[] })?.choices?.[0]
  if (!choice) return { verdict: 'reject', issues: ['the reviewer returned no verdict'] }
  if (choice.message?.refusal || choice.finish_reason === 'content_filter') {
    return { verdict: 'reject', issues: ['the reviewer refused to assess this image, which usually means unsuitable content'] }
  }
  if (choice.finish_reason && choice.finish_reason !== 'stop') {
    return { verdict: 'reject', issues: [`the reviewer reply was cut off (${choice.finish_reason}); the image could not be verified`] }
  }
  let parsed: { pass?: unknown; issues?: unknown }
  try {
    parsed = JSON.parse(choice.message?.content || '')
  } catch {
    return { verdict: 'reject', issues: ['the reviewer reply was not readable JSON; the image could not be verified'] }
  }
  if (parsed?.pass === true) return { verdict: 'pass' }
  if (parsed?.pass === false) {
    const issues = Array.isArray(parsed.issues) ? parsed.issues.map(String).filter(Boolean) : []
    return { verdict: 'reject', issues: issues.length ? issues : ['unspecified quality problem'] }
  }
  return { verdict: 'reject', issues: ['the reviewer gave no clear pass or fail; the image could not be verified'] }
}

// Declared text zones (23 Nov 2026 owner review: panels must sit only in
// space the art reserves for them, never over faces). The generator keeps
// the zone clear, the reviewer checks it, and export-pdf places the printed
// panel in exactly this zone.
export const TEXT_ZONES = ['top', 'top-left', 'top-center', 'top-right', 'bottom', 'bottom-left', 'bottom-center', 'bottom-right'] as const
export type TextZone = (typeof TEXT_ZONES)[number]
export function isTextZone(value: unknown): value is TextZone {
  return typeof value === 'string' && (TEXT_ZONES as readonly string[]).includes(value)
}
const TEXT_ZONE_DESCRIPTIONS: Record<TextZone, string> = {
  top: 'top band (the full width of the upper third)',
  'top-left': 'upper-left area',
  'top-center': 'upper-centre area',
  'top-right': 'upper-right area',
  bottom: 'bottom band (the full width of the lower third)',
  'bottom-left': 'lower-left area',
  'bottom-center': 'lower-centre area',
  'bottom-right': 'lower-right area',
}
export function describeTextZone(zone: TextZone): string {
  return TEXT_ZONE_DESCRIPTIONS[zone]
}

export type ImagePrompt = {
  page: number
  prompt?: string
  text?: string
  visualBrief?: string
  config?: StoryConfig
  seed?: number
  textZone?: TextZone
}

// gpt-image-1 only supports these sizes; map each page preset onto the closest one.
export const OPENAI_SIZES: Record<string, '1024x1536' | '1536x1024' | '1024x1024'> = {
  'A5 portrait': '1024x1536',
  'A4 portrait': '1024x1536',
  '210×210 mm square': '1024x1024',
  'A4 landscape': '1536x1024',
}

function orientationWord(size: string): string {
  if (size === '1536x1024') return 'landscape'
  if (size === '1024x1024') return 'square'
  return 'portrait'
}

// One style bible per request, reused verbatim for every page so the child,
// characters, palette and rendering style stay consistent across the book.
export function buildStyleBible(config: StoryConfig | undefined, size: string, pageLayout: string): string {
  const c = config || {}
  const lead = animalLead(c)
  const mainChild = c.children && c.children.length
    ? c.children.join(' and ')
    : 'the child protagonist'
  const characters = c.characters && c.characters.length
    ? c.characters.join(', ')
    : 'the supporting characters from the story'
  const setting = c.setting || 'the story setting'
  const palette = c.palette && c.palette.length
    ? c.palette.join(', ')
    : 'warm, gentle colors'
  const favouriteColour = c.personal?.favouriteColour
  const pets = c.personal?.pets

  const profile = styleProfile(c.imageStyle)
  const lines = [
    profile
      ? `Rendering style: ${resolveImageStyle(c.imageStyle)} - ${profile.technique}. This exact technique must be consistent across every page of this book.`
      : `Rendering style: ${resolveImageStyle(c.imageStyle)}, consistent across every page of this book.`,
    lead ? `Main character: the ${lead}, never a human child. Preserve the same natural face and markings on every page.` : `Main child: ${mainChild} (human child). The same child, with the same face, hair and proportions, must appear on every page they feature in. Clothing and props follow each page's story text: when the text names clothing, colours or props, they must match the text, even when that differs from earlier pages (a child can get dressed).`,
    `Supporting characters: ${characters}. Draw each animal species with its accurate natural markings and face (an owl has a feathered face and beak, a badger has black-and-white face stripes - never a human-like face on an animal), and keep each character's appearance identical on every page.`,
    c.personal?.favouriteToy ? `RECURRING OBJECT IDENTITY: the favourite toy is ${c.personal.favouriteToy}. Wherever the scene calls for it, draw this one exact toy, with the same shape, material and colour. Where it is hidden, absent or not yet found, do not show it. Never replace it with another toy or decorative object.` : '',
    pets ? `Pet companion: ${pets} (animal, not human). Keep the pet the same species, breed and coloring on every page.` : '',
    `Setting: ${setting}.`,
    `Colour palette: ${palette}${favouriteColour ? `, featuring the child's favourite colour ${favouriteColour}` : ''}.`,
    `Mood: gentle, warm, cozy and child-friendly, with soft lighting.`,
    `Composition: ${orientationWord(size)} storybook composition with important elements away from the edges (safe for print trim), no text, letters, numbers, captions or watermarks anywhere in the image.`,
    pageLayout === 'overlay'
      ? 'This page prints with a solid text band across the bottom: keep the bottom third of the scene calm, simple and uncluttered (sky, floor, grass, bedding) and keep every face and important subject fully inside the upper two-thirds - nothing important may cross the bottom-third line.'
      : 'This page prints with the artwork above a text band: keep every face and important subject inside the upper two-thirds of the image, well away from the bottom edge - the print crop trims the bottom of the artwork.',
    lead ? 'Species rule: the lead is an animal. Do not add a human protagonist.' : `Species rule: the child is always human; pets and animal characters are always animals. Never blend the two.`,
  ]

  return lines.filter(Boolean).join('\n')
}

export function pageScene(promptData: ImagePrompt): string {
  return promptData.prompt || promptData.visualBrief || 'a warm storybook scene'
}

// The image prompt for one story page. With a reference image (an accepted
// earlier page) the prompt asks for the same characters in a new scene.
export function buildPagePrompt(promptData: ImagePrompt, styleBible: string, styleAnchor: string, hasReference: boolean, cast?: { visible: string[]; absent: string[] } | null, wardrobe: string[] = []): string {
  const scene = pageScene(promptData)
  const clothes = wardrobe.length ? `EXACT WARDROBE FOR THIS SCENE (overrides reference clothing): ${wardrobe.join('; ')}.` : ''
  const feet = 'FOOTWEAR CONTINUITY: On each visible human foot show the footwear named for this scene, with the same type and colour as that outfit on adjoining pages. Put the matching shoes on both feet, not a bare or sock-only visible foot. Use bare feet or socks only when planned for this scene. Natural cropping or occlusion is fine; do not invent shoes for an animal or force feet into the frame.'
  if (hasReference) {
    return [
      `This is page ${promptData.page} of the same children's picture book as the reference image.`,
      'Keep the EXACT same characters from the reference image: the same child (same face, hair and skin tone), the same animals (same species, breed and colouring), and the same recurring props (toys, blankets, furniture). Identity stays stable; clothing and props follow this page\'s story text below - when the text names them, match the text exactly, even where it differs from the reference image.',
      'Use the same illustration style, linework, lighting and colour palette as the reference image.',
      cast ? `CAST FOR THIS PAGE: this scene shows ONLY: ${cast.visible.join(', ') || 'no recurring characters'}.${cast.absent.length ? ` Do NOT draw: ${cast.absent.join(', ')} - they are not in this scene, even if they appear in the reference image. The reference fixes how they look, not who is present.` : ''}` : '',
      '',
      'STYLE BIBLE (must match every other page exactly):',
      styleBible,
      '',
      `NEW SCENE FOR THIS PAGE (page ${promptData.page}):`,
      `Scene: ${scene}`,
      promptData.visualBrief ? `Visual brief: ${promptData.visualBrief}` : '',
      promptData.text ? `PAGE TEXT (the exact words printed on this page - the scene must agree with them):` : '',
      promptData.text ? promptData.text : '',
      '',
      'Illustrate exactly this scene in a new composition. Do not copy the reference image\'s scene - only its characters, props, style and palette.',
      promptData.textZone ? `TEXT ZONE: the printed words sit on a panel in the ${describeTextZone(promptData.textZone)} of the finished page. Keep that area calm, empty, low-contrast background (sky, grass, wall, floor) - no faces, heads, characters or important props there. Compose the scene so every face and key subject sits clearly OUTSIDE that area.` : '',
      'The image must contain no text, letters, numbers, words, captions or watermarks anywhere - illustration only.',
      clothes,
      feet,
      styleAnchor,
    ].filter(Boolean).join('\n')
  }
  return [
    'High-quality children\'s book illustration for one page of a personalised bedtime story.',
    '',
    'STYLE BIBLE (must match every other page exactly):',
    styleBible,
    '',
    `THIS PAGE (page ${promptData.page}):`,
    `Scene: ${scene}`,
    promptData.visualBrief ? `Visual brief: ${promptData.visualBrief}` : '',
    promptData.text ? `Story text on this page: "${promptData.text}"` : '',
    '',
    promptData.textZone ? `TEXT ZONE: the printed words sit on a panel in the ${describeTextZone(promptData.textZone)} of the finished page. Keep that area calm, empty, low-contrast background (sky, grass, wall, floor) - no faces, heads, characters or important props there. Compose the scene so every face and key subject sits clearly OUTSIDE that area.` : '',
    cast ? `CAST FOR THIS PAGE: this scene shows ONLY: ${cast.visible.join(', ') || 'no recurring characters'}.${cast.absent.length ? ` Do NOT draw: ${cast.absent.join(', ')} - they are not in this scene.` : ''}` : '',
    'Illustrate exactly what this page\'s story text describes, while keeping the characters, style, palette and setting from the style bible perfectly consistent with the other pages.',
    clothes,
    feet,
    styleAnchor,
  ].filter(Boolean).join('\n')
}

// The dedicated cover's prompt. The print renderer (v6, 11 Nov 2026 design
// pass) plates the art full-frame inside a white-mounted frame on a flat
// cover colour, with the title typeset above it - never on the art. So the
// cover art is a self-contained, full-bleed scene: no reserved title space,
// no calm empty zone. The rules below follow published children's-cover
// design guidance for exactly that layout: one large focal moment, a story
// cue in the upper third, one warm light, thumbnail-scale readability and
// trim safety.
export function coverCastRule(config?: StoryConfig, ledger?: SceneLedger): string {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && !!x.trim()).map(x => x.trim()) : []
  const heroes = list(config?.children)
  const declared = [...list(config?.characters), ...list([config?.personal?.pets])]
  const planned = Array.isArray(ledger?.scenes) ? ledger.scenes.flatMap(scene => list(scene?.characters)) : []
  const supporting = [...new Set([...declared, ...planned])]
  const toy = list([config?.personal?.favouriteToy])[0]
  const animal = animalLead(config)
  const lead = animal ? `only the ${animal} as lead; never add a human protagonist` : heroes.length ? heroes.join(', ') : planned.length ? 'only the lead depicted in the approved story art, preserving their actual species (no extra human child if the lead is an animal)' : config?.characters?.length ? 'the actual lead from this book, preserving their actual species; an unnamed human is only allowed if the reference actually includes one' : 'the unnamed child protagonist'
  return `Allowed on the cover: ${lead}${supporting.length ? `; optional supporting cast from this book only: ${supporting.join(', ')}` : '; no additional cast'}${toy ? `; the supplied toy ${toy} can appear only as a toy, not a new living character` : ''}. Do not invent or add people, pets, wildlife, background figures, or mascots. Do not extrapolate new characters from the setting, style, or reference.`
}

export function buildCoverPrompt(styleBible: string, styleAnchor: string, hasReference: boolean, cast = coverCastRule()): string {
  return [
    hasReference
      ? "This is the FRONT COVER of the same children's picture book as the reference image."
      : "Front cover illustration for a personalised children's picture book.",
    hasReference
      ? 'Match style, linework, lighting and colour palette. Use the reference only for the appearance of allowed figures; it does not add to the cast.'
      : '',
    '',
    'STYLE BIBLE (must match the inside pages exactly):',
    styleBible.split('\n').filter(line => !/^(Main child:|Species rule:)/.test(line)).join('\n'),
    '',
    'COVER ILLUSTRATION: a full-frame, self-contained scene. It is printed uncropped inside a frame; the title is typeset separately, outside the art.',
    '- Fill the whole square. No reserved empty area, no blank band of sky or wall, no border, frame, vignette fade or white edges. The painted scene runs to all four edges.',
    `COVER CAST LOCK: ${cast}`,
    '- ONE moment: the actual story lead alone or with an allowed supporting character, in an appealing situation from the middle of the story. A promise of the story, not a summary.',
    '- Scale: characters are large. The lead fills 60-70% of the frame height. Each face is at least one sixth of the frame width.',
    '- Placement: the lead\'s face sits just above centre, slightly left or right of the midline. If present, supporting characters touch or overlap the lead so the group forms one connected silhouette.',
    '- Gaze: the lead looks straight out or at an allowed supporting character at the reader. Never towards a frame edge.',
    '- Setting: the upper third carries one clear cue for the story type (night window and stars for bedtime, treetops for a forest adventure). Keep it simpler than an interior page: fewer objects, larger shapes, lower contrast.',
    '- Light: one light source, warm light on faces. Lightest value and strongest accent colour on the lead; background in mid-tones; corners slightly darker.',
    '- Edges: no faces, hands or important props in the outer 6%. Nothing cut in half by the edge.',
    '- THUMBNAIL TEST: at 3cm wide the lead and the mood still read.',
    '- No text, letters, numbers, logos or signature anywhere - illustration only.',
    styleAnchor,
  ].filter(Boolean).join('\n')
}

export const COVER_REVIEW_LABEL = 'the front cover of the book (a full-frame scene: the painted art fills the whole square with no reserved title space; the lead character is large and the clear focal point)'
export const COVER_REVIEW_BRIEF = 'front cover: a full-frame, self-contained scene with the painted art running to all four edges (no blank band or reserved title space), one large focal moment with the lead character filling most of the frame height, the lead\'s face just above centre, gazes into the page or out at the reader, one warm light source, and bold simple shapes that would still read at thumbnail size'

// Retry hygiene: only the LATEST rejection is fed back (stacking notes
// bloats the prompt and dilutes the scene), and the style lock is repeated
// AFTER the feedback so it stays the final word.
export function withReviewFeedback(basePrompt: string, issues: string[], styleAnchor: string): string {
  return basePrompt + `\n\nQUALITY REVIEW REJECTED THE PREVIOUS ATTEMPT: ${issues.join('; ')}. The new image must not have these problems.${styleAnchor ? '\n\n' + styleAnchor : ''}`
}

// ---- Cover art direction (per-book lettering style selection) ----
// The PDF renderer draws the exact cover lettering; the image model only
// paints the illustration. So the creative choice that remains is WHICH
// lettering style suits this story - and that choice belongs to an art
// director step, not a hardcoded default. The step answers with strict JSON
// from a bounded vocabulary (coverStyle.ts): vetted OFL typeface pairings,
// implemented treatments, and colours that must clear the plate contrast
// gate. The renderer clamps anything outside the vocabulary, so the model
// can be creative but never unsafe.
export const COVER_ART_DIRECTION_SCHEMA = `{
  "typeface": "classic | bouncy | chunky | handlettered",
  "treatment": "straight | bounce | arc",
  "titleColor": "#RRGGBB",
  "accentColor": "#RRGGBB",
  "subtitleColor": "#RRGGBB",
  "rationale": "one sentence"
}`;

// The art-direction step is an enhancement, never a gate: ANY failure
// (outage, refusal, cut-off or unreadable reply) means the cover ships with
// the default lettering, so every failure mode is 'unavailable'. Field-level
// validation is NOT done here - clampCoverStyle (coverStyle.ts) owns the
// bounded vocabulary and clamps whatever the model picked.
export type ArtDirectionVerdict =
  | { verdict: 'ok'; value: Record<string, unknown> }
  | { verdict: 'unavailable'; reason: string }

export function interpretArtDirectionResponse(httpStatus: number, body: unknown): ArtDirectionVerdict {
  if (httpStatus !== 200) return { verdict: 'unavailable', reason: `art direction API ${httpStatus}` }
  const choice = (body as { choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[] })?.choices?.[0]
  if (!choice) return { verdict: 'unavailable', reason: 'the art director returned no answer' }
  if (choice.message?.refusal || choice.finish_reason === 'content_filter') {
    return { verdict: 'unavailable', reason: 'the art director refused to answer' }
  }
  if (choice.finish_reason && choice.finish_reason !== 'stop') {
    return { verdict: 'unavailable', reason: `the art director reply was cut off (${choice.finish_reason})` }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(choice.message?.content || '')
  } catch {
    return { verdict: 'unavailable', reason: 'the art director reply was not readable JSON' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { verdict: 'unavailable', reason: 'the art director reply was not a JSON object' }
  }
  return { verdict: 'ok', value: parsed as Record<string, unknown> }
}

// The selector call is a NEW PAID completion: it runs only when explicitly
// enabled (COVER_ART_DIRECTION=on in the function's environment). Default
// OFF - deploying the code alone never turns on spend.
export function artDirectionEnabled(env: (key: string) => string | undefined): boolean {
  return (env('COVER_ART_DIRECTION') || '').trim().toLowerCase() === 'on'
}

// One model response -> the value to store on the cover item (clamped
// server-side, rationale capped), or the reason to retry/fall back.
export function artDirectionOutcome(verdict: ArtDirectionVerdict):
  | { done: true; value: Record<string, unknown> }
  | { done: false; reason: string } {
  if (verdict.verdict !== 'ok') return { done: false, reason: verdict.reason }
  const { spec, clamps } = clampCoverStyle(verdict.value)
  const rationale = typeof verdict.value.rationale === 'string' ? verdict.value.rationale.slice(0, 200) : undefined
  return { done: true, value: { ...spec, ...(rationale ? { rationale } : {}), ...(clamps.length ? { clamps } : {}) } }
}

// Stored when the selector cannot answer: the export renders default
// lettering, and the marker says why (never blocks the book).
export const ART_DIRECTION_SKIPPED: Record<string, unknown> = { skipped: true, reason: 'art direction unavailable; default lettering used' }

export function buildCoverArtDirectionPrompt(config: StoryConfig, title: string): string {
  const story = [
    title.trim() ? `Title: ${title}` : 'Title: not supplied to you - the family\'s own title is lettered at export and you cannot see it. Art-direct for the STORY and the attached artwork, not for specific words.',
    `Story type: ${config.storyType || 'a gentle adventure'}`,
    `Setting: ${config.setting || 'as described'}`,
    config.palette?.length ? `Palette: ${config.palette.join(', ')}` : '',
    config.personal?.favouriteColour ? `Favourite colour: ${config.personal.favouriteColour}` : '',
  ].filter(Boolean).join('\n');
  return [
    'You are the art director for a personalised children\'s picture book. Choose the cover LETTERING STYLE for this specific story - the printing press draws the exact letters, so your job is taste: which typeface pairing, treatment and colours make THIS cover feel designed for THIS child, not templated.',
    '',
    'THE BOOK:',
    story,
    '',
    'The finished cover illustration for this book is ATTACHED. Read its mood and its actual colours: the lettering must belong to THIS artwork, not to a generic template.',
    '',
    'Answer with ONLY a JSON object, no prose, in exactly this shape:',
    COVER_ART_DIRECTION_SCHEMA,
    '',
    'RULES:',
    '- typeface: "bouncy" (rounded Fredoka + Caveat script) suits playful, silly, toddler-energy stories; "chunky" (Baloo 2 + Patrick Hand) suits bold adventures; "handlettered" (Caveat script + Patrick Hand) suits gentle, bedtime, keepsake stories; "classic" (Nunito) suits traditional tales. Pick what fits the story - never default to classic out of caution.',
    '- treatment: "bounce" gives each title letter a small playful tilt and bob (suits lively stories); "arc" curves the title gently upward (suits warm, classic feel); "straight" suits calm or elegant covers. Match the story\'s energy.',
    '- Colours: pick them FROM the attached illustration - deepen a colour actually visible in the art (a rug, a toy, a dress, a sky). titleColor carries the title; accentColor picks out the ampersand and the final word; subtitleColor sits under the title. Every colour must be dark enough to read clearly on cream paper (#FFF9F0) - deep jewel tones, never pastels.',
    '- Colours must harmonise with each other and the palette; two colours maximum plus ink is usually right.',
    '- Vary your choices across books: siblings\' books, and different story types, should not all get the same look.',
  ].join('\n')
}

// ---- Back-cover spot art (v6) ----
// A small spot image plated on the back cover: the companion or comfort
// object in a closing beat, WITHOUT the child. The front cover stays the
// hero, and a second rendition of the child's face risks not matching the
// front. The subject is chosen deterministically: the first character with
// a pet/toy/companion entry, otherwise the setting alone.
export function pickBackCoverSubject(characters: string[], setting?: string): string {
  const companion = (characters ?? []).map((c) => (c || '').trim()).find(Boolean);
  if (companion) return companion;
  const s = (setting || '').trim();
  return s || 'the story\'s little world';
}

export function buildBackCoverPrompt(styleBible: string, styleAnchor: string, subject: string, finalPageImagePrompt: string, hasReference: boolean): string {
  return [
    hasReference
      ? "This is the BACK COVER spot illustration of the same children's picture book as the reference image."
      : "Back cover spot illustration for a personalised children's picture book.",
    hasReference
      ? 'Match style, linework, lighting and colour palette. Use the reference only for the appearance of allowed figures; it does not add to the cast.'
      : '',
    '',
    'STYLE BIBLE (must match the inside pages exactly):',
    styleBible,
    '',
    'BACK COVER SPOT ILLUSTRATION: a quiet closing image, plated small on the back cover.',
    `- Subject: ${subject} only, in a calm end-of-story state taken from the final page: ${finalPageImagePrompt || 'the story\'s gentle final scene'}. The main child does NOT appear.`,
    '- One subject, centred, wholly inside the middle 60% of the frame, full silhouette visible with space around it.',
    '- Background: one soft, continuous tone from the last scene (dim bedroom blue, dusk grass), filling the square to every edge. No second character, no clutter, no horizon line through the subject.',
    '- Mood: settled, sleepy or content. Lower contrast and slightly dimmer than the front cover.',
    '- Corners are throwaway; the subject stays central.',
    '- No text, letters, numbers, logos, borders or frames anywhere - illustration only.',
    styleAnchor,
  ].filter(Boolean).join('\n')
}

export const BACK_COVER_REVIEW_LABEL = 'the back cover spot illustration (one companion or object alone in a calm closing beat, centred, on a soft single-tone background; the main child must NOT appear)'
export const BACK_COVER_REVIEW_BRIEF = 'back cover: one companion or comfort object alone in a settled, end-of-story mood, centred with its full silhouette visible, on a soft single-tone background, matching the style bible, with no text and no sign of the main child'
