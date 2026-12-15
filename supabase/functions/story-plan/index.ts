import { animalLead } from '../_shared/animalLead.ts'
import { canonicalCastContext } from '../story-write/bookDraft.ts';
import { storyModelOptions, TRIAL_STORY_PAGES, useNextModels } from '../_shared/modelTrial.ts';
import { sceneGateVerdict, sceneLedgerIssues, SCENE_PLAN_INSTRUCTIONS } from '../_shared/sceneLedger.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { AuthError, requireUser, serviceClient, unauthorisedResponse } from "../_shared/auth.ts"
import { getCorsHeaders } from "../_shared/cors.ts"
import { validateStoryConfig, coerceChapterPlan } from "../_shared/validation.ts"
import { moderateFreeText } from "../_shared/moderation.ts"
import { checkAndRecordUsage, tooManyRequestsResponse } from "../_shared/usage.ts"
import { wordRange } from "../_shared/textContract.ts"
import { claimBook, bookPaymentRequired } from "../_shared/bookGate.ts"
import { coerceFormatSuggestion } from "./format.ts"
import { STORY_SHAPE_INSTRUCTIONS } from "./planPrompt.ts"

// Vocabulary note for story types whose everyday meaning is ambiguous.
// "Going to nursery" means childcare - the place a child goes to during the
// day - not the baby's bedroom at home. Scoped to that exact phrase: other
// "nursery" settings (e.g. a baby's room) are left alone.
export function storyTypeNote(storyType?: string): string {
  return storyType && /going to nursery/i.test(storyType.trim())
    ? `- Note: in this story "nursery" means nursery school / childcare - the place the child goes to during the day, with carers and other children. It does NOT mean the child's bedroom at home.`
    : '';
}

// Guest plan preview rate limit (deferred sign-up): a few plans per IP per
// day, recorded in the guest_plan_usage table via the service client (RLS has
// no anonymous access; only edge functions write it). Fails closed: if the
// counter cannot run, the preview is refused rather than the model call
// leaking.
const GUEST_PLAN_DAILY_LIMIT = 3
async function checkAndRecordGuestPlan(ip: string): Promise<string | null> {
  try {
    const service = serviceClient()
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { count, error } = await service
      .from('guest_plan_usage')
      .select('id', { count: 'exact', head: true })
      .eq('ip', ip)
      .gte('created_at', since)
    if (error) throw error
    if ((count ?? 0) >= GUEST_PLAN_DAILY_LIMIT) {
      return 'You have made a few story plans already today. Create a free account to keep going.'
    }
    const { error: insertError } = await service.from('guest_plan_usage').insert({ ip })
    if (insertError) throw insertError
    return null
  } catch (limitError) {
    console.error('Guest plan rate limit unavailable', limitError)
    return 'Story previews are unavailable right now. Please try again in a little while.'
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let user
    let guestIp: string | null = null
    try {
      user = await requireUser(req)
    } catch (authError) {
      if (authError instanceof AuthError) {
        // Deferred sign-up: guests may preview a story plan before creating
        // an account. Writing the text and illustrating stay account-gated;
        // guest plans are rate-limited per IP above so the preview cannot
        // become a free-generation leak.
        user = null
        guestIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
      } else {
        throw authError
      }
    }

    const { config, storyId } = await req.json()

    const validationError = validateStoryConfig(config)
    if (validationError) {
      return new Response(JSON.stringify({ error: validationError }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const nextModel = useNextModels((key) => Deno.env.get(key), user?.id);
    if (nextModel && config.lengthPages !== TRIAL_STORY_PAGES) {
      return new Response(JSON.stringify({ error: 'The model pilot uses exactly six story pages.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const moderationError = await moderateFreeText({
      storyType: config.storyType,
      setting: config.setting,
      themeCustom: config.themeCustom || undefined,
      children: (config.children || []).join(', '),
      characters: (config.characters || []).join(', '),
      town: config.personal?.town,
      favouriteToy: config.personal?.favouriteToy,
      favouriteColour: config.personal?.favouriteColour,
      pets: config.personal?.pets,
      dedication: config.personal?.dedication,
    })
    if (moderationError) {
      return new Response(JSON.stringify({ error: moderationError }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (user) {
      if (!await claimBook(serviceClient(), user.id, storyId)) return bookPaymentRequired(corsHeaders)

      const limitMessage = await checkAndRecordUsage(serviceClient(), user.id, 'story', 1)
      if (limitMessage) {
        return tooManyRequestsResponse(corsHeaders, limitMessage)
      }

      console.log('Story plan request: user', user.id, 'pages', config.lengthPages)
    } else {
      const guestLimit = await checkAndRecordGuestPlan(guestIp || 'unknown')
      if (guestLimit) {
        return tooManyRequestsResponse(corsHeaders, guestLimit)
      }
      console.log('Guest story plan preview: ip', guestIp, 'pages', config.lengthPages)
    }

    const openaiKey = Deno.env.get('OPENAI_API_KEY')

    if (!openaiKey) {
      console.error('OpenAI API key not configured')
      throw new Error('OpenAI API key not configured. Add OPENAI_API_KEY to your environment variables.')
    }

    // Generate style bible
    // Per-page word targets come from the shared text contract. In auto mode
    // the format is chosen in this same call, so plan for the smaller
    // capacity; story-write re-applies the contract for the chosen format.
    const planRange = wordRange(config.readingLevel, config.formatMode === 'auto' ? undefined : config.pageSize)

    const lead = animalLead(config)
    const styleBible = {
      palette: config.palette,
      heroDescription: config.children.length > 0 
        ? `A friendly child named ${config.children[0]} with warm features`
        : lead ? `An unnamed ${lead} with warm, expressive features; no human protagonist` : "A friendly child with warm, expressive features",
      clothing: "Comfortable, age-appropriate clothing in soft colors",
      moodWords: ["gentle", "warm", "magical", "cozy", "wonder"],
      renderingStyle: typeof config.imageStyle === 'string' ? config.imageStyle : config.imageStyle.other,
      compositionNotes: "Keep important elements away from edges, safe for trim and gutter"
    }

    // Generate story outline
    const outlinePrompt = `Create a ${config.lengthPages}-page children's story outline for:
- Theme: ${config.themePreset || config.themeCustom}
- Color Palette: ${config.palette.join(', ')}
- Setting: ${config.setting}
- Characters: ${config.characters.join(', ')}
- Story type: ${config.storyType}
${storyTypeNote(config.storyType)}
- Reading level: ${config.readingLevel}
- Narration Style: ${config.narrationStyle}
- Educational focus: ${config.educationalFocus || 'none'}
- Children's names: ${config.children.join(', ') || 'generic hero'}
- Image Style: ${typeof config.imageStyle === 'string' ? config.imageStyle : config.imageStyle.other}

Personal Details to Include:
- Town/City: ${config.personal.town || 'a lovely town'}
- Favorite Toy: ${config.personal.favouriteToy || 'their favorite toy'}
- Favorite Color: ${config.personal.favouriteColour || 'bright colors'}
${config.personal.pets ? `- Pets: ${config.personal.pets}` : ''}
${config.personal.dedication ? `- Dedication: ${config.personal.dedication}` : ''}

CONTINUITY & CAST LOCK (owner direction 23 Nov 2026 - a book that contradicts itself is unsellable):
- Open with a CHARACTER & PROP BIBLE: one locked line per character and recurring prop (species/breed, age, hair, face, outfit, colour) using the details above. Then repeat those locked descriptions VERBATIM in every page's imagePrompt - never paraphrase, never invent new props or outfits mid-book.
- Wardrobe follows time of day: one outfit per part of day (e.g. pyjamas only at home in the morning; a daytime outfit once dressed). Never show pyjamas outside or at a day activity.
- One comfort object only: pick a single toy (the favourite toy above, if given), name it once, and keep that exact name and description on every page it appears. It never changes colour, species or form.
- Pets obey the setting: a pet stays where it belongs (e.g. the dog stays home during nursery/school hours and greets the child on return). Never place a pet somewhere it could not be.
- Time-of-day arc: keep lighting and activity chronological across the book (morning -> day -> evening). No bedtime phrasing in morning or daytime scenes.
- Rhyme & voice: if the narration style or story type calls for rhyme, write in a consistent AABB or ABCB ballad meter with TRUE rhymes only (no near-rhymes), readable aloud without stumbling. Keep one consistent POV (third-person limited on the lead) across every page.
- Negative space: every imagePrompt must name where clean, uncluttered, low-contrast space is left for printed text (e.g. 'soft empty sky in the upper third'), so no page needs a blank text-only plate.

CRITICAL READING LEVEL REQUIREMENTS:
${config.readingLevel === 'Read-aloud 0–2' ?
  `- Write ${planRange.min}-${planRange.max} words per page
- 2-4 very short lines; the pictures carry the meaning, the words are for reading ALOUD to a baby
- Fill the page with familiar objects, sounds to join in (thump thump, beep beep) and ONE repeated refrain across the book
- Name feelings simply and warmly
- Example: "Thump, thump, thump.
Ivy's tail is drumming the rug.
Good morning, Ivy!"` :
config.readingLevel === 'Toddler 2–3' ? 
  `- Write ${planRange.min}-${planRange.max} words per page\n- Use simple 2-5 word sentences\n- Repeat key phrases for comfort\n- Focus on basic concepts (colors, animals, actions)\n- Use familiar, concrete words\n- Example: "Big red ball. Ball is round. Ball bounces high. Fun, fun, fun!"` :
config.readingLevel === 'Early 4–5' ?
  `- Write ${planRange.min}-${planRange.max} words per page\n- Use simple 3-6 word sentences\n- Include repetitive, rhythmic language\n- Focus on everyday experiences\n- Use descriptive but simple words\n- Example: "The little girl ran fast. She ran to the big tree. The tree had green leaves. Pretty, pretty leaves!"` :
config.readingLevel === 'Primary 6–8' ?
  `- Write ${planRange.min}-${planRange.max} words per page\n- Use 4-8 word sentences\n- Include basic adjectives and simple dialogue\n- Focus on clear story progression\n- Use slightly more complex vocabulary\n- Example: "Sarah found a beautiful butterfly in the garden. It had bright orange wings with black spots."` :
  '- Adjust complexity to specified reading level\n- Keep vocabulary and sentence structure appropriate'}

${STORY_SHAPE_INSTRUCTIONS}

Create exactly ${config.lengthPages} pages. Each page should have:
- Page number (1 to ${config.lengthPages})
- Word target based on reading level above
- Visual brief (what happens visually)
- Detailed image prompt for ${styleBible.renderingStyle} illustration that includes the specific characters, setting, and color palette

${SCENE_PLAN_INSTRUCTIONS}

${config.bookType === 'chaptered' ? `CHAPTER BOOK STRUCTURE (required): this is a chapter book in exactly ${config.chapterCount} chapters. Each chapter is exactly ${config.lengthPages / config.chapterCount} pages.
- Tell one continuous story across the whole book; each chapter ends on a small cliffhanger or question that the next chapter answers.
- The first page of each chapter opens with that chapter's title in the narration.
- Keep the same characters, setting, and one continuous scene ledger across all chapters.
- Include a chapters array in the JSON: [{"number": 1, "title": "...", "startPage": 1, "endPage": ${config.lengthPages / config.chapterCount}}, ...] covering every page 1 to ${config.lengthPages} in order, with a short evocative title per chapter.
` : ''}
${canonicalCastContext(config, null)}

Make sure to incorporate the personal details naturally throughout the story and use the specified narration style.

${config.formatMode === 'auto' ? `BOOK FORMAT CHOICE (required): choose the printed page shape and layout that best fit THIS particular story - its type, audience age, mood, and page count. Do not default to one answer; different stories suit different formats.
- pageSize must be exactly one of: "A5 portrait" (classic small storybook, suits longer text for confident readers), "A4 portrait" (large portrait pages), "210×210 mm square" (the classic modern picture-book shape), "A4 landscape" (wide pages for big cinematic scenes and read-aloud story-time books).
- pageLayout must be exactly one of: "split" (picture above, words below - easiest for very young children and text-heavier pages) or "overlay" (full-page illustration with words on top - immersive modern picture-book look).
- Give a short friendly reason (one sentence) a parent will understand.` : ''}

Return as JSON with a pages array containing page, wordCount, visualBrief, and imagePrompt fields${config.bookType === 'chaptered' ? `, plus the chapters array described above` : ''}${config.formatMode === 'auto' ? `, plus a format object containing pageSize, pageLayout, and reason` : ''}.`

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...storyModelOptions(nextModel),
        messages: [
          {
            role: 'system',
            content: 'You are a children\'s book planning expert. Create engaging, safe, and age-appropriate story outlines with detailed, vivid image prompts. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: outlinePrompt
          }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 6000,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('OpenAI API error:', errorText)
      throw new Error(`OpenAI API error: ${response.status} ${errorText}`)
    }

    const aiResponse = await response.json()
    const rawContent = aiResponse?.choices?.[0]?.message?.content

    if (!rawContent) {
      console.error('Story plan model returned no content', aiResponse)
      throw new Error('Story planner returned no outline. Please try again.')
    }

    let outlineData

    try {
      outlineData = JSON.parse(rawContent)
    } catch (parseError) {
      console.error('Failed to parse outline JSON', parseError, rawContent)
      throw new Error('Failed to parse outline from the language model. Review the prompt formatting or try again.')
    }

    if (!outlineData?.pages || !Array.isArray(outlineData.pages)) {
      throw new Error('Story planner returned an unexpected shape.');
    }

    if (outlineData.pages.length !== config.lengthPages || outlineData.pages.some((p: {page:number},i:number)=>!p || p.page!==i+1)) throw new Error('Story outline pages are missing or out of order.');
    const sceneIssues = sceneLedgerIssues(outlineData.sceneLedger, config.lengthPages);
    const planGate = sceneGateVerdict(sceneIssues.length, outlineData.sceneLedger == null, (k)=>Deno.env.get(k));
    if (planGate === 'warn-allow') console.warn('SCENE_GATE_MODE=permissive: returning scene-less outline to a stale client', sceneIssues);
    if (planGate === 'reject') return new Response(JSON.stringify({error:'The scene plan needs review before writing or drawing. No automatic paid retry was made.', code:'SCENE_PLAN_REVIEW_REQUIRED', draftOutline:outlineData, styleBible, format:config.formatMode === 'auto' ? coerceFormatSuggestion(outlineData.format) : null, issues:sceneIssues}), {status:422,headers:{...corsHeaders,'Content-Type':'application/json'}});
    // Auto format mode: pass through the planner's format suggestion when it is
    // a valid object. The client validates the values against its canonical
    // lists and falls back to a per-book heuristic when absent or invalid.
    const formatSuggestion = config.formatMode === 'auto' ? coerceFormatSuggestion(outlineData.format) : null
    delete outlineData.format

    // Chapter books: the planner must return a clean chapter map covering
    // every page; normalise it here so downstream steps can trust the shape.
    if (config.bookType === 'chaptered') {
      const chapters = coerceChapterPlan(outlineData.chapters, config.lengthPages, config.chapterCount)
      if (!chapters) {
        throw new Error('The chapter plan came back incomplete. Please try again.')
      }
      outlineData.chapters = chapters
    } else {
      delete outlineData.chapters
    }

    return new Response(
      JSON.stringify({
        outline: outlineData,
        styleBible,
        format: formatSuggestion
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )

  } catch (error) {
    console.error('Story plan error:', error)
    return new Response(
      JSON.stringify({ error: (error instanceof Error ? error.message : 'Unexpected server error') }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
