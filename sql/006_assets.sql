-- SPX 006. Existing Supabase public buckets. The Storage service owns storage.objects.
-- Public object URLs stay public. Limit list permissions and require the media endpoint for writes.
begin;
drop policy if exists "Allow public read access on Spare Parts bucket" on storage.objects;
drop policy if exists "Allow public read access to Plumbing Assets workshop images" on storage.objects;
drop policy if exists "Allow authenticated admin upload to Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow authenticated admin update in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists "Allow authenticated admin delete in Plumbing Assets workshop folder" on storage.objects;
drop policy if exists spx_media_read on storage.objects;
drop policy if exists spx_media_scope on storage.objects;
drop policy if exists spx_media_add on storage.objects;
drop policy if exists spx_media_change on storage.objects;
drop policy if exists spx_media_remove on storage.objects;
create or replace function sohan_private.is_public_image(bucket text,path text)
returns boolean language sql immutable set search_path='' as $$
  select path ~* '[.](jpg|jpeg|webp|png|avif)$' and (
    (bucket='Plumbing Assets' and path ~ '^workshop/[^/]+$')
    or (bucket in ('spare-part-images','Spare Parts') and (
      path ~ '^parts/[^/]+$' or
      path ~ '^([^/]+/)?(catalog-services|catalog-service-areas)/[^/]+$' and path !~ '^(parts|workshop)/'
    ))
  )
$$;
revoke all on function sohan_private.is_public_image(text,text) from public;
grant execute on function sohan_private.is_public_image(text,text) to anon,authenticated;
create policy spx_media_read on storage.objects for select to anon,authenticated
  using(sohan_private.is_public_image(bucket_id,name));
create policy spx_media_scope on storage.objects as restrictive for select to anon,authenticated
  using(bucket_id not in ('Plumbing Assets','spare-part-images','Spare Parts') or sohan_private.is_public_image(bucket_id,name));
create policy spx_media_add on storage.objects as restrictive for insert to anon,authenticated
  with check(bucket_id not in ('Plumbing Assets','spare-part-images','Spare Parts'));
create policy spx_media_change on storage.objects as restrictive for update to anon,authenticated
  using(bucket_id not in ('Plumbing Assets','spare-part-images','Spare Parts'))
  with check(bucket_id not in ('Plumbing Assets','spare-part-images','Spare Parts'));
create policy spx_media_remove on storage.objects as restrictive for delete to anon,authenticated
  using(bucket_id not in ('Plumbing Assets','spare-part-images','Spare Parts'));

create or replace function public.asset_quota(p_scope text)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object('limited',not sohan_private.permit(p_scope,'media',12))
$$;
revoke all on function public.asset_quota(text) from public,anon,authenticated;
grant execute on function public.asset_quota(text) to service_role;
commit;
