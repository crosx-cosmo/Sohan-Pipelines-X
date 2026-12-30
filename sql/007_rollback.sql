-- Remove only indexes created by this optional migration, after checking their definitions.
begin;
drop index if exists public.spx_list_parts;
drop index if exists public.spx_list_services;
drop index if exists public.spx_list_areas;
drop index if exists public.spx_list_workshops;
commit;
