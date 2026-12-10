-- AdReview initial schema.
-- Small trusted team: every signed-in user can read and write shared content.
-- Comments are the exception: you can only create and delete your own.

create type public.ad_status as enum ('idea', 'in_progress', 'approved');

-- Profiles ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Collections -----------------------------------------------------------------

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- Ads -----------------------------------------------------------------------------

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  status public.ad_status not null default 'in_progress',
  collection_id uuid references public.collections (id) on delete set null,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);

create index ads_collection_idx on public.ads (collection_id);
create index ads_status_idx on public.ads (status);
create index ads_created_idx on public.ads (created_at desc);

-- Versions ------------------------------------------------------------------------

create table public.versions (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads (id) on delete cascade,
  number int not null check (number > 0),
  video_key text not null,
  content_type text not null,
  size_bytes bigint,
  duration_sec numeric(10, 3),
  thumb_path text,
  ready_at timestamptz,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (ad_id, number)
);

create index versions_ad_idx on public.versions (ad_id);

-- Comments ------------------------------------------------------------------------

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.versions (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  author_id uuid not null references public.profiles (id) default auth.uid(),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  timestamp_sec numeric(10, 3) check (timestamp_sec is null or timestamp_sec >= 0),
  frame_path text,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is not null or timestamp_sec is not null)
);

create index comments_version_idx on public.comments (version_id, timestamp_sec);
create index comments_parent_idx on public.comments (parent_id);

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger comments_touch_updated_at
  before update on public.comments
  for each row execute function public.touch_updated_at();

-- Realtime needs the old row on delete.
alter table public.comments replica identity full;
alter publication supabase_realtime add table public.comments;

-- Row level security ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.ads enable row level security;
alter table public.versions enable row level security;
alter table public.comments enable row level security;

create policy "profiles readable by team" on public.profiles
  for select to authenticated using (true);
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "collections team access" on public.collections
  for all to authenticated using (true) with check (true);
create policy "ads team access" on public.ads
  for all to authenticated using (true) with check (true);
create policy "versions team access" on public.versions
  for all to authenticated using (true) with check (true);

create policy "comments readable by team" on public.comments
  for select to authenticated using (true);
create policy "comments insert as self" on public.comments
  for insert to authenticated with check (author_id = auth.uid());
-- Any teammate can resolve or reopen; the UI only offers edit and delete on your own.
create policy "comments update by team" on public.comments
  for update to authenticated using (true) with check (true);
create policy "comments delete own" on public.comments
  for delete to authenticated using (author_id = auth.uid());

-- Storage: private bucket for comment frames and ad thumbnails -----------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('frames', 'frames', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy "frames read by team" on storage.objects
  for select to authenticated using (bucket_id = 'frames');
create policy "frames insert by team" on storage.objects
  for insert to authenticated with check (bucket_id = 'frames');
create policy "frames delete by team" on storage.objects
  for delete to authenticated using (bucket_id = 'frames');
