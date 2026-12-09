-- Remove role-based access while preserving existing auth users and their data.
-- The role column and enum remain for legacy profile rows; no application
-- policy or function grants elevated access based on that value.

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
drop policy if exists "profiles_update_own_or_admin" on public.profiles;
drop policy if exists "categories_insert_admin" on public.categories;
drop policy if exists "categories_update_admin" on public.categories;
drop policy if exists "complaints_select_own_or_admin" on public.complaints;
drop policy if exists "complaints_update_admin" on public.complaints;
drop policy if exists "complaints_update_reopen" on public.complaints;
drop policy if exists "complaints_update" on public.complaints;
drop policy if exists "responses_select" on public.responses;
drop policy if exists "responses_insert_admin" on public.responses;
drop policy if exists "history_select" on public.complaint_history;
drop policy if exists "history_insert" on public.complaint_history;
drop policy if exists "feedback_select_own_or_admin" on public.feedback;
drop policy if exists "attachments_select_own_or_admin" on storage.objects;
drop policy if exists "avatars_select_own_or_admin" on storage.objects;

drop function if exists public.promote_profile_to_admin(uuid);
drop function if exists private.is_admin();
drop index if exists public.profiles_single_admin_idx;

create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke update on table public.profiles from authenticated;
grant update (full_name, department, roll_no, avatar_path)
  on table public.profiles to authenticated;

create policy "complaints_select_own"
  on public.complaints for select to authenticated
  using (student_id = (select auth.uid()));

create policy "complaints_update_reopen"
  on public.complaints for update to authenticated
  using (
    student_id = (select auth.uid())
    and status in ('Resolved', 'Rejected')
  )
  with check (
    student_id = (select auth.uid())
    and status = 'Reopened'
  );

create policy "responses_select_own"
  on public.responses for select to authenticated
  using (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
  );

create policy "history_select_own"
  on public.complaint_history for select to authenticated
  using (
    complaint_id in (
      select id from public.complaints where student_id = (select auth.uid())
    )
  );

create policy "feedback_select_own"
  on public.feedback for select to authenticated
  using (student_id = (select auth.uid()));

create policy "attachments_select_own_folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "avatars_select_own_folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create or replace function public.validate_complaint_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_note text;
begin
  if new.complaint_no is distinct from old.complaint_no
     or new.student_id is distinct from old.student_id
     or new.category_id is distinct from old.category_id
     or new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.attachments is distinct from old.attachments
     or new.created_at is distinct from old.created_at then
    raise exception 'Complaint fields cannot be edited';
  end if;

  if new.priority is distinct from old.priority then
    raise exception 'Complaint priority cannot be changed';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status <> 'Reopened'
     or old.status not in ('Resolved', 'Rejected') then
    raise exception 'Only resolved or rejected complaints can be reopened';
  end if;

  if v_uid is null or v_uid <> old.student_id then
    raise exception 'Only the complaint owner can reopen this complaint';
  end if;

  v_note := nullif(current_setting('campuscare.history_note', true), '');
  if v_note is null or char_length(v_note) not between 10 and 500 then
    raise exception 'A reopen reason of 10 to 500 characters is required';
  end if;

  new.resolved_at := null;
  return new;
end;
$$;

create or replace function private.after_complaint_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.complaint_history (
    complaint_id, changed_by, from_status, to_status, note
  )
  values (new.id, new.student_id, null, new.status, null);
  return new;
end;
$$;

create or replace function private.after_complaint_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(current_setting('campuscare.history_note', true), '');
begin
  if new.status is distinct from old.status then
    insert into public.complaint_history (
      complaint_id, changed_by, from_status, to_status, note
    )
    values (
      new.id, coalesce((select auth.uid()), new.student_id),
      old.status, new.status, v_note
    );

    insert into public.notifications (
      user_id, complaint_id, type, title, body
    )
    values (
      new.student_id, new.id, 'status_changed', 'Status updated',
      new.complaint_no || ' is now ' || new.status::text
    );

    if new.status = 'Resolved' then
      insert into public.notifications (
        user_id, complaint_id, type, title, body
      )
      values (
        new.student_id, new.id, 'feedback_request', 'Feedback requested',
        new.complaint_no || ' has been resolved — share your feedback.'
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists log_response_insert on public.responses;
drop function if exists private.after_response_insert();
