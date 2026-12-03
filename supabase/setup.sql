-- =====================================================================
-- Lunar Logbook — Supabase setup
-- Run this once in: Supabase dashboard → SQL Editor → New query → Run
--
-- It creates:
--   * the "posts" table (blogs, articles, photo stories)
--   * the public "blog-photos" storage bucket
--   * security rules: everyone can READ, only the admin account can WRITE
--
-- The admin is identified by the email below. If you ever change your
-- admin email, update it in all the policies and run this file again.
-- =====================================================================

-- ---------- posts table ----------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 200),
  category    text not null default 'Blog' check (category in ('Blog', 'Article', 'Photo story')),
  date        date not null default current_date,
  body        text not null default '' check (char_length(body) <= 100000),
  photos      text[] not null default '{}' check (cardinality(photos) <= 8),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.posts enable row level security;

drop policy if exists "Anyone can read posts" on public.posts;
create policy "Anyone can read posts"
  on public.posts for select
  using (true);

drop policy if exists "Admin can add posts" on public.posts;
create policy "Admin can add posts"
  on public.posts for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');

drop policy if exists "Admin can edit posts" on public.posts;
create policy "Admin can edit posts"
  on public.posts for update to authenticated
  using ((auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');

drop policy if exists "Admin can delete posts" on public.posts;
create policy "Admin can delete posts"
  on public.posts for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');

-- ---------- photo storage ----------
-- Public bucket: photos are viewable by URL; only the admin can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-photos', 'blog-photos', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin can list blog photos" on storage.objects;
create policy "Admin can list blog photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'blog-photos' and (auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');

drop policy if exists "Admin can upload blog photos" on storage.objects;
create policy "Admin can upload blog photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'blog-photos' and (auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');

drop policy if exists "Admin can delete blog photos" on storage.objects;
create policy "Admin can delete blog photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'blog-photos' and (auth.jwt() ->> 'email') = 'tanvir.ahmed.swe@gmail.com');
