-- ============================================================================
-- 00001_extensions — foundational setup (Tasks.md 2.7)
--
-- Purpose:
--   1. pgcrypto  — cryptographic helpers; gen_random_uuid() for our uuid PKs.
--   2. private   — a schema NOT exposed to the app roles. Every SECURITY
--                  DEFINER function lives here (Rules.md §12.5: definer
--                  functions stay out of `public`), so Supabase advisors stay
--                  clean and app roles can only call what we explicitly grant.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

-- No default privileges reach a newly created schema, but we make the intent
-- explicit: the app roles must never see or call anything in `private`
-- unless a later statement grants it per-function (only is_admin gets that).
revoke usage on schema private from public, anon, authenticated, service_role;
