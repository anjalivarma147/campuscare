-- 00017_feedback_response_notification — make the admin notice for a student's
-- post-resolution response useful: say that the complaint was Resolved/Rejected
-- and include a short excerpt of what the student actually wrote.
-- Replaces only private.after_feedback_insert(); no schema/RLS/type changes.
-- Rollback: restore after_feedback_insert() from 00015.

begin;

create or replace function private.after_feedback_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_complaint_no text;
  v_status       text;
  v_student_name text;
  v_comment      text;
begin
  select c.complaint_no, c.status::text
    into v_complaint_no, v_status
  from public.complaints c
  where c.id = new.complaint_id;

  if v_complaint_no is null then
    return new;
  end if;

  select coalesce(p.full_name, 'A student') into v_student_name
  from public.profiles p
  where p.id = new.student_id;

  v_comment := nullif(btrim(coalesce(new.comment, '')), '');

  insert into public.notifications (user_id, complaint_id, type, title, body)
  select p.id, new.complaint_id, 'feedback_received', 'Student response received',
         v_complaint_no || ' — ' || v_student_name || ' responded (' ||
         new.rating::text || '/5) on a ' || v_status || ' complaint.' ||
         case when v_comment is not null
              then ' "' || left(v_comment, 120) ||
                   case when char_length(v_comment) > 120 then '…' else '' end || '"'
              else '' end
  from public.profiles p
  where p.role = 'admin' and p.is_active;

  return new;
end;
$$;

commit;
