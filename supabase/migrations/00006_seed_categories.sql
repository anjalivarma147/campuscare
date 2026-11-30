-- ============================================================================
-- 00006_seed_categories — the 7 default categories (Tasks.md 2.11, PRD §14)
--
-- Repeatable: `on conflict (name) do nothing` means re-running never
-- duplicates. Soft delete only — admins deactivate, never hard-delete, so
-- FK'd complaints keep their category.
-- ============================================================================

insert into public.categories (name, description) values
  ('Academics',            'Syllabus, timetable, exam issues'),
  ('Hostel',               'Room, water, electricity, maintenance'),
  ('Mess & Canteen',       'Food quality, hygiene, timing'),
  ('Transport',            'Bus routes, delays, passes'),
  ('Facilities',           'Library, labs, Wi-Fi, cleanliness'),
  ('Harassment & Safety',  'Sensitive — visible only to the admin and the reporting student'),
  ('Other',                'Anything that doesn''t fit')
on conflict (name) do nothing;
