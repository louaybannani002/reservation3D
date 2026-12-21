alter table public.settings drop constraint settings_max_party_check;
alter table public.settings add constraint settings_max_party_check check (max_party between 1 and 20);
alter table public.settings alter column max_party set default 4;
alter table public.settings add column max_seats_per_user integer not null default 4 check (max_seats_per_user between 1 and 20);
alter table public.settings add column max_active_holds integer not null default 4 check (max_active_holds between 1 and 20);
alter table public.settings add column rpc_calls_per_minute integer not null default 60 check (rpc_calls_per_minute between 1 and 600);
alter table public.settings add column max_advance_days integer not null default 180 check (max_advance_days between 1 and 365);
update public.settings set max_party = 4;

create table public.rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  calls integer not null check (calls > 0)
);
create table public.booking_requests (
  idempotency_key uuid primary key,
  user_id uuid not null references auth.users(id),
  hold_ids uuid[] not null,
  party_size integer not null check (party_size between 1 and 20 and cardinality(hold_ids) = party_size),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default clock_timestamp()
);
create index booking_requests_user_id_idx on public.booking_requests(user_id);
alter table public.reservations add column booking_request_id uuid references public.booking_requests(idempotency_key);
create index reservations_booking_request_id_idx on public.reservations(booking_request_id);
alter table public.rate_limits enable row level security;
alter table public.booking_requests enable row level security;
revoke all on public.rate_limits, public.booking_requests from public, anon, authenticated, service_role;
grant select on public.booking_requests to authenticated;
create policy requests_read_own on public.booking_requests for select to authenticated
  using (user_id = (select auth.uid()));

create function private.rpc_user() returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (select 1 from auth.users where id = actor) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  return actor;
end;
$$;

create function private.rpc_error(code text, message text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', jsonb_build_object('code', code, 'message', message));
$$;

create function private.take_rpc_call(actor uuid, limit_per_minute integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  bucket timestamptz;
  accepted uuid;
  current_rate public.rate_limits%rowtype;
begin
  -- One row serializes all quota-changing RPCs for this user. Re-evaluate
  -- the minute after lock waits; never move a bucket backwards in time.
  loop
    insert into public.rate_limits(user_id, window_start, calls)
      values (actor, date_trunc('minute', clock_timestamp()), 1)
      on conflict (user_id) do nothing returning user_id into accepted;
    if accepted is not null then return true; end if;
    select * into current_rate from public.rate_limits where user_id = actor for update;
    if not found then continue; end if;
    bucket := date_trunc('minute', clock_timestamp());
    if current_rate.window_start = bucket and current_rate.calls >= limit_per_minute then return false; end if;
    update public.rate_limits set window_start = bucket,
      calls = case when current_rate.window_start = bucket then current_rate.calls + 1 else 1 end
      where user_id = actor;
    return true;
  end loop;
end;
$$;

create function private.uuid_set(ids uuid[], maximum integer) returns uuid[]
language plpgsql immutable set search_path = '' as $$
declare normalized uuid[];
begin
  if ids is null or cardinality(ids) < 1 or cardinality(ids) > maximum
     or array_ndims(ids) <> 1 then
    raise exception using errcode = 'P0001', message = 'INVALID_IDS', detail = 'Provide a nonempty, bounded array of UUIDs.';
  end if;
  if array_position(ids, null) is not null then
    raise exception using errcode = 'P0001', message = 'INVALID_IDS', detail = 'Null IDs are not allowed.';
  end if;
  select array_agg(distinct id order by id) into normalized from unnest(ids) as id;
  if cardinality(normalized) <> cardinality(ids) then
    raise exception using errcode = 'P0001', message = 'INVALID_IDS', detail = 'Duplicate IDs are not allowed.';
  end if;
  return normalized;
end;
$$;

create function private.valid_opening_hours(hours jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare day_entry record; shift jsonb;
begin
  if hours is null or jsonb_typeof(hours) <> 'object' then return false; end if;
  for day_entry in select * from jsonb_each(hours) loop
    if day_entry.key !~ '^[1-7]$' or jsonb_typeof(day_entry.value) <> 'array' then return false; end if;
    if jsonb_array_length(day_entry.value) > 8 then return false; end if;
    for shift in select * from jsonb_array_elements(day_entry.value) loop
      if jsonb_typeof(shift) <> 'object' or not (shift ? 'start' and shift ? 'end')
         or (shift->>'start') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         or (shift->>'end') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
         or shift->>'start' is null or shift->>'end' is null then return false; end if;
      if (shift->>'start')::time >= (shift->>'end')::time then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;
alter table public.settings add constraint settings_opening_hours_valid check (private.valid_opening_hours(opening_hours));

create function private.booking_period(request_date date, slot time, require_enabled boolean) returns tstzrange
language plpgsql security definer set search_path = '' as $$
declare
  config public.settings%rowtype;
  starts_at timestamptz;
  ends_at timestamptz;
  shift jsonb;
  allowed boolean := false;
begin
  select * into strict config from public.settings where id;
  if require_enabled and not config.booking_enabled then
    raise exception using errcode = 'P0001', message = 'BOOKING_DISABLED', detail = 'Online booking is not enabled.';
  end if;
  if request_date is null or slot is null or not isfinite(request_date) or slot = time '24:00' then
    raise exception using errcode = 'P0001', message = 'INVALID_SLOT', detail = 'A finite date and local start time are required.';
  end if;
  if request_date > (clock_timestamp() at time zone config.timezone)::date + config.max_advance_days then
    raise exception using errcode = 'P0001', message = 'INVALID_SLOT', detail = 'Date exceeds the booking horizon.';
  end if;
  starts_at := (request_date + slot) at time zone config.timezone;
  ends_at := starts_at + make_interval(mins => config.slot_minutes);
  if starts_at <= clock_timestamp() or mod(extract(epoch from starts_at), config.slot_minutes * 60) <> 0 then
    raise exception using errcode = 'P0001', message = 'INVALID_SLOT', detail = 'Choose a future start on the slot grid.';
  end if;
  for shift in select * from jsonb_array_elements(coalesce(config.opening_hours->extract(isodow from request_date)::text, '[]'::jsonb)) loop
    if starts_at >= ((request_date + (shift->>'start')::time) at time zone config.timezone)
       and ends_at <= ((request_date + (shift->>'end')::time) at time zone config.timezone) then allowed := true; end if;
  end loop;
  if not allowed then
    raise exception using errcode = 'P0001', message = 'CLOSED', detail = 'The requested slot is outside opening hours.';
  end if;
  return tstzrange(starts_at, ends_at, '[)');
end;
$$;

create function private.booking_result(request_id uuid) returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'idempotency_key', request.idempotency_key,
    'party_size', request.party_size, 'notes', request.notes,
    'reservations', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'seat_id', r.seat_id,
      'table_id', r.table_id, 'period', r.period, 'status', r.status) order by r.seat_id), '[]'::jsonb)
      from public.reservations r where r.booking_request_id = request.idempotency_key))
  from public.booking_requests request where request.idempotency_key = request_id;
$$;

create function public.get_availability("date" date, slot time) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.rpc_user(); config public.settings%rowtype; requested tstzrange;
  result jsonb; code text; description text; observed_at timestamptz;
begin
  select * into strict config from public.settings where id for share;
  if not private.take_rpc_call(actor, config.rpc_calls_per_minute) then
    return private.rpc_error('RATE_LIMITED', 'Maximum RPC calls per minute reached.');
  end if;
  begin
    requested := private.booking_period("date", slot, false);
    observed_at := clock_timestamp();
    select jsonb_agg(jsonb_build_object('seat_id', s.id, 'state',
      case when r.user_id = actor or h.user_id = actor then 'mine'
           when r.id is not null then 'reserved' when h.id is not null then 'held' else 'free' end) order by s.id)
      into result
      from public.seats s
      left join public.reservations r on r.seat_id = s.id and r.status = 'confirmed' and r.period && requested
      left join public.holds h on h.seat_id = s.id and h.period && requested and h.expires_at > observed_at;
    return jsonb_build_object('ok', true, 'period', requested, 'booking_enabled', config.booking_enabled,
      'seats', coalesce(result, '[]'::jsonb));
  exception when sqlstate 'P0001' then
    get stacked diagnostics code = message_text, description = pg_exception_detail;
    return private.rpc_error(code, description);
  end;
end;
$$;

create function public.hold_seats(seat_ids uuid[], "date" date, slot time) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.rpc_user(); config public.settings%rowtype; requested tstzrange;
  selected uuid[]; live_count integer; existing_count integer; seat uuid; entry public.holds%rowtype;
  result jsonb := '[]'::jsonb; code text; description text;
begin
  select * into strict config from public.settings where id for share;
  if not private.take_rpc_call(actor, config.rpc_calls_per_minute) then
    return private.rpc_error('RATE_LIMITED', 'Maximum RPC calls per minute reached.');
  end if;
  begin
    selected := private.uuid_set(seat_ids, config.max_party);
    perform 1 from public.seats where id = any(selected) order by id for update;
    if (select count(*) from public.seats where id = any(selected)) <> cardinality(selected) then
      raise exception using errcode = 'P0001', message = 'UNKNOWN_SEAT', detail = 'One or more seats do not exist.';
    end if;
    -- Time and eligibility are checked after lock waits, not at transaction start.
    delete from public.holds where seat_id = any(selected) and expires_at <= clock_timestamp();
    requested := private.booking_period("date", slot, true);
    select count(*) into live_count from public.holds where user_id = actor and expires_at > clock_timestamp();
    if live_count + cardinality(selected) > config.max_active_holds then
      raise exception using errcode = 'P0001', message = 'HOLD_LIMIT', detail = 'Maximum active holds per user exceeded.';
    end if;
    select (select count(*) from public.holds where user_id = actor and expires_at > clock_timestamp() and period && requested)
      + (select count(*) from public.reservations where user_id = actor and status = 'confirmed' and period && requested)
      into existing_count;
    if existing_count + cardinality(selected) > config.max_seats_per_user then
      raise exception using errcode = 'P0001', message = 'SEAT_LIMIT', detail = 'Maximum seats per user for this slot exceeded.';
    end if;
    foreach seat in array selected loop
      insert into public.holds(user_id, seat_id, period) values (actor, seat, requested) returning * into entry;
      result := result || jsonb_build_array(jsonb_build_object('id', entry.id, 'seat_id', seat, 'expires_at', entry.expires_at));
    end loop;
    return jsonb_build_object('ok', true, 'holds', result);
  exception
    when sqlstate 'P0001' then
      get stacked diagnostics code = message_text, description = pg_exception_detail;
      return private.rpc_error(code, description);
    when exclusion_violation then return private.rpc_error('SEAT_UNAVAILABLE', 'One or more seats are already held or reserved.');
  end;
end;
$$;

create function public.release_hold(hold_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.rpc_user(); config public.settings%rowtype; seat uuid;
begin
  select * into strict config from public.settings where id for share;
  if not private.take_rpc_call(actor, config.rpc_calls_per_minute) then
    return private.rpc_error('RATE_LIMITED', 'Maximum RPC calls per minute reached.');
  end if;
  select h.seat_id into seat from public.holds h where h.id = hold_id and h.user_id = actor;
  if seat is null then return private.rpc_error('HOLD_NOT_FOUND', 'Hold not found for this user.'); end if;
  perform 1 from public.seats where id = seat for update;
  delete from public.holds h where h.id = hold_id and h.user_id = actor;
  if not found then return private.rpc_error('HOLD_NOT_FOUND', 'Hold not found for this user.'); end if;
  return jsonb_build_object('ok', true, 'hold_id', hold_id);
end;
$$;

create function public.confirm_reservation(hold_ids uuid[], party_size integer, notes text, idempotency_key uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.rpc_user(); config public.settings%rowtype;
  selected uuid[]; selected_seats uuid[]; previous public.booking_requests%rowtype; requested tstzrange;
  code text; description text; entry public.holds%rowtype; matched integer;
begin
  select * into strict config from public.settings where id for share;
  if not private.take_rpc_call(actor, config.rpc_calls_per_minute) then
    return private.rpc_error('RATE_LIMITED', 'Maximum RPC calls per minute reached.');
  end if;
  begin
    selected := private.uuid_set(hold_ids, 20);
    if idempotency_key is null or party_size is null or party_size <> cardinality(selected)
       or char_length(coalesce(notes, '')) > 2000 then
      raise exception using errcode = 'P0001', message = 'INVALID_REQUEST', detail = 'Party size must match holds; notes must be at most 2000 characters and a retry key is required.';
    end if;
    select * into previous from public.booking_requests r where r.idempotency_key = confirm_reservation.idempotency_key;
    if found then
      if previous.user_id <> actor or previous.hold_ids <> selected or previous.party_size <> party_size or previous.notes <> coalesce(notes, '') then
        return private.rpc_error('IDEMPOTENCY_CONFLICT', 'Retry key does not match this request.');
      end if;
      return private.booking_result(idempotency_key);
    end if;
    if party_size > config.max_party then
      raise exception using errcode = 'P0001', message = 'PARTY_LIMIT', detail = 'Maximum party size exceeded.';
    end if;
    select array_agg(h.seat_id order by h.seat_id) into selected_seats from public.holds h where h.id = any(selected) and h.user_id = actor;
    perform 1 from public.seats where id = any(selected_seats) order by id for update;
    -- Re-read sources after acquiring seat locks: cron may have deleted them.
    select count(*) into matched from public.holds h where h.id = any(selected) and h.user_id = actor;
    if matched <> cardinality(selected) then
      raise exception using errcode = 'P0001', message = 'HOLD_NOT_FOUND', detail = 'All holds must exist and belong to the caller.';
    end if;
    select h.period into requested from public.holds h where h.id = selected[1];
    if exists(select 1 from public.holds h where h.id = any(selected) and h.period <> requested) then
      raise exception using errcode = 'P0001', message = 'INVALID_REQUEST', detail = 'All holds must cover the same slot.';
    end if;
    if requested <> private.booking_period((lower(requested) at time zone config.timezone)::date,
      (lower(requested) at time zone config.timezone)::time, true) then
      raise exception using errcode = 'P0001', message = 'INVALID_SLOT', detail = 'Holds must cover exactly one configured slot.';
    end if;
    if (select count(*) from public.reservations r where r.user_id = actor and r.status = 'confirmed' and r.period && requested)
       + (select count(*) from public.holds h where h.user_id = actor and h.expires_at > clock_timestamp() and h.period && requested)
       > config.max_seats_per_user then
      raise exception using errcode = 'P0001', message = 'SEAT_LIMIT', detail = 'Maximum seats per user for this slot exceeded.';
    end if;
    insert into public.booking_requests(idempotency_key, user_id, hold_ids, party_size, notes)
      values (idempotency_key, actor, selected, party_size, coalesce(notes, ''));
    -- A unique-key wait must not allow expired holds to be confirmed.
    if exists(select 1 from public.holds h where h.id = any(selected) and h.expires_at <= clock_timestamp()) then
      raise exception using errcode = 'P0001', message = 'HOLD_EXPIRED', detail = 'One or more holds have expired.';
    end if;
    for entry in select * from public.holds h where h.id = any(selected) order by h.seat_id loop
      delete from public.holds where id = entry.id;
      insert into public.reservations(user_id, table_id, seat_id, party_size, period, idempotency_key, booking_request_id)
      select actor, s.table_id, entry.seat_id, 1, requested, gen_random_uuid(), confirm_reservation.idempotency_key
      from public.seats s where s.id = entry.seat_id;
    end loop;
    return private.booking_result(idempotency_key);
  exception
    when sqlstate 'P0001' then
      get stacked diagnostics code = message_text, description = pg_exception_detail;
      return private.rpc_error(code, description);
    when exclusion_violation then return private.rpc_error('SEAT_UNAVAILABLE', 'One or more seats are already held or reserved.');
    when unique_violation then return private.rpc_error('IDEMPOTENCY_CONFLICT', 'Retry key does not match this request.');
  end;
end;
$$;

create function public.cancel_reservation(id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.rpc_user(); config public.settings%rowtype; entry public.reservations%rowtype;
begin
  select * into strict config from public.settings where settings.id for share;
  if not private.take_rpc_call(actor, config.rpc_calls_per_minute) then
    return private.rpc_error('RATE_LIMITED', 'Maximum RPC calls per minute reached.');
  end if;
  select * into entry from public.reservations r where r.id = cancel_reservation.id and r.user_id = actor;
  if not found then return private.rpc_error('RESERVATION_NOT_FOUND', 'Reservation not found for this user.'); end if;
  perform 1 from public.seats s where s.id = entry.seat_id for update;
  select * into entry from public.reservations r where r.id = cancel_reservation.id and r.user_id = actor for update;
  if not found then return private.rpc_error('RESERVATION_NOT_FOUND', 'Reservation not found for this user.'); end if;
  if entry.status = 'cancelled' then return jsonb_build_object('ok', true, 'reservation_id', entry.id, 'status', 'cancelled'); end if;
  if entry.status <> 'confirmed' then return private.rpc_error('RESERVATION_NOT_ACTIVE', 'Only confirmed reservations can be cancelled.'); end if;
  if clock_timestamp() > lower(entry.period) - make_interval(hours => config.cancel_hours) then
    return private.rpc_error('CANCELLATION_CLOSED', 'The cancellation deadline has passed.');
  end if;
  update public.reservations r set status = 'cancelled' where r.id = entry.id;
  return jsonb_build_object('ok', true, 'reservation_id', entry.id, 'status', 'cancelled');
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke all on function public.get_availability(date,time), public.hold_seats(uuid[],date,time),
  public.release_hold(uuid), public.confirm_reservation(uuid[],integer,text,uuid), public.cancel_reservation(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_availability(date,time), public.hold_seats(uuid[],date,time),
  public.release_hold(uuid), public.confirm_reservation(uuid[],integer,text,uuid), public.cancel_reservation(uuid)
  to authenticated;
select cron.schedule('prune-restaurant-rate-limits', '25 3 * * *',
  $$delete from public.rate_limits where window_start < now() - interval '1 day';$$);
select cron.schedule('prune-restaurant-cron-history', '15 3 * * *',
  $job$delete from cron.job_run_details where jobid in
    (select jobid from cron.job where jobname in ('expire-restaurant-holds', 'prune-restaurant-cron-history', 'prune-restaurant-rate-limits'))
    and end_time < now() - interval '7 days';$job$);
