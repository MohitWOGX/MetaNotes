# MetaNotes

MetaNotes is a personal workspace for daily planning, work logs, notes, roadmaps, and goals. The local demo includes fictional sample records and saves changes in that browser. The signed-in workspace uses Supabase Auth, PostgreSQL, and private Supabase Storage.

## Run locally

Use Node.js 22 LTS or a newer supported version.

```sh
npm ci
npm run dev
```

Open [the local workspace](http://127.0.0.1:3000). Without Supabase configuration, the root opens the interactive demo. The demo remains available at `/demo`. The public landing page is at `/welcome`.

## Configure accounts and persistence

1. Create a Supabase project, or start a local Supabase stack with the CLI and Docker.
2. Apply the SQL files in `supabase/migrations` in order. For a linked project use `supabase db push`. For a local CLI workspace use `supabase init`, then `supabase start` and `supabase migration up`. The migrations can also run in order in the SQL editor of an empty project.
3. Copy `.env.example` to `.env.local`. From the Supabase Connect dialog, use the Project URL and publishable key for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Store the `sb_secret_` key in `SUPABASE_SECRET_KEY` for account deletion, AI quotas, and scheduled reminders. Existing installations can still use the legacy `SUPABASE_SERVICE_ROLE_KEY` setting. Keep `.env.local` out of source control.
4. In Supabase Auth, set Site URL to `APP_URL` and allow the corresponding `/auth/callback` and `/auth/callback?recovery=1` URLs. Enable email and password. Configure SMTP and email templates for production. The callback supports PKCE code exchanges and `token_hash` verification. Use a PKCE link in the initiating browser, or configure token-hash links for verification and recovery from another device.
5. To enable Google, configure the Google provider in Supabase and set `ENABLE_GOOGLE_SIGN_IN=true`. Supabase provides the callback URL to register with Google.
6. Run `npm run supabase:check` to verify Auth, the migrated tables, and the private storage bucket without writing records. Restart Next.js after editing the environment. Open `/auth?mode=signup`, verify your email, and sign in to `/workspace`.

A development seed is available for a local Supabase project. Create a user first, set `SEED_USER_ID` to its UUID in `.env.local`, then run `npm run seed`. Each run adds a new set of sample records to that local user.

## Configure AI

Set `AI_PROVIDER` to `openai`, `anthropic`, `gemini`, or `compatible`. Set `AI_MODEL` and `AI_API_KEY` for the provider. For `compatible`, set `AI_BASE_URL` to the API endpoint. Choose a model that supports structured output to use roadmap and task-plan generation. `AI_DAILY_REQUESTS` defaults to 30 per account. All provider credentials stay server-side. AI requests can be stopped from the chat. Structured roadmap and daily plan proposals require approval before save.

## Artwork and motion

The editorial interface uses self-hosted Newsreader and Manrope via Fontsource. The workspace theme reveal adapts the click-origin ink spread from [Codemure's Ink Bleed](https://github.com/codemure-official/ink-bleed-theme-changer) to browser View Transitions, with an immediate switch for reduced-motion preferences and browsers without support.

The loading mark uses three CSS layers modeled on the MetaNotes logo. It shares the workspace theme and accent and remains still when reduced motion is enabled.

The [current banner](public/twilight-ridge.webp) is original generated artwork. For a photography-led refresh, [Mountain Sunrise Views of Clouds and Sky](https://elements.envato.com/sunrise-on-mountain-range-with-foggy-and-the-moon-XDSWWFW) is an Envato option close to the existing composition. Download and license the original for MetaNotes before replacing the artwork. Keep the source and license details with the project and optimize the approved crop as WebP for the banner.

## Deploy on Vercel

Import this project as a Next.js application and set its environment variables in Vercel. Set `APP_URL` to the canonical HTTPS URL for that environment and register the Supabase redirect URLs for that deployment. Run the migration before sending production traffic. A signup test should use the deployed domain and approved SMTP configuration.

To enable scheduled in-app reminders, set a high-entropy `CRON_SECRET` in Vercel and schedule an authenticated GET to `/api/reminders` from a scheduler. For example, Vercel deployments with a plan that supports hourly cron can use a `vercel.json` cron with path `/api/reminders` and schedule `0 * * * *`. Vercel supplies the bearer header when `CRON_SECRET` is configured. Users opt in through Settings. The scheduler respects time zones and quiet hours and inserts each reminder at most once per source and local day. Reminders are delivered to the in-app inbox. Browser push, reminder email, and Google Calendar synchronization require separate integrations.

## Architecture and security

- App Router pages separate the public experience, demo, authentication, signed-in workspace, and server APIs. Shared design tokens support dark, light, system and reduced motion.
- Workspace entries share a typed record envelope. PostgreSQL stores ownership, kind, dates, status, relationships, and revisions as indexed columns. Kind-specific metadata, editor documents, and bounded roadmap and conversation aggregates live in JSONB. Foreign keys constrain owner-specific goal, roadmap and folder links. RLS independently protects authenticated rows and storage objects.
- Each write validates against Zod and uses a revision-checked database function. Stale writes return a conflict. Milestone checklists and progress updates are written with their roadmap as one aggregate. Analytics derive from active source records. Overlapping timed activities are merged for total time, and calendar dates use local date keys.
- Private attachment downloads use short-lived signed URLs. The attachment endpoint accepts PDF, plain text, PNG, JPEG and WebP within its size limit. Host request-body limits also apply. Unlinking a file removes its reference from the record, while account deletion removes the account’s stored files.
- Authenticated server writes check request origin. The service role key is reserved for account deletion, usage accounting and reminders. Per-account quotas are reserved atomically. AI receives the request and only the included context. It has no database write tools.
- The demo, focus timer and note recovery drafts use browser storage. Draft recovery is revision-aware, and drafts from conflicting revisions can be exported. Treat shared devices accordingly.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Unit tests cover time, goal, roadmap and streak calculations. The database integration test applies the migrations to embedded PostgreSQL with test Auth and Storage roles, then exercises cross-account RLS, file ownership, revisions, AI quotas and idempotent reminder generation. Playwright checks cross-view updates, note autosave, persistence, search, theme, and core navigation on desktop, tablet and mobile.

For a live release check, complete the same journey on a disposable Supabase project with two accounts. Verify email delivery, Google OAuth if enabled, cross-account access, AI roadmap approval and reflection streaming, file upload/download, account deletion and scheduled reminders. The local checks do not establish that your external credentials or Vercel deployment are configured.

## Current limits

Recurring tasks, Google Calendar sync, background push and some advanced workspace personalization are not implemented. Roadmaps support ordered milestones and checklists. Full dependency rules and multi-entity atomic writes are still open. Insight totals include task completion, active days, time and focus history. The full roadmap and goal trend reports remain open. The command palette uses PostgreSQL full-text search for titles, descriptions, tags, milestones and conversation text, alongside incremental browser search. The workspace loads records in pages, but a virtualized history view and large-workspace performance benchmarks are still open. The note editor supports common blocks and export, with limited Markdown conversion for complex tables. Onboarding and account settings provide the core account and preference flows, with profile photos and connected-provider management still open.

No Supabase project, AI provider, Envato subscription download or Vercel deployment is included in the repository.
