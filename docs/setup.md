# Setup and deployment

## Configure accounts and persistence

1. Create a Supabase project, or start a local Supabase stack with the CLI and Docker.
2. Apply the SQL files in `supabase/migrations` in order. For a linked project use `supabase db push`. For a local CLI workspace use `supabase init`, then `supabase start` and `supabase migration up`. The migrations can also run in order in the SQL editor of an empty project.
3. Copy `.env.example` to `.env.local`. From the Supabase Connect dialog, use the Project URL and publishable key for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Store the `sb_secret_` key in `SUPABASE_SECRET_KEY` for account deletion, AI quotas, and scheduled reminders. Existing installations can still use the legacy `SUPABASE_SERVICE_ROLE_KEY` setting. Keep `.env.local` out of source control.
4. In Supabase Auth, set Site URL to `APP_URL` and allow the corresponding `/auth/callback` and `/auth/callback?recovery=1` URLs. Enable email and password. Configure SMTP and email templates for production. The callback supports PKCE code exchanges and `token_hash` verification. Use a PKCE link in the initiating browser, or configure token-hash links for verification and recovery from another device.
5. To enable Google, configure the Google provider in Supabase and set `ENABLE_GOOGLE_SIGN_IN=true`. Supabase provides the callback URL to register with Google.
6. Run `npm run supabase:check` to verify Auth, the migrated tables, and the private storage bucket without writing records. Restart Next.js after editing the environment. Open `/auth?mode=signup`, verify your email, and sign in to `/workspace`.

### Branded signup email

1. Deploy the app and set the Supabase Auth Site URL to its public HTTPS origin. The template uses this URL for the verification link and logo.
2. Enable **Confirm email** in the Supabase Email provider settings and configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) using a verified sender and the sender name **MetaNotes**. Supabase’s default sender only delivers to project team addresses.
3. In **Authentication → Emails → Confirm signup**, set the subject to **Verify your MetaNotes email** and paste [the signup template](../supabase/templates/confirm-signup.html). Disable provider link tracking for authentication mail so the verification URL stays intact.
4. Test signup from the deployed site using a mailbox you control. Check that the logo loads and that the link opens the verification screen. Select **Verify email** and confirm the workspace opens. Use **Resend verification email** on the auth page to retry delivery.

A development seed is available for a local Supabase project. Create a user first, set `SEED_USER_ID` to its UUID in `.env.local`, then run `npm run seed`. Each run adds a new set of sample records to that local user.

## Configure AI

For Gemini, set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in `.env.local` or your deployment's server-only environment. The default model is `gemini-3.1-flash-lite`; override it with `AI_MODEL` when needed. Create or manage the key in [Google AI Studio](https://aistudio.google.com/apikey). Restart the app after changing the environment.

The assistant is scoped to learning and roadmaps. Enable workspace context in Settings to let it use your goals and milestone progress. The quota defaults to 30 user requests per account per day. Other supported providers use `AI_PROVIDER`, `AI_MODEL`, and `AI_API_KEY`, plus `AI_BASE_URL` for a compatible endpoint.

## Deploy on Cloudflare Workers

Use Cloudflare Workers and the OpenNext adapter to deploy the full Next.js app.

```sh
npx wrangler login
npm run build:cloudflare
npm run deploy:cloudflare
```

Set the Supabase and AI environment values on the **metanotes** Worker. Provide the public Supabase variables in the build environment as well. Keep privileged keys in Worker secrets. Set `APP_URL` and the Supabase Auth Site URL to `https://metanotes.pages.dev` and allow its `/auth/callback` and `/auth/callback?recovery=1` URLs.

The public Pages project forwards requests through a service binding to the private Worker. Deploy the Pages entry point after changing its configuration.

```sh
cd cloudflare/pages
npx wrangler pages deploy public --project-name metanotes --branch main
```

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

For a live release check, complete the same journey on a disposable Supabase project with two accounts. Verify email delivery, Google OAuth if enabled, cross-account access, AI roadmap creation and learning responses, file upload/download, account deletion and scheduled reminders. The local checks do not establish that your external credentials or Vercel deployment are configured.
