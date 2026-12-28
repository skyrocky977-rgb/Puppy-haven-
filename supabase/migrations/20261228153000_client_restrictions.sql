create table if not exists public.site_admins (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);

alter table public.site_admins enable row level security;
revoke all on public.site_admins from anon, authenticated;

create table if not exists public.client_restrictions (
  user_id uuid primary key,
  email text not null,
  status text not null check (status in ('suspended', 'blocked')),
  suspended_until timestamptz,
  private_note text not null default '',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_restrictions_expiry_check check (
    (status = 'blocked' and suspended_until is null)
    or (status = 'suspended' and suspended_until is not null)
  )
);

create index if not exists client_restrictions_email_idx
  on public.client_restrictions (lower(email));

alter table public.client_restrictions enable row level security;
revoke all on public.client_restrictions from anon, authenticated;
grant select on public.client_restrictions to authenticated;
grant select, insert, update, delete on public.client_restrictions to service_role;

create table if not exists public.client_restriction_audit (
  id bigint generated always as identity primary key,
  target_user_id uuid not null,
  target_email text not null,
  actor_user_id uuid not null,
  actor_email text not null,
  action text not null check (action in ('suspended', 'blocked', 'unblocked')),
  created_at timestamptz not null default now()
);

alter table public.client_restriction_audit enable row level security;
revoke all on public.client_restriction_audit from anon, authenticated;
grant select on public.client_restriction_audit to authenticated;
grant select, insert on public.client_restriction_audit to service_role;
grant select on public.site_admins to service_role;
grant usage, select on sequence public.client_restriction_audit_id_seq to service_role;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.site_admins where user_id = (select auth.uid())
  );
$$;

create or replace function public.client_is_restricted()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.client_restrictions
    where user_id = (select auth.uid())
      and (status = 'blocked' or suspended_until > now())
  );
$$;

create or replace function public.get_my_account_status()
returns table (status text, expires_at timestamptz, is_admin boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when r.status = 'blocked' or r.suspended_until > now() then r.status else null end,
    case when r.status = 'suspended' and r.suspended_until > now() then r.suspended_until else null end,
    public.is_site_admin()
  from (select (select auth.uid()) as user_id) u
  left join public.client_restrictions r on r.user_id = u.user_id;
$$;

revoke all on function public.is_site_admin() from public, anon;
revoke all on function public.client_is_restricted() from public, anon;
revoke all on function public.get_my_account_status() from public, anon;
grant execute on function public.is_site_admin() to authenticated;
grant execute on function public.client_is_restricted() to authenticated;
grant execute on function public.get_my_account_status() to authenticated;

create or replace function public.record_client_restriction(
  p_user_id uuid,
  p_email text,
  p_actor_id uuid,
  p_actor_email text,
  p_action text,
  p_suspended_until timestamptz default null,
  p_private_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action not in ('blocked', 'suspended', 'unblocked') then
    raise exception 'Unsupported restriction action.';
  end if;

  if p_action = 'unblocked' then
    delete from public.client_restrictions where user_id = p_user_id;
  else
    insert into public.client_restrictions (
      user_id, email, status, suspended_until, private_note, created_by, updated_at
    )
    values (
      p_user_id, p_email, p_action, p_suspended_until, coalesce(p_private_note, ''), p_actor_id, now()
    )
    on conflict (user_id) do update set
      email = excluded.email,
      status = excluded.status,
      suspended_until = excluded.suspended_until,
      private_note = excluded.private_note,
      created_by = excluded.created_by,
      updated_at = excluded.updated_at;
  end if;

  insert into public.client_restriction_audit (
    target_user_id, target_email, actor_user_id, actor_email, action
  )
  values (p_user_id, p_email, p_actor_id, p_actor_email, p_action);
end;
$$;

revoke all on function public.record_client_restriction(uuid, text, uuid, text, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.record_client_restriction(uuid, text, uuid, text, text, timestamptz, text) to service_role;

create policy "Admins can view client restrictions"
  on public.client_restrictions for select to authenticated
  using (public.is_site_admin());
create policy "Admins can view restriction audit"
  on public.client_restriction_audit for select to authenticated
  using (public.is_site_admin());

create table if not exists public.client_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null,
  body text not null check (length(body) between 1 and 5000),
  attachment_path text,
  created_at timestamptz not null default now()
);

alter table public.client_messages enable row level security;
revoke all on public.client_messages from anon, authenticated;
grant select, insert on public.client_messages to authenticated;
grant usage, select on sequence public.client_messages_id_seq to authenticated;
create policy "Active clients can send messages"
  on public.client_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (attachment_path is null or attachment_path like (select auth.uid())::text || '/%')
    and not public.client_is_restricted()
  );
create policy "Clients can read their own messages"
  on public.client_messages for select to authenticated
  using (
    (sender_id = (select auth.uid()) and not public.client_is_restricted())
    or public.is_site_admin()
  );

create or replace function public.reject_restricted_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and exists (
    select 1
    from public.client_restrictions r
    where lower(r.email) = lower(new.email)
      and (r.status = 'blocked' or r.suspended_until > now())
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'This email address is not eligible to create an account.';
  end if;
  return new;
end;
$$;

drop trigger if exists reject_restricted_signup on auth.users;
create trigger reject_restricted_signup
  before insert on auth.users
  for each row execute function public.reject_restricted_signup();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-media',
  'client-media',
  false,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Active clients can upload their media" on storage.objects;
create policy "Active clients can upload their media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'client-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.client_is_restricted()
  );

drop policy if exists "Clients and admins can read media" on storage.objects;
create policy "Clients and admins can read media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'client-media'
    and (
      public.is_site_admin()
      or (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and not public.client_is_restricted()
      )
    )
  );

drop policy if exists "Active clients can remove their media" on storage.objects;
create policy "Active clients can remove their media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'client-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.client_is_restricted()
  );

drop policy if exists "Restricted accounts cannot access client media" on storage.objects;
create policy "Restricted accounts cannot access client media"
  on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'client-media' or not public.client_is_restricted())
  with check (bucket_id <> 'client-media' or not public.client_is_restricted());
