create function private.create_auth_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, name, role)
  values (new.id, left(coalesce(nullif(btrim(new.raw_user_meta_data->>'name'), ''), 'Guest'), 120), 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_auth_profile() from public, anon, authenticated, service_role;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.create_auth_profile();

-- Existing accounts receive the same safe defaults; metadata cannot grant admin.
insert into public.profiles(id, name, role)
select id, left(coalesce(nullif(btrim(raw_user_meta_data->>'name'), ''), 'Guest'), 120), 'user' from auth.users
on conflict (id) do nothing;
