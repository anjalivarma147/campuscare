-- ============================================================================
-- 00005_storage — private attachments bucket + policies + realtime (Tasks.md 2.10)
--
-- Architecture.md §11: private bucket, per-user folder `{user_id}/{complaint_id}/…`,
-- app roles may write only inside their own folder; reads are own-or-admin.
-- Architecture.md §12: the notification bell subscribes to realtime on
-- `notifications` (RLS-filtered; progressive enhancement with refetch fallback).
-- ============================================================================

-- Server-enforced upload limits (PRD §22: ≤5 MB, jpg/jpeg/png/pdf) — the app
-- validates too, but the bucket is the guarantee tier.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  false,                                  -- PRIVATE: signed URLs only
  5242880,                                -- 5 MB
  array['image/jpeg', 'image/png', 'application/pdf']
);

-- storage.foldername('user/…/file') → {user, …}; [1] must equal the caller.
create policy "attachments_insert_own_folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "attachments_select_own_or_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or private.is_admin()
    )
  );

create policy "attachments_update_own_folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- No UI path in v1, but scoped defensively (Architecture.md §11).
create policy "attachments_delete_own_folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- Realtime publication for the notification bell.
alter publication supabase_realtime add table public.notifications;
