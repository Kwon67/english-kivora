-- Accounts that arrive through Google bring no username. The old rule used whatever comes before the @ of the e-mail,
-- which (1) made the sign-up fail when two people share it (ana@gmail.com, ana@outlook.com), because username is
-- unique, and (2) showed part of a private e-mail in the Blitz ranking.
-- They now get their first name, with a short suffix only when it is taken. Usernames that were typed keep the exact
-- same behaviour as before, including the error for a duplicate one. Existing rows are not touched.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_username text := nullif(btrim(new.raw_user_meta_data->>'username'), '');
  v_base text;
begin
  if v_username is not null then
    insert into public.profiles (id, email, username, role) values (new.id, new.email, v_username, 'member');
    return new;
  end if;

  v_base := split_part(btrim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), ' ', 1);
  v_base := translate(lower(v_base), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny');
  v_base := left(regexp_replace(v_base, '[^a-z0-9]', '', 'g'), 17);
  if char_length(v_base) < 3 then
    v_base := 'membro';
  end if;

  v_username := v_base;
  for v_attempt in 1..8 loop
    begin
      insert into public.profiles (id, email, username, role) values (new.id, new.email, v_username, 'member');
      return new;
    exception when unique_violation then
      if exists (select 1 from public.profiles where id = new.id) then
        raise;
      end if;
      v_username := v_base || '_' || substr(md5(gen_random_uuid()::text), 1, 6);
    end;
  end loop;

  raise exception 'could not choose a username for the new account';
end;
$function$;
