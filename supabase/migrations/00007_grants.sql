-- ============================================================================
-- 00007_grants — explicit table privileges for the app roles (Tasks 2.7/2.9)
--
-- Migrations applied through the Supabase CLI do NOT inherit the dashboard's
-- default GRANTs. Without this file every app query fails with
-- "permission denied for table profiles" even when the RLS policy allows it.
--
-- Privileges only open the door; RLS remains the authorization layer. `anon`
-- is deliberately granted nothing: every policy is `to authenticated`.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

revoke all on all tables in schema public from anon;

-- The DAL calls private.is_admin() indirectly through RLS policies; the policy
-- grant lives in 00004_rls.sql. Other private functions stay revoked.
