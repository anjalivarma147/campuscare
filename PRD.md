# PRD — CampusCare: Student Complaint Management System

| | |
|---|---|
| **Project** | CampusCare |
| **Title** | Student Complaint Management System |
| **Type** | Full-stack college project |
| **Approach** | AI-assisted development with OpenCode |
| **Version** | 1.0 |
| **Status** | Draft — awaiting approval |
| **Roles** | Exactly two: **Student** and **Admin** |

> Companion documents: [`Architecture.md`](./Architecture.md) · [`Design.md`](./Design.md) · [`Rules.md`](./Rules.md) · [`Tasks.md`](./Tasks.md)

---

## 1. Project Overview

CampusCare is a modern, secure, responsive web application that simplifies how students submit complaints to their college administration. Students submit complaints with supporting documents, track progress through a visible status lifecycle and receive responses. Administrators review complaints, update statuses, respond, manage students and categories, and monitor statistics.

**Stack (fixed):** Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + Lucide Icons · Supabase (PostgreSQL, Auth, Storage, Realtime, RLS) · Recharts · GitHub · Netlify.

**Architecture decision (fixed):** Supabase is the primary backend. No Express server, MongoDB, Firebase or Prisma. Next.js handles the frontend and server-side application logic; Supabase provides database, authentication, storage and backend services. Edge Functions are used only if a specific requirement demands them, with the reason explained and approved first.

---

## 2. Problem Statement

College complaint handling today is informal and opaque:

- Complaints are sent through WhatsApp, email or walk-in visits — they get lost or buried.
- Students have no way to know whether their complaint was seen, who is handling it or what happened to it.
- Administration has no overview: no counts, no trends, no proof of resolution time.
- There is no record of who said what, so disputes ("I never received a reply") cannot be settled.
- Sensitive complaints leak across groups because informal channels have no access control.

The result: students stop reporting problems, and the administration loses visibility and accountability.

---

## 3. Proposed Solution

A single web application where:

1. A student registers, submits a complaint (category, priority, description, attachments) and instantly receives a **unique complaint ID**.
2. The complaint has an **auditable status lifecycle** (Submitted → Under Review → In Progress → Resolved/Rejected → possible Reopen); administrators may move directly between any states and every move is recorded.
3. The student sees a **timeline of every status change**, admin responses and in-app notifications.
4. After resolution the student submits **one-time feedback**; unresolved complaints can be **reopened with a reason**.
5. An admin works from a dashboard: search/filter all complaints, update status, respond, manage students and categories, view analytics and export CSV reports.

Security is enforced at the database (Row Level Security), not in the UI.

---

## 4. Project Objectives

| # | Objective | Success measure |
|---|---|---|
| O1 | Give every submitted complaint a unique, quotable ID | 100% of complaints have a `CC-YYYY-NNNNNN` ID |
| O2 | Make complaint status fully transparent to students | Every status change appears in the student-visible timeline |
| O3 | Give administration real-time oversight | Dashboard statistics and charts derive from live database queries |
| O4 | Enforce data privacy at the database level | RLS blocks all cross-student access (verified in the Wave 4 security pass) |
| O5 | Deliver a polished, commercial-grade UI | Design follows `Design.md` exactly; no dead buttons |
| O6 | Ship a deployable product | Production URL live on Netlify with passing lint + build |

---

## 5. Target Users

- **Students** of the college who need to report issues (academics, hostel, mess, transport, facilities, other).
- **Administrators** (one or a small team) who receive, handle and resolve those complaints.

No other roles exist. Teachers, department staff, faculty and moderators are explicitly out of scope.

---

## 6. User Personas

### Persona A — The Student

| | |
|---|---|
| **Name** | Anjali Verma, 2nd year B.Tech |
| **Tech level** | High (uses UPI, LMS, food apps daily) |
| **Context** | Hostel water supply has been broken for 3 days; she reported it informally twice with no response. |
| **Goals** | Submit once, get proof (an ID), see when something will happen, get notified when it does. |
| **Frustrations** | "Nobody acknowledges it." · "I have to keep following up." · "I don't want my name attached to a sensitive complaint publicly." |
| **Success** | Submits in < 2 minutes, sees "Under Review" within a day, receives a reply she can read any time. |

### Persona B — The Admin

| | |
|---|---|
| **Name** | Dr. R. Menon, Admin Officer |
| **Tech level** | Moderate (email, Excel, college portal) |
| **Context** | Handles 30–80 complaints a week alone; needs to spot priorities and prove resolution performance to the principal. |
| **Goals** | Triage fast, never lose a complaint, answer students clearly, export a monthly report. |
| **Frustrations** | "I can't tell which complaints are aging." · "I re-type the same replies." · "No numbers for the monthly meeting." |
| **Success** | One screen shows what's open, what's overdue, what's resolved; two clicks to respond; one click to export CSV. |

---

## 7. Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | A visitor can register a **student** account (name, email, password); roll number is added later in Settings | Must |
| FR-02 | A registered user can log in / log out; session persists across visits | Must |
| FR-03 | A student can submit a complaint: title, description, category, priority, up to 3 attachments | Must |
| FR-04 | The system assigns a unique complaint ID (`CC-2026-004281`) at creation | Must |
| FR-05 | A student can view their complaint history with search and filters | Must |
| FR-06 | A student can open a complaint detail page with status timeline and admin responses | Must |
| FR-07 | The system creates in-app notifications for status changes and admin responses | Must |
| FR-08 | A student can reopen a **Resolved** or **Rejected** complaint with a mandatory reason | Must |
| FR-09 | A student can submit feedback (1–5 rating + optional comment) exactly once, only after resolution | Must |
| FR-10 | An admin can view all complaints across all students with search and filters | Must |
| FR-11 | An admin can move a complaint directly to any of the six statuses | Must |
| FR-12 | An admin can add a written response to any complaint | Must |
| FR-13 | An admin can view and manage student accounts (view, deactivate/reactivate) | Must |
| FR-14 | An admin can manage complaint categories (create, rename, deactivate) | Must |
| FR-15 | An admin sees statistics and charts (counts, trends, category/priority breakdown, resolution time) | Must |
| FR-16 | An admin can export complaint data as a CSV report (filtered) | Must |
| FR-17 | Every status change is recorded with actor, timestamp and note in an append-only history | Must |
| FR-18 | Only a one-time SQL step can promote a user to admin (no self-registration path) | Must |
| FR-19 | Attachment files are stored privately and served only via short-lived signed URLs | Must |
| FR-20 | The UI adapts from 360 px mobile to wide desktop | Must |
| FR-21 | Students receive live notification updates via Supabase Realtime (bell badge) | Should |
| FR-22 | Login page offers "Forgot password?" email reset flow | Should |

---

## 8. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | All tables have RLS enabled before any data is readable; no `service_role` key ever reaches the browser |
| NFR-02 | Performance | Dashboard and list pages render server-side; first contentful paint < 2 s on broadband; list queries paginated (20/page) |
| NFR-03 | Availability | 99% during college working hours (bounded by Netlify + Supabase SLAs) |
| NFR-04 | Accessibility | WCAG 2.1 AA: keyboard navigable, visible focus, labels on all inputs, AA contrast, `prefers-reduced-motion` respected |
| NFR-05 | Responsiveness | Fully usable at 360 px; tables convert to card lists below 768 px |
| NFR-06 | Maintainability | Strict TypeScript (`noImplicitAny`), no `any` in exported code, components < ~300 lines, one design system |
| NFR-07 | Data integrity | Status transitions and role changes enforced by database triggers, not just application code |
| NFR-08 | Auditability | `complaint_history` and `feedback` are append-only for all roles |
| NFR-09 | Internationalization | English only (v1) |
| NFR-10 | Browser support | Last 2 versions of Chrome, Edge, Firefox, Safari |

---

## 9. Student Features

| Feature | Description |
|---|---|
| Register / login | Email + password via Supabase Auth; profile row auto-created with role `student` |
| Personal dashboard | Stat strip (open, resolved, awaiting-feedback counts) + recent complaints + unread notification count |
| Submit complaint | Form with title, description, category (dropdown), priority (radio), attachments (≤3, ≤5 MB each, jpg/png/pdf) |
| Unique complaint ID | `CC-{year}-{6 random digits}`, generated by database trigger, shown immediately after submit |
| Complaint history | Sortable table: ID, title, category, status, priority, date; search + status/category/priority filters |
| Complaint detail | Full description, attachments (signed URLs), admin responses, vertical status timeline from `complaint_history` |
| Notifications | Bell in top bar + notifications page; types: status change, admin response, feedback request, reopen |
| Reopen | Button on Resolved/Rejected complaints opens a dialog requiring a reason (min 10 chars) → status becomes `Reopened` |
| Feedback | After resolution, a rating widget (1–5 stars + optional comment); one submission, then read-only |
| Profile settings | View/edit full name, department and enrollment/roll number, upload a private profile photo (JPG/PNG/WebP ≤ 2 MB, signed URL ≤ 15 min), change password |

**Explicitly not available to students:** editing a complaint after submission, deleting a complaint, seeing other students' complaints, changing any role.

---

## 10. Admin Features

| Feature | Description |
|---|---|
| Secure login | Same login page; role determined by `profiles.role` in the database, never by the client |
| Administrative dashboard | Stat strip (total, open, resolved this week, avg resolution time) + status distribution + volume trend charts |
| All complaints | Paginated table of every complaint with search (ID, title, student name) and status/category/priority/student filters |
| Complaint detail | Complete complaint, attachments, timeline, student info; controls: status dropdown (all six statuses) + response composer |
| Student management | Table of students: name, email, roll no, complaint counts, joined date; actions: view profile, deactivate/reactivate |
| Category management | CRUD list: create, rename, deactivate (never hard-delete — historical complaints keep their FK) |
| Analytics & reports | Recharts: status distribution (donut), 30-day volume trend (line), category breakdown (bar), priority mix, avg resolution time; **Export CSV** button honouring current filters |
| Settings | Change own password, view profile |

**Explicitly not available to admins:** editing/deleting historical records, assigning roles through the UI, viewing anyone's password.

---

## 11. User Journeys

### Journey 1 — Student submits and tracks a complaint

```
Landing page → Register → (email confirmed if enabled) → Login
→ Dashboard → "New complaint"
→ Fill form (title, description, category=Hostel, priority=High, 1 photo)
→ Submit → Confirmation with complaint ID CC-2026-004281
→ History shows status "Submitted"
→ Notification: "Your complaint is now Under Review"
→ Detail page shows admin response: "Plumber scheduled for Friday"
→ Status → Resolved → Notification asks for feedback
→ Student rates 4/5 with a comment → feedback locked
```

### Journey 2 — Admin triages and resolves

```
Admin logs in (promoted once via SQL) → Dashboard shows 12 open, 3 critical
→ All complaints → filter Status=Submitted, Priority=Critical
→ Open CC-2026-004281 → read description, view photo attachment
→ Status: Submitted → Under Review (history row written)
→ Add response: "Plumber scheduled for Friday"
→ Status: Under Review → In Progress
→ (work done) → Status: In Progress → Resolved (resolved_at set)
→ Student reopens? → Reopened → back to Under Review
→ End of month → Reports → Export CSV → paste into meeting notes
```

---

## 12. Complaint Submission Workflow

```
Student fills form
   │  (client-side Zod validation — instant feedback only)
   ▼
Server Action receives FormData
   │  1. requireUser()           → must be logged in
   │  2. Zod re-parse            → server never trusts the client
   │  3. Upload files            → storage path {user_id}/{complaint_id}/…
   │     · MIME allowlist: jpg, jpeg, png, pdf
   │     · ≤ 5 MB per file, ≤ 3 files
   │  4. Insert complaint row    → RLS: student_id = auth.uid() (WITH CHECK)
   │  5. DB trigger fires        → generates complaint_no + history row
   ▼
Success → redirect to detail page → toast "Complaint submitted · CC-2026-004281"
Failure → files already uploaded are cleaned up → typed error shown in form
```

---

## 13. Complaint Status Lifecycle

```
                    ┌──────────────────────────────────────────────┐
                    │                                              │
[Student] ──insert──► Submitted ──► Under Review ──► In Progress    │
                        │  │            │                │         │
                        │  └─────┬──────┴────────┬───────┘         │
                        │        ▼               ▼                 │
                        │     Rejected        Resolved ────────────┤
                        │        │               │                 │
                        │        └───────┬───────┘                 │
                        │                ▼                         │
                        │   [Student] Reopen (reason required)     │
                        │                │                         │
                        │            Reopened ─────────────────────┘
                        │                │  (admin: → Under Review)
                        └────────────────┘
```

| From | To | Allowed actor |
|---|---|---|
| *(new)* | Submitted | Student (insert) |
| Any status | Any status (including Reopened) | Admin |
| Resolved, Rejected | Reopened | Student (owner only, with reason ≥10 chars) |

**Rules:**
- Admins may jump directly between any statuses; no step-by-step ladder is enforced.
- Students cannot change status at all except the single owner-only Reopen move, which still requires a reason of 10–500 characters.
- The database trigger enforces these role rules even if the API is called directly.
- `resolved_at` is set automatically when status becomes `Resolved`, and cleared when leaving it.
- Every transition appends a row to `complaint_history` (actor, from, to, note, timestamp).

---

## 14. Complaint Categories

Seeded defaults (admin can add/rename/deactivate; never hard-delete):

| Category | Example |
|---|---|
| Academics | Syllabus, timetable, exam issues |
| Hostel | Room, water, electricity, maintenance |
| Mess & Canteen | Food quality, hygiene, timing |
| Transport | Bus routes, delays, passes |
| Facilities | Library, labs, Wi-Fi, cleanliness |
| Harassment & Safety | Sensitive — visible only to the admin and the reporting student |
| Other | Anything that doesn't fit |

---

## 15. Complaint Priority Levels

| Priority | Meaning | Default target |
|---|---|---|
| Critical | Safety, harassment, blockage of exams | Review within 24 h |
| High | Actively disrupting daily life (water, power, transport) | Review within 48 h |
| Medium | Important but workable (default) | Standard queue |
| Low | Cosmetic, nice-to-have | Standard queue |

Priority is set by the student at submission. **Admins may escalate priority in v1** only if it does not complicate the status trigger (decision recorded as an assumption: priority changes are admin-only and logged in history notes).

---

## 16. Notifications

**Decision (confirmed): in-app only — no email service in v1.**

| Trigger | Recipient | Type |
|---|---|---|
| Status changed | Student | `status_changed` |
| Admin adds response | Student | `admin_response` |
| Complaint resolved | Student | `feedback_request` |
| Complaint submitted (High/Critical flagged in body) | All active admins | `new_complaint` |
| Complaint reopened (by student or admin) | All active admins | `reopen` |
| Complaint resolved or rejected | All active admins | `complaint_closed` |
| Student submits feedback/response on a Resolved/Rejected complaint | All active admins | `feedback_received` |

- Displayed as: top-bar bell with unread count (live via Supabase Realtime) + full `/notifications` page (`/admin/notifications` for admins). Notification items link straight to the case file.
- Notifications are created by the same Server Action / trigger that performs the change — never by the client.
- Users can mark individual notifications read, or all at once.

---

## 17. Feedback and Complaint Reopening

**Feedback (confirmed decisions):**
- Available **only** when status = `Resolved` or `Rejected`.
- **Exactly one** submission per complaint (`unique` constraint on `complaint_id`).
- Fields: rating 1–5 (required), comment (optional, ≤1000 chars).
- **Immutable** — no UPDATE/DELETE policy for any role, including service role via the app.
- After submission the widget becomes a read-only summary.

**Reopening:**
- Available to the student only from `Resolved` or `Rejected`.
- Dialog requires a reason (10–500 chars) — this becomes the history `note`.
- Sets status to `Reopened`, clears `resolved_at`, notifies the admin.
- An infinite loop is prevented by policy: a complaint may be reopened only from a terminal state (the transition table enforces this).

---

## 18. Search and Filtering Requirements

| Surface | Search | Filters | Sort |
|---|---|---|---|
| Student — My complaints | Title, complaint ID (case-insensitive) | Status, Category, Priority | Created date (new/old), Priority |
| Admin — All complaints | Complaint ID, title, student name | Status, Category, Priority, Student, Date range | Created date, Updated date, Priority |
| Admin — Students | Name, email, roll number | Active status | Joined date, Complaint count |
| Reports | *(uses the All-complaints filter set)* | Same as above | Same as above |

- Search is debounced (300 ms), filter changes push to the URL query string (shareable/back-button friendly).
- Result counts shown next to the table ("128 complaints").
- Empty results show a designed empty state with a "Clear filters" action — never a blank table.

---

## 19. Analytics and Reporting

All numbers are computed from real queries (no mock data in production):

| Metric | Source |
|---|---|
| Total / open / resolved / rejected counts | `complaints` grouped by status |
| Status distribution | Donut chart |
| Complaint volume, last 30 days | Line chart, grouped by day |
| Category breakdown | Horizontal bar chart |
| Priority mix | Stacked bar |
| Average resolution time | `avg(resolved_at - created_at)` over resolved complaints |
| Reopen rate | `reopened / resolved` |
| Per-student counts | Joined query for student management |

**Reports:** "Export CSV" generates a CSV **client-side from the queried rows** (confirmed decision #4), respecting current filters; filename `campuscare-complaints-2026-06-12.csv`. CSV includes: complaint_no, created_at, student, category, priority, status, resolved_at, days_to_resolve.

---

## 20. Authentication Requirements

- Email + password registration and login via **Supabase Auth** (`@supabase/ssr`, httpOnly cookie sessions).
- Registration always creates `profiles.role = 'student'` through a **database trigger** — no client input can influence the role.
- **One login page for both roles**; after login the server reads `profiles.role` and redirects to `/dashboard` or `/admin`. (No role selector in the form — it would leak which emails are admins.)
- **Admin creation:** one-time SQL in the Supabase dashboard (confirmed decision #2):
  `update profiles set role='admin' where id=(select id from auth.users where email='…');`
- Password change: in-app (authenticated `auth.updateUser`) + "Forgot password?" → `/forgot-password` → Supabase recovery link → `/reset-password`. The flow is real; without SMTP the email is sent by Supabase's built-in sender, which has a small quota (configure SMTP for reliable delivery).
- Logout clears the session cookie everywhere.
- Deactivated students (`is_active = false`) are rejected at login and by `proxy.ts`.
- Session freshness: sensitive server checks call `auth.getUser()` (server-verified), never trust client claims.

---

## 21. Security Requirements

| ID | Requirement | Enforced by |
|---|---|---|
| SR-01 | Students only access their own complaints | RLS SELECT policy `student_id = auth.uid()` |
| SR-02 | Students cannot access admin routes | `proxy.ts` redirect + `requireAdmin()` in every admin action/page |
| SR-03 | Only admins change status (except Reopen) | RLS UPDATE policy + transition trigger |
| SR-04 | Students cannot self-promote | `profiles.role` column protected by `prevent_role_change()` trigger |
| SR-05 | Service role key never in the browser | `lib/supabase/service.ts` marked `server-only`, no `NEXT_PUBLIC_` prefix |
| SR-06 | Uploads are private and scoped | Private storage bucket, per-user folder policy, signed URLs (15 min) |
| SR-07 | Inputs validated on the server | Shared Zod schemas re-parsed inside every Server Action |
| SR-08 | Audit trail cannot be tampered | `complaint_history` INSERT-only policy |
| SR-09 | Feedback cannot be altered | `feedback` INSERT-only + unique constraint |
| SR-10 | No hardcoded credentials or fake auth | `Rules.md` mandatory rules + code review |
| SR-11 | Rate limiting | Supabase Auth built-in login/signup rate limits |
| SR-12 | Secrets in Netlify env only | `.env.local` gitignored; documented in `Architecture.md` §17 |

---

## 22. Validation Requirements

| Field | Rule |
|---|---|
| Full name | 2–80 chars, trimmed |
| Department | Optional, ≤ 80 chars, trimmed |
| Profile photo | Optional, JPG/PNG/WebP, ≤ 2 MB, private bucket, signed URL ≤ 15 min |
| Email | Valid email, unique (Auth handles uniqueness) |
| Roll number | Optional, 3–20 chars, unique among students |
| Password | Min 8 chars, must contain a letter and a number |
| Complaint title | 5–120 chars |
| Complaint description | 20–5000 chars |
| Category | Must be an existing, active `categories.id` |
| Priority | One of the 4 enum values |
| Attachments | ≤3 files; each jpg/jpeg/png/pdf; ≤5 MB |
| Reopen reason | 10–500 chars |
| Response body | 1–5000 chars |
| Feedback rating | Integer 1–5 |
| Feedback comment | ≤1000 chars, optional |
| Category name (admin) | 2–50 chars, unique, active |

**Rule:** the same Zod schema runs client-side (instant UX) and server-side (authoritative). Server rejection always wins and is displayed inline on the field.

---

## 23. Acceptance Criteria (major features)

### AC-01 Registration
- Given the register form, when any field violates §22, then an inline error appears and no network write occurs.
- Given a valid submission, then an `auth.users` row **and** a `profiles` row with `role='student'` exist.
- Attempting to send `{"role":"admin"}` in signup metadata does **not** change `profiles.role`.

### AC-02 Complaint submission
- Given a logged-in student, when the form is valid, then a row exists with `status='Submitted'`, a unique `complaint_no`, and `student_id = auth.uid()`.
- Given 4 files or a 6 MB file, then submission is blocked with a field error.
- Given an anonymous request to insert into `complaints`, then the database returns 0 rows / permission denied.

### AC-03 Status update
- Given an admin moving Submitted → Under Review, then the row updates, `complaint_history` gains one row, and the student sees a notification.
- Given a student attempting the same update, then it fails at RLS.
- Given an admin attempting In Progress → Submitted, then the trigger rejects it with a clear message.

### AC-04 Student data isolation
- Student A requesting Student B's complaint by UUID gets an empty result (not an error revealing existence).

### AC-05 Reopen
- From `Resolved`, student submits reason ≥10 chars → status `Reopened`, history note recorded, admin notified.
- From `Under Review`, no Reopen control exists and a direct update attempt fails the trigger.

### AC-06 Feedback
- Second submission attempt returns a unique-constraint error surfaced as "You've already rated this complaint."
- After submission, no UI or API path allows editing the rating.

### AC-07 Attachments
- Signed URL expires in ≤15 minutes; another student's file path returns 403.
- Deleting a complaint's record (if ever approved) also removes storage objects — *v1 has no delete path*.

### AC-08 Admin route protection
- A logged-in student visiting `/admin` is redirected to `/dashboard`.
- A student's Server Action call targeting an admin action returns `forbidden`.

### AC-09 Analytics
- Every chart value equals a manually verified SQL count for the same period.
- CSV export row count equals the filtered table row count.

### AC-10 Responsive & accessibility
- At 360 px: no horizontal scroll, sidebar becomes a drawer, tables become cards.
- All flows completable by keyboard alone; focus ring visible; contrast ≥ 4.5:1 for text.

---

## 24. Project Scope (v1)

**In scope:** authentication, two roles, complaint CRUD (create/read + admin update), attachments, status lifecycle with history, responses, in-app notifications (+Realtime bell), reopen, feedback, student/category management, analytics + CSV, responsive UI, RLS security, Netlify deployment, documentation (ERD/DFD, report, viva prep).

## 25. Out-of-Scope Features (v1)

- ❌ Email/SMS/push notifications
- ❌ Roles beyond Student and Admin
- ❌ Complaint editing or deletion by anyone
- ❌ Voting/upvoting, public complaint boards, comments by other students
- ❌ AI/auto-categorisation or chatbots
- ❌ Multi-college (tenancy) support
- ❌ Native mobile apps
- ❌ SSO / OAuth social login
- ❌ PDF report generation (CSV only, confirmed decision #4)
- ❌ Edge Functions (none needed; revisit only with justification)
- ❌ Hard delete of any record

## 26. Future Improvements (post-v1)

1. Email notifications via Supabase Auth SMTP + a transactional email provider.
2. SLA/aging alerts ("open > 7 days") on the admin dashboard.
3. Saved report templates and scheduled exports.
4. Anonymous complaint mode for sensitive categories.
5. Duplicate-complaint detection (similarity hints on the admin side).
6. Realtime presence showing "admin is viewing this complaint".
7. Full-text search with Postgres `tsvector` + trigram index if `ilike` becomes slow.

---

## Assumptions register (explicit)

| # | Assumption | Rationale |
|---|---|---|
| A1 | `complaint_history` is a 7th table beyond the six listed | Required by the brief's "maintain a complaint history" |
| A2 | Realtime is used only for the notification bell | Keeps architecture simple; listed in stack, one clear use |
| A3 | No Edge Functions in v1 | All logic fits Next.js Server Actions; stated requirement "only when necessary" |
| A4 | No editing/deleting complaints after submission | Prevents audit-trail corruption; keeps scope tight |
| A5 | Admin can escalate priority; logged in history note | Practical triage need, minimal schema impact |
| A6 | Attachments: jpg/jpeg/png/pdf, ≤5 MB, ≤3 files | Sensible college-use default; documented for the form |
| A7 | Password-reset email requires SMTP configuration | Supabase default test email has limits — flagged for Wave 5 |
| A8 | Category seed data of 7 rows | Needed for the app to be usable immediately |
