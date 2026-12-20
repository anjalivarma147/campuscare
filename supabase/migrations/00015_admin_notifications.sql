-- 00015_admin_notifications — close the two admin notification gaps:
--   1. a student's feedback never reached admins (it lived only in the case file);
--   2. a new High/Critical complaint looked identical to a Low/Medium one.
-- Purely additive: one notification type, one trigger function + trigger, and a
-- friendlier body on the existing new-complaint notice. No table/column drops,
-- no data backfill. Rollback: drop the trigger/function and restore the old
-- CHECK constraint list and after_complaint_insert() from 00014.

begin;

-- ── allow the new notification type ─────────────────────────────────────────
-- Find the old CHECK by its definition so we cannot leave a second, still
-- restrictive constraint behind if PostgreSQL named it differently.
do $$
declare
  v_constraint name;
begin
  select conname into v_constraint
  from pg_constraint
  where conrelid = 'public.notifications'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%status_changed%';

  if v_constraint is not null then
    execute format('alter table public.notifications drop constraint %I', v_constraint);
  end if;
end $$;

alter table public.notifications add constraint notifications_type_check
  check (type in (
    'status_changed', 'admin_response', 'feedback_request',
    'reopen', 'new_complaint', 'feedback_received'
  ));

-- ── feedback submitted → notify every active admin ──────────────────────────
create or replace function private.after_feedback_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_complaint_no text;
  v_student_name text;
begin
  select c.complaint_no into v_complaint_no
  from public.complaints c
  where c.id = new.complaint_id;

  if v_complaint_no is null then
    return new;
  end if;

  select coalesce(p.full_name, 'A student') into v_student_name
  from public.profiles p
  where p.id = new.student_id;

  insert into public.notifications (user_id, complaint_id, type, title, body)
  select p.id, new.complaint_id, 'feedback_received', 'Feedback received',
         v_complaint_no || ' — ' || v_student_name || ' rated ' ||
         new.rating::text || '/5.'
  from public.profiles p
  where p.role = 'admin' and p.is_active;

  return new;
end;
$$;

drop trigger if exists feedback_after_insert on public.feedback;
create trigger feedback_after_insert
after insert on public.feedback
for each row execute function private.after_feedback_insert();

-- ── flag urgent new complaints in the existing admin notice ─────────────────
create or replace function private.after_complaint_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.complaint_history (complaint_id, changed_by, from_status, to_status, note)
  values (new.id, new.student_id, null, new.status, null);

  insert into public.notifications (user_id, complaint_id, type, title, body)
  select p.id, new.id, 'new_complaint', 'New complaint received',
         new.complaint_no || ' — ' || new.title ||
         case when new.priority in ('High', 'Critical')
              then ' [' || new.priority::text || ' priority]'
              else '' end
  from public.profiles p
  where p.role = 'admin' and p.is_active;

  return new;
end;
$$;

commit;
