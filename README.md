# CampusCare

Student Complaint Management System. The application supports student registration, sign-in, and student-only complaint tracking. The linked PRD, architecture, design, plan, task, and report documents describe the earlier project design and are retained as historical background.

## Documentation

[`PRD.md`](./PRD.md) · [`Architecture.md`](./Architecture.md) · [`Design.md`](./Design.md) · [`Rules.md`](./Rules.md) · [`Tasks.md`](./Tasks.md) · [`REPORT.md`](./REPORT.md) (project report + viva prep) · [`PLAN.md`](./PLAN.md) (superseded draft)

Diagrams: [`docs/erd.svg`](./docs/erd.svg) · [`docs/dfd.svg`](./docs/dfd.svg). Student-app screenshots: [`docs/screenshots/`](./docs/screenshots/).

## Stack

Next.js 16 (App Router, Cache Components, Turbopack, `proxy.ts`) · React 19 · Tailwind 4 · shadcn/ui (Base UI) · Supabase Auth + Postgres + RLS + Storage + Realtime · Zod + react-hook-form · date-fns. Supabase is the only backend. Hosting: Netlify (GitHub auto-deploy from `main`).

## Local setup

1. Install Node ≥ 20, npm, Git and the Supabase CLI.
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. `supabase link --project-ref <project-ref>` for the hosted project, or `supabase start` for a local stack. The local stack runs the same migrations and persistent Postgres/Auth/RLS without requiring a hosted Supabase project; see `supabase status` for local URL and keys.
5. For a local stack, run `supabase migration up` to apply pending migrations.
6. `npm run dev` → <http://localhost:3000>

### Password reset email setup

The app's forgot-password action calls Supabase Auth. A successful response is
deliberately generic (to avoid revealing whether an email is registered) and
does **not** confirm inbox delivery. For real delivery, configure a custom
provider in the Supabase Dashboard under **Authentication → SMTP Settings**;
do not put SMTP credentials in this app's `.env.local`. Also set **Authentication
→ URL Configuration → Site URL** to `http://localhost:3000` for local work and
add `http://localhost:3000/reset-password` to the redirect URL allow list.

To test captured email with the local Supabase stack, run `supabase start`, set
the two app variables to the local API URL and publishable key reported by
`supabase status`, then open the email testing interface at
<http://localhost:54324>. If the app points at a hosted Supabase project,
`supabase start`'s local email inbox will not receive its emails.

## Database

Migrations live in `supabase/migrations/`. Migration `00013_student_only.sql` removes role-based access policies and account provisioning while preserving existing accounts and records. Historical migrations remain in sequence. Apply pending local migrations with `supabase migration up`; apply to a hosted project only after reviewing the SQL with `supabase db push --remote`.

- Apply to the linked project: `supabase db push --remote` (the hosted project asks for confirmation; review the SQL first).
- Check advisories: `supabase db advisors --remote`.
- All 7 tables have RLS. `complaint_history` and `feedback` are append-only for authenticated users; complaints are never hard-deleted; categories are soft-deleted.
- `00007_grants.sql` is required: CLI-applied migrations do not inherit dashboard default GRANTs, so without it every query fails with `permission denied for table profiles`.
- The `attachments` bucket is private; files are read through short-lived signed URLs. `notifications` is in the Realtime publication.
- Existing profile records are preserved. The final migration removes elevated
  row policies and the role-based promotion function; student access is scoped
  to the signed-in user's own records.

## Email confirmation limitation

v1 sends no emails (confirmed decision #1 in `PRD.md`): both the dev and production Supabase projects have **email confirmation disabled** (`mailer_autoconfirm = true`), so registering signs you in immediately. No SMTP is configured — Supabase's built-in sender has a tiny quota and would fail with `over_email_send_rate_limit`; if confirmation is ever re-enabled, the register action maps that failure to a friendly "Too many sign-up attempts" message. To turn confirmation on later: configure SMTP under **Authentication → Emails**, set `mailer_autoconfirm` back to `false`, and keep the Site URL / redirect allow list (task 5.3) pointing at the deployed domain. HaveIBeenPwned leak checks are a Supabase **Pro-plan** feature (402 on the free plan), so password shape rules are enforced by the shared Zod schema (≥ 8 chars, a letter, a digit) and minimum length 8 is enforced again by GoTrue.

The **Forgot password?** flow on the login page uses `auth.resetPasswordForEmail()` → `/reset-password` and is fully wired. Without SMTP, Supabase's built-in sender has a small quota, so a reset email may be rate-limited; configure SMTP for reliable delivery. For the hosted project, allow both the deployed reset URL and `http://localhost:3000/reset-password` when testing locally.

One advisor warning remains: **Leaked Password Protection Disabled** — an Auth setting to enable in the dashboard during production configuration.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm run build` | Production build (lint + types + prerender) |
| `npm start` | Serve the production build |

## Deployment (Netlify)

The live production app is <https://clever-chaja-c8237b.netlify.app>, connected to GitHub `main` with automatic builds (`@netlify/plugin-nextjs@5`). `netlify.toml` carries the build command and cache headers. The app is no longer deployed on Vercel.

1. Netlify dashboard → import the GitHub repo (build `npm run build`, publish `.next`). The Next.js plugin handles Server Actions and `proxy.ts`.
2. **Site configuration → Environment variables** — set the two Supabase names from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL` — `https://<project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the `sb_publishable_…` key
   Values live in the Supabase dashboard: **Project Settings → API keys**. The live Netlify site currently points at the **development** project (`wueleqmlekhxdlzilsnc`) by the project owner's decision, so the owner's registered account works there. A separate **production** project (`yaojttysmayrpjcntgnq`) is provisioned with all migrations but is not used by the live site; switching the two env vars to it invalidates accounts registered on the dev project.
3. Push to `main` (or `netlify deploy --prod --build`) to deploy. Environment values are injected at build time — changing one requires a redeploy.
4. HTTPS and per-PR preview URLs are automatic.

CLI: `npm i -g netlify-cli`, `netlify login`, `netlify link --id <site-id>`, `netlify env:set <name> <value> --site <site-name>`, `netlify deploy --prod --build`.

## Security model

`lib/dal.ts` verifies the session with Supabase on protected requests; `proxy.ts` refreshes the session cookie and only redirects unauthenticated visitors. RLS scopes complaint, profile, notification, and file access to the signed-in student. Existing role values are retained as historical data and do not grant application access.
