-- ==============================================================================
-- SOHAN PIPELINES — SINGLE IDEMPOTENT MASTER SUPABASE SQL MIGRATION
-- ==============================================================================
-- Paste this ENTIRE file into Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Safe to run ONCE over either a fresh project or a project where the legacy
-- SUPABASE_SECURITY_HARDENING.sql was previously executed.
-- Zero customer/catalog rows are deleted or seeded.
--
-- Includes (in exact dependency order):
--   0. Cleanup of legacy permissive policies & rate-limit-free RPC grants
--   1. sql/001_privacy.sql          (sohan_private schema, quotas, phone(), booking lock)
--   2. RECEIVE_BOOKING.sql          (receive_booking, recover_booking, booking_requests)
--   3. FIND_BOOKING_RLS_FIX.sql     (find_booking private, lookup_booking service_role)
--   4. SUPABASE_REVIEWS_SETUP.sql   (reviews table, review_action, review_page, votes)
--   5. sql/005_catalog.sql          (is_staff(), public_spare_parts, catalog_versions)
--   6. SUPABASE_WORKSHOP_SETUP.sql  (workshop_addresses strict grants & RLS)
--   7. sql/006_assets.sql           (narrow storage.objects policies & asset_quota)
--   8. sql/007_indexes.sql          (partial indexes on active public catalog rows)
--   9. PostgREST schema reload + read-only verification checks
--
-- POST-RUN ONE-TIME STEPS:
--   1. Disable public sign-ups:
--      Authentication -> Sign In / Providers -> User Signups -> OFF
--   2. Promote your staff/admin Auth account (uses server-managed app_metadata, NEVER user_metadata):
--      UPDATE auth.users
--      SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role":"staff"}'::jsonb
--      WHERE email = '<YOUR-STAFF-EMAIL>';
--   3. After promoting, sign out & sign back in so the new JWT contains app_metadata.role = 'staff'.
-- ==============================================================================

begin;

-- ==============================================================================
-- 0. CLEANUP LEGACY PERMISSIVE POLICIES & UNTHROTTLED RPCs (IF PRESENT)
-- ==============================================================================
do $$
declare
  pol record;
  fn record;
begin
  -- Drop all existing policies on app-managed public tables so no legacy
  -- permissive policy (e.g. USING (true)) survives to OR-open access.
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'customers', 'bookings', 'booking_status_history', 'booking_locations',
        'booking_requests', 'reviews', 'services', 'service_areas',
        'spare_parts', 'suppliers', 'workshop_addresses', 'catalog_versions'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;

  -- Revoke execute on legacy unthrottled RPCs from anon/authenticated/PUBLIC (any overload).
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('submit_review', 'increment_review_helpful', 'create_booking')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.sig);
  end loop;
end $$;

-- ==============================================================================
-- 1. PRIVACY SCHEMA, SHARED QUOTAS, CANONICAL PHONE & BOOKING TABLE LOCKDOWN
-- ==============================================================================
create schema if not exists sohan_private;
revoke all on schema sohan_private from public, anon, authenticated;

create table if not exists sohan_private.request_windows (
  scope text not null,
  operation text not null,
  minute timestamptz not null,
  hits integer not null,
  primary key(scope, operation, minute)
);
create index if not exists spx_window_expiry on sohan_private.request_windows(minute);
alter table sohan_private.request_windows enable row level security;

create or replace function sohan_private.permit(p_scope text, p_operation text, p_limit int)
returns boolean language plpgsql set search_path = '' as $$
declare
  bucket timestamptz := date_trunc('minute', clock_timestamp());
  num int;
begin
  if p_scope is null or length(p_scope) not between 1 and 64 then return false; end if;
  delete from sohan_private.request_windows where ctid in (
    select ctid from sohan_private.request_windows where minute < bucket - interval '2 minutes'
    order by minute limit 64
  );
  insert into sohan_private.request_windows as w(scope, operation, minute, hits)
  values(p_scope, p_operation, bucket, 1)
  on conflict(scope, operation, minute) do update set hits = w.hits + 1 where w.hits < p_limit
  returning hits into num;
  return num is not null;
end $$;

create or replace function sohan_private.phone(raw text)
returns text language sql immutable strict set search_path = '' as $$
  select case
    when digits ~ '^[6-9][0-9]{9}$' then digits
    when digits ~ '^([+]?91|0)[6-9][0-9]{9}$' then right(digits, 10)
  end
  from (select regexp_replace(translate(trim(raw), '০১২৩৪৫৬৭৮৯', '0123456789'), '[ ()-]', '', 'g') as digits) t
$$;

alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.booking_locations enable row level security;
revoke all on public.customers, public.bookings, public.booking_status_history, public.booking_locations
from public, anon, authenticated;

create index if not exists spx_location_booking on public.booking_locations(booking_id);
create index if not exists spx_history_chronological on public.booking_status_history(booking_id, created_at, id);

create or replace function public.assistant_quota(p_scope text)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('limited', not sohan_private.permit(p_scope, 'assistant', 20))
$$;
revoke all on function public.assistant_quota(text) from public, anon, authenticated;
grant execute on function public.assistant_quota(text) to service_role;

-- Keep legacy admin_users locked down if present (never dropped automatically).
do $$
begin
  if to_regclass('public.admin_users') is not null then
    execute 'alter table public.admin_users enable row level security';
    execute 'revoke all on table public.admin_users from public, anon, authenticated';
  end if;
end $$;

-- ==============================================================================
-- 2. SECURE BOOKING SUBMISSION & RECOVERY (SERVER / service_role ONLY)
-- ==============================================================================
alter table public.booking_locations add column if not exists requested_pincode text;

create table if not exists public.booking_requests (
  request_id uuid primary key,
  fingerprint bytea not null,
  receipt jsonb,
  created_at timestamptz not null default now()
);
alter table public.booking_requests add column if not exists created_at timestamptz not null default now();
alter table public.booking_requests enable row level security;
revoke all on public.booking_requests from public, anon, authenticated;

do $$
begin
  if to_regprocedure('public.receive_booking(uuid,jsonb)') is not null then
    revoke all on function public.receive_booking(uuid, jsonb) from public, anon, authenticated;
  end if;
end $$;

create or replace function public.receive_booking(request_key uuid, payload jsonb, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  fingerprint_input bytea := sha256(convert_to(payload::text, 'UTF8'));
  previous public.booking_requests;
  customer_key uuid := gen_random_uuid();
  service_key uuid;
  visit_date date;
  india timestamp := clock_timestamp() at time zone 'Asia/Kolkata';
  slot_number int := array_position(array[
    '10:00 AM - 11:00 AM', '11:00 AM - 12:00 PM',
    '12:00 PM - 01:00 PM', '01:00 PM - 02:00 PM', '02:00 PM - 03:00 PM'
  ], payload->>'slot');
  inserted public.bookings;
  result jsonb;
begin
  if not sohan_private.permit(p_scope, 'booking', 15) then return '{"limited":true}'; end if;
  if request_key is null or payload is null or jsonb_typeof(payload) <> 'object' or length(payload::text) > 4096 then
    raise sqlstate 'PT422' using message = 'Invalid request';
  end if;
  insert into public.booking_requests(request_id, fingerprint) values(request_key, fingerprint_input)
    on conflict do nothing;
  select * into strict previous from public.booking_requests where request_id = request_key for update;
  if previous.fingerprint <> fingerprint_input then raise sqlstate 'PT409' using message = 'Request mismatch'; end if;
  if previous.receipt is not null then return previous.receipt; end if;

  begin
    visit_date := (payload->>'visit')::date;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise sqlstate 'PT422' using message = 'Invalid visit';
  end;

  if coalesce(length(trim(payload->>'name')), 0) not between 2 and 80
    or coalesce(payload->>'phone', '') !~ '^[6-9][0-9]{9}$'
    or coalesce(length(trim(payload->>'address')), 0) not between 5 and 350
    or length(payload->>'area') > 100 or length(payload->>'notes') > 600
    or payload->>'pincode' !~ '^[1-9][0-9]{5}$'
    or coalesce(payload->>'urgency', '') not in ('today', 'emergency', 'flexible')
    or (payload->>'urgency' = 'flexible' and visit_date is null)
    or payload->>'visit' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or visit_date not between india::date and india::date + 30
    or extract(dow from visit_date) = 0
    or (visit_date = india::date and india::time >= time '15:00')
    or (payload->>'slot' is not null and (visit_date is null or slot_number is null
        or visit_date + make_time(9 + slot_number, 0, 0) <= india))
    then raise sqlstate 'PT422' using message = 'Invalid booking'; end if;

  begin
    select id into strict service_key from public.services
      where active and (id::text = payload->>'service' or slug = payload->>'service') for share;
  exception when no_data_found or too_many_rows then
    raise sqlstate 'PT410' using message = 'Reselect service';
  end;

  insert into public.customers(id, full_name, phone)
    values(customer_key, payload->>'name', payload->>'phone');
  insert into public.bookings(customer_id, service_id, urgency, preferred_date, preferred_time, address, additional_notes, status)
    values(customer_key, service_key, payload->>'urgency', visit_date, payload->>'slot',
      payload->>'address', payload->>'notes', 'pending') returning * into inserted;
  if inserted.booking_id is null or inserted.booking_id !~ '^[a-zA-Z0-9][a-zA-Z0-9-]{3,63}$'
     or inserted.created_at is null or nullif(trim(inserted.status::text), '') is null
    then raise exception 'Incomplete receipt'; end if;
  insert into public.booking_locations(booking_id, formatted_address, city, requested_pincode)
    values(inserted.id, inserted.address, payload->>'area', payload->>'pincode');
  result := jsonb_build_object('booking_id', inserted.booking_id, 'created_at', inserted.created_at, 'status', inserted.status);
  update public.booking_requests set receipt = result where request_id = request_key;
  return result;
end $$;
revoke all on function public.receive_booking(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.receive_booking(uuid, jsonb, text) to service_role;

create or replace function public.recover_booking(request_key uuid, p_phone text, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not sohan_private.permit(p_scope, 'recover', 12) then return '{"limited":true}'; end if;
  return (
    select r.receipt from public.booking_requests r
    join public.bookings b on b.booking_id = r.receipt->>'booking_id'
    join public.customers c on c.id = b.customer_id
    where r.request_id = request_key and r.created_at >= now() - interval '30 minutes'
      and sohan_private.phone(c.phone) = sohan_private.phone(p_phone)
  );
end $$;
revoke all on function public.recover_booking(uuid, text, text) from public, anon, authenticated;
grant execute on function public.recover_booking(uuid, text, text) to service_role;

-- ==============================================================================
-- 3. BOOKING LOOKUP (PRIVATE find_booking + THROTTLED service_role lookup_booking)
-- ==============================================================================
create or replace function public.find_booking(p_booking_id text, p_phone text)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'booking_id', b.booking_id, 'customer_name', c.full_name, 'service_name', s.name,
    'urgency', b.urgency, 'status', b.status,
    'preferred_date', b.preferred_date, 'preferred_time', b.preferred_time,
    'address', coalesce(bl.formatted_address, b.address), 'area', bl.city,
    'created_at', b.created_at,
    'status_history', coalesce((
      select jsonb_agg(jsonb_build_object('status', h.status, 'created_at', h.created_at)
        order by h.created_at, h.id)
      from public.booking_status_history h where h.booking_id = b.id
    ), '[]'::jsonb)
  )
  from public.bookings b
  join public.customers c on c.id = b.customer_id
  join public.services s on s.id = b.service_id
  left join lateral (
    select l.formatted_address, l.city from public.booking_locations l
    where l.booking_id = b.id order by l.id limit 1
  ) bl on true
  where b.booking_id = upper(trim(p_booking_id))
    and sohan_private.phone(c.phone) = sohan_private.phone(p_phone)
$$;
revoke all on function public.find_booking(text, text) from public, anon, authenticated, service_role;

create or replace function public.lookup_booking(p_booking_id text, p_phone text, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not sohan_private.permit(p_scope, 'lookup', 30) then return '{"limited":true}'; end if;
  return public.find_booking(p_booking_id, p_phone);
end $$;
revoke all on function public.lookup_booking(text, text, text) from public, anon, authenticated;
grant execute on function public.lookup_booking(text, text, text) to service_role;

-- ==============================================================================
-- 4. VERIFIED REVIEWS, VOTES, VERSIONING & MODERATION (server / service_role ONLY)
-- ==============================================================================
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id text unique not null,
  booking_uuid uuid references public.bookings(id) on delete set null,
  customer_name text not null,
  customer_role text not null,
  locality text not null,
  service_name text not null,
  booking_status text not null,
  work_date text,
  rating integer not null check (rating between 1 and 5),
  metrics jsonb not null,
  headline text not null,
  comment text not null,
  highlights text[] not null default '{}',
  would_recommend boolean not null,
  helpful_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reviews
  add column if not exists version integer not null default 1,
  add column if not exists moderation_state text not null default 'pending',
  add column if not exists verified_at timestamptz,
  add column if not exists deleted_at timestamptz;
alter table public.reviews enable row level security;
revoke all on public.reviews from public, anon, authenticated;

create index if not exists spx_visible_reviews on public.reviews(created_at desc, id desc)
  where moderation_state = 'approved' and verified_at is not null and deleted_at is null;

create table if not exists sohan_private.review_commands (
  request_id uuid primary key, fingerprint bytea not null,
  review_id uuid not null references public.reviews(id) on delete cascade,
  version integer not null, created_at timestamptz not null default now()
);
create table if not exists sohan_private.votes (
  review_id uuid not null references public.reviews(id) on delete cascade,
  device bytea not null, created_at timestamptz not null default now(),
  primary key(review_id, device)
);
create table if not exists sohan_private.review_clock(
  singleton boolean primary key default true check(singleton), revision bigint not null default 0
);
insert into sohan_private.review_clock default values on conflict do nothing;
alter table sohan_private.review_commands enable row level security;
alter table sohan_private.votes enable row level security;
alter table sohan_private.review_clock enable row level security;

create or replace function sohan_private.review_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update sohan_private.review_clock set revision = revision + 1;
  return null;
end $$;
revoke all on function sohan_private.review_changed() from public, anon, authenticated;
create or replace trigger spx_review_changed after insert or update or delete on public.reviews
for each statement execute function sohan_private.review_changed();

create or replace view sohan_private.visible_reviews as
  select r.* from public.reviews r join public.bookings b on b.id = r.booking_uuid
  where r.moderation_state = 'approved' and r.verified_at is not null and r.deleted_at is null
    and b.status = 'completed' and r.booking_id = b.booking_id;

create or replace function sohan_private.review_json(r public.reviews, voter uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'version', r.version, 'customerName', left(r.customer_name, 1) || '.',
    'customerRole', r.customer_role, 'serviceName', r.service_name, 'workDate', r.work_date,
    'rating', r.rating, 'metrics', r.metrics, 'headline', r.headline, 'comment', r.comment,
    'highlights', r.highlights, 'wouldRecommend', r.would_recommend, 'helpfulCount', r.helpful_count,
    'verifiedWorkOrder', true, 'createdAt', r.created_at, 'updatedAt', r.updated_at,
    'voted', voter is not null and exists(
      select 1 from sohan_private.votes v where v.review_id = r.id
        and v.device = sha256(convert_to(r.id::text || voter::text, 'UTF8'))
    )
  )
$$;

create or replace function public.review_action(payload jsonb, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  action text := payload->>'action';
  visits record;
  saved public.reviews;
  command sohan_private.review_commands;
  input_hash bytea := sha256(convert_to(payload::text, 'UTF8'));
  key_id uuid;
  viewer uuid;
  tag text;
  completed_on text;
  scores jsonb := payload->'metrics';
  required_metrics text[] := array['workmanship', 'punctuality', 'pricingTransparency', 'siteCleanliness', 'technicianCourtesy', 'materialQuality'];
  same_vote boolean;
begin
  if not sohan_private.permit(p_scope, 'reviews', 40) then return '{"limited":true}'; end if;
  if action = 'vote' then
    viewer := (payload->>'voter')::uuid;
    if viewer is null then raise sqlstate 'PT422' using message = 'Missing voter'; end if;
    select r.* into saved from public.reviews r join sohan_private.visible_reviews v on v.id = r.id
      where r.id = (payload->>'id')::uuid for update of r;
    if not found then raise sqlstate 'PT409' using message = 'Review unavailable'; end if;
    insert into sohan_private.votes(review_id, device)
      values(saved.id, sha256(convert_to(saved.id::text || viewer::text, 'UTF8')))
      on conflict do nothing;
    same_vote := not found;
    if not same_vote then
      update public.reviews set helpful_count = helpful_count + 1 where id = saved.id returning * into saved;
    end if;
    return jsonb_build_object('id', saved.id, 'alreadyVoted', same_vote, 'helpfulCount', saved.helpful_count);
  end if;

  select b.id, b.booking_id, c.full_name, s.name as service_name
    into visits from public.bookings b join public.customers c on c.id = b.customer_id
    join public.services s on s.id = b.service_id
    where b.status = 'completed' and b.booking_id = upper(trim(payload->>'bookingId'))
      and sohan_private.phone(c.phone) = sohan_private.phone(payload->>'phone') for update of b;
  if not found then return '{"denied":true}'; end if;
  select * into saved from public.reviews where booking_id = visits.booking_id for update;
  if saved.id is not null and (saved.moderation_state <> 'approved' or saved.booking_uuid is distinct from visits.id or saved.verified_at is null)
    then return '{"denied":true}'; end if;
  select ((max(created_at) at time zone 'Asia/Kolkata')::date)::text into completed_on
    from public.booking_status_history where booking_id = visits.id and status = 'completed';
  if action = 'eligible' then
    return jsonb_build_object('serviceName', visits.service_name, 'workDate', completed_on,
      'customerName', left(visits.full_name, 1) || '.', 'version', coalesce(saved.version, 0),
      'review', case when saved.id is not null and saved.deleted_at is null then sohan_private.review_json(saved) end);
  end if;

  key_id := (payload->>'requestId')::uuid;
  if key_id is null or action is null or action not in ('save', 'delete') then
    raise sqlstate 'PT422' using message = 'Invalid action';
  end if;
  select * into command from sohan_private.review_commands where request_id = key_id;
  if found then
    if command.fingerprint <> input_hash or command.version is distinct from saved.version
      or command.review_id is distinct from saved.id then raise sqlstate 'PT409' using message = 'Request superseded'; end if;
    if action = 'delete' then return '{"deleted":true}'; end if;
    return jsonb_build_object('review', sohan_private.review_json(saved));
  end if;
  if coalesce(saved.version, 0) is distinct from (payload->>'version')::integer
    then raise sqlstate 'PT409' using message = 'Review changed'; end if;

  if action = 'delete' then
    if saved.id is null or saved.deleted_at is not null then raise sqlstate 'PT409' using message = 'Review missing'; end if;
    update public.reviews set deleted_at = now(), updated_at = now(), version = version + 1
      where id = saved.id returning * into saved;
  else
    if coalesce(payload->>'rating', '') !~ '^[1-5]$' or jsonb_typeof(payload->'rating') <> 'number'
      or coalesce(jsonb_typeof(scores), '') <> 'object' or not (scores ?& required_metrics)
      or (scores - required_metrics) <> '{}'::jsonb
      or coalesce(length(trim(payload->>'headline')), 0) not between 1 and 140
      or coalesce(length(trim(payload->>'comment')), 0) not between 10 and 1200
      or coalesce(length(trim(payload->>'customerRole')), 0) not between 1 and 60
      or coalesce(jsonb_typeof(payload->'wouldRecommend'), '') <> 'boolean'
      or coalesce(jsonb_typeof(payload->'highlights'), '') <> 'array' or jsonb_array_length(payload->'highlights') > 8
      then raise sqlstate 'PT422' using message = 'Review fields invalid'; end if;
    foreach tag in array required_metrics loop
      if jsonb_typeof(scores->tag) <> 'number' or coalesce(scores->>tag, '') !~ '^[1-5]$'
        then raise sqlstate 'PT422' using message = 'Score invalid'; end if;
    end loop;
    insert into public.reviews as original (
      booking_id, booking_uuid, customer_name, customer_role, locality, service_name, booking_status,
      work_date, rating, metrics, headline, comment, highlights, would_recommend, verified_at, moderation_state
    ) values (
      visits.booking_id, visits.id, left(visits.full_name, 1) || '.', payload->>'customerRole', '', visits.service_name, 'completed',
      completed_on, (payload->>'rating')::integer, scores, payload->>'headline', payload->>'comment',
      array(select jsonb_array_elements_text(payload->'highlights')), (payload->>'wouldRecommend')::boolean, now(), 'approved'
    ) on conflict (booking_id) do update set
      customer_name = excluded.customer_name, customer_role = excluded.customer_role, service_name = excluded.service_name,
      work_date = excluded.work_date, rating = excluded.rating, metrics = excluded.metrics, headline = excluded.headline,
      comment = excluded.comment, highlights = excluded.highlights, would_recommend = excluded.would_recommend,
      updated_at = now(), verified_at = now(), deleted_at = null, version = original.version + 1
    returning * into saved;
  end if;
  insert into sohan_private.review_commands(request_id, fingerprint, review_id, version)
    values(key_id, input_hash, saved.id, saved.version);
  if action = 'delete' then return '{"deleted":true}'; end if;
  return jsonb_build_object('review', sohan_private.review_json(saved));
end $$;
revoke all on function public.review_action(jsonb, text) from public, anon, authenticated;
grant execute on function public.review_action(jsonb, text) to service_role;

create or replace function public.review_page(options jsonb, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  page_size int := greatest(1, least(30, coalesce((options->>'limit')::integer, 10)));
  ordering text := coalesce(options->>'sort', 'newest');
  after_row jsonb := options->'cursor';
  viewer uuid := (options->>'voter')::uuid;
  revision_id bigint;
  response jsonb;
begin
  if not sohan_private.permit(p_scope, 'review_page', 180) then return '{"limited":true}'; end if;
  select revision into revision_id from sohan_private.review_clock;
  if after_row is not null and revision_id is distinct from (after_row->>'revision')::bigint
    then raise sqlstate 'PT409' using message = 'Refresh feed'; end if;
  with eligible as materialized (
    select v.*, case ordering when 'highest' then v.rating when 'lowest' then -v.rating
      when 'helpful' then v.helpful_count else 0 end as priority
    from sohan_private.visible_reviews v
  ), matched as (
    select id, priority, created_at from eligible
    where (options->>'rating' is null or rating = (options->>'rating')::int)
      and (options->>'service' is null or service_name = options->>'service')
      and (options->>'highlight' is null or options->>'highlight' = any(highlights))
      and (options->>'q' is null or strpos(lower(concat_ws(' ', headline, comment, service_name, customer_role,
        array_to_string(highlights, ' '))), lower(options->>'q')) > 0)
  ), limited as (
    select * from matched where after_row is null
      or (priority, created_at, id) < ((after_row->>'rank')::int, (after_row->>'date')::timestamptz, (after_row->>'id')::uuid)
    order by priority desc, created_at desc, id desc limit page_size + 1
  ), visible as (
    select * from limited order by priority desc, created_at desc, id desc limit page_size
  ), tags as (
    select tag, count(*) as uses from eligible cross join lateral unnest(highlights) tag
    group by tag order by uses desc, tag limit 8
  ), stats as (
    select jsonb_build_object(
      'totalReviews', count(*), 'averageRating', round(avg(rating), 2),
      'recommendationRate', round(100.0 * count(*) filter(where would_recommend) / nullif(count(*), 0)),
      'starCounts', jsonb_build_object(
        '1', count(*) filter(where rating = 1), '2', count(*) filter(where rating = 2),
        '3', count(*) filter(where rating = 3), '4', count(*) filter(where rating = 4),
        '5', count(*) filter(where rating = 5)
      ),
      'pillarAverages', jsonb_build_object(
        'workmanship', round(avg((metrics->>'workmanship')::int), 2),
        'punctuality', round(avg((metrics->>'punctuality')::int), 2),
        'pricingTransparency', round(avg((metrics->>'pricingTransparency')::int), 2),
        'siteCleanliness', round(avg((metrics->>'siteCleanliness')::int), 2),
        'technicianCourtesy', round(avg((metrics->>'technicianCourtesy')::int), 2),
        'materialQuality', round(avg((metrics->>'materialQuality')::int), 2)
      ),
      'topHighlights', coalesce((select jsonb_agg(jsonb_build_object('label', tag, 'count', uses) order by uses desc, tag) from tags), '[]'::jsonb)
    ) as summary from eligible
  )
  select jsonb_build_object(
    'reviews', coalesce((select jsonb_agg(sohan_private.review_json(r, viewer) order by v.priority desc, v.created_at desc, v.id desc)
      from visible v join public.reviews r on r.id = v.id), '[]'::jsonb),
    'matched', (select count(*) from matched),
    'summary', (select summary from stats),
    'services', coalesce((select jsonb_agg(distinct service_name order by service_name) from eligible), '[]'::jsonb),
    'next', case when (select count(*) from limited) > page_size then
      (select jsonb_build_object('rank', priority, 'date', created_at, 'id', id, 'revision', revision_id)
       from visible order by priority, created_at, id limit 1) end
  ) into response;
  return response;
end $$;
revoke all on function public.review_page(jsonb, text) from public, anon, authenticated;
grant execute on function public.review_page(jsonb, text) to service_role;

-- ==============================================================================
-- 5. CATALOG SECURITY, public_spare_parts() & REALTIME VERSIONS
-- ==============================================================================
alter table public.services add column if not exists pricing_label text;
alter table public.spare_parts add column if not exists image_path text;
alter table public.spare_parts add column if not exists is_active boolean not null default true;

create or replace function sohan_private.is_staff()
returns boolean language sql stable set search_path = '' as $$
  select current_user = 'authenticated' and coalesce(auth.jwt()->'app_metadata'->>'role' = 'staff', false)
$$;
revoke all on function sohan_private.is_staff() from public;
grant execute on function sohan_private.is_staff() to anon, authenticated;

alter table public.services enable row level security;
alter table public.service_areas enable row level security;
alter table public.spare_parts enable row level security;
alter table public.suppliers enable row level security;
revoke all on public.services, public.service_areas, public.spare_parts, public.suppliers from public, anon, authenticated;

grant select(id, name, slug, description, price, pricing_label, duration, active, created_at)
  on public.services to anon, authenticated;
grant select(id, district, subdivision, block, locality, pincode, active, created_at)
  on public.service_areas to anon, authenticated;

create policy spx_services on public.services for select to anon, authenticated using(active is true);
create policy spx_services_scope on public.services as restrictive for select to anon, authenticated using(active is true);
create policy spx_areas on public.service_areas for select to anon, authenticated using(active is true);
create policy spx_areas_scope on public.service_areas as restrictive for select to anon, authenticated using(active is true);

create policy spx_staff_parts on public.spare_parts for all to authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
create policy spx_parts_scope on public.spare_parts as restrictive for all to anon, authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
grant select(id, name, category, sku, stock, selling_price, purchase_price, reorder_level, image_path, created_at, is_active),
  insert(id, name, category, sku, stock, selling_price, purchase_price, reorder_level, image_path),
  update(name, category, sku, stock, selling_price, purchase_price, reorder_level, image_path),
  delete on public.spare_parts to authenticated;

create or replace function public.public_spare_parts(p_skip integer default 0, p_take integer default 100, p_ids text[] default null)
returns table (
  id text, name text, category text, sku text, stock integer, selling_price numeric,
  image_path text, created_at timestamptz, supplier_name text
)
language sql stable security definer set search_path = '' as $$
  select p.id::text, p.name::text, p.category::text, p.sku::text,
    case when p.stock >= 0 then p.stock::integer end,
    case when p.selling_price >= 0 then p.selling_price::numeric end,
    p.image_path::text, p.created_at::timestamptz, s.name::text
  from public.spare_parts p left join public.suppliers s on p.supplier_id = s.id
  where p.is_active is true and (p_ids is null or
    (cardinality(p_ids) between 1 and 100 and p.id::text = any(p_ids)))
  order by p.created_at desc nulls last, p.id
  limit greatest(0, least(coalesce(p_take, 100), 100))
  offset greatest(0, least(coalesce(p_skip, 0), 100000))
$$;
revoke all on function public.public_spare_parts(integer, integer, text[]) from public;
grant execute on function public.public_spare_parts(integer, integer, text[]) to anon, authenticated;

create table if not exists public.catalog_versions(
  resource text primary key check(resource in ('spare_parts', 'workshop_addresses', 'services', 'service_areas')),
  revision bigint not null default 0
);
alter table public.catalog_versions enable row level security;
revoke all on public.catalog_versions from public, anon, authenticated;
grant select on public.catalog_versions to anon, authenticated;
create policy spx_version_read on public.catalog_versions for select to anon, authenticated using(true);

create or replace function sohan_private.bump_catalog_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.catalog_versions as v(resource, revision) values(
    case when tg_table_name = 'suppliers' then 'spare_parts' else tg_table_name end, 1
  ) on conflict(resource) do update set revision = v.revision + 1;
  return null;
end $$;
revoke all on function sohan_private.bump_catalog_version() from public, anon, authenticated;

create or replace trigger spx_version after insert or update or delete on public.spare_parts
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.suppliers
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.services
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.service_areas
  for each statement execute function sohan_private.bump_catalog_version();

-- ==============================================================================
-- 6. WORKSHOP ADDRESSES (PUBLIC ACTIVE READ, STAFF-ONLY WRITE)
-- ==============================================================================
alter table public.workshop_addresses enable row level security;
revoke all on public.workshop_addresses from public, anon, authenticated;
grant select(id, name, address_line_1, address_line_2, landmark, city, district, state, postal_code, is_active, image_path, created_at, updated_at)
  on public.workshop_addresses to anon, authenticated;
grant insert(id, name, address_line_1, address_line_2, landmark, city, district, state, postal_code, is_active, image_path, updated_at),
  update(name, address_line_1, address_line_2, landmark, city, district, state, postal_code, is_active, image_path, updated_at),
  delete on public.workshop_addresses to authenticated;

create policy spx_workshops_read on public.workshop_addresses for select to anon, authenticated using(is_active is true);
create policy spx_scope_read on public.workshop_addresses as restrictive for select to anon, authenticated
  using(is_active is true or (select sohan_private.is_staff()));
create policy spx_workshop_manager on public.workshop_addresses for all to authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
create policy spx_workshop_add on public.workshop_addresses as restrictive for insert to authenticated
  with check((select sohan_private.is_staff()));
create policy spx_workshop_change on public.workshop_addresses as restrictive for update to authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
create policy spx_workshop_remove on public.workshop_addresses as restrictive for delete to authenticated
  using((select sohan_private.is_staff()));
create or replace trigger spx_version after insert or update or delete on public.workshop_addresses
  for each statement execute function sohan_private.bump_catalog_version();

-- ==============================================================================
-- 7. STORAGE BUCKET POLICIES & SERVER UPLOAD QUOTA
-- ==============================================================================
drop policy if exists "Allow public read access on Spare Parts bucket" on storage.objects;
drop policy if exists "Allow public read access to Plumbing Assets workshop images" on storage.objects;
drop policy if exists "Allow authenticated admin upload to Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow authenticated admin update in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow authenticated admin delete in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow admin upload to Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow admin update in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow admin delete in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists spx_media_read on storage.objects;
drop policy if exists spx_media_scope on storage.objects;
drop policy if exists spx_media_add on storage.objects;
drop policy if exists spx_media_change on storage.objects;
drop policy if exists spx_media_remove on storage.objects;

create or replace function sohan_private.is_public_image(bucket text, path text)
returns boolean language sql immutable set search_path = '' as $$
  select path ~* '[.](jpg|jpeg|webp|png|avif)$' and (
    (bucket = 'Plumbing Assets' and path ~ '^workshop/[^/]+$')
    or (bucket in ('spare-part-images', 'Spare Parts') and (
      path ~ '^parts/[^/]+$' or
      path ~ '^([^/]+/)?(catalog-services|catalog-service-areas)/[^/]+$' and path !~ '^(parts|workshop)/'
    ))
  )
$$;
revoke all on function sohan_private.is_public_image(text, text) from public;
grant execute on function sohan_private.is_public_image(text, text) to anon, authenticated;

create policy spx_media_read on storage.objects for select to anon, authenticated
  using(sohan_private.is_public_image(bucket_id, name));
create policy spx_media_scope on storage.objects as restrictive for select to anon, authenticated
  using(bucket_id not in ('Plumbing Assets', 'spare-part-images', 'Spare Parts') or sohan_private.is_public_image(bucket_id, name));
create policy spx_media_add on storage.objects as restrictive for insert to anon, authenticated
  with check(bucket_id not in ('Plumbing Assets', 'spare-part-images', 'Spare Parts'));
create policy spx_media_change on storage.objects as restrictive for update to anon, authenticated
  using(bucket_id not in ('Plumbing Assets', 'spare-part-images', 'Spare Parts'))
  with check(bucket_id not in ('Plumbing Assets', 'spare-part-images', 'Spare Parts'));
create policy spx_media_remove on storage.objects as restrictive for delete to anon, authenticated
  using(bucket_id not in ('Plumbing Assets', 'spare-part-images', 'Spare Parts'));

create or replace function public.asset_quota(p_scope text)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('limited', not sohan_private.permit(p_scope, 'media', 12))
$$;
revoke all on function public.asset_quota(text) from public, anon, authenticated;
grant execute on function public.asset_quota(text) to service_role;

-- ==============================================================================
-- 8. OPTIONAL PARTIAL INDEXES FOR ACTIVE PUBLIC LISTINGS
-- ==============================================================================
create index if not exists spx_list_parts on public.spare_parts(created_at desc nulls last, id) where is_active is true;
create index if not exists spx_list_services on public.services(price asc nulls last, id) where active is true;
create index if not exists spx_list_areas on public.service_areas(district, locality, id) where active is true;
create index if not exists spx_list_workshops on public.workshop_addresses(updated_at desc, id) where is_active is true;

commit;

-- Refresh PostgREST schema cache so all RPCs are immediately visible.
notify pgrst, 'reload schema';

-- ==============================================================================
-- 9. VERIFICATION CHECKS (READ-ONLY)
--    Expected:
--    - has_anon_select = false for all 6 private tables below
--    - public_spare_parts returns your active spare parts count
-- ==============================================================================
select
  t.table_name,
  has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') as has_anon_select,
  c.relrowsecurity as rls_enabled
from (
  values
    ('bookings'),
    ('customers'),
    ('booking_locations'),
    ('booking_status_history'),
    ('reviews'),
    ('spare_parts')
) as t(table_name)
join pg_class c on c.relname = t.table_name
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
order by t.table_name;

select count(*) as active_spare_parts_via_rpc from public.public_spare_parts(0, 100, null);
