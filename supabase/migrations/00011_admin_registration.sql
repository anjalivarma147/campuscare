-- Admin promotion is available only through the server-side service role.
-- Public signup still creates student profiles, and app users cannot change
-- their own role because of the protect_role trigger.
create or replace function public.promote_profile_to_admin(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Only the service role may provision an administrator';
  end if;

  update public.profiles
  set role = 'admin'
  where id = p_user_id
    and role = 'student'
    and is_active;

  if not found then
    raise exception 'Student profile not found or inactive';
  end if;
end;
$$;

revoke all on function public.promote_profile_to_admin(uuid)
  from public, anon, authenticated;
grant execute on function public.promote_profile_to_admin(uuid)
  to service_role;
