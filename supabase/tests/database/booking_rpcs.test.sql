begin;
set local search_path = public, extensions;
select no_plan();

insert into auth.users(id) values
 ('60000000-0000-4000-8000-000000000001'),
 ('60000000-0000-4000-8000-000000000002'),
 ('60000000-0000-4000-8000-000000000003');
create temporary table rpc_results (key text primary key, value jsonb not null);
grant all on rpc_results to authenticated;

set local role anon;
select throws_ok($$select public.get_availability(current_date+3,'12:00')$$,'42501',null,'anonymous RPC execution is denied');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
select throws_ok($$select public.hold_seats(array['10000000-0000-4000-8000-000000000111'::uuid],current_date+3,'12:00')$$,'42501',null,'authenticated role without auth.uid is rejected');
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000099',true);
select throws_ok($$select public.get_availability(current_date+3,'12:00')$$,'42501',null,'nonexistent auth user is rejected');
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000111'::uuid],current_date+3,'12:00')#>>'{error,code}','BOOKING_DISABLED','unapproved inventory stays disabled');
reset role;
update public.settings set booking_enabled=true, rpc_calls_per_minute=600,
  opening_hours=(select jsonb_object_agg(day::text,'[{"start":"00:00","end":"24:00"}]'::jsonb) from generate_series(1,7) day);
set local role authenticated;

select is(public.hold_seats('{}'::uuid[],current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','empty selection rejected');
select is(public.hold_seats(null,current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','null selection rejected');
select is(public.hold_seats(array[null::uuid],current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','null UUID rejected');
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000111'::uuid,'10000000-0000-4000-8000-000000000111'::uuid],current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','duplicate selection rejected');
select is(public.hold_seats(array['10000000-0000-4000-8000-000000009999'::uuid],current_date+3,'12:00')#>>'{error,code}','UNKNOWN_SEAT','unknown seat rejected');
select is(public.get_availability(current_date-1,'12:00')#>>'{error,code}','INVALID_SLOT','past slots rejected');
select is(public.get_availability(current_date+181,'12:00')#>>'{error,code}','INVALID_SLOT','booking horizon enforced');
select is(public.get_availability(current_date+3,'12:10')#>>'{error,code}','INVALID_SLOT','slot grid enforced');
select is(public.get_availability(null,'12:00')#>>'{error,code}','INVALID_SLOT','null date rejected');
select is(public.get_availability(current_date+3,'24:00')#>>'{error,code}','INVALID_SLOT','24:00 cannot be a slot start');

insert into rpc_results values ('group',public.hold_seats(array[
 '10000000-0000-4000-8000-000000000112'::uuid,'10000000-0000-4000-8000-000000000113'::uuid],current_date+3,'12:00'));
select is((select value->>'ok' from rpc_results where key='group'),'true','multi-seat hold succeeds');
select is((select jsonb_array_length(value->'holds') from rpc_results where key='group'),2,'all hold IDs returned');
select ok((select bool_and((h->>'expires_at')::timestamptz>clock_timestamp()) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),'live expiry returned');
select is((select count(*) from jsonb_array_elements(public.get_availability(current_date+3,'12:00')->'seats') seat where seat->>'state'='mine'),2::bigint,'availability marks own holds mine');
select is((select count(*) from jsonb_array_elements(public.get_availability(current_date+3,'12:00')->'seats') seat where seat->>'state'='free'),18::bigint,'unoccupied seats reported free');

select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000002',true);
select is((select count(*) from jsonb_array_elements(public.get_availability(current_date+3,'12:00')->'seats') seat where seat->>'state'='held'),2::bigint,'other users see held without owner IDs');
select is(public.release_hold((select (value#>>'{holds,0,id}')::uuid from rpc_results where key='group'))#>>'{error,code}','HOLD_NOT_FOUND','cannot release another user hold');
select is(public.confirm_reservation((select array_agg((h->>'id')::uuid) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),2,'','70000000-0000-4000-8000-000000000099')#>>'{error,code}','HOLD_NOT_FOUND','cannot confirm another user holds');
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000111'::uuid,'10000000-0000-4000-8000-000000000112'::uuid],current_date+3,'12:00')#>>'{error,code}','SEAT_UNAVAILABLE','conflict maps to stable RPC error');
select is((select count(*) from public.holds where seat_id='10000000-0000-4000-8000-000000000111'),0::bigint,'conflict rolls back the first free seat in a batch');

select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select is(public.confirm_reservation((select array_agg((h->>'id')::uuid) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),1,'','70000000-0000-4000-8000-000000000001')#>>'{error,code}','INVALID_REQUEST','party size must equal allocated seats');
insert into rpc_results values ('confirmed',public.confirm_reservation(
 (select array_agg((h->>'id')::uuid) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),2,'Window please','70000000-0000-4000-8000-000000000001'));
select is((select value->>'ok' from rpc_results where key='confirmed'),'true','group confirmation succeeds');
select is((select count(*) from public.holds),0::bigint,'confirmation consumes every owned hold');
select is((select count(*) from public.reservations),2::bigint,'confirmation creates one row per seat');
select ok((select bool_and(party_size=1) from public.reservations),'reservation rows still represent single seats');
select is((select notes from public.booking_requests),'Window please','notes persist in private-to-owner booking metadata');
select is(public.confirm_reservation(
 (select array_agg((h->>'id')::uuid order by h->>'id' desc) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),2,'Window please','70000000-0000-4000-8000-000000000001'),
 (select value from rpc_results where key='confirmed'),'reordered idempotent retry returns the same reservations after holds are deleted');
select is(public.confirm_reservation(
 (select array_agg((h->>'id')::uuid) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),2,'Changed notes','70000000-0000-4000-8000-000000000001')#>>'{error,code}','IDEMPOTENCY_CONFLICT','retry input mismatch rejected');

insert into rpc_results values ('extra',public.hold_seats(array['10000000-0000-4000-8000-000000000111'::uuid,'10000000-0000-4000-8000-000000000114'::uuid],current_date+3,'12:00'));
select is((select value->>'ok' from rpc_results where key='extra'),'true','remaining per-slot quota can be held');
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000121'::uuid],current_date+3,'12:00')#>>'{error,code}','SEAT_LIMIT','per-slot quota counts reservations and live holds together');
reset role;
update public.settings set max_active_holds=2;
set local role authenticated;
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000121'::uuid],current_date+4,'12:00')#>>'{error,code}','HOLD_LIMIT','active hold quota applies across dates');
select is(public.release_hold((select (value#>>'{holds,0,id}')::uuid from rpc_results where key='extra'))->>'ok','true','owner can release a hold');
select is(public.release_hold((select (value#>>'{holds,1,id}')::uuid from rpc_results where key='extra'))->>'ok','true','owner can release the remaining hold');

select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.booking_requests),0::bigint,'booking notes protected by RLS');
select is((select count(*) from jsonb_array_elements(public.get_availability(current_date+3,'12:00')->'seats') seat where seat->>'state'='reserved'),2::bigint,'other users see reserved seats');
select is(public.confirm_reservation(
 (select array_agg((h->>'id')::uuid) from rpc_results r,jsonb_array_elements(r.value->'holds') h where key='group'),2,'Window please','70000000-0000-4000-8000-000000000001')#>>'{error,code}','IDEMPOTENCY_CONFLICT','retry key cannot reveal another user booking');
select is(public.cancel_reservation((select (value#>>'{reservations,0,id}')::uuid from rpc_results where key='confirmed'))#>>'{error,code}','RESERVATION_NOT_FOUND','cannot cancel another user reservation');
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
reset role;
update public.settings set cancel_hours=1000;
set local role authenticated;
select is(public.cancel_reservation((select (value#>>'{reservations,0,id}')::uuid from rpc_results where key='confirmed'))#>>'{error,code}','CANCELLATION_CLOSED','cancellation cutoff enforced');
reset role;
update public.settings set cancel_hours=24;
set local role authenticated;
select is(public.cancel_reservation((select (value#>>'{reservations,0,id}')::uuid from rpc_results where key='confirmed'))->>'ok','true','owner cancels before cutoff');
select is(public.cancel_reservation((select (value#>>'{reservations,0,id}')::uuid from rpc_results where key='confirmed'))->>'ok','true','repeated cancellation is harmless');
select is((select count(*) from public.reservations where status='confirmed'),1::bigint,'cancellation releases just the selected seat');

reset role;
update public.settings set hold_seconds=1,max_active_holds=4;
set local role authenticated;
insert into rpc_results values ('expiring',public.hold_seats(array['10000000-0000-4000-8000-000000000121'::uuid],current_date+4,'12:00'));
select pg_sleep(1.1);
select is(public.confirm_reservation(array[(select (value#>>'{holds,0,id}')::uuid from rpc_results where key='expiring')],1,'','70000000-0000-4000-8000-000000000002')#>>'{error,code}','HOLD_EXPIRED','expired hold cannot confirm');
select is((select count(*) from public.booking_requests where idempotency_key='70000000-0000-4000-8000-000000000002'),0::bigint,'failed confirmation rolls back its idempotency record');
select is((select seat->>'state' from jsonb_array_elements(public.get_availability(current_date+4,'12:00')->'seats') seat where seat->>'seat_id'='10000000-0000-4000-8000-000000000121'),'free','availability ignores expired holds before cron');
reset role;
update public.settings set hold_seconds=300;
set local role authenticated;
select is(public.hold_seats(array['10000000-0000-4000-8000-000000000121'::uuid],current_date+4,'12:00')->>'ok','true','acquisition clears expired holds before insertion');
insert into rpc_results values ('different_slot',public.hold_seats(array['10000000-0000-4000-8000-000000000122'::uuid],current_date+4,'12:30'));
select is(public.confirm_reservation((select array_agg(id) from public.holds where seat_id in ('10000000-0000-4000-8000-000000000121','10000000-0000-4000-8000-000000000122')),2,'','70000000-0000-4000-8000-000000000003')#>>'{error,code}','INVALID_REQUEST','group confirmation requires one shared slot');

reset role;
update public.settings set opening_hours=(select jsonb_object_agg(day::text,'[{"start":"12:00","end":"13:00"}]'::jsonb) from generate_series(1,7) day);
select throws_ok($$update public.settings set opening_hours='{"1":[{"start":"25:00","end":"26:00"}]}'$$,'23514',null,'opening hour configuration validated in Postgres');
set local role authenticated;
select is(public.get_availability(current_date+5,'13:00')#>>'{error,code}','CLOSED','closing boundary excludes a new slot');
select is(public.get_availability(current_date+5,'12:30')->>'ok','true','slot ending exactly at closing is allowed');

reset role;
update public.settings set rpc_calls_per_minute=2;
set local role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000003',true);
select is(public.hold_seats('{}'::uuid[],current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','first failed attempt returns application error');
select is(public.hold_seats('{}'::uuid[],current_date+3,'12:00')#>>'{error,code}','INVALID_IDS','second failed attempt also counts');
select is(public.get_availability(current_date+3,'12:00')#>>'{error,code}','RATE_LIMITED','failed attempts consume rate quota');
select throws_ok($$select * from public.rate_limits$$,'42501',null,'users cannot read or modify rate counters directly');
reset role;
select is((select calls from public.rate_limits where user_id='60000000-0000-4000-8000-000000000003'),2,'rate row remains bounded at limit');
update public.rate_limits set window_start=clock_timestamp()-interval '2 minutes' where user_id='60000000-0000-4000-8000-000000000003';
set local role authenticated;
select is(public.get_availability(current_date+3,'12:00')->>'ok','true','next minute resets quota');
reset role;
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where oid in (
 'public.get_availability(date,time)'::regprocedure,'public.hold_seats(uuid[],date,time)'::regprocedure,
 'public.release_hold(uuid)'::regprocedure,'public.confirm_reservation(uuid[],integer,text,uuid)'::regprocedure,
 'public.cancel_reservation(uuid)'::regprocedure)), 'all exposed RPCs are SECURITY DEFINER with fixed empty search_path');

select * from finish();
rollback;
