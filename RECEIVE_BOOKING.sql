-- SPX 002. Requires sql/001_privacy.sql and a unique, database-generated booking_id.
-- The location row is required. Locality and PIN are optional customer preferences.
begin;
alter table public.booking_locations add column if not exists requested_pincode text;
create table if not exists public.booking_requests (
  request_id uuid primary key,
  fingerprint bytea not null,
  receipt jsonb,
  created_at timestamptz not null default now()
);
alter table public.booking_requests add column if not exists created_at timestamptz not null default now();
alter table public.booking_requests enable row level security;
revoke all on public.booking_requests from public,anon,authenticated;
-- Disable the old two-parameter draft procedure if this migration was tested previously.
do $$
begin
  if to_regprocedure('public.receive_booking(uuid,jsonb)') is not null then
    revoke all on function public.receive_booking(uuid,jsonb) from public,anon,authenticated;
  end if;
end $$;

create or replace function public.receive_booking(request_key uuid,payload jsonb,p_scope text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  fingerprint_input bytea := sha256(convert_to(payload::text,'UTF8'));
  previous public.booking_requests;
  customer_key uuid := gen_random_uuid();
  service_key uuid;
  visit_date date;
  india timestamp := clock_timestamp() at time zone 'Asia/Kolkata';
  slot_number int := array_position(array['10:00 AM - 11:00 AM','11:00 AM - 12:00 PM',
      '12:00 PM - 01:00 PM','01:00 PM - 02:00 PM','02:00 PM - 03:00 PM'],payload->>'slot');
  inserted public.bookings;
  result jsonb;
begin
  if not sohan_private.permit(p_scope,'booking',15) then return '{"limited":true}'; end if;
  if request_key is null or payload is null or jsonb_typeof(payload)<>'object' or length(payload::text)>4096 then
    raise sqlstate 'PT422' using message='Invalid request';
  end if;
  -- The primary key serializes duplicate submissions. No row survives a failed write.
  insert into public.booking_requests(request_id,fingerprint) values(request_key,fingerprint_input)
    on conflict do nothing;
  select * into strict previous from public.booking_requests where request_id=request_key for update;
  if previous.fingerprint <> fingerprint_input then raise sqlstate 'PT409' using message='Request mismatch'; end if;
  if previous.receipt is not null then return previous.receipt; end if;

  begin
    visit_date := (payload->>'visit')::date;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise sqlstate 'PT422' using message='Invalid visit';
  end;

  if coalesce(length(trim(payload->>'name')),0) not between 2 and 80
    or coalesce(payload->>'phone','') !~ '^[6-9][0-9]{9}$'
    or coalesce(length(trim(payload->>'address')),0) not between 5 and 350
    or length(payload->>'area')>100 or length(payload->>'notes')>600
    or payload->>'pincode' !~ '^[1-9][0-9]{5}$'
    or coalesce(payload->>'urgency','') not in ('today','emergency','flexible')
    or (payload->>'urgency'='flexible' and visit_date is null)
    or payload->>'visit' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or visit_date not between india::date and india::date+30
    or extract(dow from visit_date)=0
    or (visit_date=india::date and india::time>=time '15:00')
    or (payload->>'slot' is not null and (visit_date is null or slot_number is null
        or visit_date + make_time(9+slot_number,0,0)<=india))
    then raise sqlstate 'PT422' using message='Invalid booking'; end if;

  begin
    select id into strict service_key from public.services
      where active and (id::text=payload->>'service' or slug=payload->>'service') for share;
  exception when no_data_found or too_many_rows then
    raise sqlstate 'PT410' using message='Reselect service';
  end;

  -- Do not reuse a customer based on a household phone number alone.
  insert into public.customers(id,full_name,phone)
    values(customer_key,payload->>'name',payload->>'phone');
  insert into public.bookings(customer_id,service_id,urgency,preferred_date,preferred_time,address,additional_notes,status)
    values(customer_key,service_key,payload->>'urgency',visit_date,payload->>'slot',
      payload->>'address',payload->>'notes','pending') returning * into inserted;
  if inserted.booking_id is null or inserted.booking_id !~ '^[a-zA-Z0-9][a-zA-Z0-9-]{3,63}$'
     or inserted.created_at is null or nullif(trim(inserted.status::text),'') is null
    then raise exception 'Incomplete receipt'; end if;
  insert into public.booking_locations(booking_id,formatted_address,city,requested_pincode)
    values(inserted.id,inserted.address,payload->>'area',payload->>'pincode');
  result := jsonb_build_object('booking_id',inserted.booking_id,'created_at',inserted.created_at,'status',inserted.status);
  update public.booking_requests set receipt=result where request_id=request_key;
  return result;
end $$;
revoke all on function public.receive_booking(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.receive_booking(uuid,jsonb,text) to service_role;

create or replace function public.recover_booking(request_key uuid,p_phone text,p_scope text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not sohan_private.permit(p_scope,'recover',12) then return '{"limited":true}'; end if;
  return (
    select r.receipt from public.booking_requests r
    join public.bookings b on b.booking_id=r.receipt->>'booking_id'
    join public.customers c on c.id=b.customer_id
    where r.request_id=request_key and r.created_at>=now()-interval '30 minutes'
      and sohan_private.phone(c.phone)=sohan_private.phone(p_phone)
  );
end $$;
revoke all on function public.recover_booking(uuid,text,text) from public,anon,authenticated;
grant execute on function public.recover_booking(uuid,text,text) to service_role;
commit;
