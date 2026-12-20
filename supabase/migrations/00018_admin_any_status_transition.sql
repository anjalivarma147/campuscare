-- 00018_admin_any_status_transition — an administrator may now move a case
-- directly to ANY status (no step-by-step ladder). The student boundary stays:
-- students can still only do Resolved/Rejected -> Reopened with a reason.
-- Core-field immutability, admin-only priority changes, resolved_at handling
-- and the append-only history trail are unchanged.
-- Rollback: restore validate_complaint_update() from 00014 and
-- after_complaint_update() from 00016.

begin;

-- ── transition validator ────────────────────────────────────────────────────
create or replace function public.validate_complaint_update()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_role  public.user_role;
  v_note  text;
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

  if v_uid is not null then
    select role into v_role from public.profiles where id = v_uid;
  end if;

  if v_uid is null or coalesce(v_role, 'student') = 'admin' then
    -- Admin (or trusted server-side context): every status is reachable,
    -- including Reopened. No reason note is required for an admin reopen.
    null;
  else
    -- Student: only the single owner-only Reopen move survives.
    if old.status not in ('Resolved', 'Rejected')
       or new.status <> 'Reopened'
       or v_uid <> old.student_id then
      raise exception 'Only admins can perform this status change';
    end if;
    v_note := nullif(current_setting('campuscare.history_note', true), '');
    if v_note is null or char_length(v_note) not between 10 and 500 then
      raise exception 'A reopen reason of 10 to 500 characters is required';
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

-- ── notifications: reopen text must not claim it was the student ────────────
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
    insert into public.complaint_history (complaint_id, changed_by, from_status, to_status, note)
    values (new.id, coalesce((select auth.uid()), new.student_id),
            old.status, new.status, v_note);

    if new.status = 'Reopened' then
      insert into public.notifications (user_id, complaint_id, type, title, body)
      select p.id, new.id, 'reopen', 'Complaint reopened',
             new.complaint_no || ' was reopened.'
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

    if new.status in ('Resolved', 'Rejected') then
      insert into public.notifications (user_id, complaint_id, type, title, body)
      select p.id, new.id, 'complaint_closed',
             case when new.status = 'Resolved'
                  then 'Complaint resolved' else 'Complaint rejected' end,
             new.complaint_no || ' — ' || new.title ||
             ' marked ' || new.status::text || '.'
      from public.profiles p
      where p.role = 'admin' and p.is_active;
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

commit;
