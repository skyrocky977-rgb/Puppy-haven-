create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade,
  content text not null default '',
  media_url text,
  media_type text not null check (media_type in ('text', 'image', 'video', 'audio', 'file')),
  created_at timestamptz not null default now(),
  constraint messages_content_or_media_check check (
    (media_type = 'text' and length(trim(content)) between 1 and 5000 and media_url is null)
    or (media_type <> 'text' and media_url is not null)
  )
);

create index if not exists messages_sender_created_idx
  on public.messages (sender_id, created_at);
create index if not exists messages_recipient_created_idx
  on public.messages (recipient_id, created_at);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, insert on public.messages to authenticated;
grant usage, select on sequence public.messages_id_seq to authenticated;

drop policy if exists "Conversation participants can read messages" on public.messages;
create policy "Conversation participants can read messages"
  on public.messages for select to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
    or public.is_site_admin()
  );

drop policy if exists "Active clients and admins can send messages" on public.messages;
create policy "Active clients and admins can send messages"
  on public.messages for insert to authenticated
  with check (
    (
      sender_id = (select auth.uid())
      and recipient_id is null
      and not public.client_is_restricted()
    )
    or (
      public.is_site_admin()
      and sender_id = (select auth.uid())
      and recipient_id is not null
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  true,
  20971520,
  array[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/mpeg',
    'audio/webm', 'audio/ogg', 'audio/mp4',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Active clients and admins can upload chat media" on storage.objects;
create policy "Active clients and admins can upload chat media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (public.is_site_admin() or not public.client_is_restricted())
  );

drop policy if exists "Owners and admins can remove chat media" on storage.objects;
create policy "Owners and admins can remove chat media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (public.is_site_admin() or not public.client_is_restricted())
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;
