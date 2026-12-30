-- Emergency pause, keeping every row. Reapply 005, 005b and 006 to resume.
begin;
revoke execute on function public.public_spare_parts(integer,integer,text[]) from anon,authenticated;
revoke execute on function public.asset_quota(text) from service_role;
revoke all on public.spare_parts,public.workshop_addresses,public.catalog_versions from anon,authenticated;
commit;
