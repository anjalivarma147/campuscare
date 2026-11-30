-- ============================================================================
-- 00002_schema — enums, all 7 tables, constraints, indexes (Tasks.md 2.7)
--
-- Source of truth: Architecture.md §6 (tables/enums) and §10 (ERD + on-delete
-- behaviour). Validation limits mirror PRD.md §22 (SQL = the "guarantee" tier
-- of the three-tier validation model: Zod → SQL constraints → triggers).
-- ============================================================================

-- ── Enums (Architecture.md §6.4) ─────────────────────────────────────────────
create type public.user_role         as enum ('student', 'admin');
create type public.complaint_status  as enum ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected', 'Reopened');
create type public.complaint_priority as enum ('Low', 'Medium', 'High', 'Critical');

-- ── profiles — app data for every auth user ─────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (char_length(full_name) between 2 and 80),
  role       public.user_role not null default 'student',   -- set ONLY by trigger (PRD §20)
  roll_no    text unique check (roll_no is null or char_length(roll_no) between 3 and 20),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── categories — seeded defaults, soft-delete only ──────────────────────────
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 2 and 50),
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ── complaints — core entity ────────────────────────────────────────────────
create table public.complaints (
  id           uuid primary key default gen_random_uuid(),
  complaint_no text not null unique check (complaint_no ~ '^CC-[0-9]{4}-[0-9]{6}$'),
  student_id   uuid not null references public.profiles (id) on delete restrict,
  category_id  uuid not null references public.categories (id) on delete restrict,
  title        text not null check (char_length(title) between 5 and 120),
  description  text not null check (char_length(description) between 20 and 5000),
  priority     public.complaint_priority not null default 'Medium',
  status       public.complaint_status not null default 'Submitted',
  attachments  jsonb not null default '[]'::jsonb,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── responses — admin replies ───────────────────────────────────────────────
create table public.responses (
  id           uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id    uuid not null references public.profiles (id) on delete restrict,
  body         text not null check (char_length(body) between 1 and 5000),
  created_at   timestamptz not null default now()
);

-- ── complaint_history — append-only audit trail ─────────────────────────────
-- from_status is null for the initial "Submitted" row.
create table public.complaint_history (
  id           uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  changed_by   uuid not null references public.profiles (id) on delete restrict,
  from_status  public.complaint_status,
  to_status    public.complaint_status not null,
  note         text,
  created_at   timestamptz not null default now()
);

-- ── notifications — in-app only (PRD §16) ───────────────────────────────────
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  complaint_id uuid references public.complaints (id) on delete set null,
  type         text not null check (type in
               ('status_changed', 'admin_response', 'feedback_request', 'reopen', 'new_complaint')),
  title        text not null,
  body         text not null,
  is_read      boolean not null default false,
  created_at   timestamptz not null default now()
);

-- ── feedback — exactly one per complaint, immutable (PRD §17) ───────────────
create table public.feedback (
  id           uuid primary key default gen_random_uuid(),
  complaint_id uuid not null unique references public.complaints (id) on delete cascade,
  student_id   uuid not null references public.profiles (id) on delete restrict,
  rating       smallint not null check (rating between 1 and 5),
  comment      text check (comment is null or char_length(comment) <= 1000),
  created_at   timestamptz not null default now()
);

-- ── Indexes — one per documented filter/sort path (Architecture §6.2, PRD §18)
create index idx_complaints_student_created on public.complaints (student_id, created_at desc);
create index idx_complaints_status          on public.complaints (status);
create index idx_complaints_category        on public.complaints (category_id);
create index idx_complaints_priority        on public.complaints (priority);
create index idx_complaints_created         on public.complaints (created_at desc);
create index idx_responses_complaint        on public.responses (complaint_id, created_at);
create index idx_history_complaint          on public.complaint_history (complaint_id, created_at);
create index idx_notifications_user_read    on public.notifications (user_id, is_read, created_at desc);
create index idx_feedback_student           on public.feedback (student_id);
