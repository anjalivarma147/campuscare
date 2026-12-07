-- ============================================================================
-- 00010_profile_details — profile fields requested by the project owner:
-- name, department, roll number and a private profile photo.
--
-- Roll number already exists on profiles. This migration adds `department`
-- and `avatar_path` plus a PRIVATE `avatars` bucket with per-user folder
-- policies (same ownership model as complaint attachments).
-- ============================================================================

alter table public.profiles
  add column if not exists department text,
  add column if not exists avatar_path text;

comment on column public.profiles.department is 'Student department / branch, optional.';
comment on column public.profiles.avatar_path is 'Private storage object path in the avatars bucket.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,                                  -- PRIVATE: signed URLs only
  2097152,                                -- 2 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- (storage.foldername(name))[1] is the user id prefix: {user_id}/avatar-...ext
create policy "avatars_insert_own_folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "avatars_select_own_or_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or private.is_admin()
    )
  );

create policy "avatars_update_own_folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "avatars_delete_own_folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
