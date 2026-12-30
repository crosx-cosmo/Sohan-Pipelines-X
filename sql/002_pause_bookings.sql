-- Pause the booking API without removing records or restoring legacy public permissions.
begin;
revoke execute on function public.receive_booking(uuid,jsonb,text) from service_role;
revoke execute on function public.recover_booking(uuid,text,text) from service_role;
revoke execute on function public.lookup_booking(text,text,text) from service_role;
commit;
