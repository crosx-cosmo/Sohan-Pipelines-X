-- SPX 003. Requires sql/001_privacy.sql. The Next API is the only public lookup boundary.
begin;
create or replace function public.find_booking(p_booking_id text,p_phone text)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object(
    'booking_id', b.booking_id, 'customer_name', c.full_name, 'service_name', s.name,
    'urgency', b.urgency, 'status', b.status,
    'preferred_date', b.preferred_date, 'preferred_time', b.preferred_time,
    'address', coalesce(bl.formatted_address,b.address), 'area', bl.city,
    'created_at', b.created_at,
    'status_history', coalesce((
      select jsonb_agg(jsonb_build_object('status',h.status,'created_at',h.created_at)
        order by h.created_at,h.id)
      from public.booking_status_history h where h.booking_id=b.id
    ),'[]'::jsonb)
  )
  from public.bookings b
  join public.customers c on c.id=b.customer_id
  join public.services s on s.id=b.service_id
  left join lateral (
    select l.formatted_address,l.city from public.booking_locations l
    where l.booking_id=b.id order by l.id limit 1
  ) bl on true
  where b.booking_id=upper(trim(p_booking_id))
    and sohan_private.phone(c.phone)=sohan_private.phone(p_phone)
$$;
revoke all on function public.find_booking(text,text) from public,anon,authenticated,service_role;

create or replace function public.lookup_booking(p_booking_id text,p_phone text,p_scope text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not sohan_private.permit(p_scope,'lookup',30) then return '{"limited":true}'; end if;
  return public.find_booking(p_booking_id,p_phone);
end $$;
revoke all on function public.lookup_booking(text,text,text) from public,anon,authenticated;
grant execute on function public.lookup_booking(text,text,text) to service_role;
commit;
