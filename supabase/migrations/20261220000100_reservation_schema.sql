create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text check (phone is null or char_length(phone) between 1 and 40),
  role text not null default 'user' check (role in ('user', 'admin'))
);

create table public.restaurant_tables (
  id uuid primary key,
  code text not null unique check (char_length(code) between 1 and 40),
  zone text not null check (char_length(zone) between 1 and 80),
  shape text not null check (shape in ('rectangle', 'round', 'oval')),
  capacity integer not null check (capacity between 1 and 50),
  x numeric not null check (x between -1000 and 1000),
  z numeric not null check (z between -1000 and 1000),
  rotation numeric not null check (rotation between -6.283186 and 6.283186)
);

create table public.seats (
  id uuid primary key,
  table_id uuid not null references public.restaurant_tables(id),
  label text not null check (char_length(label) between 1 and 80),
  x numeric not null check (x between -1000 and 1000),
  z numeric not null check (z between -1000 and 1000),
  unique (table_id, label),
  unique (id, table_id)
);

create table public.settings (
  id boolean primary key default true check (id),
  opening_hours jsonb not null default '{}'::jsonb check (jsonb_typeof(opening_hours) = 'object'),
  slot_minutes integer not null default 30 check (slot_minutes between 1 and 1440 and 1440 % slot_minutes = 0),
  hold_seconds integer not null default 300 check (hold_seconds between 1 and 3600),
  cancel_hours integer not null default 24 check (cancel_hours >= 0),
  max_party integer not null default 1 check (max_party = 1),
  booking_enabled boolean not null default false,
  timezone text not null default 'Africa/Tunis' check (timezone = 'Africa/Tunis')
);
-- Provisional configuration: closed until hours and layout are approved.
insert into public.settings (id) values (true);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  table_id uuid not null references public.restaurant_tables(id),
  seat_id uuid not null,
  party_size integer not null default 1 check (party_size = 1),
  period tstzrange not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'no_show')),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (seat_id, table_id) references public.seats(id, table_id),
  constraint reservation_finite_half_open check (
    not isempty(period) and not lower_inf(period) and not upper_inf(period)
    and isfinite(lower(period)) and isfinite(upper(period))
    and lower_inc(period) and not upper_inc(period)
    and upper(period) - lower(period) <= interval '1 day'
  ),
  constraint reservations_no_overlap exclude using gist
    (seat_id with =, period with &&) where (status = 'confirmed')
);
create index reservations_user_id_idx on public.reservations(user_id);
create index reservations_table_id_idx on public.reservations(table_id);

create table public.holds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  seat_id uuid not null references public.seats(id),
  period tstzrange not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint hold_finite_half_open check (
    not isempty(period) and not lower_inf(period) and not upper_inf(period)
    and isfinite(lower(period)) and isfinite(upper(period))
    and lower_inc(period) and not upper_inc(period)
    and upper(period) - lower(period) <= interval '1 day'
  ),
  constraint holds_no_overlap exclude using gist (seat_id with =, period with &&)
);
create index holds_user_id_idx on public.holds(user_id);
create index holds_expires_at_idx on public.holds(expires_at);

create table public.seat_status (
  seat_id uuid not null references public.seats(id),
  period_start timestamptz not null,
  state text not null check (state in ('held', 'reserved')),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (seat_id, period_start)
);
create index seat_status_period_start_idx on public.seat_status(period_start);

-- A single exclusion domain bridges the two public source tables, including
-- concurrent transactions and transactions with older MVCC snapshots.
create table private.seat_claims (
  reservation_id uuid unique references public.reservations(id) on delete cascade,
  hold_id uuid unique references public.holds(id) on delete cascade,
  seat_id uuid not null references public.seats(id),
  period tstzrange not null,
  check (num_nonnulls(reservation_id, hold_id) = 1),
  constraint seat_claims_no_overlap exclude using gist (seat_id with =, period with &&)
);

alter table public.profiles enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.seats enable row level security;
alter table public.settings enable row level security;
alter table public.reservations enable row level security;
alter table public.holds enable row level security;
alter table public.seat_status enable row level security;
alter table private.seat_claims enable row level security;

revoke all on public.profiles, public.restaurant_tables, public.seats,
  public.settings, public.reservations, public.holds, public.seat_status
  from public, anon, authenticated, service_role;
revoke all on private.seat_claims from public, anon, authenticated, service_role;
grant select on public.restaurant_tables, public.seats, public.settings, public.seat_status to anon, authenticated;
grant select on public.profiles, public.reservations, public.holds to authenticated;
grant insert (id, name, phone) on public.profiles to authenticated;

create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'user');
create policy tables_read on public.restaurant_tables for select to anon, authenticated using (true);
create policy seats_read on public.seats for select to anon, authenticated using (true);
create policy settings_read on public.settings for select to anon, authenticated using (true);
create policy status_read on public.seat_status for select to anon, authenticated using (true);
create policy reservations_read_own on public.reservations for select to authenticated using (user_id = (select auth.uid()));
create policy holds_read_own on public.holds for select to authenticated using (user_id = (select auth.uid()));
-- No browser INSERT/UPDATE/DELETE policies or grants on booking sources,
-- catalog, settings, or occupancy. The next task adds narrowly granted RPCs.

create function private.guard_booking_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target_seat uuid;
  old_seat uuid;
  step_seconds integer;
  lifetime integer;
  current_time_at_lock timestamptz;
begin
  if tg_op <> 'INSERT' then old_seat := old.seat_id; end if;
  if tg_op <> 'DELETE' then target_seat := new.seat_id; end if;
  -- A shared settings lock prevents changing the slot grid during a write.
  select slot_minutes * 60, hold_seconds into step_seconds, lifetime
    from public.settings where id for share;
  if not found then raise exception 'Settings singleton is required' using errcode = '23514'; end if;
  perform 1 from public.seats where id in (old_seat, target_seat) order by id for update;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'UPDATE' and (new.id <> old.id or new.user_id <> old.user_id or new.created_at <> old.created_at) then
    raise exception 'Booking identity and creation time are immutable' using errcode = '23514';
  end if;
  if tg_table_name = 'reservations' then
    if tg_op = 'UPDATE' and new.idempotency_key <> old.idempotency_key then
      raise exception 'Idempotency key is immutable' using errcode = '23514';
    end if;
  end if;
  if mod(extract(epoch from lower(new.period)), step_seconds) <> 0
     or mod(extract(epoch from upper(new.period)), step_seconds) <> 0 then
    raise exception 'Booking bounds must align with the UTC slot grid' using errcode = '23514';
  end if;
  current_time_at_lock := clock_timestamp();
  if tg_table_name = 'holds' then
    if tg_op = 'INSERT' then
      new.created_at := current_time_at_lock;
      new.expires_at := current_time_at_lock + make_interval(secs => lifetime);
    elsif new.expires_at > old.expires_at or new.expires_at <= current_time_at_lock
          or old.expires_at <= current_time_at_lock then
      raise exception 'A hold cannot be renewed or edited after expiry' using errcode = '23514';
    end if;
  end if;
  -- Stale rows cannot block a new request merely because cron ran late.
  delete from public.holds where seat_id = target_seat
    and expires_at <= current_time_at_lock;
  return new;
end;
$$;

create trigger booking_guard before insert or update or delete on public.reservations
  for each row execute function private.guard_booking_write();
create trigger booking_guard before insert or update or delete on public.holds
  for each row execute function private.guard_booking_write();

create function private.sync_booking_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_blocks boolean := false;
  new_blocks boolean := false;
  occupancy_state text;
  step_interval interval;
begin
  select make_interval(mins => slot_minutes) into step_interval from public.settings where id;
  if tg_op <> 'INSERT' then
    if tg_table_name = 'holds' then old_blocks := true;
    else old_blocks := old.status = 'confirmed'; end if;
    if old_blocks then
      delete from private.seat_claims where
        (tg_table_name = 'holds' and hold_id = old.id)
        or (tg_table_name = 'reservations' and reservation_id = old.id);
      delete from public.seat_status where seat_id = old.seat_id
        and period_start >= lower(old.period) and period_start < upper(old.period);
    end if;
  end if;
  if tg_op <> 'DELETE' then
    if tg_table_name = 'holds' then
      new_blocks := true;
      occupancy_state := 'held';
    else
      new_blocks := new.status = 'confirmed';
      occupancy_state := 'reserved';
    end if;
    if new_blocks then
      insert into private.seat_claims (reservation_id, hold_id, seat_id, period)
      values (
        case when tg_table_name = 'reservations' then new.id end,
        case when tg_table_name = 'holds' then new.id end,
        new.seat_id, new.period
      );
      insert into public.seat_status (seat_id, period_start, state, updated_at)
      select new.seat_id, slot, occupancy_state, clock_timestamp()
        from generate_series(lower(new.period), upper(new.period) - step_interval, step_interval) as slot;
    end if;
  end if;
  return null;
end;
$$;
create trigger booking_status after insert or update or delete on public.reservations
  for each row execute function private.sync_booking_status();
create trigger booking_status after insert or update or delete on public.holds
  for each row execute function private.sync_booking_status();

create function private.guard_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Settings cannot be deleted' using errcode = '23514'; end if;
  if new.slot_minutes <> old.slot_minutes then
    raise exception 'Changing the slot grid requires an explicit data migration' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger settings_guard before update or delete on public.settings
  for each row execute function private.guard_settings();

create function private.expire_holds() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  affected integer;
  total integer := 0;
begin
  -- Match booking trigger lock order: settings first, then ascending seat IDs.
  perform 1 from public.settings where id for share;
  for target in select distinct seat_id from public.holds
    where expires_at <= clock_timestamp() order by seat_id
  loop
    perform 1 from public.seats where id = target for update;
    delete from public.holds where seat_id = target and expires_at <= clock_timestamp();
    get diagnostics affected = row_count;
    total := total + affected;
  end loop;
  return total;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated, service_role;
select cron.schedule('expire-restaurant-holds', '* * * * *', 'select private.expire_holds();');
-- Bound cron's own log storage without touching other scheduled jobs' history.
select cron.schedule('prune-restaurant-cron-history', '15 3 * * *',
  $job$delete from cron.job_run_details where jobid in
    (select jobid from cron.job where jobname in ('expire-restaurant-holds', 'prune-restaurant-cron-history'))
    and end_time < now() - interval '7 days';$job$);

alter publication supabase_realtime add table public.seat_status;
