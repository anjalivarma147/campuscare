# CampusCare — System Analysis & Architecture Plan

> **Status:** SUPERSEDED — replaced by `Architecture.md` (v1.0). Retained for history only; do not implement from this file.
> **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase (Postgres + Auth + Storage) · Recharts · Lucide · Netlify

---

## Decisions confirmed by the project owner

| # | Question | Decision |
|---|---|---|
| 1 | Notifications | **In-app only** (notification table + bell dropdown). No email service. |
| 2 | Admin bootstrap | **One-time SQL** in Supabase dashboard. Password change procedure documented below (§5.3). |
| 3 | Feedback | **Exactly one submission per complaint**, immutable after submit. |
| 4 | Reports | **CSV download** generated from queried data (client-side export). |

---

## 1. System Architecture

**Pattern:** Next.js App Router as the full-stack frontend + Supabase as backend-as-a-service (Auth, Postgres, Storage). No custom API server.

```
┌─────────────────────────── Browser ───────────────────────────┐
│  React UI (Server Components by default, Client Components     │
│  only where interactivity is needed: forms, tables, charts)    │
└──────────────┬──────────────────────────────┬─────────────────┘
               │ Server Components /          │ Client Components
               │ Server Actions               │ (supabase-js browser client)
               ▼                              ▼
┌────────────────────────── Next.js (Netlify) ───────────────────┐
│  proxy.ts        → optimistic route redirects (login/admin)    │
│  DAL (lib/dal)   → requireUser() / requireAdmin() per request  │
│  Server Actions  → Zod validation → Supabase queries           │
│  lib/supabase/server.ts → cookie-based SSR client              │
│  lib/supabase/service.ts → service-role client (server ONLY,   │
│                            never imported by client code)      │
└──────────────┬─────────────────────────────────────────────────┘
               ▼
┌─────────────────────────── Supabase ──────────────────────────┐
│  Auth (email/password sessions)                                │
│  Postgres + Row Level Security  ← the REAL security boundary  │
│  Storage (private attachments bucket, per-user folders)        │
└────────────────────────────────────────────────────────────────┘
```

**Beginner explanation — the core idea:** almost every request flows through Next.js *server-side* code, which talks to Supabase using the signed-in user's session. Supabase Row Level Security (RLS) acts as a locked door at the database itself: even if someone bypasses the UI entirely and calls the database API directly, Postgres only returns rows they're allowed to see. The UI is never the security layer — the database is.

**Why not a separate backend?** Supabase gives us auth, database, file storage and policies out of the box. Adding Express/Nest would duplicate all of it for zero benefit in a two-role college app.

**Version note:** Next.js 16 renamed `middleware.ts` → `proxy.ts`. This plan uses the new convention throughout.

---

## 2. Folder Structure

```
campuscare/
├── proxy.ts                        # Next 16 route guard (was middleware.ts)
├── supabase/
│   ├── config.toml                 # Supabase CLI local config
│   └── migrations/                 # versioned SQL schema files
│       ├── 00001_extensions.sql
│       ├── 00002_tables.sql
│       ├── 00003_rls_policies.sql
│       ├── 00004_functions_triggers.sql
│       └── 00005_storage.sql
├── app/
│   ├── layout.tsx                  # root layout, fonts, Toaster provider
│   ├── page.tsx                    # public landing page
│   ├── (auth)/
│   │   ├── login/page.tsx          # student + admin login (one form, role decided by DB)
│   │   └── register/page.tsx       # student self-registration ONLY
│   ├── (student)/
│   │   ├── dashboard/layout.tsx    # student sidebar shell + auth guard
│   │   ├── dashboard/page.tsx      # stats cards + recent complaints
│   │   ├── complaints/page.tsx     # history table, search/filter
│   │   ├── complaints/new/page.tsx # submit form (category, priority, files)
│   │   ├── complaints/[id]/page.tsx# status timeline, responses, reopen/feedback
│   │   └── notifications/page.tsx
│   ├── (admin)/
│   │   ├── admin/layout.tsx        # admin sidebar shell + admin guard
│   │   ├── admin/page.tsx          # analytics dashboard (Recharts)
│   │   ├── admin/complaints/page.tsx      # all complaints, filters, search
│   │   ├── admin/complaints/[id]/page.tsx # detail: status update + respond
│   │   ├── admin/students/page.tsx        # manage student accounts
│   │   ├── admin/categories/page.tsx
│   │   └── admin/reports/page.tsx  # CSV export + charts
│   └── not-found.tsx / error.tsx / loading.tsx
├── components/
│   ├── ui/                         # shadcn primitives (button, card, table…)
│   ├── layout/                     # sidebar, topbar, user-menu
│   ├── complaints/                 # status-badge, priority-badge, timeline…
│   └── charts/                     # recharts wrappers
├── lib/
│   ├── supabase/
│   │   ├── server.ts               # createServerClient (cookies) — server only
│   │   ├── client.ts               # browser client (publishable key only)
│   │   └── service.ts              # service-role client — server only, 'server-only'
│   ├── dal.ts                      # requireUser(), requireAdmin() (React cache)
│   ├── queries/                    # typed read functions (complaints, stats…)
│   ├── actions/                    # 'use server' mutations, one file per domain
│   ├── validators/                 # shared Zod schemas
│   ├── constants.ts                # statuses, priorities, transitions map
│   └── utils.ts
└── types/
    └── database.ts                 # generated Supabase types
```

**Beginner explanation:** route groups `(auth)`, `(student)`, `(admin)` are folder organization only — parentheses mean the folder name does **not** appear in the URL, but each group can have its own `layout.tsx` (sidebar) and its own guard. `lib/dal.ts` is the single place where "who is this user and what may they do?" is answered, so no page can forget the check.

---

## 3. Database Schema Proposal

### 3.1 Enums (not free-text columns)

```sql
create type user_role        as enum ('student', 'admin');
create type complaint_status as enum ('Submitted','Under Review','In Progress',
                                      'Resolved','Rejected','Reopened');
create type complaint_priority as enum ('Low','Medium','High','Critical');
```

**Why:** enums make invalid values *impossible* at the database level (a typo like `"submited"` would fail), they're faster to index, and they make RLS policies readable.

### 3.2 Tables

#### `profiles` — 1 row per auth user
Supabase Auth stores email/password; we store app data here.

| column | type | notes |
|---|---|---|
| id | uuid PK | **= `auth.users.id`** (FK, `on delete cascade`) |
| full_name | text | not null |
| role | user_role | default `'student'` |
| roll_no | text unique nullable | student identifier |
| is_active | boolean | default true; admins can deactivate accounts |
| created_at, updated_at | timestamptz | |

**Key decision — why the role lives in `profiles` and not in `user_metadata`:**
Supabase's `user_metadata` is editable by the *user themselves* from the client, so putting `"role": "admin"` there would let anyone promote themselves. `profiles.role` is a table column protected by RLS and by a trigger that blocks role changes unless made by the service role. **This is the single most important security decision in the app.**

#### `categories` — complaint categories (Academics, Hostel, Mess, Transport…)

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| name | text unique not null | |
| description | text nullable | |
| is_active | boolean | soft-delete: historical complaints keep their FK |
| created_at | timestamptz | |

**Why soft delete:** deleting a category would either break or null-out old complaints. Deactivating hides it from the new-complaint form while preserving history.

#### `complaints` — the core entity

| column | type | notes |
|---|---|---|
| id | uuid PK | random UUID (never enumerable) |
| complaint_no | text unique not null | human-readable, e.g. `CC-2026-004281` |
| student_id | uuid FK → profiles | not null |
| category_id | uuid FK → categories | not null, `restrict` |
| title | text | 5–120 chars |
| description | text | 20–5000 chars |
| priority | complaint_priority | default `'Medium'` |
| status | complaint_status | default `'Submitted'` |
| attachments | jsonb | `[{path, name, size, mime}]` — storage paths only |
| resolved_at | timestamptz nullable | for resolution-time analytics |
| created_at, updated_at | timestamptz | |

Indexes: `(student_id, created_at desc)`, `(status, priority)`, `(category_id)`, unique on `complaint_no`.

**Why `attachments` is JSONB instead of a separate table:** files live in Supabase Storage; the row only needs the *path*. A separate table adds a join for zero query benefit — we always read attachments together with the complaint.

#### `responses` — admin replies

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| complaint_id | uuid FK → complaints | `on delete cascade` |
| author_id | uuid FK → profiles | not null |
| body | text | 1–5000 chars |
| created_at | timestamptz | |

#### `complaint_history` — *(7th table, beyond the original list — justification)*

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| complaint_id | uuid FK → complaints | cascade |
| changed_by | uuid FK → profiles | |
| from_status | complaint_status nullable | null on creation |
| to_status | complaint_status not null | |
| note | text nullable | e.g. "Reopened: issue recurred" |
| created_at | timestamptz | |

**Why a 7th table:** requirement §5 of the original brief says *"maintain a complaint history"*. Storing only the current status cannot answer "who moved it from In Progress to Rejected, and when?". The timeline shown to students is built from this table. It is append-only (no UPDATE/DELETE policies).

#### `notifications` — in-app only (per confirmed decision #1)

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → profiles | recipient |
| complaint_id | uuid FK nullable | deep-link target |
| type | text | `status_changed`, `admin_response`, `feedback_request`, `reopen` |
| title, body | text | |
| is_read | boolean | default false |
| created_at | timestamptz | |

Powers the bell-icon dropdown / notifications page. No email is sent (no third-party service introduced).

#### `feedback` — one per resolved complaint (per confirmed decision #3)

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| complaint_id | uuid unique FK | **unique = only one submission per complaint** |
| student_id | uuid FK → profiles | |
| rating | int check (1–5) | |
| comment | text nullable | |
| created_at | timestamptz | |

Append-only: no UPDATE/DELETE policy for anyone — feedback is immutable once submitted.

### 3.3 Unique complaint ID

Generated in a **database trigger** on INSERT: `CC-{year}-{6 random digits}` with a retry loop on collision.

**Why the DB, not JS:** it's atomic, impossible to bypass, and survives any client. Students see `CC-2026-004281`; the UUID primary key stays internal (prevents guessing other students' complaints by incrementing a number).

### 3.4 Status transitions (enforced by trigger + app logic)

```
Submitted ──► Under Review ──► In Progress ──► Resolved
   │               │               │             │
   └──────────► Rejected ◄─────────┘             │ (student)
                    │                            ▼
                    └──────► Reopened ◄──── Rejected
                               │
                               └──► Under Review   (admin)
```

| Actor | Allowed moves |
|---|---|
| Student (insert) | → `Submitted` |
| Student (reopen) | `Resolved` or `Rejected` → `Reopened` (mandatory reason) |
| Admin | `Submitted`/`Reopened` → `Under Review`; `Under Review` → `In Progress`/`Rejected`; `In Progress` → `Resolved`/`Rejected` |

**Enforcement:** a `before update` trigger validates the `from → to` pair *and* verifies the actor's role, then appends to `complaint_history`. Invalid transitions return a clear SQL error even if someone calls the API directly. `resolved_at` is set automatically on entering `Resolved`.

---

## 4. Entity Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ complaints : "submits"
    categories ||--o{ complaints : "classifies"
    complaints ||--o{ responses : "receives"
    profiles ||--o{ responses : "authors"
    complaints ||--o{ complaint_history : "tracked in"
    profiles ||--o{ complaint_history : "performed by"
    complaints ||--o{ notifications : "triggers"
    profiles ||--o{ notifications : "receives"
    complaints ||--|| feedback : "rated by (1:1)"

    profiles {
        uuid id PK " = auth.users.id"
        text full_name
        user_role role "student | admin"
        text roll_no UK
        boolean is_active
    }
    categories {
        uuid id PK
        text name UK
        boolean is_active
    }
    complaints {
        uuid id PK
        text complaint_no UK "CC-2026-004281"
        uuid student_id FK
        uuid category_id FK
        text title
        text description
        complaint_priority priority
        complaint_status status
        jsonb attachments
        timestamptz resolved_at
    }
    responses {
        uuid id PK
        uuid complaint_id FK
        uuid author_id FK
        text body
    }
    complaint_history {
        uuid id PK
        uuid complaint_id FK
        uuid changed_by FK
        complaint_status from_status
        complaint_status to_status
        text note
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid complaint_id FK
        text type
        boolean is_read
    }
    feedback {
        uuid id PK
        uuid complaint_id FK UK
        uuid student_id FK
        int rating "1-5"
    }
```

---

## 5. Authentication & Authorization Strategy

### 5.1 Authentication (who are you?)

Supabase Auth, email + password.

- **register:** creates the auth user; a DB **trigger on `auth.users` insert** creates the `profiles` row with `role = 'student'` — *always*, regardless of anything sent by the client. There is no code path that lets registration set `role='admin'`.
- **login:** one login page for both roles. We do **not** branch by role in the form (that leaks which emails are admins); after login we read `profiles.role` and redirect to `/dashboard` or `/admin`.
- **sessions:** `@supabase/ssr` stores tokens in **httpOnly cookies** — never readable by browser JS, automatically sent to Server Components/Actions.
- **admin creation:** one-time SQL in the Supabase dashboard (see §5.2). **No hardcoded credentials anywhere.**

### 5.2 Creating the first admin (one-time, per confirmed decision #2)

Run once in **Supabase Dashboard → SQL Editor** after the target user has registered through the app:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@college.edu');
```

Repeat this exact statement to promote any future admin. Demote with `set role = 'student'`. There is no in-app UI for role changes — deliberate, so client-side role manipulation is impossible.

### 5.3 Changing the admin (or any user) password

Two supported paths — **no password is ever stored or hardcoded in the app**:

**Option A — self-service in the app (recommended for daily use):**
1. Log in to CampusCare.
2. Profile menu (top-right) → **Change Password**.
3. This calls Supabase `auth.updateUser({ password: newPassword })` server-side with the user's own session — Supabase verifies the current session, applies its password strength rules, and invalidates other sessions.
4. *(Planned as a small Phase 5 add-on: the app ships a "Forgot password?" link on the login page that triggers Supabase's reset email — requires enabling **Auth → Emails → Reset Password** in the dashboard; email delivery depends on the Supabase test SMTP being configured.)*

**Option B — reset from the Supabase Dashboard (works even if the password is forgotten):**
1. Supabase Dashboard → **Authentication → Users**.
2. Select the user → **Reset password** (sends a reset email), or use **Update password** to set it directly without email.
3. If using "Update password", the new password must meet Supabase's minimum strength settings (Dashboard → **Authentication → Providers → Email**).

> **Note:** the app never sees or stores passwords — Supabase Auth hashes them (bcrypt/argon2). Admins cannot view other users' passwords at all; they can only trigger a reset.

### 5.4 Authorization (what may you do?) — three layers

| Layer | File / mechanism | Catches |
|---|---|---|
| 1. Route guard | `proxy.ts` reads the session cookie → redirect `/login` if anon, `/dashboard` if student hits `/admin/*` | UX-level, fast (cookie only, no DB call) |
| 2. Server checks | `requireUser()` / `requireAdmin()` in `lib/dal.ts`, called at the top of **every** Server Action and guarded page | Anyone who forges a request past the UI |
| 3. Database | RLS policies + status-transition trigger | Anyone who bypasses Next.js entirely |

Layer 1 is explicitly **optimistic** — per the Next 16 docs, `proxy.ts` must not do database work; real enforcement is layers 2 and 3.

**Data Access Layer (conceptual):**

```ts
export const requireAdmin = cache(async () => {
  const user = await getUser()            // supabase.auth.getUser() — server verified
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles')
    .select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') redirect('/dashboard')
  return { user, profile }
})
```

**Mutations:** Server Actions (`'use server'`) — never client-side `.update()` for status changes. Each action: `requireAdmin()` → Zod parse → query → `revalidatePath()` → return typed result for the toast.

---

## 6. Security Strategy

| Requirement | Mechanism |
|---|---|
| Students only see own complaints | RLS: `using (student_id = auth.uid() OR is_admin())` on SELECT |
| Students can't access admin routes | `proxy.ts` redirect + `requireAdmin()` in every `/admin` action/page (UI hiding alone is never enough) |
| Only admins change status | UPDATE policy `TO authenticated USING (is_admin())` for status; students' limited UPDATE policy only permits `→ Reopened` and **only** from `Resolved`/`Rejected`, with `WITH CHECK` re-verifying ownership |
| Protect against self-registration as admin | Role column set by DB trigger at signup; trigger `prevent_role_change()` blocks any non-service-role UPDATE of `profiles.role` |
| Validate all inputs | Same Zod schema used client-side (form) **and** server-side (action). Server always re-parses — client validation is UX only |
| Secure file uploads | Private bucket; path `{user_id}/{complaint_id}/{uuid}.{ext}`; server-side checks: MIME allowlist (jpg/png/pdf/docx), ≤ 5 MB, max 3 files; access via **signed URLs** (15 min); storage policy: users may only write inside their own `user_id/` folder |
| No service-role key in frontend | `lib/supabase/service.ts` imports `server-only`, lives outside `NEXT_PUBLIC_*`; only used for paths RLS can't express |
| RLS everywhere | Enable RLS on **all 7 tables** before any policy; `SELECT` policy first (UPDATE silently fails without one) |
| Append-only audit + feedback | `complaint_history` and `feedback`: INSERT policy only — no UPDATE/DELETE for anyone |
| Account lockout / abuse | Supabase Auth built-in rate limits on login/signup; server-action input limits |
| Account deactivation | Admin sets `profiles.is_active = false`; login guard + `proxy.ts` reject inactive users |

**Known trade-offs documented up front:**

- Client-side `auth.updateUser()` lets users change their own *password/name* — RLS prevents role change only; that's acceptable.
- JWT role claims can be stale up to the token lifetime — therefore role checks for *sensitive* actions re-read `profiles` server-side rather than trusting a claim.

---

## 7. Development Roadmap (small phases, each independently verifiable)

| Phase | Scope | Done when |
|---|---|---|
| **0. Foundation** | Supabase project, `.env.local`, `lib/supabase/*` clients, base shadcn components, design tokens (colors/typography/spacing in `globals.css`), Toaster | `npm run build` passes; a test page reads the DB |
| **1. Database** | Migrations 0001–0005: extensions → tables → triggers (complaint_no, history, role-guard) → RLS → storage bucket + policies | `supabase db advisors` clean; manual SQL tests confirm a student *cannot* select another student's rows |
| **2. Auth** | Register/login/logout, profile auto-creation, `proxy.ts`, DAL helpers, role redirect, change-password + forgot-password | Can register; admin created via dashboard SQL lands on `/admin`; student blocked from `/admin` |
| **3. Student core** | Submit complaint (form, categories, priority, attachments), unique ID, history list, detail page with timeline + responses | End-to-end: submit → see `CC-…-…` → see status timeline |
| **4. Admin core** | Complaints table (search/filter/pagination), detail view, status updates with transitions, add responses | Admin moves Submitted → Under Review; student sees it + notification |
| **5. Student extras** | Reopen with reason, feedback after resolution (one-time, immutable), notifications bell | Reopen and feedback flows enforce their DB rules |
| **6. Admin management** | Student accounts (deactivate), categories CRUD | Deactivated student can't log in |
| **7. Analytics & reports** | Recharts dashboard (status distribution, volume trend, category/priority breakdown, avg resolution time), **CSV export** | Charts render from real aggregated queries; CSV downloads |
| **8. Polish & deploy** | Loading/empty/error states, responsive sidebar audit, Netlify deployment, env vars, README | Production URL working; `npm run lint && npm run build` green |

Each phase ends with a review checkpoint before the next begins.

---

## 8. Environment Variables

```bash
# ── Client-safe (exposed to browser by design) ──────────────
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # new publishable key (anon key is legacy)

# ── Server-only. NEVER prefix with NEXT_PUBLIC_ ─────────────
SUPABASE_SECRET_KEY=sb_secret_...                         # service role key — full DB access
```

| Variable | Where used | Why it's safe/unsafe |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | public by design |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | only passes through RLS — safe to expose |
| `SUPABASE_SECRET_KEY` | `lib/supabase/service.ts` only, guarded by `import 'server-only'` | **bypasses RLS** — must never reach the browser bundle |

No `SESSION_SECRET` is required: `@supabase/ssr` manages its own signed cookies. `.env.local` stays gitignored; the two public values are re-entered in Netlify's dashboard at deploy time.
