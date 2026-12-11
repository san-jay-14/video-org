-- Safe to run more than once.

-- A top-level note may now have no timestamp: a general note, not tied to a moment or a frame.
alter table public.comments drop constraint if exists comments_check;

-- The name of the file that was uploaded, used to spot duplicate uploads.
alter table public.versions add column if not exists file_name text
  check (file_name is null or char_length(file_name) <= 255);
