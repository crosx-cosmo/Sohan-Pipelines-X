-- Read-only preflight for a disposable restore. No customer data or credentials returned.
begin transaction read only;
select table_schema,table_name,column_name,data_type,is_nullable,column_default is not null as has_default
  from information_schema.columns where table_schema='public'
  and table_name in ('services','service_areas','customers','bookings','booking_status_history','booking_locations',
    'booking_requests','reviews','spare_parts','suppliers','workshop_addresses')
order by table_name,ordinal_position;
select c.relname,con.conname,pg_get_constraintdef(con.oid) as definition
from pg_catalog.pg_constraint con join pg_catalog.pg_class c on c.oid=con.conrelid
where c.relnamespace='public'::regnamespace and c.relname in
  ('services','customers','bookings','booking_locations','reviews','spare_parts','workshop_addresses');
select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_function_result(p.oid)
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on p.pronamespace=n.oid
where n.nspname='public' and p.proname in ('find_booking','lookup_booking','receive_booking','review_action','review_page','public_spare_parts');
select schemaname,tablename,policyname,permissive,roles,cmd from pg_policies where schemaname in ('public','storage') order by 1,2,3;
select table_name,grantee,privilege_type from information_schema.role_table_grants
  where table_schema='public' and grantee in ('anon','authenticated','PUBLIC') order by 1,2,3;
select count(*) filter(where booking_id is null) as missing_references,
  count(*) - count(distinct booking_id) as duplicate_or_missing,
  count(*) filter(where created_at is null or status is null) as incomplete_receipts
from public.bookings;
rollback;
