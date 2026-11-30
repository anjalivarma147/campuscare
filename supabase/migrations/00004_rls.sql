-- ============================================================================
-- 00004_rls — Row Level Security on all 7 tables (Tasks.md 2.9, Architecture §15)
--
-- RLS denies by default: every table gets enabled + explicit policies only.
-- Rules applied (Architecture.md §15):
--   * policies are `to authenticated` + an ownership predicate
--   * UPDATE carries both USING and WITH CHECK
--   * `(select auth.uid())` wrapped for performance
--   * private.is_admin() (definer) avoids policy recursion on profiles
-- ============================================================================

alter table public.profiles          enable row level security;
alter table public.categories        enable row level security;
alter table public.complaints        enable row level security;
alter table public.responses         enable row level security;
alter table public.complaint_history enable row level security;
alter table public.notifications     enable row level security;
alter table public.feedback          enable row level security;

-- App roles need schema usage + EXECUTE to call is_admin() from policies.
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- ── profiles ────────────────────────────────────────────────────────────────
-- SELECT: own row, or admin (student list). INSERT is trigger-only (signup);
-- DELETE: none. Role changes are additionally blocked by prevent_role_change().
create policy "profiles_select_own_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());

create policy "profiles_update_own_or_admin"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or private.is_admin())
  with check (id = (select auth.uid()) or private.is_admin());

-- ── categories ──────────────────────────────────────────────────────────────
-- Any authenticated user reads; admins write; soft delete (no DELETE policy).
create policy "categories_select"
  on public.categories for select to authenticated
  using (true);

create policy "categories_insert_admin"
  on public.categories for insert to authenticated
  with check (private.is_admin());

create policy "categories_update_admin"
  on public.categories for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- ── complaints ──────────────────────────────────────────────────────────────
create policy "complaints_select_own_or_admin"
  on public.complaints for select to authenticated
  using (student_id = (select auth.uid()) or private.is_admin());

create policy "complaints_insert_own"
  on public.complaints for insert to authenticated
  with check (student_id = (select auth.uid()));

-- Admins: any row (status/priority changes; column edits blocked by trigger).
create policy "complaints_update_admin"
  on public.complaints for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- Students: the single Reopen move, terminal state → Reopened. The BEFORE
-- trigger re-checks the PRD §13 matrix and the required reason.
create policy "complaints_update_reopen"
  on public.complaints for update to authenticated
  using (student_id = (select auth.uid()) and status in ('Resolved', 'Rejected'))
  with check (student_id = (select auth.uid()) and status = 'Reopened');

-- No DELETE policy: complaints are never deleted in v1 (A4 audit integrity).

-- ── responses ───────────────────────────────────────────────────────────────
create policy "responses_select"
  on public.responses for select to authenticated
  using (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
    or private.is_admin()
  );

create policy "responses_insert_admin"
  on public.responses for insert to authenticated
  with check (private.is_admin() and author_id = (select auth.uid()));

-- No UPDATE / DELETE policies: responses are permanent.

-- ── complaint_history — append-only audit trail (SR-08) ────────────────────
create policy "history_select"
  on public.complaint_history for select to authenticated
  using (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
    or private.is_admin()
  );

-- Trigger writes land here too (own complaints / admin). WITH CHECK scopes
-- inserts to complaints the caller may act on — never someone else's.
create policy "history_insert"
  on public.complaint_history for insert to authenticated
  with check (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
    or private.is_admin()
  );

-- No UPDATE / DELETE policies: the trail cannot be rewritten (Architecture §15).

-- ── notifications ───────────────────────────────────────────────────────────
-- No INSERT policy on purpose: rows are created only by trusted definer
-- triggers (Architecture §12). Column-level grant below further limits
-- updates to the is_read flag.
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notifications_delete_own"
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

revoke update on table public.notifications from authenticated;
grant update (is_read) on table public.notifications to authenticated;

-- ── feedback — one row, immutable (PRD §17, SR-09) ─────────────────────────
create policy "feedback_select_own_or_admin"
  on public.feedback for select to authenticated
  using (student_id = (select auth.uid()) or private.is_admin());

create policy "feedback_insert_own_resolved"
  on public.feedback for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and complaint_id in (
      select id from public.complaints
      where student_id = (select auth.uid())
        and status in ('Resolved', 'Rejected')
    )
  );

-- No UPDATE / DELETE policies for any role: feedback is immutable.
