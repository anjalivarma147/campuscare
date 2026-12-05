# CampusCare

Student Complaint Management System. Exactly two roles: **Student** and **Admin** — no staff/faculty accounts, no role selector in the UI.

## Documentation

[`PRD.md`](./PRD.md) · [`Architecture.md`](./Architecture.md) · [`Design.md`](./Design.md) · [`Rules.md`](./Rules.md) · [`Tasks.md`](./Tasks.md) · [`PLAN.md`](./PLAN.md) (superseded draft)

## Stack

Next.js 16 (App Router, Cache Components, Turbopack, `proxy.ts`) · React 19 · Tailwind 4 · shadcn/ui (Base UI) · Supabase Auth + Postgres + RLS + Storage + Realtime · Zod + react-hook-form · Recharts · date-fns. Supabase is the only backend.

## Local setup

1. Install Node ≥ 20, npm, Git and the Supabase CLI.
2. `npm install`
3. `cp .env.example .env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` — **server only**, never `NEXT_PUBLIC_`
4. `supabase link --project-ref <project-ref>` for the hosted project, or `supabase start` for a local stack.
5. `npm run dev` → <http://localhost:3000>

## Database

Migrations live in `supabase/migrations/` (`00001`–`00009`: extensions, schema, triggers, RLS, storage/realtime, category seed, grants, consolidated UPDATE policy, status RPC).

- Apply to the linked project: `supabase db push --remote` (the hosted project asks for confirmation; review the SQL first).
- Check advisories: `supabase db advisors --remote`.
- All 7 tables have RLS. `complaint_history` and `feedback` are append-only for every app role; complaints are never hard-deleted; categories are soft-deleted.
- `00007_grants.sql` is required: CLI-applied migrations do not inherit dashboard default GRANTs, so without it every query fails with `permission denied for table profiles`.
- The `attachments` bucket is private; files are read through short-lived signed URLs. `notifications` is in the Realtime publication.

## Creating the first admin (one-time)

Registration always creates `student` — a database trigger sets the role, so no client input can influence it. Promote an account **once**, in the Supabase SQL Editor (as `postgres`):

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'you@college.edu');
```

Then sign out and sign in again: admins land on `/admin`, students on `/dashboard`. There is no code path, form or API that creates an admin. Do not commit admin credentials to code, docs or env files.

## Email confirmation limitation

v1 sends no emails (confirmed decision #1 in `PRD.md`): both the dev and production Supabase projects have **email confirmation disabled** (`mailer_autoconfirm = true`), so registering signs you in immediately. No SMTP is configured — Supabase's built-in sender has a tiny quota and would fail with `over_email_send_rate_limit`; if confirmation is ever re-enabled, the register action maps that failure to a friendly "Too many sign-up attempts" message. To turn confirmation on later: configure SMTP under **Authentication → Emails**, set `mailer_autoconfirm` back to `false`, and keep the Site URL / redirect allow list (task 5.3) pointing at the deployed domain. HaveIBeenPwned leak checks are a Supabase **Pro-plan** feature (402 on the free plan), so password shape rules are enforced by the shared Zod schema (≥ 8 chars, a letter, a digit) and minimum length 8 is enforced again by GoTrue.

One advisor warning remains: **Leaked Password Protection Disabled** — an Auth setting to enable in the dashboard during production configuration.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm run build` | Production build (lint + types + prerender) |
| `npm start` | Serve the production build |

## Deployment (Netlify)

The app deploys to Netlify from `main` with no Next.js-specific config beyond `netlify.toml` (build `npm run build`, publish `.next`, Node 22). Netlify installs its Next.js adapter (@netlify/plugin-nextjs / OpenNext) automatically and supports Next 16 + Cache Components (PPR), Server Actions and `proxy.ts` middleware.

1. Netlify dashboard → **Add new site → Import an existing project** → pick the GitHub repo and confirm the build settings from `netlify.toml`.
2. **Site configuration → Environment variables** (scope: Production + Preview) — the same three names as `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL` — `https://<production-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the `sb_publishable_…` key
   - `SUPABASE_SECRET_KEY` — the `sb_secret_…` key — **server only, never `NEXT_PUBLIC_`**
   Values live in the Supabase dashboard: **Project Settings → API keys** of the production project.
3. Deploy. Environment values are injected at build time — changing one requires a redeploy.
4. HTTPS and per-PR preview URLs are automatic.

CLI alternative: `npm i -g netlify-cli`, `netlify login`, `netlify init`, `netlify env:set <name> <value>`, `netlify deploy --prod`.

## Security model

`lib/dal.ts` verifies the session with Supabase on every request and reads the role from `profiles`; `proxy.ts` refreshes the session cookie and performs optimistic redirects, never authorization. RLS is the enforcement layer for all data access. `lib/supabase/service.ts` is marked `server-only` and is used only where RLS deliberately blocks a server operation.
