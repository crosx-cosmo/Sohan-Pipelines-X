-- SPX 005b. Apply after sql/005_catalog.sql. Keep existing rows and keys.
begin;
alter table public.workshop_addresses enable row level security;
revoke all on public.workshop_addresses from public,anon,authenticated;
grant select(id,name,address_line_1,address_line_2,landmark,city,district,state,postal_code,is_active,image_path,created_at,updated_at)
  on public.workshop_addresses to anon,authenticated;
grant insert(id,name,address_line_1,address_line_2,landmark,city,district,state,postal_code,is_active,image_path,updated_at),
  update(name,address_line_1,address_line_2,landmark,city,district,state,postal_code,is_active,image_path,updated_at),
  delete on public.workshop_addresses to authenticated;
drop policy if exists "Allow public read access to active workshop_addresses" on public.workshop_addresses;
drop policy if exists "Allow authenticated read access to all workshop_addresses" on public.workshop_addresses;
drop policy if exists "Allow authenticated insert on workshop_addresses" on public.workshop_addresses;
drop policy if exists "Allow authenticated update on workshop_addresses" on public.workshop_addresses;
drop policy if exists "Allow authenticated delete on workshop_addresses" on public.workshop_addresses;
drop policy if exists spx_workshops_read on public.workshop_addresses;
drop policy if exists spx_scope_read on public.workshop_addresses;
drop policy if exists spx_workshop_manager on public.workshop_addresses;
drop policy if exists spx_workshop_add on public.workshop_addresses;
drop policy if exists spx_workshop_change on public.workshop_addresses;
drop policy if exists spx_workshop_remove on public.workshop_addresses;
create policy spx_workshops_read on public.workshop_addresses for select to anon,authenticated using(is_active is true);
create policy spx_scope_read on public.workshop_addresses as restrictive for select to anon,authenticated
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
commit;
