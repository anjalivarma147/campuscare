# Architecture — CampusCare: Student Complaint Management System

| | |
|---|---|
| **Version** | 1.0 |
| **Status** | Draft — awaiting approval |
| **Supersedes** | `PLAN.md` (earlier planning draft; retained for history) |
| **Companions** | [`PRD.md`](./PRD.md) · [`Design.md`](./Design.md) · [`Rules.md`](./Rules.md) · [`Tasks.md`](./Tasks.md) |

> **Reading guide for beginners:** every section starts with a plain-language explanation of *why* before describing *what*. Terms like RLS, Server Action or Foreign Key are explained the first time they appear.

---

## 1. Architecture Overview

CampusCare uses a **three-layer architecture**:

```
┌─────────────────────────────── Client ────────────────────────────────┐
│  Layer 1 — Presentation: Next.js pages, components, forms, charts     │
└──────────────────────────────────┬────────────────────────────────────┘
                                   │ HTTPS (cookies, JSON, Server Actions)
┌─────────────────────────────── Server ────────────────────────────────┐
│  Layer 2 — Application: Next.js Server Components & Server Actions     │
│  (session checks, Zod validation, business rules, redirects)           │
└──────────────────────────────────┬────────────────────────────────────┘
                                   │ supabase-js (user session / service key)
┌─────────────────────────────── Platform ──────────────────────────────┐
│  Layer 3 — Data & Services: Supabase                                    │
│    · PostgreSQL + Row Level Security  ← final authority on all data     │
│    · Supabase Auth (sessions, passwords)                                │
│    · Supabase Storage (private attachment bucket)                       │
│    · Supabase Realtime (notification bell)                              │
└────────────────────────────────────────────────────────────────────────┘
```

**Why this shape (beginner explanation):**
- **Layer 1** only *renders* what the user should see. It never decides permissions.
- **Layer 2** is where your Node.js code runs inside Netlify's servers. It knows who is logged in (from the session cookie), validates input with Zod, and writes to the database. It is the only layer that may use the secret service key.
- **Layer 3** is the source of truth. **Row Level Security (RLS)** is a set of rules *inside Postgres* that decide, per row, whether the current user may see or change it. Even if an attacker bypasses Layers 1 and 2 entirely and calls the Supabase REST API directly, the database still refuses.

**Key decision:** there is **no separate backend server** (no Express/Nest). Supabase *is* the backend platform; Next.js provides the server-side logic. This removes an entire server to deploy, secure and maintain.

---

## 2. Technology Stack Explanation

| Technology | Role | Why chosen |
|---|---|---|
| **Next.js 16 (App Router)** | Frontend + server logic | Server Components render on the server (fast, SEO-friendly); Server Actions give type-safe mutations without writing API routes by hand. *Note: Next 16 renamed `middleware.ts` → `proxy.ts`.* |
| **React 19** | UI library | Ships with Next.js; `useActionState` gives built-in pending/error form states |
| **TypeScript** | Type safety | Catches wrong field names and missing properties before runtime; `Rules.md` forbids ignoring errors |
| **Tailwind CSS 4** | Styling | Utility classes keep the design system in one place; no stray CSS files |
| **shadcn/ui** | Component primitives | Accessible, copy-in components (button, dialog, table) we fully own and can restyle — not a black-box dependency |
| **Lucide Icons** | Icons | Tree-shaken, consistent stroke icons |
| **Supabase — PostgreSQL** | Database | Relational data with real constraints, enums, triggers, transactions |
| **Supabase — Auth** | Authentication | Manages password hashing, sessions, reset emails — never roll your own auth |
| **Supabase — Storage** | File uploads | Private buckets with per-user access policies and signed URLs |
| **Supabase — Realtime** | Live notifications | One narrow use: the notification bell updates without page reload |
| **Supabase — RLS** | Authorization | Security enforced where the data lives |
| **Recharts** | Analytics charts | React-native, declarative, works well with Server/Client Component split |
| **Zod** | Validation | One schema shared by form and server — validation logic written once |
| **React Hook Form** | Form state | Manages large forms without re-rendering the whole page |
| **TanStack Table** | Tables | Sorting/filtering/pagination logic for complaint lists |
| **Sonner** | Toasts | Lightweight, accessible toast notifications |
| **GitHub** | Version control | Phase-by-phase commits; history = audit trail of the project |
| **Netlify** | Hosting | First-class Next.js hosting, preview deployments per branch, env var management |

**Explicitly excluded (per project brief):** Express, MongoDB, Firebase, Prisma, tRPC, Redux, CSS-in-JS libraries. Adding any requires written justification and approval (`Rules.md`).

---

## 3. System Architecture (Mermaid)

```mermaid
flowchart TB
    subgraph Client["Client (Browser)"]
        UI["Next.js UI<br/>Server + Client Components"]
        BROWSER["supabase-js browser client<br/>(publishable key only)"]
    end

    subgraph Netlify["Netlify — Next.js Server"]
        PROXY["proxy.ts<br/>session refresh + optimistic redirects"]
        RSC["Server Components<br/>(read data)"]
        SA["Server Actions<br/>(mutate data)"]
        DAL["lib/dal.ts<br/>requireUser / requireAdmin"]
        SSRSUP["supabase/server.ts<br/>(cookie session client)"]
        SVC["supabase/service.ts<br/>service-role client<br/>server-only ⚠"]
    end

    subgraph Supabase["Supabase Platform"]
        AUTH["Auth<br/>(users, sessions)"]
        PG["PostgreSQL<br/>7 tables + RLS + triggers"]
        STOR["Storage<br/>private bucket 'attachments'"]
        RT["Realtime<br/>(notifications channel)"]
    end

    UI --> PROXY
    UI --> BROWSER
    PROXY -->|session cookie| DAL
    RSC --> DAL --> SSRSUP
    SA --> DAL
    SA -->|Zod validation| SSRSUP
    SA -->|limited admin ops| SVC
    BROWSER -->|auth + realtime + signed URLs| AUTH
    BROWSER --> RT
    SSRSUP -->|RLS-scoped queries| PG
    SVC -->|bypasses RLS (trusted only)| PG
    AUTH -->|triggers create profiles| PG
    STOR -->|signed URL reads| PG
    PG -->|notification rows| RT
    RT -->|push| UI
```

---

## 4. Frontend Architecture

```
Server Components (default)          Client Components ('use client')
────────────────────────────         ────────────────────────────────
· pages that read data               · forms (react-hook-form + Zod)
· layouts, sidebars                  · dialogs, dropdowns, drawer
· stat cards, tables (read)          · charts (Recharts needs browser)
· auth guards                        · notification bell (Realtime)
```

**Rules of the split:**
1. A component is a Client Component only when it needs state, effects, browser APIs or event handlers.
2. Server Components call the **Data Access Layer (DAL)** — `requireUser()` / `requireAdmin()` — before touching data.
3. Data flows **down** as props. Client Components never fetch protected data directly with the browser client; they call Server Actions or read what the server already passed down. *(The browser client is used only for Auth calls and the Realtime subscription, both of which are RLS-protected anyway.)*
4. Forms use `useActionState` so pending/error states come from the Server Action itself.

**Routing map (route groups are folder-only — they don't appear in URLs):**

| Route group | URL prefix | Layout | Guard |
|---|---|---|---|
| `(auth)` | `/login`, `/register` | centered card | redirect away if logged in |
| `(student)` | `/dashboard`, `/complaints/*`, `/notifications`, `/settings` | student sidebar | `requireUser()` |
| `(admin)` | `/admin/*` | admin sidebar | `requireAdmin()` |
| public | `/` | landing | none |

---

## 5. Backend Architecture Using Supabase

There is no custom server. Backend responsibilities map as follows:

| Concern | Handled by | Notes |
|---|---|---|
| Identity & passwords | Supabase Auth | bcrypt/argon2 hashing managed by Supabase |
| Data storage | PostgreSQL | Enums + CHECK constraints reject bad data |
| Business rules (status transitions, complaint ID) | **Database triggers** | Run even if someone bypasses the app |
| Authorization | **RLS policies** | Per-row, per-role, in the database |
| File uploads | Storage + storage policies | Private bucket, per-user prefix |
| Mutations from the UI | Next.js Server Actions | Auth → Zod → query → `revalidatePath()` |
| Admin-only operations | Server Actions after `requireAdmin()` | Plus RLS `is_admin()` policies |
| Scheduled/edge work | *(none in v1)* | Edge Functions only with approved justification |

**Why put business rules in the database?** Application code can have bugs or be bypassed by a direct API call. A Postgres trigger cannot be bypassed — it runs on every write, no matter who makes it. This is defense in depth: app checks give nice error messages; database checks guarantee correctness.

---

## 6. Database Architecture

### 6.1 Tables (7)

The brief listed six (`profiles`, `complaints`, `categories`, `responses`, `notifications`, `feedback`). A seventh, **`complaint_history`**, is added because the brief also requires "maintain a complaint history" — the current status alone cannot answer *who changed it and when*. *(Assumption A1 in PRD.)*

### 6.2 Column design decisions

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (PK = `auth.users.id`), `full_name`, `department`, `role` enum, `roll_no`, `avatar_path`, `is_active`, timestamps | App data for every auth user; `avatar_path` points into the private `avatars` bucket |
| `categories` | `id` PK, `name` unique, `description`, `is_active`, `created_at` | Soft-delete via `is_active` |
| `complaints` | `id` PK (uuid), `complaint_no` unique, `student_id` FK, `category_id` FK, `title`, `description`, `priority` enum, `status` enum, `attachments` jsonb, `resolved_at`, timestamps | Core entity |
| `responses` | `id` PK, `complaint_id` FK, `author_id` FK, `body`, `created_at` | Admin replies |
| `complaint_history` | `id` PK, `complaint_id` FK, `changed_by` FK, `from_status`, `to_status`, `note`, `created_at` | Append-only audit log |
| `notifications` | `id` PK, `user_id` FK, `complaint_id` FK nullable, `type`, `title`, `body`, `is_read`, `created_at` | In-app only |
| `feedback` | `id` PK, `complaint_id` **unique** FK, `student_id` FK, `rating` 1–5 CHECK, `comment`, `created_at` | One per complaint, immutable |

### 6.3 Key terminology (beginner)

- **Primary Key (PK):** a column that uniquely identifies each row (our `id` uuid). Never null, never repeats.
- **Foreign Key (FK):** a column that points to another table's PK — `complaints.student_id → profiles.id`. Postgres can then *enforce* that a complaint always belongs to a real profile, and block deleting a profile that still has complaints (or cascade, where intended).
- **Relationship:** one-to-many unless stated (`profiles 1→N complaints`, `complaints 1→1 feedback` via unique FK).
- **Index:** a lookup structure (like a book index) that makes common filters fast — we index `complaints(student_id, created_at)`, `(status)`, `(category_id)` and search columns.
- **Constraint:** a database-level rule (`unique`, `check`, `not null`, `foreign key`) that makes invalid data impossible to store.
- **Timestamps:** every table carries `created_at` (and `updated_at` where mutation happens) `timestamptz` — stored in UTC, displayed in the user's local time by the UI.
- **Data validation:** three tiers — Zod at the edge (nice messages), SQL constraints (guarantee), triggers (business rules).

### 6.4 Enums

```sql
user_role         = 'student' | 'admin'
complaint_status  = 'Submitted' | 'Under Review' | 'In Progress' | 'Resolved' | 'Rejected' | 'Reopened'
complaint_priority= 'Low' | 'Medium' | 'High' | 'Critical'
```

**Why enums:** a typo like `"submited"` becomes a *database error*, not a silently broken filter.

### 6.5 Unique complaint ID

Generated by a `before insert` trigger: `CC-{year}-{6 random digits}` with collision retry. The human-readable ID is unique and quotable; the uuid PK stays internal so nobody can enumerate other students' complaints by incrementing a number.

---

## 7. Authentication Architecture

```
Register form ──► Server Action ──► supabase.auth.signUp()
                                        │
                                        ▼
                          auth.users row created (Supabase)
                                        │
                          DB trigger on auth.users
                                        ▼
                          profiles row created (role='student' ALWAYS)
                                        │
Login form ──► supabase.auth.signInWithPassword()
                                        │
                          @supabase/ssr writes httpOnly session cookies
                                        │
Every request ──► proxy.ts (refresh session cookie) ──► page/action
                                        │
                          DAL: auth.getUser() (server-verified)
                                        │
                          read profiles.role ──► allow / redirect
```

**Design decisions:**
1. **`@supabase/ssr` cookie sessions** — tokens live in httpOnly cookies, invisible to browser JavaScript, automatically attached to Server Components and Actions.
2. **`auth.getUser()` for trust** — `getSession()` only decodes the cookie (can be stale); `getUser()` asks Supabase to verify the token. Sensitive checks use `getUser()`.
3. **Role lives in `profiles.role`, never in `user_metadata`** — Supabase's `user_metadata` is *writable by the user*, so any JWT claim derived from it is attacker-controlled. `profiles.role` is a table column behind RLS + a `prevent_role_change()` trigger.
4. **Single login page** — the server decides the redirect after reading the role; no role selector in the UI.
5. **Admin bootstrap = one-time SQL** (confirmed) — see `PRD.md §20`. No code path in the app can create an admin.
6. **Next 16 `proxy.ts`** refreshes the session cookie when it is expired — the only place Next.js can persist a rotated session (Server Components cannot save cookies) — and performs *optimistic* redirects (is any session present?). It never decides authorization: per official docs it must not be used as the authorization solution.

---

## 8. Authorization Architecture

Three independent layers (any one of them alone is insufficient):

| Layer | What it checks | Where | Cost |
|---|---|---|---|
| **L1 — Route guard** | Is a usable session present (refreshed if expired)? Role is checked in L2 | `proxy.ts` | ~0; network only when the token expired |
| **L2 — Application** | Real user + role from DB; Zod-valid input | `lib/dal.ts` + every Server Action | 1 query |
| **L3 — Database** | Row-level permissions + transition rules | RLS policies + triggers | per query |

**Data Access Layer (DAL)** — the single place authorization logic lives:

```ts
// lib/dal.ts (conceptual — implementation comes in Wave 2)
requireUser()   → redirects to /login if not authenticated; returns user
requireAdmin()  → additionally loads profiles.role; redirects to /dashboard if not admin
```

Every guarded page calls it at the top; every Server Action calls it first. Layout-level checks are **not** sufficient (Next.js layouts don't re-render on navigation) — checks belong in pages/actions, close to the data.

---

## 9. Student and Admin Role Permissions

| Capability | Student | Admin |
|---|---|---|
| Register / log in | ✅ | ✅ (account created by normal registration, promoted by SQL) |
| View own complaints | ✅ | — |
| View all complaints | ❌ | ✅ |
| Create complaint | ✅ | ✅ *(same table; admin-created complaints are out of scope for UI but permitted by policy)* |
| Edit/delete a complaint | ❌ | ❌ (v1 — audit integrity, A4) |
| Change status | Only `Resolved/Rejected → Reopened` (owner + reason) | Any status → any status, including Reopened |
| Add response | ❌ | ✅ |
| View other students' data | ❌ | ✅ |
| Manage students (deactivate) | ❌ | ✅ |
| Manage categories | ❌ | ✅ |
| View analytics / export CSV | ❌ | ✅ |
| Change own profile/password | ✅ | ✅ |
| Change `role` of anyone | ❌ | ❌ (SQL only) |
| Delete history/feedback | ❌ | ❌ (append-only) |

---

## 10. Database Relationships (ERD)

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
        text department
        user_role role "student | admin"
        text roll_no UK
        text avatar_path
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    categories {
        uuid id PK
        text name UK
        text description
        boolean is_active
        timestamptz created_at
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
        timestamptz created_at
        timestamptz updated_at
    }
    responses {
        uuid id PK
        uuid complaint_id FK
        uuid author_id FK
        text body
        timestamptz created_at
    }
    complaint_history {
        uuid id PK
        uuid complaint_id FK
        uuid changed_by FK
        complaint_status from_status
        complaint_status to_status
        text note
        timestamptz created_at
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid complaint_id FK
        text type
        text title
        text body
        boolean is_read
        timestamptz created_at
    }
    feedback {
        uuid id PK
        uuid complaint_id FK UK
        uuid student_id FK
        int rating "1-5 CHECK"
        text comment
        timestamptz created_at
    }
```

**Relationship summary:**

| Relationship | Type | On delete |
|---|---|---|
| profiles → complaints | 1 : N | restrict (block deleting a student who has complaints) |
| categories → complaints | 1 : N | restrict (soft-delete instead) |
| complaints → responses | 1 : N | cascade |
| complaints → complaint_history | 1 : N | cascade |
| complaints → notifications | 1 : N | set null (keep notification) |
| complaints → feedback | 1 : 1 (unique FK) | cascade |
| profiles → responses/history (author) | 1 : N | restrict |

---

## 11. File Storage Architecture

```
Bucket: 'attachments'   (PRIVATE — no public URLs)
│
├── {user_id}/                          ← storage policy: user may write ONLY here
│   └── {complaint_id}/
│       └── {uuid}.jpg|png|pdf          ← original filename kept as metadata
```

**Upload path (two-step, safe):**
1. Server Action validates the complaint exists & belongs to the caller (or creates the complaint first), validates type/size/count.
2. Files uploaded via the **user-session client** to `{user_id}/{complaint_id}/…` — storage policies verify the folder prefix matches `auth.uid()`.

**Read path:** rows in `complaints.attachments` store `[{path, name, size, mime}]`. Viewing generates **signed URLs valid 15 minutes** — possession of an old link stops working.

**Storage policies:** `INSERT` (own folder only), `SELECT` (own files, or any admin), `UPDATE` (own folder — needed if upsert is used), `DELETE` (own folder; no UI path in v1).

A second PRIVATE bucket, `avatars`, stores profile photos at `{user_id}/avatar-{uuid}.{jpg|png|webp}` (2 MB limit, same own-folder policies, admin read). Settings displays the photo through a 15-minute signed URL generated by `getAvatarUrl()` in the DAL.

**Why private + signed URLs:** complaints often contain sensitive documents (medical notes, incident photos), and profile photos are personal data. A public bucket would make URLs guessable and permanently leakable.

---

## 12. Notification Architecture

```
Event (status change / response / reopen)
   │
   ├─► Server Action or DB trigger inserts INTO notifications
   │      (recipient is computed server-side, never from client input)
   │
   ├─► Postgres → Supabase Realtime (publication on notifications table)
   │
   └─► Client bell subscribes with RLS-filtered channel
          → unread badge updates live
             (fallback: refetch on navigation — Realtime is a progressive enhancement)
```

- **In-app only** (confirmed decision #1). No email, no SMS, no third-party services.
- Notification rows are only creatable by trusted server paths (RLS: INSERT allowed only for the service role / trigger context — see §15).
- Read state: `is_read boolean` — student may mark one or all read (UPDATE own rows only).

---

## 13. API and Data Access Strategy

**Pattern: Server Actions for writes, Server Components for reads.**

| Operation | Mechanism | Example |
|---|---|---|
| Read a page's data | Server Component → DAL → `supabase.from(...).select()` | `/complaints` list |
| Create/update/delete | Server Action → `requireUser/Admin()` → Zod → query → `revalidatePath()` | submit complaint |
| Auth operations | Server Action wrapping `supabase.auth.*` | login, logout, change password |
| Live updates | Realtime subscription (browser client, RLS-filtered) | notification bell |
| File read | Signed URL generated server-side | view attachment |

**Why not REST API routes?** Server Actions give the same capability with less code, built-in CSRF protection (Next.js origin checks) and direct integration with forms. Route handlers are added only if a genuine external API consumer appears (none in v1).

**Conventions:**
- Actions return a **typed result object** `{ ok: true, data } | { ok: false, error, fieldErrors }` — never throw raw Postgres errors at users.
- Reads specify **explicit columns** (DTO mindset) — never `.select('*')` on `profiles`.
- Pagination: `range()` 20 rows/page + `count: 'exact'`.
- Search: `ilike` on indexed columns for v1; upgrade to full-text/trigram only if measurements demand it (PRD A-record).

---

## 14. Security Architecture

Threat → control mapping (beginner explanation included):

| Threat | Control | Layer |
|---|---|---|
| Student reads someone else's complaint | RLS `student_id = auth.uid()` | DB |
| Student opens `/admin` | `requireAdmin()` redirect (proxy only when no session) | App |
| Student calls an admin Server Action | `requireAdmin()` returns `forbidden` | App |
| User promotes self to admin via signup metadata | Role set by DB trigger, `user_metadata` never read for authz | DB |
| User updates own row's `role` column | `prevent_role_change()` trigger raises exception | DB |
| Attacker calls Supabase REST API directly with a stolen anon session | RLS still filters every row | DB |
| Secret key leaks to browser | `server-only` import guard; no `NEXT_PUBLIC_` prefix; Netlify env | Build |
| Guessable complaint URLs | uuid PKs + RLS filters (existence not revealed) | DB |
| Attachment link leaks | Private bucket + 15-min signed URLs + folder policies | Storage |
| Tampered audit trail / feedback | INSERT-only policies | DB |
| Oversized/malicious uploads | MIME allowlist, 5 MB, 3 files, server-side check | App |
| Brute-force login | Supabase Auth rate limits | Auth |
| Stale JWT role claim | Sensitive checks re-read `profiles` with `getUser()` | App |
| SQL/NoSQL injection | Parameterised queries via supabase-js (no string concat) | App |

**Never allowed (`Rules.md`):** `service_role` key in client code, trusting `user_metadata` for authorization, disabling RLS "just to make it work", fake/hardcoded authentication.

---

## 15. Row Level Security Policies

**Prerequisite:** `alter table … enable row level security;` on **all 7 tables** before any policy. RLS denies by default when no policy matches.

**Helper (used inside policies):**

```sql
create function public.is_admin() returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;
```

**Policy matrix:**

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | own row, **or** admin (admin needs the student list) | trigger-only (signup) | own row **except `role`** (trigger blocks role); admin may toggle `is_active` | none |
| `categories` | any authenticated user | admin | admin | none (soft-delete) |
| `complaints` | own, **or** `is_admin()` | `student_id = auth.uid()` (`WITH CHECK`) | **admin only** for status/priority — plus a narrow student policy allowing only `Resolved/Rejected → Reopened` | none (v1) |
| `responses` | own complaints' responses, **or** admin | `is_admin()` **and** `author_id = auth.uid()` | none | none |
| `complaint_history` | own complaints', **or** admin | **insert-only**, any authenticated (trigger writes it during permitted transitions) | **none** | **none** |
| `notifications` | `user_id = auth.uid()` | trusted server/trigger context only | own row (`is_read` toggle) | own row (dismiss) |
| `feedback` | own complaint's, **or** admin | own **resolved** complaint, one row (unique) | **none** | **none** |

**Policy-writing rules (from Supabase security guidance):**
1. Use `TO authenticated` + an ownership predicate — `TO authenticated` alone is authentication, not authorization.
2. `UPDATE` needs **both** `USING` (which rows) **and** `WITH CHECK` (what they may become) — otherwise ownership can be reassigned.
3. `UPDATE` also needs a `SELECT` policy or it silently updates 0 rows.
4. Use `(select auth.uid())` (wrapped) for performance inside policies.
5. Never `SECURITY DEFINER` as a workaround for a permission error; keep any definer function out of `public` and verify with `supabase db advisors`.

**Effective policy set:** `00004_rls.sql` establishes the matrix above; `00013_student_only.sql` temporarily removed the admin rows; `00014_admin_access.sql` restores them additively while keeping every student policy. Any change here must be verified against the current migration chain, not against `00004` alone.

**Verification (Wave 4):** scripted tests attempt cross-student SELECT, student status UPDATE, self-promotion, feedback re-submit, history UPDATE — all must fail. The admin side reuses the same checks; a student must still fail every one.

---

## 16. Error Handling Strategy

| Error class | Where caught | User sees |
|---|---|---|
| Validation (Zod) | Server Action → field errors | Inline field messages + summary |
| Auth (bad password, rate limit) | Login action | Inline banner, generic wording ("Email or password is incorrect") |
| Authorization (`forbidden`) | `requireAdmin()` | Redirect to `/dashboard` or 403 page |
| Not found / not visible | Page load (0 rows) | Designed not-found state (never a blank page) |
| Database (constraint, transition) | Action catches Postgres error codes | Friendly mapped message ("This transition isn't allowed") |
| Unexpected server error | `error.tsx` boundary per route group | Error page with retry button + reference ID |
| Loading | `loading.tsx` per segment | Skeletons matching the final layout |
| Client-side render error | `error.tsx` | Same boundary |

**Rules:** never `console.log` secrets; never surface raw Postgres/stack traces in production; every Server Action returns a typed result instead of throwing to the UI; unexpected errors are logged to Netlify logs with context (user id, action name — never passwords or full file contents).

---

## 17. Environment Variables

```bash
# ── Client-safe (deliberately public) ─────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...

# ── Server-only. NEVER add the NEXT_PUBLIC_ prefix ────────────
SUPABASE_SECRET_KEY=sb_secret_...
```

| Variable | Used by | Exposure rule |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Public by design |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | Safe — only passes *through* RLS |
| `SUPABASE_SECRET_KEY` | `lib/supabase/service.ts` only | **Bypasses RLS.** Guarded by `import 'server-only'`; lives in Netlify env; never logged |

- No `SESSION_SECRET` needed — `@supabase/ssr` manages its own cookies.
- `.env.local` is gitignored; only the two public values are re-entered in Netlify.
- `Rules.md` forbids reading `SUPABASE_SECRET_KEY` anywhere except `lib/supabase/service.ts`.

---

## 18. Deployment Architecture

```
GitHub repo ──push──► Netlify (production branch: main)
                        │  · env vars set in dashboard
                        │  · build: next build (TypeScript + ESLint gates)
                        │  · preview URL per pull request
                        ▼
                     *.netlify.app   ──HTTPS──►  Netlify Edge/Node runtime
                                                    │
Supabase (hosted) ◄── server-side supabase-js ──────┘
   · Auth, Postgres (RLS), Storage, Realtime
   · Migrations applied via Supabase CLI (versioned SQL files in /supabase/migrations)
```

- **Database changes** are always migration files in git — never hand-edited in the dashboard (except the one-time admin promotion SQL, which is documented in the README).
- **Environments:** local (`.env.local` + Supabase CLI) → Netlify preview (staging project or branch env) → Netlify production.
- **Rollback:** revert the Git commit; database rollbacks use a follow-up migration (never `drop` without approval).

---

## 19. Folder Structure

```
campuscare/
├── proxy.ts                      # Next 16 route guard (was middleware.ts)
├── supabase/
│   ├── config.jsonc              # Supabase CLI config
│   └── migrations/               # 00001_extensions … 00014_admin_access (versioned SQL)
├── app/
│   ├── layout.tsx                # root layout: fonts, providers, Toaster
│   ├── page.tsx                  # landing page
│   ├── (auth)/login|register/    # centered auth screens
│   ├── (student)/
│   │   ├── dashboard/
│   │   ├── complaints/           # list, new, [id]
│   │   ├── notifications/
│   │   └── settings/
│   ├── (admin)/admin/
│   │   ├── page.tsx              # analytics dashboard
│   │   ├── complaints/           # list, [id]
│   │   ├── students/
│   │   ├── categories/
│   │   ├── reports/
│   │   └── settings/
│   ├── error.tsx  loading.tsx  not-found.tsx
├── components/
│   ├── ui/                       # shadcn primitives
│   ├── layout/                   # sidebar, topbar, user-menu, nav-items
│   ├── complaints/               # status-badge, priority-badge, timeline, filters
│   ├── auth/ admin/ settings/    # auth forms, admin tables, settings panels
│   ├── notifications/            # bell popover + notification list
│   └── charts/                   # recharts wrappers (client)
├── lib/
│   ├── supabase/server.ts        # cookie-session client (server)
│   ├── supabase/client.ts        # browser client (publishable key)
│   ├── supabase/service.ts       # service-role client (server-only) ⚠
│   ├── dal.ts                    # requireUser / requireAdmin / getUser
│   ├── queries/                  # typed read functions
│   ├── actions/                  # 'use server' mutations per domain
│   ├── validators/               # shared Zod schemas
│   ├── constants.ts              # statuses, priorities, transitions map
│   └── utils.ts
├── scripts/
│   └── security-pass.mjs         # Wave 4 attack scenarios (7 + secret-key grep)
├── types/database.ts             # generated Supabase types
├── docs/                         # (optional) exported diagrams for the report
├── README.md  PRD.md  Architecture.md  Design.md  Rules.md  Tasks.md  PLAN.md
└── package.json, tsconfig.json, next.config.ts, …
```

---

## 20. Architecture Decision Records (ADR)

| # | Decision | Alternatives considered | Why this wins | Revisit when |
|---|---|---|---|---|
| ADR-1 | Supabase as sole backend; no separate API server | Express/Nest + Postgres, Firebase | One platform for DB/Auth/Storage/RLS; less code to secure; brief mandates it | A requirement appears that Server Actions can't serve (e.g. third-party webhooks) |
| ADR-2 | Server Components for reads, Server Actions for writes | REST route handlers everywhere | Less boilerplate, CSRF-safe by default, forms integrate natively | An external (non-browser) API consumer exists |
| ADR-3 | Role in `profiles.role` + trigger, not JWT metadata | `app_metadata` claims | Column is behind RLS and trigger-protected; claims can be stale; brief demands trusted server-side control | Never (v1/v2) |
| ADR-4 | Business rules (ID generation, transitions, history) in DB triggers | App-only validation | Cannot be bypassed by direct API calls; single source of truth | Never |
| ADR-5 | 3-layer authorization (proxy → DAL → RLS) | Any single layer | Each layer fails safely on its own; proxy refreshes sessions but stays optimistic about authorization | Never |
| ADR-6 | `complaint_history` as a 7th append-only table | Status column only, or JSON log | Enables the student timeline + accountability; queryable; tamper-proof | Never |
| ADR-7 | Attachments as `jsonb` paths on `complaints` | Separate `attachments` table | Always read with the parent; avoids a join with no query benefit | File-level metadata queries are needed |
| ADR-8 | Private storage bucket + 15-min signed URLs | Public bucket | Complaint documents are sensitive; links must expire | Never |
| ADR-9 | In-app notifications + Realtime bell only | Email via third-party | Confirmed decision #1; no extra service, no secrets | Post-v1 email (A7) |
| ADR-10 | CSV export generated client-side from filtered query | Server-generated PDF/CSV, Edge Function | Confirmed decision #4; zero backend cost; adequate for reports | Report volume/scheduling demands it |
| ADR-11 | Soft-delete categories, no hard delete of complaints/history/feedback | Hard delete with cascades | Preserves audit trail and FK integrity (PRD A4) | An approved data-retention policy exists |
| ADR-12 | Zod schema shared client + server | Separate DTO validation | One source of truth for field rules (PRD §22) | Never |
| ADR-13 | `ilike` search in v1 | Postgres full-text + pg_trgm | Simple, indexed enough at college scale | Measured slowness (PRD §26) |
| ADR-14 | Next 16 `proxy.ts` (not `middleware.ts`) | Legacy middleware name | Next 16 renamed it; using old name breaks | Never |

---

*Consistency: this document matches `PRD.md` (features, statuses, roles, security requirements) and drives `Tasks.md` phase ordering. Any change here requires updating both, per `Rules.md`.*
