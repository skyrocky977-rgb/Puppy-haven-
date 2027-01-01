create or replace function public.get_my_account_status()
returns table (status text, expires_at timestamptz, is_admin boolean)
language sql
stable
security definer
set search_path = public
as $$
  select
    case when r.status = 'blocked' or r.suspended_until > now() then r.status else null end,
    case when r.status = 'suspended' and r.suspended_until > now() then r.suspended_until else null end,
    coalesce(public.is_site_admin(), false)
  from (select auth.uid() as user_id) u
  left join public.client_restrictions r on r.user_id = u.user_id;
$$;

revoke all on function public.get_my_account_status() from public;
grant execute on function public.get_my_account_status() to authenticated, anon;

notify pgrst, 'reload schema';
