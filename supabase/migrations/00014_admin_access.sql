-- ============================================================================
-- 00014_admin_access — restore the two-role (student + admin) data layer.
--
-- Why: 00013_student_only.sql removed every admin policy and function while
-- deliberately keeping the `profiles.role` column and `user_role` enum. This
-- migration adds the admin capability back as a purely additive, forward-only
-- change: no tables, columns, policies or data from 00013 are deleted, and all
-- student protections (own-row reads, reopen-only status change) stay intact.
--
-- Source of truth: Architecture.md §9/§15, PRD.md §13/§16/§20. The trigger
-- bodies mirror 00003_triggers.sql so the status matrix and notification
-- rules remain enforced in the database even for direct API calls.
--
-- Admin creation stays out of the application: an administrator is promoted
-- once with SQL in the Supabase dashboard (`update profiles set role='admin'
-- where id = (select id from auth.users where email='...')`). `prevent_role_change()`
-- still blocks every application role from changing `role`.
-- ============================================================================

-- ── is_admin() — definer avoids recursion through the profiles RLS policy ───
create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- ── RLS: admins read across students; students keep their own-row policies ──
create policy "profiles_select_own_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());

create policy "complaints_select_own_or_admin"
  on public.complaints for select to authenticated
  using (student_id = (select auth.uid()) or private.is_admin());

-- Admins may move any complaint through the allowed transitions. The BEFORE
-- trigger is the final authority on which transitions are legal.
create policy "complaints_update_admin"
  on public.complaints for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create policy "responses_select_own_or_admin"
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

create policy "history_select_own_or_admin"
  on public.complaint_history for select to authenticated
  using (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
    or private.is_admin()
  );

-- The trigger writes history with definer rights; this policy keeps the
-- documented INSERT-only contract for authenticated callers too.
create policy "history_insert"
  on public.complaint_history for insert to authenticated
  with check (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
    or private.is_admin()
  );

create policy "feedback_select_own_or_admin"
  on public.feedback for select to authenticated
  using (student_id = (select auth.uid()) or private.is_admin());

-- Admins review the evidence attached to any complaint; writes stay own-folder.
create policy "attachments_select_own_or_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or private.is_admin()
    )
  );

-- ── Transition validator: full PRD §13 matrix (admin + student reopen) ───────
-- 00013 reduced this to the student reopen move only. The admin branches are
-- restored; core-column immutability and the reopen reason requirement remain.
create or replace function public.validate_complaint_update()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_role  public.user_role;
  v_note  text;
  v_ok    boolean;
begin
  if new.complaint_no is distinct from old.complaint_no
     or new.student_id  is distinct from old.student_id
     or new.category_id is distinct from old.category_id
     or new.title       is distinct from old.title
     or new.description is distinct from old.description
     or new.attachments is distinct from old.attachments
     or new.created_at  is distinct from old.created_at then
    raise exception 'Complaint fields cannot be edited';
  end if;

  -- Priority escalation is admin-only (PRD §15).
  if new.priority is distinct from old.priority then
    if v_uid is not null then
      select role into v_role from public.profiles where id = v_uid;
      if coalesce(v_role, 'student') <> 'admin' then
        raise exception 'Only admins can change priority';
      end if;
    end if;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  v_ok := case old.status
    when 'Submitted'    then new.status in ('Under Review', 'Rejected')
    when 'Under Review' then new.status in ('In Progress', 'Rejected')
    when 'In Progress'  then new.status in ('Resolved', 'Rejected')
    when 'Reopened'     then new.status in ('Under Review', 'Rejected')
    when 'Resolved'     then new.status = 'Reopened'
    when 'Rejected'     then new.status = 'Reopened'
    else false
  end;
  if not v_ok then
    raise exception 'Transition from % to % is not allowed', old.status, new.status;
  end if;

  if new.status = 'Reopened' then
    if v_uid is null or v_uid <> old.student_id then
      raise exception 'Only the complaint owner can reopen this complaint';
    end if;
    v_note := nullif(current_setting('campuscare.history_note', true), '');
    if v_note is null or char_length(v_note) not between 10 and 500 then
      raise exception 'A reopen reason of 10 to 500 characters is required';
    end if;
  elsif v_uid is not null then
    select role into v_role from public.profiles where id = v_uid;
    if coalesce(v_role, 'student') <> 'admin' then
      raise exception 'Only admins can perform this status change';
    end if;
  end if;

  if new.status = 'Resolved' then
    new.resolved_at := now();
  elsif old.status = 'Resolved' then
    new.resolved_at := null;
  end if;

  return new;
end;
$$;

-- ── New complaint: history row + `new_complaint` notice to every admin ───────
create or replace function private.after_complaint_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.complaint_history (complaint_id, changed_by, from_status, to_status, note)
  values (new.id, new.student_id, null, new.status, null);

  insert into public.notifications (user_id, complaint_id, type, title, body)
  select p.id, new.id, 'new_complaint', 'New complaint received',
         new.complaint_no || ' — ' || new.title
  from public.profiles p
  where p.role = 'admin' and p.is_active;

  return new;
end;
$$;

-- ── Status change: history + notifications on BOTH sides ────────────────────
-- Student receives `status_changed` (and `feedback_request` on Resolved) —
-- the behaviour 00013 introduced; admins receive `reopen` when a student
-- sends a complaint back. Priority changes are logged in a history note.
create or replace function private.after_complaint_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_note text := nullif(current_setting('campuscare.history_note', true), '');
begin
  if new.status is distinct from old.status then
    insert into public.complaint_history (complaint_id, changed_by, from_status, to_status, note)
    values (new.id, coalesce((select auth.uid()), new.student_id),
            old.status, new.status, v_note);

    if new.status = 'Reopened' then
      insert into public.notifications (user_id, complaint_id, type, title, body)
      select p.id, new.id, 'reopen', 'Complaint reopened',
             new.complaint_no || ' was reopened by the student.'
      from public.profiles p
      where p.role = 'admin' and p.is_active;
    else
      insert into public.notifications (user_id, complaint_id, type, title, body)
      values (new.student_id, new.id, 'status_changed', 'Status updated',
              new.complaint_no || ' is now ' || new.status::text);

      if new.status = 'Resolved' then
        insert into public.notifications (user_id, complaint_id, type, title, body)
        values (new.student_id, new.id, 'feedback_request', 'Feedback requested',
                new.complaint_no || ' has been resolved — share your feedback.');
      end if;
    end if;
  end if;

  if new.priority is distinct from old.priority then
    insert into public.complaint_history (complaint_id, changed_by, from_status, to_status, note)
    values (new.id, coalesce((select auth.uid()), new.student_id),
            new.status, new.status,
            'Priority changed from ' || old.priority::text || ' to ' || new.priority::text);
  end if;

  return new;
end;
$$;

-- ── Admin response: notify the student (00013 dropped this trigger) ──────────
create or replace function private.after_response_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, complaint_id, type, title, body)
  select c.student_id, c.id, 'admin_response', 'New response on your complaint',
         c.complaint_no || ' — an administrator replied.'
  from public.complaints c
  where c.id = new.complaint_id
    and c.student_id <> new.author_id;

  return new;
end;
$$;

create trigger log_response_insert
  after insert on public.responses
  for each row execute function private.after_response_insert();
