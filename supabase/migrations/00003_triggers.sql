-- ============================================================================
-- 00003_triggers — business rules enforced by the database (Tasks.md 2.8)
--
-- Design notes (Architecture.md §7/§14/§15, PRD.md §13/§16/§20):
--   * SECURITY DEFINER functions live in schema `private` (Rules.md §12.5).
--     They are required where the app role's own RLS view is insufficient:
--       - is_admin(): a SECURITY INVOKER version would recurse infinitely
--         (profiles policy → is_admin() → profiles policy → …). The definer
--         version runs as the table owner, which bypasses RLS and terminates.
--       - handle_new_user / generate_complaint_no: need cross-row visibility.
--       - after_*_insert/update: notifications may only be created by trusted
--         server paths (no INSERT policy exists for app roles), so the trigger
--         must write with owner privileges.
--   * Every function pins `set search_path = ''` and fully qualifies names
--     (Supabase advisor: "function search path mutable").
--   * The reopen reason (PRD §13: 10–500 chars) reaches the trigger through a
--     transaction-local GUC `campuscare.history_note`, set by the status-change
--     Server Action's single database call (added in Wave 3 as
--     public.set_complaint_status). A direct API call cannot set the GUC, so a
--     reopen can only happen through the documented application path.
-- ============================================================================

-- ── is_admin() — helper used inside RLS policies (Architecture.md §15) ─────
create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- ── Signup → profiles row, role ALWAYS 'student' (PRD §20) ─────────────────
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, roll_no, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Student'),
    nullif(trim(new.raw_user_meta_data ->> 'roll_no'), ''),
    'student'                       -- no client input can influence this
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- ── Unique human-readable ID: CC-{year}-{6 digits} (Architecture.md §6.5) ──
-- SECURITY DEFINER so the collision check sees every row, not just the
-- caller's RLS-visible subset. Client-supplied values are always ignored.
create or replace function private.generate_complaint_no()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_no    text;
  v_year  text := to_char(now(), 'YYYY');
begin
  for i in 1..20 loop
    v_no := 'CC-' || v_year || '-' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    if not exists (select 1 from public.complaints c where c.complaint_no = v_no) then
      new.complaint_no := v_no;
      return new;
    end if;
  end loop;
  raise exception 'Could not generate a unique complaint number';
end;
$$;

create trigger assign_complaint_no
before insert on public.complaints
for each row execute function private.generate_complaint_no();

-- ── profiles.role is untouchable through the app (PRD §20 / SR-04) ─────────
-- The dashboard/CLI one-time admin promotion runs as role `postgres` and is
-- allowed; every application role (authenticated, service_role, anon) is not.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'The role column cannot be changed through the application';
  end if;
  return new;
end;
$$;

create trigger protect_role
before update on public.profiles
for each row execute function public.prevent_role_change();

-- ── updated_at maintenance (shared by profiles + complaints) ────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger touch_complaints_updated_at
before update on public.complaints
for each row execute function public.set_updated_at();

-- ── Status transition validator (PRD §13 matrix) + resolved_at + immutability
-- Enforced "even if called directly via API" (PRD §13 rules).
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
  -- Audit integrity (Architecture A4): these columns never change in v1.
  if new.complaint_no is distinct from old.complaint_no
     or new.student_id  is distinct from old.student_id
     or new.category_id is distinct from old.category_id
     or new.title       is distinct from old.title
     or new.description is distinct from old.description
     or new.attachments is distinct from old.attachments
     or new.created_at  is distinct from old.created_at then
    raise exception 'Complaint fields cannot be edited';
  end if;

  -- Priority escalation is admin-only (PRD §15); system/SQL context allowed.
  if new.priority is distinct from old.priority then
    if v_uid is not null then
      select role into v_role from public.profiles where id = v_uid;
      if coalesce(v_role, 'student') <> 'admin' then
        raise exception 'Only admins can change priority';
      end if;
    end if;
  end if;

  if new.status is not distinct from old.status then
    return new;                       -- nothing else to validate
  end if;

  -- Transition legality — the PRD §13 table, for every caller.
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
    -- Reopen: owner only, reason 10–500 chars via transaction-local GUC.
    if v_uid is null or v_uid <> old.student_id then
      raise exception 'Only the complaint owner can reopen this complaint';
    end if;
    v_note := nullif(current_setting('campuscare.history_note', true), '');
    if v_note is null or char_length(v_note) not between 10 and 500 then
      raise exception 'A reopen reason of 10 to 500 characters is required';
    end if;
  elsif v_uid is not null then
    -- Every other transition belongs to admins (system/SQL context passes).
    select role into v_role from public.profiles where id = v_uid;
    if coalesce(v_role, 'student') <> 'admin' then
      raise exception 'Only admins can perform this status change';
    end if;
  end if;

  -- resolved_at maintenance (PRD §13 rules).
  if new.status = 'Resolved' then
    new.resolved_at := now();
  elsif old.status = 'Resolved' then
    new.resolved_at := null;          -- reopening clears it (PRD §17)
  end if;

  return new;
end;
$$;

create trigger validate_complaint_update
before update on public.complaints
for each row execute function public.validate_complaint_update();

-- ── On insert: initial history row + notify admins (PRD §16 new_complaint) ─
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

create trigger log_complaint_insert
after insert on public.complaints
for each row execute function private.after_complaint_insert();

-- ── On status/priority change: history row(s) + notifications ───────────────
-- Notifications (PRD §16): status_changed → student; feedback_request →
-- student when Resolved; reopen → admins; priority changes are logged in a
-- history note (PRD §15 assumption).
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

create trigger log_complaint_update
after update on public.complaints
for each row execute function private.after_complaint_update();

-- ── On response: notify the student (PRD §16 admin_response) ────────────────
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
    and c.student_id <> new.author_id;   -- never notify about your own reply

  return new;
end;
$$;

create trigger log_response_insert
after insert on public.responses
for each row execute function private.after_response_insert();

-- ── Lock down the private schema: no app role executes anything by default.
-- 00004_grants grants EXECUTE on private.is_admin() only (policies need it).
revoke execute on all functions in schema private
  from public, anon, authenticated, service_role;
