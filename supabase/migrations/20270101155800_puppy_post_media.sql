create table if not exists public.puppy_posts (
  id text primary key,
  title text not null check (length(trim(title)) between 1 and 100),
  breed text not null check (length(trim(breed)) between 1 and 100),
  gender text not null check (gender in ('Female', 'Male')),
  age text not null check (length(trim(age)) between 1 and 40),
  base_usd numeric(10, 2) not null check (base_usd >= 0),
  summary text not null check (length(trim(summary)) between 1 and 180),
  caption text not null check (length(trim(caption)) between 1 and 1000),
  date date not null,
  facebook_url text,
  puppy_id integer,
  photo_urls text[] not null,
  photo_paths text[] not null,
  video_url text not null,
  video_path text not null,
  created_at timestamptz not null default now(),
  constraint puppy_posts_photo_count check (cardinality(photo_urls) >= 5),
  constraint puppy_posts_photo_paths_match check (cardinality(photo_paths) = cardinality(photo_urls)),
  constraint puppy_posts_video_required check (length(trim(video_url)) > 0 and length(trim(video_path)) > 0)
);

alter table public.puppy_posts enable row level security;
revoke all on public.puppy_posts from anon, authenticated;
grant select on public.puppy_posts to anon, authenticated;
grant insert, update, delete on public.puppy_posts to authenticated;

drop policy if exists "Anyone can view puppy posts" on public.puppy_posts;
create policy "Anyone can view puppy posts"
  on public.puppy_posts for select to anon, authenticated
  using (true);

drop policy if exists "Admins can manage puppy posts" on public.puppy_posts;
create policy "Admins can manage puppy posts"
  on public.puppy_posts for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'puppy-media',
  'puppy-media',
  true,
  104857600,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins can upload puppy media" on storage.objects;
create policy "Admins can upload puppy media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'puppy-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_site_admin()
  );

drop policy if exists "Admins can remove puppy media" on storage.objects;
create policy "Admins can remove puppy media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'puppy-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_site_admin()
  );
