-- CampusCare has one administrator account. The partial unique index keeps
-- this invariant true for all database writers, not just the registration UI.
create unique index profiles_single_admin_idx
  on public.profiles (role)
  where role = 'admin';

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

  if exists (
    select 1
    from public.profiles
    where role = 'admin'
      and id <> p_user_id
  ) then
    raise exception 'The administrator account has already been created';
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
