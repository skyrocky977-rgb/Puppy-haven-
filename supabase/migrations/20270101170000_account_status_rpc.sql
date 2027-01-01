create or replace function public.get_my_account_status()
returns table (status text, expires_at timestamptz, is_admin boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  account_status text;
  account_expires_at timestamptz;
  account_is_admin boolean := false;
begin
  if current_user_id is null then
    return query select null::text, null::timestamptz, false;
    return;
  end if;

  if to_regclass('public.client_restrictions') is not null
    and exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'client_restrictions'
        and column_name in ('user_id', 'status', 'suspended_until')
      group by table_name
      having count(*) = 3
    ) then
    execute $query$
      select
        case when r.status = 'blocked' or r.suspended_until > now() then r.status else null end,
        case when r.status = 'suspended' and r.suspended_until > now() then r.suspended_until else null end
      from public.client_restrictions r
      where r.user_id = $1
    $query$
    into account_status, account_expires_at
    using current_user_id;
  end if;

  if to_regclass('public.site_admins') is not null
    and exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'site_admins'
        and column_name = 'user_id'
    ) then
    if to_regprocedure('public.is_site_admin()') is not null then
      execute 'select public.is_site_admin()' into account_is_admin;
    else
      execute 'select exists (select 1 from public.site_admins where user_id = $1)'
        into account_is_admin
        using current_user_id;
    end if;
  end if;

  return query
    select account_status, account_expires_at, coalesce(account_is_admin, false);
end;
$$;

revoke all on function public.get_my_account_status() from public, anon, authenticated;
grant execute on function public.get_my_account_status() to authenticated, anon;

notify pgrst, 'reload schema';
