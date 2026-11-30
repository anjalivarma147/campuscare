-- ============================================================================
-- 00008_consolidate_complaints_update.sql
--
-- Advisor: `multiple_permissive_policies` — two UPDATE policies on complaints
-- (admin + student reopen) both had to be evaluated for every update. This
-- migration merges them into one policy with the same effective behavior:
-- admins may update any row; a student may only move their own terminal
-- complaint to Reopened. The BEFORE trigger still validates the transition.
-- ============================================================================

drop policy if exists "complaints_update_admin" on public.complaints;
drop policy if exists "complaints_update_reopen" on public.complaints;

create policy "complaints_update"
  on public.complaints for update to authenticated
  using (
    private.is_admin()
    or (
      student_id = (select auth.uid())
      and status in ('Resolved', 'Rejected')
    )
  )
  with check (
    private.is_admin()
    or (
      student_id = (select auth.uid())
      and status = 'Reopened'
    )
  );
