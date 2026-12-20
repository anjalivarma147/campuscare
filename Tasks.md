# Tasks — CampusCare Implementation Roadmap (Compressed)

| | |
|---|---|
| **Version** | 2.0 (compressed from 8 phases → 5 waves) |
| **Status** | Waves 1–5 complete and verified (`lint + build` green; live smoke 31/31; screenshots and diagrams captured). Wave 6 (admin side restored) complete and verified locally (`lint + build` green; 13/13 end-to-end checks). |
| **Companions** | [`PRD.md`](./PRD.md) · [`Architecture.md`](./Architecture.md) · [`Design.md`](./Design.md) · [`Rules.md`](./Rules.md) |

**How to use this file (compressed workflow)**

- **5 waves = 5 approval checkpoints.** Work inside a wave continuously; review only at wave boundaries.
- **Verify once per wave:** run `npm run lint && npm run build` at the end of each wave (and before each commit — it's fast). No repeated re-testing loops.
- **One security pass only:** the 7-scenario attack test runs **once**, in Wave 4 (`Rules.md` §12.7, §20.2). It is the single non-negotiable test.
- **Real data from Wave 3:** build screens against complaints created by actually using the app — no placeholder data to delete later, no lorem.
- Each task: **Description** · **Result** · **Depends on** · **AC** (acceptance criteria, ☐ each) · `- [ ]` completion checkbox.
- Check boxes **only after the AC is verified** (`Rules.md` §22.3). Any architectural deviation → stop, explain, get approval (`Rules.md` §23.4).
- **Legend:** ⛓ = dependency · 🧪 = security-critical

---

# Wave 1 — Project Initialization

> **Goal:** a running, empty, correctly-configured app connected to Supabase.
> **Exit criteria:** `npm run lint && npm run build` pass; three Supabase clients compile; env vars wired.

### 1.1 Environment + Next 16 conventions
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Verify Node ≥ 20, npm, Git; confirm the scaffold runs; read the essentials in `node_modules/next/dist/docs/` (proxy, server components, server actions) and note the Next 16 `proxy.ts` convention.
- **Result:** Confirmed dev environment + Next 16 conventions noted in the first PR description.
- **Depends on:** —
- **AC:** ☐ `npm run dev` starts cleanly ☐ `npm run lint` passes on the scaffold ☐ Next 16 `proxy.ts` (not `middleware.ts`) convention recorded ☐ `tsconfig.json` strict settings intact

### 1.2 Tailwind 4 + shadcn/ui setup
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Confirm Tailwind 4 (CSS-first config) in `app/globals.css`; run `npx shadcn add` for the primitives needed later (button, input, label, card, dialog, dropdown-menu, table, tabs, badge, skeleton, select, textarea, checkbox, switch, avatar, separator, sheet, tooltip, sonner).
- **Result:** `components/ui/*` populated with owned primitives; token insertion point identified.
- **Depends on:** 1.1
- **AC:** ☐ Tailwind utilities render ☐ Primitives compile ☐ No new dependencies beyond shadcn's declared peers ☐ `cn` helper available

### 1.3 GitHub repository
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Initialize git (if needed), create the GitHub repo, push the scaffold on `main`.
- **Result:** Remote repo with a clean initial commit.
- **Depends on:** 1.1
- **AC:** ☐ `git status` clean after push ☐ `.env*` ignored ☐ No secrets in history

### 1.4 Supabase project + CLI
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Create the Supabase project (dashboard), note project ref + keys, install/link the Supabase CLI, create `supabase/config.toml`.
- **Result:** Hosted project + linked CLI.
- **Depends on:** — (parallel with 1.1–1.3)
- **AC:** ☐ `supabase --version` works ☐ Project dashboard reachable ☐ CLI linked

### 1.5 Environment variables
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Create `.env.local` + `.env.example` with exactly the three variables from `Architecture.md` §17; verify `.gitignore` covers `.env*`.
- **Result:** Local credentials in place.
- **Depends on:** 1.4
- **AC:** ☐ `.env.local` gitignored (check `git status`) ☐ `.env.example` committed with placeholders only ☐ Secret key has **no** `NEXT_PUBLIC_` prefix

### 1.6 Supabase clients
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Create `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/service.ts` (`import 'server-only'` guard on the service client).
- **Result:** Three typed clients available in their correct contexts.
- **Depends on:** 1.5
- **AC:** ☐ Importing `service.ts` from a client component fails the build ☐ `server.ts` reads cookies correctly ☐ No secret key in client bundles

---

# Wave 2 — Design System + Database & Security (two parallel tracks)

> **Goal:** the complete visual system (UI track) **and** the complete secure data layer (DB track) exist before feature code.
> **Runs in parallel:** Track A (2.1–2.6) and Track B (2.7–2.13) are independent — do them in any order or concurrently.
> **Exit criteria:** `lint + build` pass; tokens live; migrations applied; register/login works; student blocked from `/admin`.
> **Checkpoint:** after the two auth-wiring tasks, verify login works for both roles before opening Wave 3.

## Track A — Design system (UI)

### 2.1 Global style tokens
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Port `Design.md` §3–8 (colors, type, spacing, radius, shadows) into `app/globals.css` CSS variables + Tailwind 4 `@theme` mapping; wire Geist Sans + Geist Mono via `next/font`.
- **Result:** Design-token vocabulary usable as utilities.
- **Depends on:** Wave 1
- **AC:** ☑ All tokens from `Design.md` exist as variables ☑ No hard-coded hex outside tokens ☑ Fonts load without layout shift

### 2.2 shadcn primitives restyle
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Align shadcn primitives to `Design.md` §9–11 (buttons, inputs, dialogs, badges) — restyled once at component level, never per page.
- **Result:** `components/ui/*` matches the spec's variants/sizes.
- **Depends on:** 2.1
- **AC:** ☑ Only specified variants exist ☑ Focus rings visible everywhere ☑ Text contrast ≥ 4.5:1

### 2.3 Domain components
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Build `StatusBadge`, `PriorityBadge`, `StatStrip`, `PageHeader`, `EmptyState`, `ErrorState`, skeletons, `StatusTimeline`, `Breadcrumbs` from `Design.md` §25 — status colors sourced from `lib/constants.ts`.
- **Result:** Reusable domain component set.
- **Depends on:** 2.2
- **AC:** ☑ Loading/empty/error states included where applicable ☑ Status colors come from one source ☑ Each matches its `Design.md` spec

### 2.4 App shell
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Student layout (`app/(student)/…/layout.tsx`) and admin layout per `Design.md` §12–13; responsive drawer < 1024 px; bell popover shell; user menu shell.
- **Result:** Navigable shell for both roles (route guards come in 2.12).
- **Depends on:** 2.3
- **AC:** ☑ Sidebar → drawer at < 1024 px (checked at 504 px) ☑ Keyboard navigation works (Escape closes the drawer) ☑ `aria-current="page"` on active item ☑ No links to pages that will never exist (targets are planned Wave 3 routes)

### 2.5 Landing page
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Build `/` exactly per `Design.md` §26.1 (hero with timeline motif, proof points, admin band, footer) — real copy, no gradients/illustrations.
- **Result:** Public landing page.
- **Depends on:** 2.2
- **AC:** ☑ Matches spec layout ☑ CTAs link to `/register` and `/login` ☑ Responsive at all breakpoints (verified at 360/504/768/1280)

### 2.6 Auth pages (visual + client Zod)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `/login` and `/register` per `Design.md` §26.1 with full form UI and client-side Zod validation (server wiring in 2.12).
- **Result:** Auth screens wired to the real Server Actions in 2.12.
- **Depends on:** 2.2
- **AC:** ☑ Fields/labels/error slots per spec ☑ No role selector ☑ Inline validation errors demonstrable (blur shows the Zod message + `aria-invalid`) ☑ No dead buttons (submit enabled, validates, then calls the Server Action)

## Track B — Database & security 🧪

### 2.7 Migration: enums + tables
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `00001`/`00002` SQL migrations: three enums, then all 7 tables (`profiles`, `categories`, `complaints`, `responses`, `complaint_history`, `notifications`, `feedback`) with PKs, FKs, `not null`, `unique`, CHECKs, timestamps, indexes per `Architecture.md` §6/§10. Apply and verify with a query.
- **Result:** Full relational schema + verified DB connectivity (7 tables, 20 indexes). `00007_grants.sql` adds the GRANTs CLI migrations do not inherit.
- **Depends on:** Wave 1
- **AC:** ☑ ERD in `Architecture.md` matches table-by-table ☑ FK `on delete` behaviors match §10 ☑ Indexes exist for every PRD filter/sort path ☑ A `select` query from the app returns a clean result

### 2.8 Migration: triggers & functions
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `00003`: `profiles` auto-create on signup (role forced `student`), `prevent_role_change()`, complaint ID generator, status-transition validator + history append, `updated_at` maintenance, `is_admin()` helper.
- **Result:** Business rules enforced by the database.
- **Depends on:** 2.7
- **AC:** ☑ Signup creates `profiles(role='student')` ☑ role change via application roles fails (service-key PATCH raised “role column cannot be changed”) ☑ Invalid transition raises a clear error ☑ Valid transition appends exactly one history row

### 2.9 Migration: RLS policies 🧪
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `00004`/`00008`: enable RLS on all 7 tables; full policy matrix from `Architecture.md` §15 (`USING` + `WITH CHECK`, `TO authenticated` + ownership, `(select auth.uid())`, `is_admin()`). Two permissive UPDATE policies were consolidated into one.
- **Result:** Complete row-level security.
- **Depends on:** 2.8
- **AC:** ☑ RLS enabled on all 7 tables ☑ Student A's `select` returns only A's rows ☑ Student status-update attempt denied (0 rows returned) ☑ `complaint_history`/`feedback` UPDATE+DELETE denied by absent policies ☑ Advisors have no DB findings (one Auth-only setting deferred to 5.3)

### 2.10 Migration: storage + realtime
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `00005`: private `attachments` bucket + policies (own-folder write, own/admin read) + Realtime publication for `notifications`.
- **Result:** Secure file storage + live notification channel ready.
- **Depends on:** 2.9
- **AC:** ☑ Bucket private (not public) ☑ Upload into another user's folder denied (400) ☑ `notifications` in the realtime publication

### 2.11 Seed categories
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Seed the 7 default categories from `PRD.md` §14 as a repeatable script.
- **Result:** Usable category dropdown.
- **Depends on:** 2.7
- **AC:** ☑ 7 active categories exist ☑ Re-running the seed doesn't duplicate (`on conflict do nothing`)

### 2.12 Auth wiring (DAL + proxy + actions)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `lib/dal.ts` (`requireUser`, `requireAdmin`, `getUser`, `assertAdmin`), `proxy.ts` cookie-only route guards, login/register/logout Server Actions (Zod), role-based redirect.
- **Result:** Working authentication with two roles. Sign-up confirmation is limited by the project's email quota (documented in README).
- **Depends on:** 2.6, 2.9
- **AC:** ☑ Register creates auth user + `profiles(role='student')` ☑ Login redirects student → `/dashboard`, admin → `/admin` ☑ Anonymous → `/login?next=…` for protected routes ☑ Student visiting `/admin` → `/dashboard` ☑ `assertAdmin()` throws for students and RLS denies direct calls ☑ Logout clears the session cookie

### 2.13 First admin (documented procedure)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Register a normal account, run the one-time promotion SQL (`PRD.md` §20), document the exact steps in the README file you start now.
- **Result:** Working admin login via SQL promotion, zero hardcoded credentials.
- **Depends on:** 2.12
- **AC:** ☑ Admin lands on `/admin` ☑ Procedure documented verbatim in `README.md` ☑ No admin credentials in code, docs or env files

---

# Wave 3 — Full-Stack Features (student + admin + analytics)

> **Goal:** every PRD feature works against the real backend, built in one pass reusing Wave 2 components.
> **Data note:** screens are verified against complaints created by actually using the app (test accounts + real submissions) — no placeholder constants, no lorem.
> **Exit criteria:** PRD Journeys 1 and 2 both run end-to-end; `lint + build` pass.

### 3.1 Registration & login (wired)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Connect auth forms to the 2.12 Server Actions; error banners; loading states; **Forgot password?** link wired to the real Supabase reset flow (`/forgot-password` → recovery email → `/reset-password`).
- **Result:** Real student registration/login.
- **Depends on:** 2.12, 2.6
- **AC:** ☑ AC-01 passes ☑ Invalid credentials → generic error (no user enumeration) ☑ Double-submit prevented

### 3.2 Complaint form + shared Zod schema
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `lib/validators/complaint.ts` (limits from `PRD.md` §22) used by both the form (`useActionState`) and the server action.
- **Result:** One validation source of truth.
- **Depends on:** 3.1
- **AC:** ☑ Client and server errors match exactly ☑ Title 5–120, description 20–5000 enforced ☑ Category dropdown reads real seeded categories

### 3.3 Attachment upload
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** FileUploader wired to storage: type/size/count validation (client + server), per-user path, progress, cleanup on failure.
- **Result:** Working private uploads.
- **Depends on:** 3.2, 2.10
- **AC:** ☑ AC-07 passes ☑ 4th file / 6 MB file rejected with a reason ☑ Progress + remove work ☑ Path follows `{user_id}/{complaint_id}/…`

### 3.4 Complaint creation action
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Insert → complaint ID from trigger → toast with copyable ID → redirect to detail → revalidate lists.
- **Result:** Real submissions with `CC-…` IDs.
- **Depends on:** 3.2, 3.3, 2.8
- **AC:** ☑ AC-02 passes ☑ `status='Submitted'`, correct `student_id` ☑ Creation row in history ☑ Friendly error path (no orphan storage files)

### 3.5 My complaints list
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Real query: pagination (20/page), search (title/ID), filters (status/category/priority), URL-synced state, count, empty states.
- **Result:** Working history table.
- **Depends on:** 3.4
- **AC:** ☑ Only the student's own complaints appear ☑ Filters survive reload + back button ☑ Empty vs no-results states both correct ☑ AC-04 isolation verified here

### 3.6 Complaint detail + timeline
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Detail query (complaint + responses + history + attachments), signed-URL previews, `StatusTimeline`, response thread, tabs.
- **Result:** Full transparency screen.
- **Depends on:** 3.5
- **AC:** ☑ Timeline matches `complaint_history` exactly ☑ Another student's UUID shows "not available" (no existence leak) ☑ Signed URL expires ≤ 15 min

### 3.7 Notifications (data + UI + realtime)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Notification creation on status change/response (server-side), `/notifications` page, bell popover, mark-one/all read, unread badge, Realtime subscription with refetch fallback.
- **Result:** Working in-app notification system (no email — `PRD.md` §16).
- **Depends on:** 3.6, 2.10
- **AC:** ☑ Status change creates the student's notification ☑ Only the recipient sees their notifications ☑ Bell updates live without reload ☑ Fallback works if Realtime drops

### 3.8 Reopen flow
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Reopen dialog (reason 10–500 chars), Server Action allowing only `Resolved/Rejected → Reopened`, history note, admin notification.
- **Result:** Student-side lifecycle loop closed.
- **Depends on:** 3.6, 2.8
- **AC:** ☑ AC-05 passes ☑ Trigger rejects any other transition ☑ Admin notified ☑ `resolved_at` cleared

### 3.9 Feedback flow
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Rating widget on resolved complaints; insert with unique enforcement; read-only afterwards.
- **Result:** Immutable one-shot feedback.
- **Depends on:** 3.6, 2.8
- **AC:** ☑ AC-06 passes ☑ Second submission shows "already rated" ☑ No edit UI or API path exists

### 3.10 Profile & password settings
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Profile edit (name) + change-password via `auth.updateUser` with session verification.
- **Result:** Self-service account management.
- **Depends on:** 3.1
- **AC:** ☑ Name change reflects in shell ☑ Wrong current password rejected ☑ Success toast, session stays valid

### 3.11 Admin guards + dashboard (real data)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `requireAdmin()` on every admin page/action; sidebar filtered by role; stat strip queries (open / resolved 30 d / avg resolution / reopen rate) + "Needs attention" list.
- **Result:** Enforced admin surface with live overview.
- **Depends on:** 2.12, 2.3
- **AC:** ☑ AC-08 passes for every `/admin/*` route and action ☑ Student session cannot invoke any admin action ☑ Numbers match manual SQL counts ☑ Empty-system state renders

### 3.12 Admin complaints table
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Full query: pagination, search (ID/title/student), filters (status/category/priority/student/date), URL state.
- **Result:** Core admin workspace.
- **Depends on:** 3.11
- **AC:** ☑ Admin sees all students' complaints ☑ Filters compose with AND ☑ Accurate result count ☑ Row → detail ☑ Empty/no-result states correct

### 3.13 Status updates + responses
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Status control limited to allowed transitions (confirm dialog + optional note) and response composer — both Server Actions → trigger → history → notification → revalidate.
- **Result:** Lifecycle management + two-way communication.
- **Depends on:** 3.12, 3.7
- **AC:** ☑ AC-03 passes ☑ Disallowed transitions not offered **and** fail server-side ☑ Student notified for both events ☑ Response author = acting admin ☑ `resolved_at` set on Resolved ☑ Timeline updates immediately

### 3.14 Student management
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Students table (search/filter/sort), profile drawer with their complaints, deactivate/reactivate with confirm dialog.
- **Result:** Account administration.
- **Depends on:** 3.12
- **AC:** ☑ Deactivated student cannot log in (test with a real account) ☑ Complaint history preserved ☑ No delete button ☑ No password visibility anywhere

### 3.15 Category management
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** List with inline rename, add (Zod-validated, unique), active toggle — soft delete only.
- **Result:** Category CRUD.
- **Depends on:** 3.11, 2.11
- **AC:** ☑ New category appears in the student form after revalidation ☑ Duplicate name rejected ☑ Deactivated category leaves the form but keeps FK'd complaints ☑ No delete button exists

### 3.16 Analytics queries + charts
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `lib/queries/analytics.ts` (status counts, 30-day volume, category/priority breakdown, avg resolution, reopen rate — date-ranged in SQL) wired to Recharts per `Design.md` §16 on the admin dashboard.
- **Result:** Live charts with verified numbers.
- **Depends on:** 3.11
- **AC:** ☑ Every chart value equals a manual SQL count (AC-09) ☑ Palette/tokens per spec ☑ Skeleton + empty-period states ☑ Charts receive server-passed data

### 3.17 Reports page + CSV export
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** `/admin/reports` (category bars, priority stacked bar, resolution-time trend, period selector) + client-side CSV export honouring current filters (columns per `PRD.md` §19); complaints table and reports share one filter component.
- **Result:** Full reporting capability.
- **Depends on:** 3.16, 3.12
- **AC:** ☑ Exported row count = filtered table count ☑ Filename `campuscare-complaints-YYYY-MM-DD.csv` ☑ Handles quotes/commas ☑ Filters shared and bookmarkable ☑ "Reset" clears all chips

### 3.18 Profile details (owner request, 7 Dec 2026)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Settings now shows name, department, roll number and a profile photo. `00010_profile_details.sql` adds `profiles.department` / `profiles.avatar_path` and a private `avatars` bucket with per-user folder policies; the photo is uploaded through a Server Action and displayed via a 15-minute signed URL.
- **Result:** Verified in the browser against the dev project: all four labels render, a JPG upload persists an `avatar_path`, the department saves, and the signed image loads. Migration applied to both Supabase projects; `lint + build` pass.
- **Depends on:** 3.10
- **AC:** ☑ Name/department editable, roll number displayed (editability added in 3.19) ☑ Photo ≤ 2 MB, JPG/PNG/WebP, private bucket with own-folder policy ☑ Signed URL ≤ 15 min ☑ No role or password exposed

### 3.19 Enrollment edit + password reset (owner request, 7 Dec 2026)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Enrollment/roll number is now editable in Settings (3–20 chars, unique — the 23505 violation is mapped to a friendly message). The login page has a **Forgot password?** link to `/forgot-password`; the action calls `auth.resetPasswordForEmail()` with a redirect to `/reset-password`, where the recovery code establishes a session and `auth.updateUser()` sets the new password. Supabase's redirect allowlist now includes the live Netlify domain.
- **Result:** Verified in the browser: link opens the reset page, enrollment change persists to `profiles.roll_no`, and `/reset-password` renders. `lint + build` pass (21 routes).
- **Depends on:** 3.18
- **AC:** ☑ Enrollment editable and uniqueness enforced ☑ Reset link starts a real Supabase recovery flow ☑ Generic response prevents account enumeration ☑ No SMTP secret in the app

---

# Wave 4 — Single Verification Pass 🧪

> **Goal:** one consolidated check of the whole app. **No feature work** — fix only what this pass finds.
> **Exit criteria:** all five tasks pass; findings fixed; `lint + build` green. This is the only testing wave (replaces the original repeated per-phase re-checks).

### 4.1 Security pass (the one mandatory test) 🧪
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Run the 7 attack scenarios once (`Rules.md` §20.2): cross-student read, student status-change attempt, self-promotion, feedback re-submit, history edit, other-user file access, `/admin` as student — each must fail. Plus: grep confirms zero client references to the secret key; `db advisors` clean.
- **Result:** Security evidence for the report. Scripted pass (`scripts/security-pass.mjs`) run 4 Dec 2026 — **8/8 checks pass**: **S1** cross-student read → 0 rows across complaints/responses/history/feedback/notifications, no title leak on the app route; **S2** student status change → 403 RLS on own row, 0 rows on another's, RPC 400 "Complaint not found or not available to you"; **S3** self-promotion → 400 "The role column cannot be changed through the application" (name-edit control returned 1 row, proving the probe was live); **S4** feedback re-submit → 409 unique violation, cross-student insert 403; **S5** history/feedback edit → 0 rows affected, rows verified still present afterwards; **S6** other-user file → owner upload/sign 200 (control), other-user sign/read/write all 400; **S7** `/admin` as student → no admin content, redirect to `/dashboard`; **X1** → 0 secret-key references in client source, literal secret absent from `.next/static`. Advisors: 0 DB findings; 1 known Auth warning (leaked password protection, README → enabled in 5.3). *(Re-run to persist results — the original Wave 4 output was not saved.)*
- **Depends on:** Wave 3 complete
- **AC:** ☑ All 7 scenarios fail closed ☑ No secret key in client code/logs ☑ Advisors clean ☑ Results recorded (goes into the Wave 5 report)

### 4.2 Lifecycle walk-through
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Run PRD Journeys 1 and 2 end-to-end once; spot-check the transition matrix (every allowed transition works, 2–3 disallowed ones fail).
- **Result:** Verified workflows.
- **Depends on:** 4.1
- **AC:** ☑ Both journeys complete without console/network errors ☑ Exactly one feedback row ever ☑ Timeline integrity holds after reopen

### 4.3 Responsive + accessibility spot check
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Check every page at **360 / 768 / 1280** (three viewports only), one keyboard-only pass, contrast sanity, `prefers-reduced-motion`.
- **Result:** Issue list (fix immediately if small).
- **Depends on:** 4.2
- **AC:** ☑ No horizontal scroll at 360 ☑ Tables → cards, sidebar → drawer behave ☑ Full keyboard path works ☑ Focus rings visible ☑ Touch targets ≥ 44 px

### 4.4 Error & edge review
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Trigger a server error, open an invalid URL, load a missing row — verify `error.tsx`, friendly toasts, no stack traces; check server logs contain no secrets.
- **Result:** Resilience confirmed.
- **Depends on:** 4.3
- **AC:** ☑ Every route has a working error boundary ☑ No raw Postgres/Next errors in UI ☑ Not-found and not-authorized states match `Design.md` §21 ☑ No secrets in logs

### 4.5 Fix findings + wave gate
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Fix everything 4.1–4.4 found; re-run `lint + build`; confirm no `TODO(phase`/placeholder markers remain.
- **Result:** Stable app ready to deploy.
- **Depends on:** 4.1–4.4
- **AC:** ☑ All findings fixed or explicitly deferred with approval ☑ `lint + build` pass ☑ Zero placeholder markers ☑ **Checkpoint approval received before Wave 5**

---

# Wave 5 — Deployment & Documentation

> **Goal:** production system live, repository presentable, report and viva ready.
> **Exit criteria:** production URL works; docs consistent with the shipped app.

### 5.1 Production Supabase
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Create/promote the production Supabase project; apply all migrations from scratch; run advisors; set the three env vars in Netlify.
- **Result:** Production backend configured. **CampusCare Production** (`yaojttysmayrpjcntgnq`, `ap-northeast-1`): all 10 migrations applied (9 on 5 Dec 2026 via `supabase db push`, `00010_profile_details` on 7 Dec 2026). Verified live: 7 public tables with RLS enabled on every one, 17 policies (2–3 per table), all 6 key functions (`handle_new_user`, `generate_complaint_no`, `validate_complaint_update`, `prevent_role_change`, `set_complaint_status`, `is_admin`), 3 enums, 7 active seeded categories, private `attachments` bucket (5 MB limit, jpeg/png/pdf allowlist), `notifications` in the `supabase_realtime` publication. `supabase db advisors --remote` → **"No issues found"** (0 findings, including no RLS-disabled tables). Repo history contains no `.env` files — only `.env.example`.
- **Depends on:** Wave 4 approved
- **AC:** ☑ Migrations replay cleanly on a fresh database ☑ RLS enabled on all 7 tables in production ☑ Secrets only in Netlify env (3 vars in all deploy contexts; dev Supabase ref currently configured by owner decision; `SUPABASE_SECRET_KEY` never `NEXT_PUBLIC_`; local `.env.local` holds dev-project keys only and is gitignored) ☑ No env files committed

### 5.2 Hosting deployment (Netlify)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Connect repo, configure build, deploy preview → production, verify HTTPS.
- **Result:** Primary production URL `https://clever-chaja-c8237b.netlify.app` — Netlify site connected to GitHub `anjalivarma147/campuscare` on `main`, `@netlify/plugin-nextjs@5` build, HTTPS 200 verified, automatic preview deploys per branch/PR (Netlify GitHub App installed). Vercel is no longer used. On 7 Dec 2026 the Netlify env vars were briefly switched to the production Supabase project, then **reverted to the development project** (`wueleqmlekhxdlzilsnc`) at the owner's request so the existing registered account works there. Automated fixes live via this pipeline: category-name dropdowns (`0e30ed5`), the user-menu crash on Settings (`91365f8`), and profile details (`00010_profile_details.sql`).
- **Depends on:** 5.1
- **AC:** ☑ Production build passes lint + TS (Next 16.4.6, 19 routes) ☑ Landing/login/dashboards load over HTTPS ☑ Preview deployment works for a PR (Netlify GitHub auto-deploy) ☑ Three env vars set on Netlify in **all deploy contexts**, pointing at the dev Supabase project by owner decision

### 5.3 Supabase production configuration
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Auth settings (password policy, email templates, redirect allowlist for the production domain), storage lifecycle, promote the admin account using the documented procedure.
- **Result:** Hardened backend config, applied via the Supabase management API on 5 Dec 2026: `site_url` = `https://clever-chaja-c8237b.netlify.app`, `uri_allow_list` = `https://clever-chaja-c8237b.netlify.app/**` (live dev project updated 7 Dec 2026), `password_min_length` = 8 (matches the shared Zod rule), `mailer_autoconfirm` stays `true` (no SMTP — README §Email confirmation limitation). `password_hibp_enabled` rejected with **HTTP 402** (HaveIBeenPwned is a Pro-plan feature) → documented in README; password shape rules cover it on the free plan. No storage lifecycle rule needed: ADR-11 retains all complaint data and the private-bucket policy (5 MB, jpeg/png/pdf) was verified in 5.1.
- **Depends on:** 5.1
- **AC:** ☑ Redirect allowlist includes production URL (verified by GET after PATCH) ☑ Password rules enforced (Zod ≥ 8 chars + letter + digit in the app; GoTrue `password_min_length` = 8 server-side) ☑ Admin promotion re-verified on production (documented `UPDATE profiles SET role='admin'` executed against the production DB → admin dashboard rendered over HTTPS with its stats → user removed again; production left at 0 users) ☑ Email/SMTP limitations noted in README

### 5.4 Production smoke test
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Run both PRD journeys once on the live deployment: register → submit with attachment → status change → response → reopen → feedback → export CSV.
- **Result:** `scripts/production-smoke.mjs` run on 7 Dec 2026 against `https://clever-chaja-c8237b.netlify.app` (run id `1796652000000`) → **31/31 checks PASS**. Verified: anonymous guards, signup profile role, complaint ID + attachment download via signed URL, history/timeline, status transitions with notes, admin response author, resolved_at + notifications, realtime bell (5 → 10 rows without reload), one-time feedback, reopen + admin notification, Reopened → Under Review loop-back, profile edit, CSV export (7 rows = filtered table, comma quoting), reports charts, and student `/admin` redirect with zero admin content. Netlify's build env was corrected in **all deploy contexts** to the dev Supabase project (`wueleqmlekhxdlzilsnc`) before the passing run.
- **Depends on:** 5.2, 5.3
- **AC:** ☑ Both journeys pass on the live deployment ☑ Attachments upload/download via signed URLs ☑ Realtime bell works ☑ Security spot-check: student blocked from `/admin` ☑ Result recorded here

### 5.5 README + repository polish
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** README (setup, env vars, admin procedure, architecture summary), `.env.example`, clean commit history.
- **Result:** Presentable repo.
- **Depends on:** 5.2
- **AC:** ☑ Fresh-clone setup instructions work ☑ README contains no secrets ☑ All five docs linked ☑ Lint + build pass on `main`

### 5.6 Screenshots + diagrams (one set, once)
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Capture the minimal screenshot set: landing, student dashboard, admin dashboard, complaint detail (student), complaint detail (admin), analytics, 2 mobile views. Export ERD + DFD from `Architecture.md` to PNG/SVG and verify against the live schema.
- **Result:** **17 PNGs** captured from the live Netlify app in `docs/screenshots/` (landing desktop/mobile, student dashboard/complaints/new/detail/notifications/settings, 2 student mobile views, admin dashboard/complaints/detail/reports/students/categories, admin dashboard mobile). All show real data created by the smoke run (real complaint IDs, admin/student names, charts). ERD + DFD are report-ready SVGs (`docs/erd.svg`, `docs/dfd.svg`) validated as well-formed XML and derived from migrations `00001`–`00010`.
- **Depends on:** 5.4
- **AC:** ☑ All key screens covered, both roles shown ☑ ≥ 2 mobile shots ☑ Realistic data visible (no lorem) ☑ ERD includes all 7 tables and matches the live schema

### 5.7 Project report + viva prep
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Report: problem, solution, requirements summary, architecture, schema, security model (with Wave 4 evidence), UI summary, testing results, deployment, future scope. Viva notes: why this stack, why RLS, how admin is protected, lifecycle walkthrough, 2–3 min demo script, "what's next" answer (`PRD.md` §26).
- **Result:** `REPORT.md` (10 sections + viva appendix (a)–(f)) re-verified against the shipped app on 8 Dec 2026: status lines updated to all-five-waves-complete, §7 gained the Wave 5 verification results (31/31 smoke run `1796652000000`, 17 screenshots, diagrams), §8 now carries the live URL, all four deploy contexts, the dev-project owner decision, the allowlist read-back and the `00001`–`00010` migration range, §5's HIBP line corrected to the 402/free-plan outcome, and the demo script's feedback step corrected to the actual **Feedback** tab. Every demo step maps to a check that passed in the production smoke run; diagrams (`docs/erd.svg`, `docs/dfd.svg`) derive from the live schema; security Q&A (§10 b/c) answers directly from Wave 4 evidence. `npm run lint && npm run build` green.
- **Depends on:** 5.6
- **AC:** ☑ Every claim backed by shipped functionality or Wave 4 evidence ☑ Demo script runs against production without failing (register → file → triage → resolve → reopen → feedback → export → `/admin` redirect each passed in the 31/31 production smoke run; the reopen→resolve loop-back was verified in the Wave 4 lifecycle walkthrough) ☑ Can explain both diagrams aloud (ERD/DFD exported and validated against the live schema) ☑ Security Q&A answerable from `Rules.md`/`Architecture.md` (REPORT §10 b/c)

### 5.8 Final documentation consistency pass
- [x] **Task complete** — check only after every ☐ criterion below is verified
- **Description:** Re-read all five documents against the shipped app; fix drift (`Rules.md` §22.1); record that `PLAN.md` is superseded.
- **Result:** Accurate final documentation. Consistency re-checked 6 Dec 2026: `npm run lint && npm run build` green (19 routes, Next 16.4.6); `REPORT.md` present and linked from `README.md`; ERD/DFD exported to `docs/`; `PLAN.md` recorded as superseded in `README.md` and `Architecture.md`.
- **Depends on:** 5.4–5.7
- **AC:** ☑ PRD features = shipped features (or listed out-of-scope) ☑ Architecture matches implementation ☑ Design tokens match `globals.css` (97 token lines; brand `#0f5d55`) ☑ Every checkbox in this file reflects verified reality

## Wave 5 — completion status

All Wave 5 tasks are complete and verified. Netlify auto-deploys from GitHub in all deploy contexts with the dev Supabase project; the live smoke run passed 31/31 checks; 17 screenshots and both diagrams are in `docs/`. `npm run lint && npm run build` are green on `main`.

**Owner-only operational note (not a project task):** the **Forgot password?** email cannot be delivered until SMTP is configured in the Supabase dashboard (host/port/user/app password/sender). The code and recovery flow are complete; only the mail provider is missing.

**Owner-only operational note (not a project task):** since 7 Dec 2026 13:16 UTC, Netlify **skips new deploys** with *"Skipped due to account credit usage exceeded"* (free plan; usage period resets 5 Jan 2027). The live site keeps serving the last successful build (`831e193`, the one the 31/31 smoke run verified), so production is unaffected — but commits pushed after it (including the reopen/feedback success-toast fix in `2e6b516`) will not go live until the account's build credits reset or the plan is upgraded. Check **Netlify → Billing** to confirm; a manual deploy retry returns the same error.

---

# Wave 6 — Admin side restored (owner request, 13 Dec 2026)

> **Goal:** bring back exactly four capabilities — admin login, receiving/reviewing complaints, status changes that notify the student, and the student's feedback visible to the admin.
> **Approach:** additive. Migration `00013_student_only.sql` is kept in history; `00014_admin_access.sql` restores admin policies/triggers without deleting data. Student isolation stays in force.
> **Exit criteria:** migration applied, `lint + build` green, and an end-to-end run proves student → admin status change → student notification → student feedback → admin sees feedback.

### 6.1 Admin data layer (migration `00014_admin_access.sql`)
- [x] **Task complete** — verified by direct inspection of the dev database on 13 Dec 2026
- **Description:** Additive forward-only migration for databases that actually applied `00013_student_only.sql`: restores `private.is_admin()`, admin RLS policies, the full PRD §13 transition matrix and all notification triggers. **Finding:** the dev project (`wueleqmlekhxdlzilsnc`) was still in the pre-`00013` two-role state — admin policies, `is_admin()`, all triggers and two active admin accounts were already present — so applying `00014` there would create duplicate policies. The migration is retained for fresh/`00013` databases; the dev project's migration history was reconciled to `00001`–`00014` (metadata only, no schema/data change) so `supabase db push --dry-run` now reports "Remote database is up to date."
- **Depends on:** Wave 5
- **AC:** ☑ Dev DB verified: admin policies + `is_admin()` + all notification triggers present ☑ Two active admin accounts present (no promotion SQL needed locally) ☑ Migration history reconciled; dry-run up to date ☑ `supabase db advisors --remote` → only the known Auth leaked-password warning (0 DB findings) ☑ Student cross-student policies remain (unchanged from `00004`)

### 6.2 Auth, DAL and route guards
- [x] **Task complete** — `lint + build` green; 18 routes generated
- **Description:** `role` on `AppUser`, `requireAdmin()`, role-based login redirect, `/admin` added to `proxy.ts` protected prefixes (session presence only), `ADMIN_NAV` and role-aware shared shell.
- **Depends on:** 6.1
- **AC:** ☑ Admin login lands on `/admin`, student on `/dashboard` ☑ Student visiting `/admin` redirected by `requireAdmin()` ☑ No role selector in the UI ☑ `lint + build` pass

### 6.3 Admin pages, actions and notification flow
- [x] **Task complete** — `lint + build` green; `/admin`, `/admin/complaints`, `/admin/complaints/[id]`, `/admin/notifications` present in the build
- **Description:** Admin queries/actions, complaints table with student column, case-file detail with status control, response composer, feedback panel, notifications page; shared `StatusTimeline` and badges.
- **Depends on:** 6.2
- **AC:** ☑ Admin sees all complaints ☑ Status control offers only allowed transitions ☑ Student feedback rendered on the case file ☑ Admin notifications link into admin case files ☑ `lint + build` pass

### 6.4 Documentation consistency
- [x] **Task complete** — docs re-read and updated in the same change as the code
- **Description:** `AGENTS.md`, `Rules.md`, `README.md`, `Architecture.md`, `Tasks.md` updated from student-only back to two roles; admin promotion procedure documented.
- **Depends on:** 6.3
- **AC:** ☑ No student-only statements remain ☑ Admin promotion documented without credentials in code ☑ Migration chain documented

### 6.5 End-to-end verification
- [x] **Task complete** — 13/13 checks passed locally on 13 Dec 2026
- **Description:** Ran against the live dev Supabase project with real accounts created through Supabase Auth and real SSR session cookies: anonymous `/admin` → login; student `/admin` → dashboard (Next 16 streams the redirect from the Suspense boundary as a meta-refresh, HTTP 200, not a 307); admin dashboard/list/case file render; a real complaint was submitted by a student, moved Submitted → Under Review → In Progress → Resolved by an admin through `set_complaint_status`; `status_changed` and `feedback_request` notifications were created for the student; one-time feedback was submitted and appeared on the admin case file; a second feedback insert was rejected. E2E test accounts and two test complaints remain in the dev project as verification evidence.
- **Depends on:** 6.1–6.4
- **AC:** ☑ Both roles work end to end ☑ Notifications created by the trigger without reload ☑ Feedback visible to admin and immutable ☑ Student cannot see admin content ☑ `lint + build` pass

## Wave 6 — completion status

All Wave 6 tasks are complete and verified on the dev project. The admin account for local use was registered and promoted on the dev Supabase project; no credentials are stored in the repository. Production was not touched.

---

## Wave 7 — owner-requested refinements (21 Dec 2026)

### 7.1 Brand and auth form refinements
- [x] **Task complete** — `tsc --noEmit` and `next build` pass.
- **Description:** Enlarged the brand lockup (42 px badge + 32 px wordmark) with a compact 28 px/16 px variant in the app sidebar so it fits 216–240 px; removed the roll number field from registration (it remains editable in Settings); removed mojibake characters from user-facing strings and comments.
- **AC:** ☑ Brand fits the sidebar without clipping ☑ Register shows only name/email/password/confirm ☑ No mojibake sequences remain ☑ Build passes

### 7.2 Admin status control
- [x] **Task complete** — `tsc --noEmit` and `next build` pass.
- **Description:** The status control now appears in both Overview and Timeline tabs with unique field IDs, offers all six statuses from any current status, and includes a "Work details / assignment" note field. Database validator updated so admins may jump directly between any statuses; students keep only the owner-only Reopen move with a reason.
- **AC:** ☑ All six statuses selectable directly ☑ Student Reopen boundary unchanged ☑ Details recorded in history ☑ Build passes

### 7.3 Admin notification coverage
- [x] **Task complete** — migrations 00015–00018 applied on the dev project; `supabase migration list` confirms all versions.
- **Description:** Admins now receive `feedback_received` (student response on a Resolved/Rejected case, with a comment excerpt), `complaint_closed` on Resolved/Rejected, a High/Critical flag on `new_complaint`, and a corrected Reopen message. Admin status dropdown no longer enforces the step ladder.
- **AC:** ☑ Dev migrations 00015–00018 present ☑ Notifications created by triggers, never by the client ☑ `db advisors` has 0 DB findings (one pre-existing Auth warning)

### 7.4 Remaining admin surface
- [x] **Task complete** — 21 routes build successfully; all three pages are linked in the admin sidebar.
- **Description:** Added `/admin/students` (search/filter, pagination, complaint counts, deactivate/reactivate, read-only profile), `/admin/categories` (create/rename/deactivate, complaint counts), and `/admin/reports` (five CSS chart panels with period captions) plus a client-side CSV export that spans all filtered rows with the documented eight columns. No new dependencies or migrations.
- **Note:** `profiles` has no email column and the RLS client cannot read `auth.users`, so the student table shows an em dash for email with an explanatory note. Real email display would need a schema/secret-key decision.
- **AC:** ☑ Pages linked in the admin sidebar ☑ CSV row count equals filtered table count ☑ Build passes after integration

### 7.5 Delivery
- [ ] **Pending** — commit and push all changes; apply migrations 00015–00018 to Production once its database connection is available (the project was hibernated at audit time).
- **AC:** ☐ Clean working tree on `main`, pushed to `origin/main` ☐ Production migration list shows 00018 ☐ Production smoke passes

---

## Wave dependency map

```mermaid
flowchart LR
    W1[Wave 1<br/>Initialization] --> W2A[Wave 2A<br/>Design System]
    W1 --> W2B[Wave 2B<br/>Database & Security 🧪]
    W2A --> W3[Wave 3<br/>Full-Stack Features]
    W2B --> W3
    W3 --> W4[Wave 4<br/>Single Verification Pass 🧪]
    W4 --> W5[Wave 5<br/>Deployment & Docs]
```

**Notes:**
- **5 waves = 5 approval checkpoints** (Wave 2 checkpoint fires after 2.12/2.13 — verify login for both roles).
- Inside a wave: continuous work, `lint + build` before each commit, **no repeated re-verification loops**.
- Track A and Track B inside Wave 2 run in parallel; Wave 3 needs both.
- 🧪 evidence from Wave 4 feeds directly into the Wave 5 report — collected once, reused.
