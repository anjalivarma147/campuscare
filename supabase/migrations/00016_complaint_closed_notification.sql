-- 00016_complaint_closed_notification — when an admin moves a complaint to
-- Resolved or Rejected, every active admin now gets an in-app notice too
-- (previously only the student was notified on those transitions).
-- Additive: one notification type and an extra branch in the existing
-- after_complaint_update() trigger. No data backfill.
-- Rollback: drop the trigger and restore after_complaint_update() from 00014,
-- and remove 'complaint_closed' from the notifications CHECK list.

begin;

-- ── allow the new notification type ─────────────────────────────────────────
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'status_changed', 'admin_response', 'feedback_request',
    'reopen', 'new_complaint', 'feedback_received', 'complaint_closed'
  ));

-- ── status change: history + notifications on both sides ────────────────────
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
      -- Student sent the case back: tell every active admin.
      insert into public.notifications (user_id, complaint_id, type, title, body)
      select p.id, new.id, 'reopen', 'Complaint reopened',
             new.complaint_no || ' was reopened by the student.'
      from public.profiles p
      where p.role = 'admin' and p.is_active;
    else
      -- Normal admin move: tell the complaint owner.
      insert into public.notifications (user_id, complaint_id, type, title, body)
      values (new.student_id, new.id, 'status_changed', 'Status updated',
              new.complaint_no || ' is now ' || new.status::text);

      if new.status = 'Resolved' then
        insert into public.notifications (user_id, complaint_id, type, title, body)
        values (new.student_id, new.id, 'feedback_request', 'Feedback requested',
                new.complaint_no || ' has been resolved — share your feedback.');
      end if;
    end if;

    -- NEW: resolved or rejected — the admin team sees the closure too.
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
