-- Defence in depth for Kivora Pro and the admin role.
--
-- Today the browser already cannot touch the role or Pro: anon and authenticated hold no
-- INSERT/UPDATE/SELECT on profiles' role, nor any privilege on pro_entitlements or the billing
-- tables, and the Pro-granting function is not executable by them. This migration makes that
-- survive a future mistake (for example a migration that re-grants UPDATE on profiles):
--
-- 1. A trigger refuses any change of profiles.role made by anon or authenticated, and any new
--    profile they insert with a role other than 'member'. The server (service_role) and the
--    signup trigger (security definer) are unaffected.
-- 2. TRUNCATE, TRIGGER and REFERENCES are taken from anon and authenticated on every table in
--    public. The app never uses them through the API; TRUNCATE in particular ignores RLS.
-- No table, column or row is dropped or changed.

create or replace function public.guard_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and coalesce(new.role, 'member') <> 'member' then
      raise exception 'profiles.role is managed by the server' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'profiles.role is managed by the server' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_profile_role() from public, anon, authenticated;

drop trigger if exists profiles_role_guard on public.profiles;
create trigger profiles_role_guard
  before insert or update on public.profiles
  for each row execute function public.guard_profile_role();

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
