begin;
set local search_path = public, extensions;
select plan(5);
insert into auth.users(id, raw_user_meta_data) values
 ('80000000-0000-4000-8000-000000000001', '{"name":"  Guest one  ","role":"admin"}'),
 ('80000000-0000-4000-8000-000000000002', '{"name":"   "}');
select is((select name from public.profiles where id='80000000-0000-4000-8000-000000000001'),'Guest one','profile name normalized');
select is((select role from public.profiles where id='80000000-0000-4000-8000-000000000001'),'user','untrusted metadata never grants admin');
select is((select name from public.profiles where id='80000000-0000-4000-8000-000000000002'),'Guest','missing display name has a valid fallback');
set local role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-4000-8000-000000000001',true);
select is((select count(*) from public.profiles),1::bigint,'only own auto-created profile is visible');
select throws_ok($$select private.create_auth_profile()$$,'42501',null,'trigger function is not callable by client');
reset role;
select * from finish();
rollback;
