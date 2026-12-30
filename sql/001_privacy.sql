-- SPX 001, shared by the booking, review and assistant migrations.
-- Run only in a reviewed migration window after testing the existing grants in staging.
begin;
create schema if not exists sohan_private;
revoke all on schema sohan_private from public,anon,authenticated;
create table if not exists sohan_private.request_windows (
  scope text not null,
  operation text not null,
  minute timestamptz not null,
  hits integer not null,
  primary key(scope,operation,minute)
);
create index if not exists spx_window_expiry on sohan_private.request_windows(minute);
alter table sohan_private.request_windows enable row level security;

-- Server scope is an opaque, daily network pseudonym or a single site-wide bucket.
-- A locked upsert prevents two instances issuing the last permit simultaneously.
create or replace function sohan_private.permit(p_scope text,p_operation text,p_limit int)
returns boolean language plpgsql set search_path='' as $$
declare
  bucket timestamptz := date_trunc('minute',clock_timestamp());
  num int;
begin
  if p_scope is null or length(p_scope) not between 1 and 64 then return false; end if;
  delete from sohan_private.request_windows where ctid in (
    select ctid from sohan_private.request_windows where minute<bucket-interval '2 minutes'
    order by minute limit 64
  );
  insert into sohan_private.request_windows as w(scope,operation,minute,hits)
  values(p_scope,p_operation,bucket,1)
  on conflict(scope,operation,minute) do update set hits=w.hits+1 where w.hits<p_limit
  returning hits into num;
  return num is not null;
end $$;

-- Normalize only documented Indian mobile forms. Never accept arbitrary suffix matches.
create or replace function sohan_private.phone(raw text)
returns text language sql immutable strict set search_path='' as $$
  select case
    when digits ~ '^[6-9][0-9]{9}$' then digits
    when digits ~ '^([+]?91|0)[6-9][0-9]{9}$' then right(digits,10)
  end
  from (select regexp_replace(translate(trim(raw),'০১২৩৪৫৬৭৮৯','0123456789'),'[ ()-]','','g') as digits) t
$$;

alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.booking_locations enable row level security;
revoke all on public.customers,public.bookings,public.booking_status_history,public.booking_locations
from public,anon,authenticated;

create index if not exists spx_location_booking on public.booking_locations(booking_id);
create index if not exists spx_history_chronological on public.booking_status_history(booking_id,created_at,id);

create or replace function public.assistant_quota(p_scope text)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object('limited',not sohan_private.permit(p_scope,'assistant',20))
$$;
revoke all on function public.assistant_quota(text) from public,anon,authenticated;
grant execute on function public.assistant_quota(text) to service_role;
commit;
