-- SPX 005. Apply after SPX 001. Existing services, service areas, suppliers and inventory are required.
begin;
alter table public.services add column if not exists pricing_label text;
alter table public.spare_parts add column if not exists image_path text;
alter table public.spare_parts add column if not exists is_active boolean not null default true;

-- A staff role must be assigned by the identity administrator. Never use user_metadata.
create or replace function sohan_private.is_staff()
returns boolean language sql stable set search_path='' as $$
  select current_user='authenticated' and coalesce(auth.jwt()->'app_metadata'->>'role'='staff',false)
$$;
revoke all on function sohan_private.is_staff() from public;
grant execute on function sohan_private.is_staff() to anon,authenticated;

alter table public.services enable row level security;
alter table public.service_areas enable row level security;
alter table public.spare_parts enable row level security;
alter table public.suppliers enable row level security;
revoke all on public.services,public.service_areas,public.spare_parts,public.suppliers from public,anon,authenticated;
grant select(id,name,slug,description,price,pricing_label,duration,active,created_at) on public.services to anon,authenticated;
grant select(id,district,subdivision,block,locality,pincode,active,created_at) on public.service_areas to anon,authenticated;
drop policy if exists "Allow public read-only access on services" on public.services;
drop policy if exists "Allow public read-only access on service_areas" on public.service_areas;
drop policy if exists spx_services on public.services;
drop policy if exists spx_services_scope on public.services;
create policy spx_services on public.services for select to anon,authenticated using(active is true);
create policy spx_services_scope on public.services as restrictive for select to anon,authenticated using(active is true);
drop policy if exists spx_areas on public.service_areas;
drop policy if exists spx_areas_scope on public.service_areas;
create policy spx_areas on public.service_areas for select to anon,authenticated using(active is true);
create policy spx_areas_scope on public.service_areas as restrictive for select to anon,authenticated using(active is true);

drop policy if exists "Allow public read-only access on spare_parts" on public.spare_parts;
drop policy if exists spx_staff_parts on public.spare_parts;
drop policy if exists spx_parts_scope on public.spare_parts;
create policy spx_staff_parts on public.spare_parts for all to authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
create policy spx_parts_scope on public.spare_parts as restrictive for all to anon,authenticated
  using((select sohan_private.is_staff())) with check((select sohan_private.is_staff()));
grant select(id,name,category,sku,stock,selling_price,purchase_price,reorder_level,image_path,created_at,is_active),
  insert(id,name,category,sku,stock,selling_price,purchase_price,reorder_level,image_path),
  update(name,category,sku,stock,selling_price,purchase_price,reorder_level,image_path),
  delete on public.spare_parts to authenticated;

-- Only this stable function may join supplier names into the public inventory.
-- Apply limits inside the definer function, before PostgREST receives the projection.
create or replace function public.public_spare_parts(p_skip integer default 0,p_take integer default 100,p_ids text[] default null)
returns table (id text,name text,category text,sku text,stock integer,selling_price numeric,
  image_path text,created_at timestamptz,supplier_name text)
language sql stable security definer set search_path='' as $$
  select p.id::text,p.name::text,p.category::text,p.sku::text,
    case when p.stock>=0 then p.stock::integer end,
    case when p.selling_price>=0 then p.selling_price::numeric end,
    p.image_path::text,p.created_at::timestamptz,s.name::text
  from public.spare_parts p left join public.suppliers s on p.supplier_id=s.id
  where p.is_active is true and (p_ids is null or
    (cardinality(p_ids) between 1 and 100 and p.id::text=any(p_ids)))
  order by p.created_at desc nulls last,p.id
  limit greatest(0,least(coalesce(p_take,100),100))
  offset greatest(0,least(coalesce(p_skip,0),100000))
$$;
revoke all on function public.public_spare_parts(integer,integer,text[]) from public;
grant execute on function public.public_spare_parts(integer,integer,text[]) to anon,authenticated;

-- Realtime sees changes to counters only, never a stock row or a private price.
create table if not exists public.catalog_versions(
  resource text primary key check(resource in ('spare_parts','workshop_addresses','services','service_areas')),
  revision bigint not null default 0
);
alter table public.catalog_versions enable row level security;
revoke all on public.catalog_versions from public,anon,authenticated;
grant select on public.catalog_versions to anon,authenticated;
drop policy if exists spx_version_read on public.catalog_versions;
create policy spx_version_read on public.catalog_versions for select to anon,authenticated using(true);
create or replace function sohan_private.bump_catalog_version()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.catalog_versions as v(resource,revision) values(
    case when tg_table_name='suppliers' then 'spare_parts' else tg_table_name end,1
  ) on conflict(resource) do update set revision=v.revision+1;
  return null;
end $$;
revoke all on function sohan_private.bump_catalog_version() from public,anon,authenticated;
create or replace trigger spx_version after insert or update or delete on public.spare_parts
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.suppliers
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.services
  for each statement execute function sohan_private.bump_catalog_version();
create or replace trigger spx_version after insert or update or delete on public.service_areas
  for each statement execute function sohan_private.bump_catalog_version();
commit;
