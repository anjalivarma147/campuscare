# Rules — CampusCare Development Rules

| | |
|---|---|
| **Version** | 1.0 |
| **Status** | Mandatory — applies to all contributors and to every AI-assisted coding session |
| **Companions** | [`PRD.md`](./PRD.md) · [`Architecture.md`](./Architecture.md) · [`Design.md`](./Design.md) · [`Tasks.md`](./Tasks.md) |

> **How to read this:** each rule starts with a short **why**, because the developer is learning. Rules marked 🚫 **NEVER** are non-negotiable and are checked before any wave is considered complete.

---

## 1. Technology Rules

1. **Fixed stack only:** Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + Lucide + Supabase (Postgres/Auth/Storage/Realtime/RLS) + Recharts + Zod + React Hook Form + Sonner + TanStack Table + date-fns + GitHub + Netlify.
2. 🚫 **Never add a dependency** without stating its purpose and getting approval. Check first if it already exists in `package.json`.
3. 🚫 **Never introduce** Express, Nest, MongoDB, Firebase, Prisma, tRPC, Redux, or a second backend platform. If a requirement genuinely forces it, **stop, explain why, and wait for approval** (`Architecture.md` §2).
4. Supabase Edge Functions: **not used in v1.** Propose one only with a written justification.
5. Use the Supabase CLI for all schema changes (versioned migrations) — never ad-hoc changes in the dashboard (exception: the documented one-time admin promotion SQL).

## 2. Coding Conventions

1. English identifiers; camelCase for variables/functions; PascalCase for components/types; SCREAMING_SNAKE for true constants.
2. Files: kebab-case (`complaint-timeline.tsx`), one primary export per component file, `index.ts` barrels only inside `components/ui`.
3. Comments explain **why**, not what. No commented-out code left in commits.
4. Max practical component size ~300 lines — split by responsibility.
5. No dead code, no `TODO: later` left behind without an issue reference.

## 3. TypeScript Rules

1. 🚫 **Never ignore TypeScript errors** — no `@ts-ignore`/`@ts-expect-error` without an approved reason comment; `lint` and `build` must pass.
2. 🚫 **Never use `any`** in exported signatures or domain code. Use `unknown` + narrowing for external data.
3. Enable/use strict mode (default from `create-next-app`); keep `tsconfig.json` strict settings intact.
4. Every Supabase query result typed via `types/database.ts` (generated types) — no hand-duplicated row interfaces.
5. Domain union types live in one place (`lib/constants.ts` for statuses/priorities) — no string literals scattered in components.
6. Function args and action return shapes are explicitly typed; action results use the discriminated union `{ ok: true; data } | { ok: false; error; fieldErrors? }`.

## 4. React Component Rules

1. Server Components by default; add `'use client'` only for state/effects/handlers/browser APIs.
2. 🚫 **Never fetch protected data in a Client Component** — the server passes data down as props.
3. Components are presentational + composable: no data fetching inside `components/` (except the narrow Realtime bell and charts).
4. Extract repeated UI (≥3 uses) into a shared component under `components/`.
5. Lists need `key` props from stable IDs, never array indexes.
6. No side effects during render; effects only for true subscriptions (Realtime).
7. Every data component implements the four states: loading, empty, error, populated (`Design.md` §19–21).

## 5. Next.js App Router Rules

1. Route groups `(auth)`, `(student)`, `(admin)` organize layouts — do not put URLs in folder names.
2. Auth checks live in **pages and Server Actions** via `lib/dal.ts`, never only in layouts (layouts don't re-render on navigation).
3. `proxy.ts` (Next 16 name — 🚫 never `middleware.ts`) does **session refresh + optimistic redirects**; it makes no authorization decisions inside it.
4. Server Actions: `'use server'` at top, always call `requireUser()/requireAdmin()` first, always re-validate input with Zod, always `revalidatePath()` after a successful write.
5. Use `loading.tsx` / `error.tsx` / `not-found.tsx` per segment as specified; never render raw error messages to users.
6. Read the bundled docs (`node_modules/next/dist/docs/`) before using any Next API — this version has breaking changes from older tutorials.
7. Metadata: real title/description per page via the `metadata` export; no leftover "Create Next App" strings.

## 6. Tailwind CSS Rules

1. Styling only with utility classes + design tokens from `globals.css` (`--brand-*`, `--ink-*`, `--line`, spacing via the 4 px scale).
2. 🚫 **Never hard-code hex colors, font sizes or magic pixel values** in components — use the tokens (`text-[#0F5D55]` is a violation).
3. `cn()` for conditional classes; no `@apply` for one-off styling.
4. No inline `style=` except dynamic values (chart colors, progress widths).
5. Responsive via the defined breakpoints only (`sm md lg xl 2xl`); mobile-first ordering of classes.

## 7. shadcn/ui Usage Rules

1. Components live in `components/ui/` and are **owned by the project** — customize them to `Design.md`, don't fight them.
2. 🚫 **Never build a button, input, dialog or table from scratch** when a shadcn primitive exists; extend it instead.
3. Only the variant/size props defined in `Design.md` §9–11 exist. No ad-hoc variants per page.
4. Domain components (status badge, timeline, stat strip) live in `components/` and compose the primitives.
5. When restyling a primitive, do it once at the component — never per-page overrides.

## 8. Supabase Integration Rules

1. Three clients, three contexts: `lib/supabase/server.ts` (Server Components/Actions), `lib/supabase/client.ts` (browser: auth + realtime only), `lib/supabase/service.ts` (`import 'server-only'`, service-role — **restricted use only**).
2. 🚫 **Never expose** `SUPABASE_SECRET_KEY` or any secret key in client code, `NEXT_PUBLIC_*` vars, logs or error messages.
3. 🚫 **Never trust `user_metadata` or client-provided role fields** for authorization — always re-read `profiles.role` server-side with `auth.getUser()`.
4. All reads specify explicit columns (`.select('id, title, status…')`) — no `.select('*')` on `profiles`.
5. Paginate every list with `range()` + `count: 'exact'` (20/page default).
6. Errors from Postgres are caught and mapped to friendly messages; raw error text never reaches the UI.
7. Pin versions in `package.json`; commit `package-lock.json`.

## 9. Database Rules

1. All schema changes are **migration files** in `supabase/migrations/`, numbered, forward-only, committed with the code that needs them.
2. 🚫 **Never make a major schema change without presenting a migration plan** (tables/columns affected, data backfill, rollback) and getting approval.
3. 🚫 **Never delete existing data** (rows, tables, columns) without explicit written approval.
4. Use enums for fixed value sets; `not null` everywhere a value is mandatory; `unique` where the PRD says so; CHECK constraints for ranges (rating 1–5).
5. Every table: `id uuid primary key`, `created_at timestamptz not null default now()`, `updated_at` + trigger where mutated, proper FKs and indexes (`Architecture.md` §6).
6. Foreign keys choose their `on delete` behavior deliberately (`restrict` for history-preserving relations, `cascade` for owned children) — no implicit defaults.
7. Business rules that must never be bypassed (complaint ID, status transitions, role protection, history append) live in **triggers**, not only in app code.
8. After any migration: run `supabase db advisors` (or MCP equivalent) and fix findings before proceeding.

## 10. Authentication Rules

1. Authentication is **Supabase Auth only** — 🚫 never fake/hardcoded auth, never a `currentUser` constant, never "login by just entering any email".
2. Session via `@supabase/ssr` cookies; sensitive checks use `auth.getUser()` (server-verified), never `getSession()` alone.
3. One login page for both roles; the redirect is decided by `profiles.role` read on the server.
4. Admin accounts are created only by the documented one-time SQL — 🚫 no code path, form field, query param or metadata key may set `role='admin'`.
5. Password rules: min 8, letter + number; password values are never logged, never stored, never returned.
6. Logout clears the cookie server-side and redirects to `/login`.

## 11. Authorization Rules

1. Three layers always present: `proxy.ts` (refresh + optimistic) → `requireUser()/requireAdmin()` (authoritative) → RLS (final). Removing any layer requires approval.
2. 🚫 **Never trust client-side role information** for any decision (hidden buttons are UX, not security).
3. Every Server Action begins with an authorization check — no exceptions, including "internal-looking" helpers.
4. Students: only their own rows. Admins: all rows for read/manage. Both: only their own profile writes (except admin toggling `is_active`).
5. A button is rendered only if the action is permitted — and the action is still checked server-side.

## 12. RLS Security Rules

1. 🚫 **Never bypass RLS** (no `disable row level security`, no service-role shortcut to "fix" a policy, no `security definer` workaround for permission errors).
2. Enable RLS on **every** table before it holds real data; RLS is deny-by-default.
3. Policy style: `TO authenticated` **plus** an ownership predicate — `TO authenticated` alone is never enough.
4. `UPDATE` policies always define both `USING` and `WITH CHECK`; every UPDATE also has a matching SELECT policy.
5. Use `(select auth.uid())` inside policies (performance) and `public.is_admin()` for role checks.
6. Append-only tables (`complaint_history`, `feedback`): INSERT policy only — 🚫 no UPDATE/DELETE policy for anyone.
7. Every RLS change is covered by a test attempt in the Wave 4 security pass (`Tasks.md`).

## 13. File Upload Rules

1. Private bucket only; path pattern `{user_id}/{complaint_id}/{uuid}.{ext}`.
2. Server-side validation before upload: MIME allowlist (jpg/jpeg/png/pdf), ≤ 5 MB per file, ≤ 3 files, extension matches MIME.
3. Access only via short-lived (≤15 min) signed URLs generated server-side.
4. Storage policies restrict writes to the caller's own `user_id/` folder.
5. Never trust the client-supplied filename for the stored path; keep the original name as metadata only.
6. If an upload fails mid-flow, clean up already-uploaded objects for that attempt.

## 14. Input Validation Rules

1. One Zod schema per form/operation in `lib/validators/` — used **client-side (UX) and server-side (authoritative)**. Server always re-parses.
2. 🚫 Never accept a value just because the form is client-validated; server rejection wins and is shown inline.
3. Follow the exact limits in `PRD.md` §22 (lengths, enums, counts).
4. Sanitize/trim strings; treat all user content as untrusted (no `dangerouslySetInnerHTML` anywhere).
5. Query params used for filters are parsed against known value lists — invalid values reset to defaults, never passed raw to queries.

## 15. Error Handling Rules

1. Every Server Action returns a typed result — never throws raw exceptions to the UI.
2. Map known Postgres error codes to friendly messages (unique violation → "already submitted", transition trigger → "This transition isn't allowed").
3. Unexpected errors: log server-side with context (user id, action name — never secrets/content), show a generic message + reference ID.
4. Every route segment has `error.tsx`; every list has a designed empty state; forms show field-level + form-level errors.
5. 🚫 No `console.log` of tokens, passwords, file contents or full request bodies.

## 16. Environment Variable Rules

1. Only these exist: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (`Architecture.md` §17).
2. 🚫 **Never put `NEXT_PUBLIC_` on a secret.** Read secrets only inside `lib/supabase/service.ts`.
3. `.env.local` is gitignored; never commit env files; document new variables in `Architecture.md` and `.env.example`.
4. Fail fast at startup if a required variable is missing (clear server-side error, not a blank page).

## 17. Performance Rules

1. Server-side rendering for page data; no client-side waterfall fetches for initial render.
2. Paginate lists (20/page); add indexes for every filter/sort column path; measure before optimizing.
3. Keep the client bundle lean: `'use client'` only where needed; Recharts/charts dynamically imported if they bloat the landing page.
4. Images: next/image, explicit dimensions, no oversized assets.
5. No unnecessary re-renders: memoize only when measured; keep state as low as possible.
6. Target: Lighthouse ≥ 90 performance on dashboard pages, FCP < 2 s on broadband.

## 18. Accessibility Rules

1. WCAG 2.1 AA minimum: contrast ≥ 4.5:1 text, visible focus everywhere, 44×44 px touch targets.
2. Every input has a `<label>`; errors linked via `aria-describedby`; `aria-invalid` on failing fields.
3. Dialogs: focus trap, Escape closes, focus returns to trigger. Toasts use `role="status"`.
4. Keyboard: full flow completion without mouse; skip-link; `aria-current="page"` on active nav; `aria-sort` on sortable headers.
5. Never convey status/priority by color alone — always text.
6. Respect `prefers-reduced-motion`.

## 19. Responsive Design Rules

1. Mobile-first, breakpoints only from `Design.md` §22.
2. Must work at 360 px with no horizontal scroll; tables become cards < 768 px; sidebar becomes drawer < 1024 px.
3. Test each page at 360 / 768 / 1024 / 1280 before marking a wave task done (the consolidated check runs once in Wave 4).
4. No hover-only functionality.

## 20. Testing Rules

1. **Verify once per wave:** each wave ends with one pass — walk through the wave's features using the app + `lint + build`. Acceptance criteria are checked at that point, then the wave is approved. No repeated re-testing loops; detailed scripted testing happens only in Wave 4.
2. The **Wave 4 security pass is mandatory and scripted** (run exactly once): cross-student read attempt, student status-change attempt, self-promotion attempt, feedback re-submit, history edit attempt, other-user file access, `/admin` access as student — each must fail.
3. `npm run lint` and `npm run build` pass before every commit.
4. No task is marked complete in `Tasks.md` without its acceptance criteria verified.
5. 🚫 No fake data standing in for implemented functionality — screens are built against real records created by using the app (seeded categories + real test submissions), never against placeholder constants that need deleting later.

## 21. Git and Version Control Rules

1. GitHub repository from day one; main branch always builds.
2. Conventional-ish commits: `feat(student): submit complaint form`, `fix(auth): redirect after login`, `docs(design): …`, `chore(deps): …`.
3. One wave (or one reviewable slice) per pull request; never commit broken builds.
4. 🚫 Never commit `.env*`, secrets, or `node_modules`. Verify with `git status` before pushing.
5. Never rewrite published history; revert instead of force-pushing.
6. Commit `package-lock.json` with any dependency change.

## 22. Documentation Rules

1. The five documents (`PRD.md`, `Architecture.md`, `Design.md`, `Rules.md`, `Tasks.md`) are the source of truth. Code follows them; when reality must diverge, **update the document in the same PR and say why**.
2. Every major file/component gets a one-line purpose comment at the top (or is covered by its folder README note in the PR description).
3. `Tasks.md` checkboxes are updated only when acceptance criteria pass.
4. Explain technical decisions in beginner-friendly language (PR comments, PR descriptions, doc updates).
5. Keep the ERD/DFD in `Architecture.md` accurate after any schema change.

## 23. AI-Assisted Development Rules (for every coding session)

1. **Read first:** `PRD.md`, `Architecture.md`, `Design.md`, `Rules.md`, `Tasks.md` — plus the relevant Next.js guide in `node_modules/next/dist/docs/` before using a Next API.
2. **Work wave by wave.** Never generate the whole application in one step. Stop at wave boundaries for review — 5 checkpoints total (`Tasks.md`).
3. **Explain before coding:** state the purpose of each major file/component and the reason for important decisions, in simple language.
4. **Ask before major changes:** architecture, schema, dependency or design-system changes require explicit approval first.
5. **No fake functionality:** every button, form and link must be wired to real logic or not exist yet.
6. **Give testing instructions** with each delivered increment (what to click, what to expect).
7. **Update documentation** when implementation reveals a doc error; never silently drift.
8. **Do not mark tasks complete** without verified acceptance criteria.
9. If a requested change conflicts with these rules, stop and flag the conflict instead of complying quietly.
