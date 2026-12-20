# CampusCare — Project Report

This report summarises the CampusCare Student Complaint Management System and ends with a
viva preparation appendix. Every claim below is drawn from the project documentation set —
`PRD.md`, `Architecture.md`, `Design.md`, `Rules.md` and `Tasks.md` — and from the verification
results recorded in `Tasks.md`. No numbers, features or test outcomes are invented here.

**Status at time of writing** (per `Tasks.md`): all five waves are complete and verified —
`lint + build` green on `main`, the production smoke test passed 31/31 on the live deployment,
and the documentation set is consistent with the shipped app.

---

## 1. Problem & Solution

### The problem

College complaint handling today is informal and opaque (`PRD.md` §2):

- Complaints travel through WhatsApp, email or walk-in visits, where they get lost or buried.
- Students never learn whether a complaint was seen, who is handling it, or what happened to it.
- Administration has no overview — no counts, no trends, no proof of resolution time.
- Nothing records who said what, so disputes such as "I never received a reply" cannot be settled.
- Informal channels have no access control, so sensitive complaints leak across groups.

The result: students stop reporting problems, and the administration loses visibility and
accountability.

### The solution

CampusCare is a single web application where (`PRD.md` §3):

1. A student registers, submits a complaint (category, priority, description, attachments) and
   instantly receives a **unique complaint ID** such as `CC-2026-004281`.
2. The complaint moves through a **strict, auditable status lifecycle**
   (Submitted → Under Review → In Progress → Resolved/Rejected → possible Reopen).
3. The student sees a **timeline of every status change**, admin responses and in-app
   notifications.
4. After resolution the student submits **one-time feedback**; unresolved complaints can be
   **reopened with a mandatory reason**.
5. An admin works from a dashboard: search and filter every complaint, update status, respond,
   manage students and categories, view analytics and export CSV reports.

The defining technical decision: **security is enforced at the database with Row Level Security
(RLS), not in the user interface** — so even if the UI were bypassed entirely, the data stays
protected.

---

## 2. Requirements Summary

### Functional requirements

**Exactly two roles — Student and Admin.** No teachers, staff, faculty or moderator accounts
exist anywhere in the system (`PRD.md` §5).

| Area | Requirements |
|---|---|
| Accounts | Visitor can register a student account (name, email, password; roll number added later in Settings) and log in/out with a persistent session (FR-01, FR-02). Registration always creates `role='student'` via a database trigger; only a one-time SQL step can promote an admin (FR-18). |
| Complaint submission | Title, description, category, priority and up to 3 attachments (jpg/png/pdf, ≤5 MB each); a unique `CC-YYYY-NNNNNN` ID is assigned at creation (FR-03, FR-04). |
| Tracking | Students see their own complaint history with search and filters (FR-05), a detail page with a status timeline and admin responses (FR-06). |
| Lifecycle | Status moves only through the allowed transitions; every change is appended to an audit history with actor, timestamp and note (FR-11, FR-17). A student may reopen a Resolved/Rejected complaint with a mandatory reason (FR-08). |
| Notifications | In-app notifications for status changes and admin responses (FR-07), delivered live to the top-bar bell via Supabase Realtime (FR-21). Notifications are created server-side only. |
| Feedback | One-time rating (1–5) plus optional comment, only after resolution, immutable afterwards (FR-09). |
| Admin workspace | View all complaints with search/filters (FR-10), update status through allowed transitions only (FR-11), add written responses (FR-12), manage students — view, deactivate/reactivate (FR-13) — and manage categories — create, rename, deactivate, never hard-delete (FR-14). |
| Analytics & reports | Statistics and charts from live queries (counts, trends, category/priority breakdown, resolution time) (FR-15) and filtered CSV export (FR-16). |
| Attachments | Stored privately and served only through short-lived signed URLs (FR-19). |
| Responsive UI | Fully usable from 360 px mobile to wide desktop (FR-20). Password-reset email link is offered only if SMTP is configured — never a dead link (FR-22). |

### Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 Security | RLS enabled on all tables before any data is readable; no `service_role` key ever reaches the browser. |
| NFR-02 Performance | List/dashboard pages render server-side; lists paginated at 20 per page; first contentful paint target < 2 s on broadband. |
| NFR-03 Availability | 99% during college working hours (bounded by the Netlify and Supabase SLAs). |
| NFR-04 Accessibility | WCAG 2.1 AA: keyboard navigable, visible focus, labels on all inputs, AA contrast, `prefers-reduced-motion` respected. |
| NFR-05 Responsiveness | Fully usable at 360 px; tables convert to card lists below 768 px; sidebar becomes a drawer below 1024 px. |
| NFR-06 Maintainability | Strict TypeScript, no `any` in exported code, components under ~300 lines, one design system. |
| NFR-07 Data integrity | Status transitions and role changes enforced by database triggers, not just application code. |
| NFR-08 Auditability | `complaint_history` and `feedback` are append-only for every role. |
| NFR-09 / NFR-10 | English only in v1; last two versions of Chrome, Edge, Firefox and Safari supported. |

### Acceptance criteria coverage

Each major feature has a formal acceptance criterion in `PRD.md` §23, and each was verified
before its task was marked complete in `Tasks.md`:

| AC | Feature | Verified in |
|---|---|---|
| AC-01 | Registration (server-side validation, `role='student'`, signup metadata cannot set admin) | Wave 3, task 3.1 |
| AC-02 | Complaint submission (`status='Submitted'`, unique ID, own `student_id`, anonymous insert denied) | Wave 3, task 3.4 |
| AC-03 | Status update (history row + student notification; student attempt fails at RLS; illegal transition rejected by trigger) | Wave 3, task 3.13 |
| AC-04 | Student data isolation (another student's UUID returns an empty result, no existence leak) | Wave 3, task 3.5 |
| AC-05 | Reopen (reason ≥ 10 chars → `Reopened`, history note, admin notified) | Wave 3, task 3.8 |
| AC-06 | Feedback (second submission blocked; no edit path exists) | Wave 3, task 3.9 |
| AC-07 | Attachments (signed URL expires ≤ 15 min; another student's path returns 403) | Wave 3, task 3.3 |
| AC-08 | Admin route protection (student visiting `/admin` redirected; admin Server Action returns `forbidden`) | Wave 3, task 3.11 |
| AC-09 | Analytics (chart values equal manual SQL counts; CSV row count equals filtered table count) | Wave 3, tasks 3.16–3.17 |
| AC-10 | Responsive & accessibility (360 px no horizontal scroll, keyboard-only flows, contrast ≥ 4.5:1) | Wave 4, task 4.3 |

---

## 3. System Architecture

CampusCare uses a **three-layer architecture** (explained in plain language in
`Architecture.md` §1):

1. **Presentation (client):** Next.js pages, components, forms and charts render what the user
   should see. This layer never decides permissions.
2. **Application (server):** Next.js Server Components and Server Actions run on Netlify's
   servers. They know who is logged in (from the session cookie), re-validate every input with
   Zod, apply business rules and write to the database. This is the only layer that may use the
   secret service key.
3. **Data & services (platform):** Supabase provides PostgreSQL with Row Level Security (the
   final authority on all data), Auth (sessions, passwords), Storage (a private attachment
   bucket) and Realtime (the notification bell).

**Stack:** Next.js 16 (App Router, Cache Components, Turbopack, `proxy.ts`) · React 19 ·
TypeScript · Tailwind CSS 4 · shadcn/ui · Lucide icons · Supabase (Auth, Postgres, RLS,
Storage, Realtime) · Recharts · Zod + React Hook Form · TanStack Table · Sonner · date-fns ·
GitHub · Netlify. Supabase is the **only** backend: no Express, MongoDB, Firebase or Prisma, and
no Edge Functions in v1.

**Request flow (how a page or action is protected):**

1. The browser sends the request with an httpOnly session cookie (managed by `@supabase/ssr`).
2. `proxy.ts` (Next 16's renamed middleware) refreshes an expired session cookie (the only
   place Next.js can persist a rotated session — Server Components cannot save cookies) and
   performs *optimistic* redirects: it never decides authorization, which is explicitly
   `lib/dal.ts`'s job.
3. The page or Server Action calls the Data Access Layer (`lib/dal.ts`): `requireUser()` or
   `requireAdmin()`. Sensitive checks call Supabase `auth.getUser()` (server-verified) and read
   `profiles.role` from the database — never a client claim.
4. Input is re-parsed with the shared Zod schema (the server never trusts client validation).
5. The query runs through supabase-js with the user's session, where **RLS filters every row**.
   A small, restricted set of admin operations uses the `server-only` service client.
6. After a successful write the action calls `revalidatePath()` so lists refresh.

**Diagrams to rehearse:** `Architecture.md` contains the two diagrams you should be able to
explain aloud — the §3 system flowchart (client → Netlify server → Supabase platform) and the
§10 entity-relationship diagram (the 7 tables and their keys). §18 additionally shows the
deployment flow (GitHub → Netlify → Supabase). This report references them rather than
redrawing them.

**Folder structure highlights:** `proxy.ts` (route guard), `app/(auth)`, `app/(student)`,
`app/(admin)` route groups, `components/` (shadcn primitives in `components/ui/`, domain
components alongside), `lib/supabase/` (three clients: browser, server, service),
`lib/dal.ts` (authorization), `lib/actions/` (Server Actions), `lib/validators/` (shared Zod
schemas), `lib/queries/` (typed reads), `supabase/migrations/` (versioned SQL), and
`scripts/security-pass.mjs` (the Wave 4 attack script).

---

## 4. Database Schema

Seven tables live in Postgres — six were named in the brief, and `complaint_history` was added
because "maintain a complaint history" requires knowing *who changed what and when*, which a
single status column cannot answer (`Architecture.md` §6.1).

### Tables

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` PK (equals `auth.users.id`), `full_name`, `role` enum, `roll_no` unique, `is_active`, `department`, `avatar_path`, timestamps | One row per authenticated user; created by trigger on signup |
| `categories` | `id` PK, `name` unique, `description`, `is_active`, `created_at` | Soft-deleted via `is_active`, never hard-deleted |
| `complaints` | `id` uuid PK, `complaint_no` unique, `student_id` FK, `category_id` FK, `title`, `description`, `priority` enum, `status` enum, `attachments` jsonb, `resolved_at`, timestamps | Core entity; attachment paths stored as jsonb (ADR-7) |
| `responses` | `id` PK, `complaint_id` FK, `author_id` FK, `body`, `created_at` | Admin replies |
| `complaint_history` | `id` PK, `complaint_id` FK, `changed_by` FK, `from_status`, `to_status`, `note`, `created_at` | Append-only audit log; feeds the student timeline |
| `notifications` | `id` PK, `user_id` FK, `complaint_id` FK nullable, `type`, `title`, `body`, `is_read`, `created_at` | In-app only; in the Realtime publication |
| `feedback` | `id` PK, `complaint_id` **unique** FK, `student_id` FK, `rating` 1–5 CHECK, `comment`, `created_at` | Exactly one per complaint; immutable |

### Relationships and delete behaviour

- `profiles → complaints` 1 : N — **restrict** (a student with complaints cannot be deleted)
- `categories → complaints` 1 : N — **restrict** (soft-delete instead)
- `complaints → responses` 1 : N — **cascade**; `complaints → complaint_history` 1 : N — **cascade**
- `complaints → notifications` 1 : N — **set null** (the notification survives)
- `complaints → feedback` 1 : 1 via unique FK — **cascade**
- `profiles → responses / complaint_history` (author) 1 : N — **restrict**

### Enums (typos become database errors, not broken filters)

```sql
user_role          = 'student' | 'admin'
complaint_status   = 'Submitted' | 'Under Review' | 'In Progress' | 'Resolved' | 'Rejected' | 'Reopened'
complaint_priority = 'Low' | 'Medium' | 'High' | 'Critical'
```

### Indexes

The schema migration creates **20 indexes** across the 7 tables (`Tasks.md` 2.7), covering
every documented filter and sort path — notably `complaints(student_id, created_at)`,
`complaints(status)`, `complaints(category_id)` and the search columns used by the student and
admin lists. Search uses indexed `ilike` in v1 (ADR-13), with full-text search reserved as a
future optimisation.

### Triggers and functions (business rules that cannot be bypassed)

All defined in `supabase/migrations/00003_triggers.sql` unless noted:

| Rule | Function / trigger | What it guarantees |
|---|---|---|
| Signup profile | `private.handle_new_user()` via `on_auth_user_created` | Every new auth user gets a `profiles` row with `role='student'` — no client input can influence the role |
| Complaint number | `private.generate_complaint_no()` via `assign_complaint_no` | `CC-{year}-{6 random digits}` generated before insert, with collision retry (FR-04) |
| Status transitions | `public.validate_complaint_update()` via `validate_complaint_update` | Only the `PRD.md` §13 transition matrix is allowed; each valid move appends exactly one `complaint_history` row; `resolved_at` is set on Resolved and cleared on Reopen; invalid moves raise a clear error even when called directly through the API |
| Role protection | `public.prevent_role_change()` via `protect_role` | Any application attempt to change a `role` column raises "The role column cannot be changed through the application" |
| History & notifications | `private.after_complaint_insert()`, `after_complaint_update()`, `after_response_insert()` | Creation, status changes and responses are logged and produce the student/admin notifications server-side |
| `updated_at` | `public.set_updated_at()` via `touch_*` triggers | Timestamps stay accurate without app code |
| Role helper | `private.is_admin()` | Used inside RLS policies to recognise admins |
| Status RPC | `public.set_complaint_status()` (`00009_set_complaint_status.sql`) | The single trusted path for status changes; returns "Complaint not found or not available to you" when the caller may not act on the row |

### Migrations

Schema changes are versioned SQL files in `supabase/migrations/`, applied with the Supabase
CLI — never hand-edited in the dashboard (`Rules.md` §9). The nine migrations are:
`00001` extensions · `00002` schema · `00003` triggers · `00004` RLS policies · `00005`
storage + realtime · `00006` category seed · `00007` grants (required because CLI-applied
migrations do not inherit dashboard default GRANTs) · `00008` consolidated UPDATE policy ·
`00009` status RPC.

---

## 5. Security Model

### RLS-first design

CampusCare assumes the client is hostile. The browser runs on the attacker's machine, so no
permission decision is ever made there. Instead, three independent authorisation layers guard
every request (`Architecture.md` §8), each sufficient on its own to fail safely:

| Layer | What it checks | Where | Cost |
|---|---|---|---|
| L1 — Route guard | Is a usable session present (refreshed if expired)? | `proxy.ts` (refresh + optimistic; no authorization) | ~0; network only when the token expired |
| L2 — Application | Real user + role read from the database (`auth.getUser()` + `profiles.role`), Zod-valid input | `lib/dal.ts` `requireUser()` / `requireAdmin()` in every page and Server Action | 1 query |
| L3 — Database | Per-row permissions and transition rules | RLS policies + triggers | per query |

Supporting controls:

- **RLS on all 7 tables, deny-by-default.** Policies use `TO authenticated` plus an ownership
  predicate (`student_id = auth.uid()`), wrapped `(select auth.uid())` for performance, and
  `is_admin()` for role checks. `UPDATE` policies define both `USING` and `WITH CHECK`.
- **Append-only audit.** `complaint_history` and `feedback` have INSERT policies only — no
  UPDATE or DELETE policy exists for any role.
- **Private storage.** The `attachments` bucket is private; files live under
  `{user_id}/{complaint_id}/…`, storage policies confine writes to the caller's own folder, and
  reads use signed URLs valid for 15 minutes.
- **Secrets.** `SUPABASE_SECRET_KEY` has no `NEXT_PUBLIC_` prefix, is read only inside
  `lib/supabase/service.ts`, which is marked `import 'server-only'`. The browser client carries
  only the publishable key, which passes *through* RLS.
- **Validation everywhere.** One Zod schema per operation runs client-side for instant feedback
  and again on the server, where the server's answer always wins.
- **Roles never come from the client.** `user_metadata` is writable by the user, so it is never
  read for authorisation; the role lives in the `profiles` column behind RLS and a trigger.

### Wave 4 Security Pass (the one mandatory scripted test)

`Tasks.md` §4.1 records the single consolidated security pass. The attack script is committed
at **`scripts/security-pass.mjs`** and was run on **4 December 2026**: **8/8 checks pass** —
the seven mandated scenarios (S1–S7) plus a secret-key leak scan (X1).

| Check | Attack attempted | Outcome (fail-closed) |
|---|---|---|
| **S1** | Cross-student read | **0 rows** returned across `complaints`, `responses`, `complaint_history`, `feedback` and `notifications`; no complaint title leaked on the app route |
| **S2** | Student changes a status | **403** from RLS on their own row, **0 rows** on another student's row; the status RPC returned **400** with "Complaint not found or not available to you" |
| **S3** | Student promotes self to admin | **400** — "The role column cannot be changed through the application"; a name-edit control returned 1 row in the same run, proving the probe was live |
| **S4** | Feedback re-submitted | **409** unique-constraint violation; a cross-student feedback insert was denied **403** |
| **S5** | History / feedback edited | **0 rows affected**, and the rows were verified still present afterwards |
| **S6** | Another user's file accessed | Owner upload/sign returned **200** (control); other-user sign, read and write all returned **400** |
| **S7** | `/admin` visited as a student | No admin content rendered; the student was redirected to `/dashboard` |
| **X1** | Secret key in the client | **0** secret-key references in client source; the literal secret was absent from `.next/static` |

**Advisors:** `supabase db advisors` reported **0 database findings** and **1 known Auth-only
warning** — Leaked Password Protection is disabled. Task 5.3 attempted to enable it and
received **HTTP 402**: HaveIBeenPwned checking is a Supabase Pro-plan feature, so on the free
plan it is documented as out of reach (README) and the shared Zod password-shape rules
(≥ 8 chars, ≥ 1 letter, ≥ 1 digit) are the mitigation. Task 2.9 recorded the same starting
result: "Advisors have no DB findings (one Auth-only setting deferred to 5.3)."

The pass also confirms the acceptance criteria: all 7 scenarios fail closed, no secret key in
client code or logs, and the results are recorded here for the report, as the task's final
acceptance criterion requires.

---

## 6. User Interface Summary

### Design system highlights (`Design.md`)

- **Brand:** CampusCare, tagline "Every complaint, accounted for." The design thesis is *the
  case file* — every complaint is a numbered case with a permanent paper trail, expressed
  through the recurring motifs of the mono complaint ID, the status badge and the timeline rail.
- **Colour:** deep brand teal `#0F5D55` for primary actions and active navigation; cool-white
  canvas `#F7F8FA`; a dedicated semantic hue for each of the six statuses and four priorities,
  used identically in badges, chart slices, timeline dots and filters. Body text contrast is at
  least 4.5:1 (WCAG AA); colour is never the sole carrier of meaning — badges always include text.
- **Typography:** two families only — Geist Sans for UI text and Geist Mono reserved strictly for
  machine identifiers (complaint IDs, roll numbers, table timestamps). Tabular numerals on every
  changing number.
- **Spacing, radius, shadows:** a strict 4 px spacing scale, small radii (6/8/12 px), and exactly
  three shadow levels. No gradients, no glassmorphism, no card-grid monotony — flat, institutional,
  calm.
- **Signature components:** the **stat strip** (one full-width panel divided by hairline rules,
  not a grid of identical cards), first-class **tables** with URL-synced filters, the
  **StatusTimeline** vertical rail, status/priority **badges**, and designed **loading, empty and
  error states** for every data surface (never a blank table or bare spinner).
- **Voice:** sentence case, plain verbs, buttons that say exactly what happens ("Submit
  complaint", "Mark as resolved", "Export CSV"); errors state what happened and the next step.

### Student screens

- **Dashboard** (`/dashboard`): greeting header, stat strip (open · awaiting your feedback ·
  resolved), recent complaints table and a latest-activity mini-feed; primary action "Submit
  complaint".
- **Complaint form** (`/complaints/new`): single 640 px form — title, category dropdown reading
  the seeded categories, segmented priority control, description, and an attachment drop zone
  (JPG/PNG/PDF, up to 5 MB each, 3 maximum) with per-file progress, remove and inline rejection
  reasons. Success shows a toast with the copyable complaint ID.
- **My complaints** (`/complaints`): search plus status/category/priority filters, 20 rows per
  page, result count, filter state stored in the URL (survives reload and the back button), and
  designed empty vs. no-results states.
- **Complaint detail** (`/complaints/[id]`): mono ID chip with copy button, status and priority
  badges, and three tabs — **Overview** (description, signed-URL attachment previews, threaded
  admin responses), **Timeline** (the vertical rail built from `complaint_history`: status,
  actor, timestamp, note) and **Feedback** (rating widget or read-only summary). Contextual
  footer actions: **Reopen** (from Resolved/Rejected, reason 10–500 chars) and **Leave
  feedback** (after resolution).
- **Notifications** (`/notifications`): unread/all tabs, per-type icons, relative timestamps,
  "Mark all as read"; the top-bar bell shows a live unread badge via Supabase Realtime with a
  refetch fallback if Realtime drops.
- **Settings** (`/settings`): profile panel (name, read-only email, roll number) and a security
  panel to change the password.

### Admin screens

- **Dashboard** (`/admin`): stat strip hero (open · resolved last 30 days · average resolution
  time · reopen rate), an asymmetric split of a 30-day volume line chart and a status-donut, and
  a "Needs attention" list (old Submitted items, Critical, Reopened) with row actions. All
  numbers come from live queries and were checked against manual SQL counts.
- **All complaints** (`/admin/complaints`): the core workspace — search by ID, title or student;
  filters for status, category, priority, student and date; accurate result count; row click opens
  the detail.
- **Complaint detail** (`/admin/complaints/[id]`): two columns — the full complaint with
  attachments, student card and timeline on the left; a sticky rail on the right with the
  **status control** (only currently-allowed transitions are offered, with confirm dialog and
  optional note), the **response composer**, and quick facts. Every action revalidates the
  timeline immediately.
- **Students** (`/admin/students`): table with complaint counts and joined date, a profile
  drawer, and deactivate/reactivate behind a confirm dialog that states the consequence. No
  delete button exists.
- **Categories** (`/admin/categories`): inline rename, add (unique, Zod-validated) and an active
  toggle — deactivating hides a category from new complaints while preserving historical foreign
  keys; there is no delete.
- **Reports** (`/admin/reports`): a 2×2 chart grid (category bars, priority stacked bar,
  resolution-time trend, plus period selector) and **Export CSV**, which generates the file
  client-side from the currently filtered rows with the filename
  `campuscare-complaints-YYYY-MM-DD.csv` and a row count equal to the filtered table.
- **Settings** (`/admin/settings`): same profile/security components as students, plus a
  read-only "Your role: Admin" note — there is no self-service role UI anywhere.

### Responsive and accessibility behaviour

- The sidebar appears at ≥ 1024 px and becomes an off-canvas drawer below it (hamburger in the
  56 px top bar, focus trapped, Escape closes). Tables convert to stacked cards below 768 px;
  the stat strip stacks vertically; filters open as a full-screen sheet on mobile.
- At **360 px** there is no horizontal scroll (verified in Wave 4); minimum touch targets are
  44 × 44 px.
- Accessibility: every flow completes with the keyboard alone, focus rings are always visible,
  all inputs have labels with errors linked via `aria-describedby`, dialogs trap focus and close
  on Escape, toasts use `role="status"`, sortable headers expose `aria-sort`, active navigation
  carries `aria-current="page"`, and all motion is disabled under `prefers-reduced-motion`.

---

## 7. Testing & Verification Results

Testing follows `Rules.md` §20: **verify once per wave**, with one scripted, consolidated pass
in Wave 4 (the security pass runs exactly once). Only what `Tasks.md` records is claimed below.

### Wave 1 — Project initialization

- Dev environment confirmed and Next 16 conventions recorded (including the `proxy.ts` rename);
  `npm run dev`, `npm run lint` and strict TypeScript settings all pass on the scaffold.
- GitHub repository created with a clean initial commit; `.env*` ignored; no secrets in history.
- Hosted Supabase project created and CLI linked; `.env.local` + `.env.example` carry exactly
  the three documented variables, with no `NEXT_PUBLIC_` prefix on the secret key.
- Three Supabase clients compile in their correct contexts: importing the service client from a
  client component **fails the build**.

### Wave 2 — Design system + database and security (two parallel tracks)

- **UI track:** all design tokens from `Design.md` §3–8 exist as CSS variables with no
  hard-coded hex outside tokens; shadcn primitives restyled to spec with visible focus rings and
  ≥ 4.5:1 contrast; domain components (badges, stat strip, timeline, empty/error states) built
  from one colour source; both app shells navigate by keyboard with `aria-current` and the
  sidebar becomes a drawer below 1024 px; landing page verified at 360/504/768/1280; auth pages
  validate inline with `aria-invalid` and contain no role selector and no dead buttons.
- **DB track:** migrations produce all **7 tables with 20 indexes** matching the ERD, with FK
  `on delete` behaviour per `Architecture.md` §10; triggers verified — signup creates
  `profiles(role='student')`, a service-key role patch is rejected with "role column cannot be
  changed", an invalid transition raises a clear error and a valid transition appends exactly one
  history row.
- **RLS:** enabled on all 7 tables; Student A's select returns only A's rows; a student status
  update is denied; `complaint_history`/`feedback` UPDATE and DELETE fail because no policy
  exists; advisors report no DB findings (the one Auth setting deferred to 5.3).
- **Storage & realtime:** bucket confirmed private, upload into another user's folder denied
  (400), `notifications` in the Realtime publication.
- **Seed:** 7 active categories exist and re-running the seed creates no duplicates.
- **Auth wiring:** register creates the auth user plus `profiles(role='student')`; students
  redirect to `/dashboard` and admins to `/admin`; anonymous visitors go to `/login?next=…`; a
  student visiting `/admin` is redirected to `/dashboard`; `assertAdmin()` throws for students;
  logout clears the session cookie. First admin created via the documented one-time SQL with zero
  hardcoded credentials.
- Wave exit: `lint + build` pass; migrations applied; register/login works for both roles.

### Wave 3 — Full-stack features

- **Exit criteria met:** PRD **Journeys 1 and 2 both run end-to-end**, and `lint + build` pass.
- Screens were built against complaints created by actually using the app (test accounts plus
  real submissions) — no throwaway constants and no filler text.
- Per-feature evidence recorded against acceptance criteria: AC-01 (registration), AC-07
  (attachment limits and signed URLs), AC-02 (creation with `status='Submitted'`, creation row
  in history, no orphan storage files on failure), AC-04 (isolation — only the student's own
  complaints appear), AC-05 (reopen with reason, admin notified, `resolved_at` cleared), AC-06
  ("already rated" on second submit, no edit path), AC-08 (every `/admin/*` route and action
  guarded; student sessions cannot invoke admin actions; dashboard numbers match manual SQL
  counts), AC-03 (disallowed transitions not offered *and* server-side rejected; `resolved_at`
  set on Resolved), AC-09 (every chart value equals a manual SQL count; exported CSV row count
  equals the filtered table count with the `campuscare-complaints-YYYY-MM-DD.csv` filename).
- Notifications verified end-to-end: status changes create the student's notification, only the
  recipient sees it, the bell updates live without reload and refetches if Realtime drops.
- Deactivated students cannot log in; complaint history is preserved; no delete button exists on
  students, categories or complaints.

### Wave 4 — Single verification pass

- **4.1 Security pass:** `scripts/security-pass.mjs` run 4 Dec 2026 — **8/8 checks pass** (S1–S7
  and X1 detailed in §5 above); advisors: 0 DB findings, 1 known Auth-only warning.
- **4.2 Lifecycle walkthrough:** PRD Journeys 1 and 2 completed without console or network
  errors; the transition matrix was spot-checked (allowed transitions work, disallowed ones
  fail); exactly one feedback row ever exists; timeline integrity holds after a reopen.
- **4.3 Responsive + accessibility spot check:** every page checked at **360 / 768 / 1280**;
  no horizontal scroll at 360 px; tables→cards and sidebar→drawer behave; the full keyboard path
  works; focus rings are visible; touch targets are ≥ 44 px; `prefers-reduced-motion` respected.
- **4.4 Error & edge review:** a triggered server error, an invalid URL and a missing row all
  render the `error.tsx` boundary or designed not-found state with friendly copy and no stack
  traces; not-found and not-authorized states match `Design.md` §21; server logs contain no
  secrets.
- **4.5 Fix findings + wave gate:** all findings fixed (or explicitly deferred with approval),
  `lint + build` pass, **no unfinished markers remain anywhere in the codebase**, and checkpoint
  approval was received before Wave 5.

### Wave 5 — Deployment & documentation

- **5.2/5.3 Deployment:** Netlify auto-deploys `main` over HTTPS with three env vars in all
  deploy contexts; Supabase Auth hardened (`site_url` + Netlify URL in the redirect allowlist,
  `password_min_length = 8`, mailer autoconfirm, HIBP rejected on the free plan and documented).
- **5.4 Production smoke test:** `scripts/production-smoke.mjs` against the live URL on 7 Dec
  2026 → **31/31 checks PASS** (run id `1796652000000`), covering both PRD journeys end-to-end,
  signed-attachment URLs, realtime bell, security spot-check (student blocked from `/admin`)
  and report/export numbers cross-checked with manual SQL.
- **5.5 Repository polish:** fresh-clone setup works, no secrets in the README or history, all
  five docs linked, `lint + build` green on `main`.
- **5.6 Evidence pack:** 17 live screenshots in `docs/screenshots/`; `docs/erd.svg` and
  `docs/dfd.svg` validated against migrations `00001`–`00010`.
- **Known limitation (owner action):** the forgot-password email cannot be delivered until SMTP
  is configured in the Supabase dashboard — the code path itself is complete and covered by the
  auth flow.

### Wave gate and current state

- `Tasks.md` status: **all five waves complete and verified** — Waves 1–4 shipped the product
  and passed the single verification pass; Wave 5 (Deployment & Documentation) finished with a
  **31/31 production smoke run** (`run id 1796652000000`, 7 Dec 2026), **17 live screenshots**
  plus the ERD/DFD in `docs/`, and the repository-polish criteria (5.5) recorded as verified: the
  **fresh-clone setup instructions work**, the README contains **no secrets**, all five
  documentation files are linked, and **lint + build pass on `main`**.

---

## 8. Deployment

### Deployment architecture (`Architecture.md` §18)

```
GitHub repo ──push──► Netlify (production branch: main)
                        │  · env vars set in the dashboard
                        │  · build: next build (TypeScript + ESLint gates)
                        │  · preview URL per pull request
                        ▼
                     *.netlify.app   ──HTTPS──►  Netlify Edge/Node runtime
                                                    │
Supabase (hosted) ◄── server-side supabase-js ──────┘
   · Auth, Postgres (RLS), Storage, Realtime
   · Migrations applied via Supabase CLI (versioned SQL files in /supabase/migrations)
```

All database changes ship as migration files in git — never hand-edited in the dashboard (the
single exception is the documented one-time admin promotion SQL). Rollback is a git revert;
database rollbacks are follow-up migrations, never an unapproved `drop`.

### Production environment

- **Supabase production project "CampusCare Production"** has been created in region
  **ap-northeast-1**.
- Migrations are **replayed from `supabase/migrations/` (`00001`–`00010`)** onto that project —
  extensions, schema, triggers, RLS, storage/realtime, category seed, grants, the consolidated
  UPDATE policy, the status RPC and the profile-details columns — giving RLS-enabled tables and
  the full trigger set on a fresh database.
- **Netlify hosts the Next.js application** with exactly three environment variables:
  - `NEXT_PUBLIC_SUPABASE_URL` — client-safe by design
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — client-safe; only ever passes *through* RLS
  - `SUPABASE_SECRET_KEY` — **server-only**, never carries the `NEXT_PUBLIC_` prefix, read only
    inside `lib/supabase/service.ts`
- The three variables are set in **all four Netlify deploy contexts** (dev, branch-deploy,
  deploy-preview, production). At the owner's request they currently point at the **development
  Supabase project** (`wueleqmlekhxdlzilsnc`) so the accounts registered during development keep
  working on the live site; the production project is a configuration change away (same three
  variable names, values from the production project).
- The Supabase Auth **redirect allowlist** on the configured project includes
  `https://clever-chaja-c8237b.netlify.app/**` (plus localhost for local work), and `site_url`
  is the production URL — verified by management-API read-back after the PATCH (task 5.3).
- `.env.local` is gitignored; no environment files or credentials are committed.

### Live deployment + post-deploy verification

- **Production URL:** <https://clever-chaja-c8237b.netlify.app> — Netlify site connected to
  GitHub `main`, automatic production builds on push and a preview URL per pull request.
  Vercel is retained only as a non-auto-deploying secondary (`Architecture.md` §18).
- **Production smoke test** (`scripts/production-smoke.mjs`, run id `1796652000000`, 7 Dec
  2026): **31/31 checks passed** against the live URL — anonymous guards, role-aware signup,
  complaint filing with attachment via signed URL, admin triage and transitions, realtime
  notification bell, one-shot feedback, reopen + loop-back, profile edit, CSV export matching the
  filtered table, report charts matching manual SQL counts, and the student → `/admin` redirect.
- **Screenshots:** 17 PNGs of the live app in `docs/screenshots/`; ERD and DFD in
  `docs/erd.svg` / `docs/dfd.svg`, validated against migrations `00001`–`00010`.
- **Known hosting limitation (owner action):** Netlify began skipping deploys on 7 Dec 2026
  with *"account credit usage exceeded"* (free plan; usage period resets 5 Jan 2027). The site
  continues to serve the last successful build — the one the 31/31 smoke run verified — but
  commits pushed after it will not go live until the credits reset or the plan is upgraded.

---

## 9. Future Scope

Post-v1 improvements, as listed in `PRD.md` §26:

1. **Email notifications** via Supabase Auth SMTP plus a transactional email provider.
2. **SLA/aging alerts** ("open more than 7 days") on the admin dashboard.
3. **Saved report templates and scheduled exports.**
4. **Anonymous complaint mode** for sensitive categories.
5. **Duplicate-complaint detection** (similarity hints on the admin side).
6. **Realtime presence** showing "admin is viewing this complaint".
7. **Full-text search** with Postgres `tsvector` + trigram index if `ilike` becomes slow.

Explicitly out of scope for v1 (`PRD.md` §25): roles beyond Student/Admin, complaint editing or
deletion, public boards or voting, AI categorisation, multi-college tenancy, native mobile apps,
SSO, PDF reports (CSV only) and Edge Functions.

---

## 10. Appendix: Viva Preparation

### (a) Why this stack

- **The brief fixed it:** Supabase is the only backend and the Next.js/React/TypeScript/Tailwind
  stack is mandated (`Rules.md` §1), so the interesting question is *why it fits* — and it does:
  one platform gives us Postgres, Auth, Storage, Realtime and RLS without deploying or securing
  a second server (ADR-1).
- **Next.js 16 App Router with Server Components for reads and Server Actions for writes**
  (ADR-2): less boilerplate than hand-written REST routes, native form integration via
  `useActionState`, and built-in CSRF protection through Next.js origin checks.
- **`proxy.ts`** is Next 16's renamed middleware; it refreshes expired session cookies and
  performs optimistic redirects, and deliberately does no authorisation (ADR-14, ADR-5).
- **Zod schemas shared by client and server** mean field rules are written once and the server's
  verdict always wins (ADR-12).
- **shadcn/ui** components are copied into the repo and owned by the project, so they can be
  restyled to `Design.md` once instead of fighting a black-box library; **Recharts** renders
  analytics declaratively inside the Server/Client Component split.
- **Business rules live in database triggers** (ADR-4) because application code can have bugs or
  be bypassed by a direct API call — a Postgres trigger runs on every write, whoever makes it.
- Trade-offs were considered and recorded: no Express (ADR-1), no Edge Functions (none needed in
  v1), no separate attachments table (jsonb paths, ADR-7), `ilike` search until measurements
  demand more (ADR-13).

### (b) Why RLS — and why never to trust the client

- **The browser is the attacker's machine.** Any check placed only in the UI (hidden buttons,
  client-side role checks) can be edited or skipped with browser dev-tools or a direct API call.
- **RLS puts the rule where the data lives.** Row Level Security is a set of policies inside
  Postgres that decide, per row, whether the current user may read or change it. It is
  deny-by-default: with no matching policy, the query returns nothing.
- **Even the publishable key only passes through RLS.** An attacker who steals a valid student
  session and calls the Supabase REST API directly still receives only their own rows — this is
  exactly what security check **S1** proved (0 rows across five tables).
- **Defence in depth:** the three layers fail safely independently — `proxy.ts` for a fast
  redirect, `requireAdmin()` for a friendly `forbidden`, and RLS as the final authority. The
  service key that *can* bypass RLS is `server-only`, lives in Netlify's environment and was
  proven absent from the client bundle by check **X1**.
- **Append-only guarantees** are also policies: `complaint_history` and `feedback` have no
  UPDATE or DELETE policy for anyone — check **S5** confirmed edits affect 0 rows.

### (c) How the admin is protected / how roles are enforced

1. **Role is a database column, not a client claim.** `profiles.role` sits behind RLS; JWT
   metadata (`user_metadata`) is writable by the user and is never read for authorisation
   (ADR-3).
2. **Registration cannot create an admin.** A trigger on signup (`handle_new_user`) always
   writes `role='student'`; sending `{"role":"admin"}` in signup metadata changes nothing
   (AC-01).
3. **The role column cannot be edited at runtime.** The `prevent_role_change()` trigger raises
   "The role column cannot be changed through the application" — security check **S3**.
4. **Admins are promoted once, by hand, in SQL** — the documented statement in `README.md`,
   run in the Supabase SQL Editor. No code path, form field or API can do it (FR-18).
5. **One login page, no role selector** — after login the server reads `profiles.role` and
   redirects to `/dashboard` or `/admin`; a selector would leak which emails are admins.
6. **Three enforcement layers per request:** `proxy.ts` refreshes the session and
   optimistically redirects, then
   `requireAdmin()` in every admin page and Server Action (checked with server-verified
   `auth.getUser()`), then RLS `is_admin()` policies on the data itself.
7. **Evidence:** check **S7** — a student visiting `/admin` saw no admin content and was
   redirected to `/dashboard`; AC-08 verified this for every `/admin/*` route and action.

### (d) Complaint lifecycle walkthrough

| From | To | Who | What happens |
|---|---|---|---|
| *(new)* | Submitted | Student (insert) | Trigger assigns `CC-YYYY-NNNNNN`, writes the first history row, notifies the admin (`new_complaint`) |
| Submitted | Under Review / Rejected | Admin | History row + student notification (`status_changed`) |
| Reopened | Under Review / Rejected | Admin | Same as above |
| Under Review | In Progress / Rejected | Admin | History row + notification |
| In Progress | Resolved / Rejected | Admin | `resolved_at` set automatically on Resolved; notification of type `feedback_request` asks for feedback |
| Resolved / Rejected | Reopened | Student, **with a reason of 10–500 chars** | Status becomes `Reopened`, `resolved_at` cleared, reason recorded as the history note, admin notified (`reopen`) |

- **Anything else is rejected by the database trigger** with a clear message — even if called
  directly through the API (AC-03), and the admin UI only offers currently-allowed transitions.
- **Reopen is the student's only status power**, available solely from a terminal state, which
  also prevents an infinite reopen loop.
- **Every move appends exactly one `complaint_history` row** (actor, from, to, note, timestamp),
  which is exactly what the student's timeline renders — so the timeline can never drift from
  reality, and it survives reopens (verified in Wave 4).
- **Feedback:** once a complaint is Resolved or Rejected, the student may rate it 1–5 with an
  optional comment — **exactly once** (unique constraint; a second attempt shows "You've already
  rated this complaint") and it is then immutable: no UI or API path can edit it (AC-06).

### (e) Two-to-three minute demo script (run against the production app)

1. **Register:** open the landing page → **Register as a student** → fill name, email and
   password → create account → sign in (confirm the email first if confirmation is enabled).
   Land on `/dashboard`. Roll number can be added later in Settings.
2. **Submit a complaint:** **Submit complaint** → title, description, category (e.g. Hostel),
   priority (e.g. High) and one photo attachment → submit. Point out the toast with the copyable
   `CC-…` ID, the `Submitted` status and the first timeline entry.
3. **Admin signs in:** sign out, sign in with the admin account (created by the documented
   one-time SQL promotion) → land on `/admin` → show the stat strip and the complaint appearing
   in "Needs attention".
4. **Triage:** open the complaint → view the attachment through its signed URL → use **Move to**
   in the Overview (or Timeline) tab. Admins may jump directly to **any** status — show
   **Submitted → In Progress** in one step and fill **Work details / assignment** ("assigned to
   the hostel team"). Add a written response. Show the timeline growing and the student's
   notifications.
5. **Resolve:** status **In Progress → Resolved** (history row written, `resolved_at` set).
6. **Student reopens:** back on the student account, open the complaint → read the response and
   timeline → **Reopen** with a reason of at least 10 characters → status becomes `Reopened` and
   the admin is notified.
7. **Admin resolves again:** move **Reopened → Under Review → In Progress → Resolved**.
8. **Student rates:** open the **Feedback** tab → pick a star rating, optionally comment →
   **Submit feedback**, then show the read-only summary; a second attempt is refused with
   "already rated".
9. **Export:** as admin, open **Reports**, apply a filter, click **Export CSV** and show that the
   downloaded file's row count matches the filtered table.
10. **Security spot-check (10 seconds):** while signed in as the student, visit `/admin`
    directly → immediate redirect to `/dashboard`.

### (f) "What's next" answer

"Version 1 deliberately ends at a focused, secure two-role product. The documented next steps
are email notifications through Supabase Auth SMTP (v1 is in-app only, with the Realtime bell),
SLA and aging alerts on the admin dashboard, saved report templates with scheduled exports, an
anonymous mode for sensitive categories, duplicate-complaint detection, realtime presence showing
an admin is viewing a complaint, and full-text search if `ilike` becomes slow — all seven are
listed in `PRD.md` §26. Beyond that, the architecture already supports growth: migrations keep
the schema versioned, RLS policies scale with new tables, and new Server Actions plug into the
same DAL + Zod pattern without touching the security model."
