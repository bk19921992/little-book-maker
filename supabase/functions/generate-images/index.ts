import { JOB_ID, readImageJobStatus } from './jobStatus.ts'
import { MAX_CHAPTER_PAGES } from '../_shared/bookLength.ts'
import { NEXT_IMAGE_MODEL, TRIAL_ATTEMPTS_PER_IMAGE, TRIAL_IMAGE_CALLS, useNextModels } from '../_shared/modelTrial.ts';
import { imageSceneIssues, pageCast, sceneContext, sceneGateVerdict, sceneWardrobe, type SceneLedger } from '../_shared/sceneLedger.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { AuthError, requireUser, serviceClient, unauthorisedResponse } from "../_shared/auth.ts"
import { getCorsHeaders } from "../_shared/cors.ts"
import { claimBook, bookPaymentRequired } from "../_shared/bookGate.ts"
import { checkAndRecordUsage, tooManyRequestsResponse } from "../_shared/usage.ts"
import { buildItems, canAnchorIllustrations, MAX_ATTEMPTS, runStep, summarise, type AttemptWorker } from "./jobs.ts"
import { SupabaseJobStore } from "./jobStore.ts"
import { acceptedReferenceImage, BACK_COVER_REVIEW_BRIEF, BACK_COVER_REVIEW_LABEL, buildAnatomyPrompt, buildBackCoverPrompt, buildCoverArtDirectionPrompt, buildCoverPrompt, buildPagePrompt, buildReviewPrompt, buildStyleBible, coverCastRule, COVER_REVIEW_BRIEF, COVER_REVIEW_LABEL, pickBackCoverSubject, type ImagePrompt, ART_DIRECTION_SKIPPED, artDirectionEnabled, artDirectionOutcome, interpretArtDirectionResponse, interpretReviewResponse, OPENAI_SIZES, pageScene, type ReviewVerdict, type ReviewContext, type StoryConfig, styleProfile, withReviewFeedback } from "./prompts.ts"
import { ART_DIRECTION_TEST_MODEL, isServiceRoleRequest, runArtDirectionSelfTest } from "./artDirectionTest.ts"
import { buildBlurbPrompt, validateBlurb } from "../_shared/blurb.ts"
import { attemptsPerImage, editImageWithReference, generateOneImage, preflightImageRequest, resolveImageModel, resolveImageQuality, resolveImageSize } from "./openai.ts"
import { CHARACTER_PHOTOS_BUCKET, photoReferenceClause, photoReferenceDataUrl, primaryPhotoCharacter, sceneMentionsCharacter } from "../_shared/characterPhotoReference.ts"

interface ImageReview {
  pass: boolean
  issues: string[]
  skipped?: boolean
}

// Vision QA gate: a review model inspects every generated image BEFORE it can
// ship. Geometry QA (export-pdf) can measure bands and tiers but cannot see a
// three-eyed doll - this layer catches anatomy/artifact/consistency defects.
// A reviewer API outage never blocks the pipeline (marked skipped, surfaced in
// the response); a found defect DOES - the page is regenerated with the
// rejection reasons fed back, up to MAX_IMAGE_ATTEMPTS total tries.
async function reviewImage(openaiKey: string, reviewModel: string, imageDataUrl: string, ctx: ReviewContext): Promise<ImageReview> {
  const reviewPrompt = buildReviewPrompt(ctx)

  // One retry on an outage; every other outcome is decided by
  // interpretReviewResponse (fails closed on anything but an explicit pass).
  for (let call = 1; call <= 2; call++) {
    let verdict: ReviewVerdict
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: reviewModel,
          messages: [{ role: 'user', content: [
            { type: 'text', text: reviewPrompt },
            ...(ctx.referenceDataUrl ? [{ type: 'image_url', image_url: { url: ctx.referenceDataUrl, detail: 'high' } }] : []),
            { type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } },
          ] }],
          // Room for a long issues list: a reply cut off mid-JSON is a reject.
          max_completion_tokens: 1200,
          response_format: { type: 'json_object' },
        }),
      })
      const body = await response.json().catch(() => null)
      verdict = interpretReviewResponse(response.status, body)
    } catch (networkError) {
      verdict = { verdict: 'unavailable', reason: networkError instanceof Error ? networkError.message : String(networkError) }
    }
    if (verdict.verdict === 'pass') return { pass: true, issues: [] }
    if (verdict.verdict === 'reject') return { pass: false, issues: verdict.issues }
    console.error(`Review unavailable for ${ctx.label} (call ${call}): ${verdict.reason}`)
    if (call === 1) await new Promise((r) => setTimeout(r, 1500))
  }
  // Genuine outage: keep the image but mark it UNREVIEWED. It is surfaced
  // to the client, which re-checks it before checkout - never silently passed.
  return { pass: true, issues: [], skipped: true }
}

// Dedicated anatomy pass: a second, specialist vision call that checks only
// limbs, hands, faces and stray body parts. Runs AFTER the general review;
// a candidate ships only when both pass (23 Nov 2026 owner review).
async function anatomyImage(openaiKey: string, reviewModel: string, imageDataUrl: string, label: string): Promise<ImageReview> {
  const anatomyPrompt = buildAnatomyPrompt(label)
  for (let call = 1; call <= 2; call++) {
    let verdict: ReviewVerdict
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: reviewModel,
          messages: [{ role: 'user', content: [
            { type: 'text', text: anatomyPrompt },
            { type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } },
          ] }],
          max_completion_tokens: 1200,
          response_format: { type: 'json_object' },
        }),
      })
      const body = await response.json().catch(() => null)
      verdict = interpretReviewResponse(response.status, body)
    } catch (networkError) {
      verdict = { verdict: 'unavailable', reason: networkError instanceof Error ? networkError.message : String(networkError) }
    }
    if (verdict.verdict === 'pass') return { pass: true, issues: [] }
    if (verdict.verdict === 'reject') return { pass: false, issues: verdict.issues }
    console.error(`Anatomy review unavailable for ${label} (call ${call}): ${verdict.reason}`)
    if (call === 1) await new Promise((r) => setTimeout(r, 1500))
  }
  return { pass: true, issues: [], skipped: true }
}

// The full gate for one candidate image: general quality review, then the
// dedicated anatomy pass when the general review accepts. Rejections merge
// into one issues list that feeds the next attempt's prompt; an outage in
// EITHER pass marks the image unreviewed (never silently passed).
async function reviewCandidate(openaiKey: string, reviewModel: string, imageDataUrl: string, ctx: ReviewContext): Promise<ImageReview> {
  const general = await reviewImage(openaiKey, reviewModel, imageDataUrl, ctx)
  if (!general.pass) return general
  const anatomy = await anatomyImage(openaiKey, reviewModel, imageDataUrl, ctx.label)
  if (!anatomy.pass) return anatomy
  return { pass: true, issues: [], ...(general.skipped || anatomy.skipped ? { skipped: true } : {}) }
}

// Cover art direction: once the cover illustration has PASSED the vision
// gate, the same class of model art-directs the lettering for THIS cover. It
// sees the actual accepted artwork (not just the text config) and answers
// from a bounded vocabulary; the answer is clamped server-side BEFORE it is
// stored, so the model can be creative but never unsafe. Like the reviewer,
// an outage never blocks the book: the result is marked skipped and the
// export renders the default lettering.
// One bounded call: the accepted cover art is ALREADY persisted when this
// runs (jobs.ts persist-first), so there is no retry loop to stretch the
// step - a slow or failed selector simply ships default lettering.
const ART_DIRECTION_TIMEOUT_MS = 30_000

async function directCoverStyle(openaiKey: string, reviewModel: string, coverImageUrl: string, config: StoryConfig | undefined, title?: string): Promise<Record<string, unknown>> {
  // The WHOLE optional step is fail-soft, prompt build and clamp included:
  // any failure ships default lettering. Styling trouble must NEVER reject
  // or regenerate the already-accepted cover artwork (that art cost money).
  try {
    const prompt = buildCoverArtDirectionPrompt(config || {}, title || '')
    let verdict
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: reviewModel,
          messages: [{ role: 'user', content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: coverImageUrl } },
          ] }],
          max_completion_tokens: 400,
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(ART_DIRECTION_TIMEOUT_MS),
      })
      const body = await response.json().catch(() => null)
      verdict = interpretArtDirectionResponse(response.status, body)
    } catch (networkError) {
      verdict = { verdict: 'unavailable' as const, reason: networkError instanceof Error ? networkError.message : String(networkError) }
    }
    const outcome = artDirectionOutcome(verdict)
    if (outcome.done) {
      console.log(`Cover art direction: ${JSON.stringify(outcome.value)}`)
      return outcome.value
    }
    console.error(`Cover art direction unavailable: ${outcome.reason}`)
    return ART_DIRECTION_SKIPPED
  } catch (unexpected) {
    console.error('Cover art direction failed unexpectedly; default lettering used:', unexpected)
    return ART_DIRECTION_SKIPPED
  }
}

// What a job stores once for all its items.
type JobRequest = {
  illustrationModel?: string
  pageSize: string
  pageLayout: string
  size: string
  config?: StoryConfig
  title?: string
  // The job owner's id, recorded at start so a later step can prove photo
  // ownership before reading the private bucket.
  userId?: string
  // The declared whole-book scene plan, stored so every step's review gate
  // can enforce this page's cast (who must be visible, who must not).
  sceneLedger?: SceneLedger
}


// One generate -> review attempt for one job item: the same prompts, edit
// fallback and review as the single-request path below.
function jobWorker(openaiKey: string): AttemptWorker<JobRequest, ImagePrompt> {
  // Resolved lazily once per invocation: the owner's photo reference for
  // this job's anchor character, or null. A resolve failure never fails the attempt.
  let photoPromise: Promise<{ character: string; dataUrl: string } | null> | null = null
  const resolvePhoto = (request: JobRequest) => {
    if (!photoPromise) {
      photoPromise = (async () => {
        if (!request.userId) return null
        const anchor = primaryPhotoCharacter(request.config)
        if (!anchor) return null
        const dataUrl = await photoReferenceDataUrl(async (path) => {
          const { data } = await serviceClient().storage.from(CHARACTER_PHOTOS_BUCKET).download(path)
          return data
        }, request.userId, anchor.ref).catch((e) => { console.error('Photo reference resolve failed:', e); return null })
        return dataUrl ? { character: anchor.character, dataUrl } : null
      })()
    }
    return photoPromise
  }
  return async ({ request, item, reference, feedback }) => {
    const env = (key: string) => Deno.env.get(key)
    const model = request.illustrationModel || resolveImageModel(env)
    const quality = resolveImageQuality(env)
    const reviewModel = request.illustrationModel === NEXT_IMAGE_MODEL ? 'gpt-4.1' : Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1'
    const styleBible = buildStyleBible(request.config, request.size, request.pageLayout || 'split')
    const styleAnchor = styleProfile(request.config?.imageStyle)?.anchor || ''
    const isCover = item.page === null || !item.prompt
    // A photo-backed character anchors likeness on the pages whose scene
    // actually features them; other pages chain off earlier art as before.
    const photo = isCover ? null : await resolvePhoto(request)
    const sceneText = item.prompt ? `${item.prompt.prompt || ''} ${item.prompt.visualBrief || ''} ${item.prompt.text || ''}` : ''
    const usePhoto = !!photo && sceneMentionsCharacter(sceneText, photo.character)
    const cast = isCover ? null : pageCast(request.sceneLedger, item.page!)
    const wardrobe = isCover ? [] : sceneWardrobe(request.sceneLedger, item.page!)
    const coverCast = isCover ? coverCastRule(request.config, request.sceneLedger) : undefined
    const base = isCover
      ? buildCoverPrompt(styleBible, styleAnchor, !!reference, coverCast)
      : usePhoto
        ? `${buildPagePrompt(item.prompt!, styleBible, styleAnchor, false, cast, wardrobe)}\n${photoReferenceClause(photo!.character)}`
        : buildPagePrompt(item.prompt!, styleBible, styleAnchor, !!reference, cast, wardrobe)
    const prompt = feedback?.length ? withReviewFeedback(base, feedback, styleAnchor) : base
    const activeReference = usePhoto ? photo!.dataUrl : reference
    const label = isCover ? 'cover' : `page ${item.page}`
    console.log(`Job attempt ${item.attempts + 1} for ${label} with model ${model} (${request.size}, ${quality}${activeReference ? (usePhoto ? ', with photo reference' : ', with reference') : ''})`)

    let url: string
    if (activeReference) {
      // Fail closed: a failed reference edit fails this attempt with the real
      // error. Never fall back to plain generation - that would silently drop
      // the character reference and could retry a moderation or
      // invalid-request rejection as a second paid call.
      url = await editImageWithReference(openaiKey, model, request.size, quality, prompt, activeReference)
    } else {
      url = await generateOneImage(openaiKey, model, request.size, quality, prompt)
    }
    const review = await reviewCandidate(openaiKey, reviewModel, url, {
      label: isCover ? COVER_REVIEW_LABEL : label,
      // The reviewer sees the page's printed words as well as the scene
      // brief, so text/image drift (named clothing, props, setting) is
      // actually checked - the image prompt alone never contained them.
      brief: isCover ? COVER_REVIEW_BRIEF : pageScene(item.prompt!) + (item.prompt!.text ? `\nPage text: ${item.prompt!.text}` : ''),
      config: request.config,
      coverCast,
      wardrobe,
      ...(!isCover && item.prompt?.textZone ? { textZone: item.prompt.textZone } : {}),
      ...(cast?.visible.length ? { expectedCast: cast.visible } : {}),
      ...(cast?.absent.length ? { absentCast: cast.absent } : {}),
      referenceDataUrl: activeReference || undefined,
    })
    const checked = request.illustrationModel === NEXT_IMAGE_MODEL && review.skipped
      ? { pass: false, issues: ['The pilot stops if the picture checker is unavailable. No automatic regeneration was made.'] }
      : review;
    return { url, review: checked }
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()

    // One-shot art-direction self-test: service-role only, one paid selector
    // call against one already-accepted cover, atomically claimed so repeats
    // can never spend twice. Sits BEFORE user auth (the bearer is the
    // service key, not a user JWT) and never reads COVER_ART_DIRECTION -
    // the production gate stays off for the whole test.
    if (body.action === 'art-direction-selftest') {
      const json = (payload: unknown, status = 200) =>
        new Response(JSON.stringify(payload), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      if (!isServiceRoleRequest(req, (key) => Deno.env.get(key))) return unauthorisedResponse(corsHeaders)
      if (typeof body.jobId !== 'string' || !JOB_ID.test(body.jobId)) return json({ error: 'Unknown illustration job.' }, 400)
      const openaiKey = Deno.env.get('OPENAI_API_KEY')
      if (!openaiKey) throw new Error('OPENAI_API_KEY is required. Add it to your Supabase function secrets.')
      const result = await runArtDirectionSelfTest({
        db: serviceClient(),
        openaiKey,
        // Fixed model - never an env override - so the quoted cost cap
        // (computed against gpt-4.1 list pricing) is the real bound.
        model: ART_DIRECTION_TEST_MODEL,
        jobId: body.jobId,
        // Route stays inert until ART_DIRECTION_TEST_JOB_ID is set to the
        // one approved job; unset env = disabled by default.
        boundJobId: Deno.env.get('ART_DIRECTION_TEST_JOB_ID'),
      })
      return json(result.body, result.status)
    }

    let user
    try {
      user = await requireUser(req)
    } catch (authError) {
      if (authError instanceof AuthError) return unauthorisedResponse(corsHeaders)
      throw authError
    }

    const { pageSize, pageLayout, prompts, includeCover } = body

    const openaiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiKey) {
      throw new Error('OPENAI_API_KEY is required. Add it to your Supabase function secrets.')
    }

    // Review-only mode: re-run the vision QA gate over already-generated
    // images (data URLs) without generating anything and without consuming
    // image usage. Used to audit existing books and to prove the gate catches
    // known-bad art.
    const reviewOnly = Array.isArray(body.reviewImages) ? body.reviewImages : null
    if (reviewOnly) {
      console.log('Review-only request: user', user.id, 'images', reviewOnly.length)
      const reviewModel0 = Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1'
      const reviews = []
      for (const item of reviewOnly.slice(0, 12)) {
        const url = typeof item === 'string' ? item : item?.url
        if (!url) continue
        const r = await reviewCandidate(openaiKey, reviewModel0, url, {
          label: (typeof item === 'object' && item?.label) || 'an illustration',
          brief: (typeof item === 'object' && item?.brief) || "children's book illustration",
          config: (typeof item === 'object' && item?.config) || prompts?.[0]?.config,
          referenceDataUrl: (typeof item === 'object' && item?.reference) || undefined,
          ...(typeof item === 'object' && item?.textZone ? { textZone: item.textZone } : {}),
        })
        reviews.push({ label: (typeof item === 'object' && item?.label) || 'image', ...r })
      }
      return new Response(JSON.stringify({ reviews }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const json = (payload: unknown, status = 200) =>
      new Response(JSON.stringify(payload), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

    // Cover suite (v6): regenerate ONLY the cover-facing surface of an
    // existing book - front cover art, back-cover spot art and the
    // back-cover blurb - without touching inside pages. Two image calls
    // plus one small text call, usage-accounted like any generation.
    // Never claims the book and never regenerates inside pages.
    if (body.action === 'cover-suite') {
      const suiteConfig = (body.config || {}) as StoryConfig & { themePreset?: string }
      // Cover and back-cover spot art are plated square.
      const suiteSize = '1024x1024'
      const suiteModel = resolveImageModel((key: string) => Deno.env.get(key), user.id)
      const suiteQuality = resolveImageQuality((key: string) => Deno.env.get(key))
      const suiteBible = buildStyleBible(suiteConfig, suiteSize, body.pageLayout || 'split')
      const suiteAnchor = styleProfile(suiteConfig?.imageStyle)?.anchor || ''
      const suiteReviewModel = Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1'
      const suiteReference = acceptedReferenceImage(body.referenceImage)

      const suiteLimit = await checkAndRecordUsage(serviceClient(), user.id, 'image', 2)
      if (suiteLimit) return tooManyRequestsResponse(corsHeaders, suiteLimit)

      const suiteErrors: string[] = []
      // One image with the same generate->vision-review->retry gate the
      // page pipeline uses. A surface that never passes ships nothing.
      const generateGated = async (basePrompt: string, label: string, brief: string, useReference: boolean, coverCast?: string): Promise<{ url: string; review: ImageReview }> => {
        let url = ''
        let review: ImageReview = { pass: false, issues: ['not yet reviewed'] }
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          const attemptPrompt = attempt > 1 ? withReviewFeedback(basePrompt, review.issues, suiteAnchor) : basePrompt
          if (useReference && suiteReference) {
            // Fail closed on reference edit errors: never drop the character
            // reference silently (same rule as the page pipeline).
            url = await editImageWithReference(openaiKey, suiteModel, suiteSize, suiteQuality, attemptPrompt, suiteReference)
          } else {
            url = await generateOneImage(openaiKey, suiteModel, suiteSize, suiteQuality, attemptPrompt)
          }
          review = await reviewCandidate(openaiKey, suiteReviewModel, url, {
            label,
            brief,
            config: suiteConfig,
            coverCast,
            referenceDataUrl: useReference ? suiteReference || undefined : undefined,
          })
          if (review.pass) break
        }
        return { url: review.pass ? url : '', review }
      }

      let cover: { url: string; review: ImageReview } | undefined
      try {
        const coverCast = coverCastRule(suiteConfig, body.sceneLedger)
        const r = await generateGated(buildCoverPrompt(suiteBible, suiteAnchor, !!suiteReference, coverCast), COVER_REVIEW_LABEL, COVER_REVIEW_BRIEF, true, coverCast)
        if (r.url) cover = r
        else suiteErrors.push(`cover failed review: ${r.review.issues.join('; ')}`)
      } catch (coverError) {
        suiteErrors.push(`cover generation failed: ${coverError instanceof Error ? coverError.message : String(coverError)}`)
      }

      // Back-cover spot art: companion/setting subject only, no reference
      // edit - the main child must NOT appear, so chaining the child's
      // reference image would work against the brief. The style bible
      // carries the book's look.
      let backCover: { url: string; review: ImageReview } | undefined
      try {
        const subject = pickBackCoverSubject(suiteConfig.characters ?? [], suiteConfig.setting)
        const r = await generateGated(buildBackCoverPrompt(suiteBible, suiteAnchor, subject, String(body.finalPageImagePrompt || ''), false), BACK_COVER_REVIEW_LABEL, BACK_COVER_REVIEW_BRIEF, false)
        if (r.url) backCover = r
        else suiteErrors.push(`back cover failed review: ${r.review.issues.join('; ')}`)
      } catch (backError) {
        suiteErrors.push(`back cover generation failed: ${backError instanceof Error ? backError.message : String(backError)}`)
      }

      // Blurb: one small text call composed from the opening pages only
      // (no ending to spoil), validated before it can ship; on any failure
      // the book keeps export's template fallback, so the back cover is
      // never blank.
      let blurb: string | undefined
      const openingText = String(body.openingText || '').trim()
      if (openingText) {
        const childName = suiteConfig.children?.[0]
        const blurbBase = buildBlurbPrompt({
          childName,
          companions: suiteConfig.characters ?? [],
          setting: suiteConfig.setting,
          storyType: suiteConfig.storyType,
          theme: suiteConfig.themePreset,
          openingText,
        })
        let rejectReason = ''
        for (let attempt = 1; attempt <= 2 && !blurb; attempt++) {
          try {
            const blurbResp = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1',
                messages: [{ role: 'user', content: blurbBase + (rejectReason ? `\n\nThe previous attempt was rejected: ${rejectReason}. Fix exactly that.` : '') }],
                max_completion_tokens: 220,
              }),
              signal: AbortSignal.timeout(30000),
            })
            const blurbBody = await blurbResp.json().catch(() => null) as { choices?: { message?: { content?: string } }[] } | null
            const candidate = blurbBody?.choices?.[0]?.message?.content?.trim() || ''
            const verdict = validateBlurb(candidate, childName, openingText)
            if (blurbResp.ok && verdict.ok) blurb = candidate
            else rejectReason = blurbResp.ok ? verdict.reasons.join('; ') : `API status ${blurbResp.status}`
          } catch (blurbError) {
            rejectReason = blurbError instanceof Error ? blurbError.message : String(blurbError)
          }
        }
        if (!blurb) suiteErrors.push('blurb generation/validation failed; export falls back to the template')
      }

      return json(
        { cover, backCover, blurb, errors: suiteErrors.length ? suiteErrors : undefined },
        cover || backCover || blurb ? 200 : 502,
      )
    }

    // Durable job API (see jobs.ts). start: charge usage once and queue the
    // book; step: one generate->review attempt on the next item; status: all
    // items with their images, for resuming after a reload.
    if (body.action === 'step' || body.action === 'status' || body.action === 'cancel') {
      if (typeof body.jobId !== 'string' || !JOB_ID.test(body.jobId)) return json({ error: 'Unknown illustration job.' }, 400)
      const store = new SupabaseJobStore<JobRequest, ImagePrompt>(serviceClient())
      if (body.action === 'cancel') {
        const { data, error } = await serviceClient().rpc('cancel_keyed_image_job', { p_user_id: user.id, p_job_id: body.jobId })
        if (error) throw error
        return data === true ? json({ cancelled: true }) : json({ error: 'Unknown illustration job.' }, 404)
      }
      if (body.action === 'step') {
        // Cover art direction runs as the post-pass hook ONLY when explicitly
        // enabled (COVER_ART_DIRECTION=on): it is a new paid completion, and
        // deploying this code alone must never turn on spend. The hook runs
        // after the accepted cover art is safely persisted.
        const styleHook = artDirectionEnabled((key) => Deno.env.get(key))
          ? ({ request, coverUrl }: { request: JobRequest; coverUrl: string }) =>
              request.illustrationModel === NEXT_IMAGE_MODEL ? Promise.resolve(undefined) : directCoverStyle(openaiKey, Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1', coverUrl, request.config, request.title)
          : undefined
        const result = await runStep(store, jobWorker(openaiKey), body.jobId, user.id, undefined, styleHook, (count, request) => request.illustrationModel === NEXT_IMAGE_MODEL ? TRIAL_ATTEMPTS_PER_IMAGE : attemptsPerImage(count))
        return result ? json(result) : json({ error: 'Unknown illustration job.' }, 404)
      }
      const status = await readImageJobStatus(store, { ...body, jobId: body.jobId }, user.id, MAX_CHAPTER_PAGES)
      return json(status.body, status.status)
    }

    // Cover-only recovery is a valid job; an otherwise empty job is not.
    if (typeof includeCover !== 'boolean' || !Array.isArray(prompts) || (prompts.length === 0 && !includeCover)) {
      return json({ error: 'Select at least one page or the cover to illustrate.' }, 400)
    }
    if (prompts.length > MAX_CHAPTER_PAGES) {
      return json({ error: `At most ${MAX_CHAPTER_PAGES} pages can be illustrated per job.` }, 400)
    }

    // Stale clients cannot start paid illustration work without a complete scene plan.
    const sceneIssues = imageSceneIssues(body.sceneLedger,prompts);
    const imageGate = sceneGateVerdict(sceneIssues.length, body.sceneLedger == null, (k)=>Deno.env.get(k));
    if(imageGate === 'reject') return json({error:'Scene plan needs review before any illustration work. Your existing art is unchanged.',code:'SCENE_PLAN_REVIEW_REQUIRED',issues:sceneIssues},422);
    if(imageGate === 'warn-allow') console.warn('SCENE_GATE_MODE=permissive: illustration job started without a scene plan (ledger absent)', sceneIssues);

    // Validate image config and the per-book image-call bound up front,
    // BEFORE any book claim or daily-usage accounting: failures here consume
    // nothing. (The per-step worker resolves the same config again because a
    // step runs in a later invocation.) Each attempt makes exactly 1 image
    // call, hence MAX_ATTEMPTS per image.
    const imageCount = prompts.length + (includeCover ? 1 : 0)
    const preflightFailure = preflightImageRequest(
      (key: string) => Deno.env.get(key),
      OPENAI_SIZES[pageSize] || '1024x1536',
      imageCount,
      attemptsPerImage(imageCount),
    )
    if (preflightFailure) {
      if (preflightFailure.detail) console.error('Image preflight config failure:', preflightFailure.detail)
      return json({ error: preflightFailure.message }, preflightFailure.status)
    }

    const nextModel = useNextModels((key) => Deno.env.get(key), user.id);
    if (nextModel && (imageCount !== TRIAL_IMAGE_CALLS || !includeCover || pageSize !== '210×210 mm square' || resolveImageSize((key) => Deno.env.get(key), '1024x1024') !== '1024x1024')) {
      return json({ error: 'The model pilot runs as one six-page square book with a cover; do not regenerate separate pictures.' }, 400);
    }

    if (body.action !== 'start') throw new Error('Unknown illustration action')
    if (body.action === 'start') {
      const store = new SupabaseJobStore<JobRequest, ImagePrompt>(serviceClient())
      const request: JobRequest = {
        userId: user.id,
        ...(nextModel ? { illustrationModel: NEXT_IMAGE_MODEL } : {}),
        pageSize,
        pageLayout: pageLayout || 'split',
        size: resolveImageSize((key: string) => Deno.env.get(key), OPENAI_SIZES[pageSize] || '1024x1536'),
        config: body.config || prompts[0]?.config,
        // The art-direction prompt personalises to the book's title when the
        // caller has one; today no UI field supplies it, so usually absent.
        ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim().slice(0, 120) } : {}),
        ...(body.sceneLedger ? { sceneLedger: body.sceneLedger as SceneLedger } : {}),
      }
      // The config is stored once on the job, not on every item.
      const pagePrompts: ImagePrompt[] = (prompts as ImagePrompt[]).map((p) => ({
        page: Number(p.page), prompt: `${p.prompt || ''}\n${body.sceneLedger ? sceneContext(body.sceneLedger as SceneLedger,Number(p.page)) : ''}`, text: p.text, visualBrief: `${p.visualBrief || ''}\n${body.sceneLedger ? sceneContext(body.sceneLedger as SceneLedger,Number(p.page)) : ''}`, ...(p.textZone ? { textZone: p.textZone } : {}),
      }))
      if (pagePrompts.some((p) => !Number.isInteger(p.page)) || new Set(pagePrompts.map((p) => p.page)).size !== pagePrompts.length) {
        return json({ error: 'Each page must have a unique page number.' }, 400)
      }
      const items = buildItems(pagePrompts, !!includeCover)
      const reference = acceptedReferenceImage(body.referenceImage)
      if (body.startKey !== undefined) {
        if (typeof body.startKey !== 'string' || !JOB_ID.test(body.startKey)) return json({ error: 'Invalid illustration request key.' }, 400)
        if (typeof body.storyId !== 'string' || !body.storyId || body.storyId.length > 100) return json({ error: 'Missing story id.' }, 400)
        const configuredLimit = Number.parseInt(Deno.env.get('DAILY_IMAGE_LIMIT') || '100', 10)
        const limit = Number.isSafeInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 100
        const { data, error } = await serviceClient().rpc('start_keyed_image_job', { p_user_id: user.id, p_job_id: body.startKey, p_story_id: body.storyId, p_request: request, p_reference_url: reference, p_items: items, p_daily_limit: limit })
        if (error) throw error
        if (data === 'payment') return bookPaymentRequired(corsHeaders)
        if (data === 'limit') return tooManyRequestsResponse(corsHeaders, `You've reached today's illustration limit of ${limit}. Please come back tomorrow.`)
        if (data === 'cancelled' || data === 'conflict') return json({ error: 'This illustration request cannot be restarted.' }, 409)
        if (data !== 'created' && data !== 'existing') throw new Error('Unexpected illustration start result.')
        return json({ jobId: body.startKey, items: (await store.listItems(body.startKey)).map(summarise) })
      }
      // Older clients omit the key; keep their existing contract during rollout.
      if (!await claimBook(serviceClient(), user.id, body.storyId)) return bookPaymentRequired(corsHeaders)

      const limitMessage = await checkAndRecordUsage(serviceClient(), user.id, 'image', prompts.length + (includeCover ? 1 : 0))
      if (limitMessage) {
        return tooManyRequestsResponse(corsHeaders, limitMessage)
      }

      const jobId = await store.createJob(user.id, request, reference, items)
      console.log('Illustration job started: user', user.id, 'job', jobId, 'items', items.length)
      return json({ jobId, items: items.map(summarise) })
    }

    console.log('Generate images request: user', user.id, 'pages', prompts.length)

    const env = (key: string) => Deno.env.get(key)
    const model = resolveImageModel(env, user.id)
    const quality = resolveImageQuality(env)
    const size = resolveImageSize(env, OPENAI_SIZES[pageSize] || '1024x1536')
    const reviewModel = Deno.env.get('OPENAI_REVIEW_MODEL') || 'gpt-4.1'

    // All pages in one request share the same config, so build the style bible once.
    const styleBible = buildStyleBible(prompts[0]?.config, size, pageLayout || 'split')
    const styleAnchor = styleProfile(prompts[0]?.config?.imageStyle)?.anchor || ''

    const images: { page: number; url: string; review?: ImageReview }[] = []
    const errors: { page: number; error: string }[] = []

    // Page order matters: the first successfully generated page becomes the
    // visual reference for every later page. A single-page regeneration from
    // the editor may instead supply an accepted page of the book as
    // referenceImage, so the new page is chained to the same characters.
    const ordered = [...(prompts as ImagePrompt[])].sort((a, b) => a.page - b.page)
    let referenceUrl: string | null = acceptedReferenceImage(body.referenceImage)

    // Photo-backed anchor character, same rule as the job worker: pages whose
    // scene features them generate from the owner's private photo. A resolve
    // failure never fails the page - it keeps the page-continuity chain.
    const singlePhoto = await (async () => {
      const anchor = primaryPhotoCharacter(prompts[0]?.config)
      if (!anchor) return null
      const dataUrl = await photoReferenceDataUrl(async (path) => {
        const { data } = await serviceClient().storage.from(CHARACTER_PHOTOS_BUCKET).download(path)
        return data
      }, user.id, anchor.ref).catch((e) => { console.error('Photo reference resolve failed:', e); return null })
      return dataUrl ? { character: anchor.character, dataUrl } : null
    })()

    for (const promptData of ordered) {
      try {
        const scene = pageScene(promptData)

        const sceneText = `${promptData.prompt || ''} ${promptData.visualBrief || ''} ${promptData.text || ''}`
        const usePhoto = !!singlePhoto && sceneMentionsCharacter(sceneText, singlePhoto.character)
        const cast = pageCast(body.sceneLedger, promptData.page)
        const wardrobe = sceneWardrobe(body.sceneLedger, promptData.page)
        const fullPrompt = usePhoto
          ? `${buildPagePrompt(promptData, styleBible, styleAnchor, false, cast, wardrobe)}\n${photoReferenceClause(singlePhoto!.character)}`
          : buildPagePrompt(promptData, styleBible, styleAnchor, !!referenceUrl, cast, wardrobe)
        const activeReference = usePhoto ? singlePhoto!.dataUrl : referenceUrl

        console.log(`Generating image for page ${promptData.page} with model ${model} (${size}, ${quality}${referenceUrl ? ', with reference' : ''})`)

        // Generate -> vision review -> regenerate with feedback. A page ships
        // only with an image that passed the review gate (or where the gate
        // itself was unreachable, which is surfaced as skipped). A page that
        // fails review after every attempt gets NO image and an errors entry -
        // bad art never reaches export.
        let url = ''
        let review: ImageReview = { pass: false, issues: ['not yet reviewed'] }
        const basePrompt = fullPrompt
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          // Retry hygiene: only the LATEST rejection is fed back (stacking
          // notes bloats the prompt and dilutes the scene), and the style
          // lock is repeated AFTER the feedback so it stays the final word.
          const attemptPrompt = attempt > 1 ? withReviewFeedback(basePrompt, review.issues, styleAnchor) : basePrompt
          if (attempt > 1) {
            console.log(`Regenerating page ${promptData.page} after review rejection (attempt ${attempt}): ${review.issues.join('; ')}`)
          }
          if (activeReference) {
            // Fail closed: a failed reference edit fails this attempt with the
            // real error. Never fall back to plain generation - that would
            // silently drop the character reference for this page.
            url = await editImageWithReference(openaiKey, model, size, quality, attemptPrompt, activeReference)
          } else {
            url = await generateOneImage(openaiKey, model, size, quality, attemptPrompt)
          }
          review = await reviewCandidate(openaiKey, reviewModel, url, {
            label: `page ${promptData.page}`,
            brief: scene + (promptData.text ? `
Page text: ${promptData.text}` : ''),
            wardrobe,
            config: promptData.config,
            referenceDataUrl: activeReference || undefined,
            ...(promptData.textZone ? { textZone: promptData.textZone } : {}),
            ...(cast?.visible.length ? { expectedCast: cast.visible } : {}),
            ...(cast?.absent.length ? { absentCast: cast.absent } : {}),
          })
          if (review.pass) break
        }
        if (!review.pass) {
          console.error(`Quality review failed for page ${promptData.page} after ${MAX_ATTEMPTS} attempts: ${review.issues.join('; ')}`)
          errors.push({ page: promptData.page, error: `Quality review failed after ${MAX_ATTEMPTS} attempts: ${review.issues.join('; ')}` })
          continue
        }
        // A rejected page never becomes the visual reference for later pages.
        if (!referenceUrl && canAnchorIllustrations(review)) {
          referenceUrl = url
        }
        images.push({ page: promptData.page, url, review })
        console.log(`Generated illustration for page ${promptData.page} (review ${review.skipped ? 'skipped - reviewer unreachable' : 'passed'})`)
      } catch (pageError) {
        // Never substitute stock photos: a failed page is reported so the UI can
        // ask the user to retry instead of shipping unrelated imagery.
        console.error(`Image generation failed for page ${promptData.page}:`, pageError)
        errors.push({
          page: promptData.page,
          error: pageError instanceof Error ? pageError.message : String(pageError),
        })
      }
    }


    // Dedicated cover image, generated AFTER the story pages so the first
    // page can serve as the visual reference - the cover must look like the
    // same book. The composition keeps the top third calm for the printed
    // title. A cover failure never blocks the book.
    let coverUrl: string | undefined
    let coverReview: ImageReview | undefined
    if (includeCover) {
      try {
        const coverCast = coverCastRule(prompts[0]?.config, body.sceneLedger)
        const coverPrompt = buildCoverPrompt(styleBible, styleAnchor, !!referenceUrl, coverCast)
        console.log('Generating dedicated cover image')
        // Same vision gate as the inside pages: a rejected cover is
        // regenerated with feedback, and a cover that never passes is dropped
        // (the export falls back to its no-dedicated-cover path) rather than
        // shipping a defective front cover.
        coverReview = { pass: false, issues: ['not yet reviewed'] }
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          const fullCoverPrompt = attempt > 1 ? withReviewFeedback(coverPrompt, coverReview.issues, styleAnchor) : coverPrompt
          if (attempt > 1) {
            console.log(`Regenerating cover after review rejection (attempt ${attempt}): ${coverReview.issues.join('; ')}`)
          }
          if (referenceUrl) {
            // Fail closed: a failed reference edit fails this attempt with the
            // real error. Never fall back to plain generation - that would
            // silently drop the character reference on the cover.
            coverUrl = await editImageWithReference(openaiKey, model, size, quality, fullCoverPrompt, referenceUrl)
          } else {
            coverUrl = await generateOneImage(openaiKey, model, size, quality, fullCoverPrompt)
          }
          coverReview = await reviewCandidate(openaiKey, reviewModel, coverUrl, {
            label: COVER_REVIEW_LABEL,
            brief: COVER_REVIEW_BRIEF,
            coverCast,
            config: prompts[0]?.config,
            referenceDataUrl: referenceUrl || undefined,
          })
          if (coverReview.pass) break
        }
        if (!coverReview.pass) {
          console.error(`Cover failed quality review after ${MAX_ATTEMPTS} attempts: ${coverReview.issues.join('; ')}`)
          errors.push({ page: 0, error: `Cover quality review failed after ${MAX_ATTEMPTS} attempts: ${coverReview.issues.join('; ')}` })
          coverUrl = undefined
        }
      } catch (coverError) {
        console.error('Cover generation failed (book continues without a dedicated cover):', coverError)
      }
    }

    if (images.length === 0) {
      return new Response(
        JSON.stringify({
          error: `Illustration generation failed for every page. ${errors[0]?.error || ''}`.trim(),
          errors,
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    return new Response(
      JSON.stringify({ images, cover: coverUrl ? { url: coverUrl, review: coverReview } : undefined, coverReview: coverUrl ? undefined : coverReview, errors: errors.length ? errors : undefined }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (error) {
    console.error('Generate images error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
