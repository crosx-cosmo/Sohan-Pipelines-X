-- Inventory only. Candidate files require owner review and a full reference check before removal.
-- Use the Storage API for approved removals, never edit storage.objects directly.
begin transaction read only;
select bucket_id, count(*) as candidates
  from storage.objects o
  where o.created_at<now()-interval '7 days'
    and ((o.bucket_id='Plumbing Assets' and name ~ '^workshop/[0-9a-f-]{36}-[0-9a-f-]{36}[.]webp$'
           and not exists(select 1 from public.workshop_addresses w where w.image_path=o.name))
      or (o.bucket_id='spare-part-images' and name ~ '^parts/[0-9a-f-]{36}-[0-9a-f-]{36}[.]webp$'
           and not exists(select 1 from public.spare_parts p where p.image_path=o.name)))
 group by bucket_id;
rollback;
