-- Owner only. Run against a disposable restore. Aggregates only, no private fields returned.
begin transaction read only;
select count(*) as originals, count(distinct upper(btrim(r.booking_id))) as unique_references,
       count(*) filter(where b.id is null) as missing_job,
       count(*) filter(where b.status is distinct from 'completed') as needs_review,
       count(*) filter(where r.rating not between 1 and 5 or not r.metrics ?& array[
         'workmanship','punctuality','pricingTransparency','siteCleanliness','technicianCourtesy','materialQuality'
       ]) as incomplete_ratings
from public.reviews r left join public.bookings b on b.id=r.booking_uuid and b.booking_id=r.booking_id;
select count(*) as conflicting_groups from (
  select 1 from public.reviews group by upper(btrim(booking_id)) having count(*)>1
) conflicts;
rollback;
