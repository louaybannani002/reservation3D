begin;
set local search_path = public, extensions;
select no_plan();

insert into auth.users (id) values
  ('20000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002');

select is((select count(*) from public.restaurant_tables), 5::bigint, 'layout seeds five estimated tables');
select is((select count(*) from public.seats), 20::bigint, 'layout seeds twenty estimated seats');
select ok(not (select booking_enabled from public.settings), 'unapproved layout is not enabled for production booking');

insert into public.reservations (id, user_id, table_id, seat_id, period, idempotency_key) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000111',
   '[2030-01-01 18:00+00,2030-01-01 19:00+00)', '50000000-0000-4000-8000-000000000001');
select is((select count(*) from public.seat_status where state = 'reserved'), 2::bigint, 'one-hour reservation projects two slots');

select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000111','[2030-01-01 18:30+00,2030-01-01 19:30+00)',gen_random_uuid())
$sql$, '23P01', null, 'overlapping confirmed reservations are rejected');

select lives_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000111','[2030-01-01 19:00+00,2030-01-01 19:30+00)',gen_random_uuid())
$sql$, 'adjacent half-open reservations are allowed');
select lives_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000112','[2030-01-01 18:00+00,2030-01-01 19:00+00)',gen_random_uuid())
$sql$, 'another seat at the same shared table remains bookable');

select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,party_size,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000114',2,'[2030-01-01 18:00+00,2030-01-01 19:00+00)',gen_random_uuid())
$sql$, '23514', null, 'a single row cannot claim an unallocated party');
select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',
   '10000000-0000-4000-8000-000000000114','[2030-01-01 18:00+00,2030-01-01 19:00+00)',gen_random_uuid())
$sql$, '23503', null, 'seat must belong to the supplied table');
select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000114','[2030-01-01 18:00+00,2030-01-01 19:00+00]',gen_random_uuid())
$sql$, '23514', null, 'closed upper bounds are rejected');
select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000114','[2030-01-01 18:10+00,2030-01-01 19:00+00)',gen_random_uuid())
$sql$, '23514', null, 'off-grid bookings cannot produce ambiguous status slots');
select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000114','[2030-01-01 18:00+00,2030-01-01 19:00+00)',
   '50000000-0000-4000-8000-000000000001')
$sql$, '23505', null, 'idempotency keys are unique');

select throws_ok($sql$
  insert into public.holds(user_id,seat_id,period) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000111',
   '[2030-01-01 18:00+00,2030-01-01 18:30+00)')
$sql$, '23P01', null, 'a hold cannot overlap a confirmed reservation');

insert into public.holds(id,user_id,seat_id,period,expires_at) values
  ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000113','[2030-01-01 18:00+00,2030-01-01 19:00+00)','2050-01-01');
select ok((select expires_at - created_at = interval '300 seconds' from public.holds
  where id = '40000000-0000-4000-8000-000000000001'), 'hold expiry is server-assigned despite supplied timestamp');
select is((select count(*) from public.seat_status where state = 'held'),2::bigint,'hold insert projects occupied slots');
select throws_ok($sql$
  insert into public.holds(user_id,seat_id,period) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000113',
   '[2030-01-01 18:30+00,2030-01-01 19:30+00)')
$sql$, '23P01', null, 'overlapping live holds are rejected');
select throws_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000113','[2030-01-01 18:00+00,2030-01-01 19:00+00)',gen_random_uuid())
$sql$, '23P01', null, 'a reservation cannot overlap a live hold');
select throws_ok($sql$
  update public.holds set expires_at = expires_at + interval '1 hour'
$sql$, '23514', null, 'holds cannot be extended');
select throws_ok($sql$
  delete from public.holds where id='40000000-0000-4000-8000-000000000001';
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000111','[2030-01-01 18:00+00,2030-01-01 19:00+00)',gen_random_uuid());
$sql$, '23P01', null, 'failed multi-step conversion rolls back atomically');
select is((select count(*) from public.holds),1::bigint,'rollback restores the deleted hold');
select is((select count(*) from public.seat_status where state='held'),2::bigint,'rollback restores its public slots');

update public.holds set period = '[2030-01-01 20:00+00,2030-01-01 21:00+00)';
select is((select count(*) from public.seat_status where state='held' and period_start<'2030-01-01 20:00+00'),0::bigint,'hold update clears old slots');
select is((select count(*) from public.seat_status where state='held'),2::bigint,'hold update creates new slots');
delete from public.holds;
select is((select count(*) from public.seat_status where state='held'),0::bigint,'hold delete clears status');

update public.reservations set period='[2030-01-01 21:00+00,2030-01-01 22:00+00)'
  where id='30000000-0000-4000-8000-000000000001';
select is((select count(*) from public.seat_status where seat_id='10000000-0000-4000-8000-000000000111' and period_start<'2030-01-01 19:00+00'),0::bigint,'reservation update clears former interval');
update public.reservations set status='cancelled' where id='30000000-0000-4000-8000-000000000001';
select is((select count(*) from public.seat_status where period_start>='2030-01-01 21:00+00'),0::bigint,'cancellation releases occupancy');

insert into public.reservations(user_id,table_id,seat_id,period,status,idempotency_key) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000112','[2030-01-01 18:00+00,2030-01-01 19:00+00)','cancelled',gen_random_uuid());
delete from public.reservations where status='cancelled' and id<>'30000000-0000-4000-8000-000000000001';
select is((select count(*) from public.seat_status where seat_id='10000000-0000-4000-8000-000000000112'),2::bigint,'deleting inactive history preserves another active claim');
update public.reservations set status='no_show' where seat_id='10000000-0000-4000-8000-000000000112';
select is((select count(*) from public.seat_status where seat_id='10000000-0000-4000-8000-000000000112'),0::bigint,'no-show status releases the seat');
update public.reservations set status='confirmed' where seat_id='10000000-0000-4000-8000-000000000112';

insert into public.holds(user_id,seat_id,period) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000113','[2030-01-02 18:00+00,2030-01-02 19:00+00)'),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000114','[2030-01-02 18:00+00,2030-01-02 19:00+00)');
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
insert into public.profiles(id,name) values ('20000000-0000-4000-8000-000000000001','Test user');
select is((select count(*) from public.profiles),1::bigint,'user can create and read own profile');
select is((select count(*) from public.reservations where user_id<>auth.uid()),0::bigint,'RLS hides other users reservations');
select ok(exists(select 1 from public.reservations where user_id=auth.uid()),'RLS permits own reservations');
select is((select count(*) from public.holds),1::bigint,'RLS hides another user hold');
select throws_ok($sql$insert into public.profiles(id,name) values ('20000000-0000-4000-8000-000000000002','Other user')$sql$,'42501',null,'cannot create another user profile');
select throws_ok($sql$insert into public.profiles(id,name,role) values ('20000000-0000-4000-8000-000000000001','Test user','admin')$sql$,'42501',null,'cannot self-assign admin role');
select throws_ok($sql$insert into public.holds(user_id,seat_id,period) values (auth.uid(),'10000000-0000-4000-8000-000000000114','[2030-01-03 18:00+00,2030-01-03 19:00+00)')$sql$,'42501',null,'direct own hold insert is forbidden');
select throws_ok($sql$insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values (auth.uid(),'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000114','[2030-01-03 18:00+00,2030-01-03 19:00+00)',gen_random_uuid())$sql$,'42501',null,'direct own reservation insert is forbidden');
select throws_ok($sql$update public.reservations set status='cancelled'$sql$,'42501',null,'direct booking updates are forbidden');
select throws_ok($sql$delete from public.holds$sql$,'42501',null,'direct hold deletion is forbidden');
select throws_ok($sql$delete from public.seat_status$sql$,'42501',null,'clients cannot forge occupancy');
select throws_ok($sql$select private.expire_holds()$sql$,'42501',null,'internal cleanup is not a public RPC');
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.profiles),0::bigint,'RLS hides another user profile');
reset role;
set local role anon;
select ok(exists(select 1 from public.seat_status),'anon reads public occupancy');
select throws_ok($sql$select * from public.reservations$sql$,'42501',null,'anon cannot read private reservations');
select throws_ok($sql$select * from public.holds$sql$,'42501',null,'anon cannot read private holds');
reset role;

delete from public.holds;
update public.settings set hold_seconds=1;
insert into public.holds(user_id,seat_id,period) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000114','[2030-01-03 18:00+00,2030-01-03 19:00+00)');
select pg_sleep(1.1);
select is(private.expire_holds(),1,'scheduled cleanup removes expired holds');
select is(private.expire_holds(),0,'expiry cleanup is idempotent');
select is((select count(*) from public.seat_status where state='held'),0::bigint,'cleanup triggers remove public occupancy');
insert into public.holds(user_id,seat_id,period) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000114','[2030-01-04 18:00+00,2030-01-04 19:00+00)');
select pg_sleep(1.1);
select lives_ok($sql$
  insert into public.reservations(user_id,table_id,seat_id,period,idempotency_key) values
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000114','[2030-01-04 18:00+00,2030-01-04 19:00+00)',gen_random_uuid())
$sql$,'a new write lazily expires old holds without waiting for cron');
select is((select count(*) from public.holds),0::bigint,'lazy expiry removes the old source row');
select is((select count(*) from private.seat_claims),
  (select count(*) from public.reservations where status='confirmed'), 'private claims match blocking sources');
select ok(exists(select 1 from cron.job where jobname='expire-restaurant-holds' and schedule='* * * * *' and active),'cron expiry runs every minute');
select is((select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'),1::bigint,'only public occupancy is published');
select is((select count(*) from information_schema.columns where table_schema='public' and table_name='seat_status'),4::bigint,'public projection has only the four PII-free fields');
select ok(not has_table_privilege('service_role','public.reservations','INSERT'),'service-role direct reservation writes are revoked too');
select ok(not has_table_privilege('service_role','public.holds','INSERT'),'service-role direct hold writes are revoked too');
select ok((select relrowsecurity from pg_class where oid='private.seat_claims'::regclass),'private occupancy bridge has RLS');
select throws_ok($sql$update public.settings set slot_minutes=60$sql$,'23514',null,'slot grid cannot drift underneath projected rows');

delete from public.reservations;
select is((select count(*) from public.seat_status),0::bigint,'deleting active reservations clears every remaining slot');
select is((select count(*) from private.seat_claims),0::bigint,'source deletion removes private claims');

select * from finish();
rollback;
