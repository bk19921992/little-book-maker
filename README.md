# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/fbc11367-7025-4101-8a27-f3ba81f72244

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/fbc11367-7025-4101-8a27-f3ba81f72244) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/fbc11367-7025-4101-8a27-f3ba81f72244) and click on Share -> Publish.

### Vercel + Supabase deployment checklist

The frontend calls Supabase Edge Functions for auth, story writing, image generation,
PDF export, and billing. If the Supabase project URL is wrong or the project is not
active, the browser will show `Failed to fetch`.

Set these Vercel environment variables before deploying:

```sh
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PROJECT_ID=your-project-ref
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-key
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_or_live_value
```

Deploy the Supabase functions in `supabase/functions` to the same project ref and
set the required Supabase secrets:

```sh
OPENAI_API_KEY=...
STRIPE_SECRET_KEY=...
```

Story text and page illustrations both use OpenAI (`OPENAI_API_KEY`). Image
generation defaults to `gpt-image-2.5-sunburst` at `medium` quality
(gpt-image-1 was shut down by OpenAI on 23 Oct 2026); override with the
optional `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_SIZE` and `OPENAI_IMAGE_QUALITY`
secrets if needed. Quality is limited to `low`/`medium`/`high`, and each book
is bounded to `MAX_IMAGE_CALLS_PER_JOB` OpenAI image-generation calls
(default 63: a 20-page picture book plus cover, x 3 attempts at 1
image call each; chapter books with more than 21 images get two tries per image to stay below the same ceiling) - a bound that documents the existing maximum envelope
rather than adding a new restriction, and not a monetary cap; review and
story-text calls are bounded separately. A failed reference edit fails the
attempt with the real error and never falls back to plain generation, which
would silently drop the character reference. Image API token usage (never prompts or image data) is
logged per call for a measured cost basis. Every illustration passes a vision review
(`OPENAI_REVIEW_MODEL`, default `gpt-4.1`) before it is accepted; a picture
that fails three attempts ships no image, and one made while the reviewer was
unavailable is re-checked before checkout.

Illustrations run as a durable job (`generate-images` actions `start`, `step`,
`status`; see `supabase/functions/generate-images/jobs.ts`): each call makes one
image attempt, so a whole book never has to fit in one edge-function request,
and the app can resume a book after a reload. Apply the migrations in
`supabase/migrations` (they add the `image_jobs` tables) and deploy
`generate-images` before deploying a frontend that uses the job API.

How much text a page may carry is set in one place,
`supabase/functions/_shared/textContract.ts`, and checked against the real
typesetter and font by the tests.

### Public pages

The sample story and the guides at `/guides/...` get their own HTML at build time from
`scripts/prerender.mjs`, so search engines and link previews can read them. Their words live in
`src/lib/publicPages.ts`. To add a guide, add it there and to `PUBLIC_PATHS` and
`ALLOWED_CUSTOM_EVENTS` in `src/lib/analyticsPrivacy.ts`; the route and sitemap follow. The home
page is under trial, so its content is deliberately left out (`docs/HOME_EXPERIMENT.md`).

### Tests

```sh
npm test                                  # unit tests (Node 22+)
sh supabase/tests/image-jobs-e2e/run.sh   # job API on real Postgres + PostgREST (needs docker)
```

The currently generated frontend must point at an active Supabase project. A stale
or deleted project ref such as `https://<missing-ref>.supabase.co` will fail before
any function code runs.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
