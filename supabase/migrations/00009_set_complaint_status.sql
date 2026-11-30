-- ============================================================================
-- 00009_set_complaint_status.sql
--
-- The status trigger requires the reason/note through the transaction-local
-- GUC `campuscare.history_note` (00003_triggers.sql). A direct REST UPDATE
-- cannot set that GUC, so the app calls this RPC instead. It performs a normal
-- RLS-checked UPDATE — it grants no extra privileges: admins may move any
-- complaint through allowed transitions; a student may only reopen their own
-- terminal complaint with a 10–500 character reason.
-- ============================================================================

create or replace function public.set_complaint_status(
  p_id uuid,
  p_status public.complaint_status,
  p_note text default null
)
returns public.complaints
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_note is not null then
    perform set_config('campuscare.history_note', p_note, true);
  end if;

  update public.complaints
  set status = p_status
  where id = p_id;

  if not found then
    raise exception 'Complaint not found or not available to you';
  end if;

  return (select c from public.complaints c where c.id = p_id);
end;
$$;

grant execute on function public.set_complaint_status(uuid, public.complaint_status, text)
  to authenticated;
