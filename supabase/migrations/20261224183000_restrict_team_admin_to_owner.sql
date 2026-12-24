create schema if not exists private;
create or replace function private.is_store_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_profiles sp
    where sp.user_id = auth.uid()
      and sp.role = 'owner'
      and sp.is_active = true
  );
$$;
revoke all on function private.is_store_owner() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_store_owner() to authenticated;

drop policy if exists "staff read team invites" on public.team_invites;
create policy "owner read team invites" on public.team_invites
  for select to authenticated using (private.is_store_owner());
drop policy if exists "staff manage team invites" on public.team_invites;
create policy "owner manage team invites" on public.team_invites
  for all to authenticated using (private.is_store_owner()) with check (private.is_store_owner());

drop policy if exists "owner manage staff profiles" on public.staff_profiles;
create policy "owner manage staff profiles" on public.staff_profiles
  for all to authenticated using (private.is_store_owner()) with check (private.is_store_owner());
