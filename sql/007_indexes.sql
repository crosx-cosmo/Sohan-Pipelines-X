-- SPX 007. Optional after measuring a representative restore. Predicates match the public active filters.
-- Regular index creation can block writers. Inspect lock time on a restore before an owner-approved rollout.
begin;
create index if not exists spx_list_parts on public.spare_parts(created_at desc nulls last,id) where is_active is true;
create index if not exists spx_list_services on public.services(price asc nulls last,id) where active is true;
create index if not exists spx_list_areas on public.service_areas(district,locality,id) where active is true;
create index if not exists spx_list_workshops on public.workshop_addresses(updated_at desc,id) where is_active is true;
commit;
