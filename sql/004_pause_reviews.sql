-- Fail-closed rollback of the review API. All original rows, votes and tombstones survive.
-- Reapply SUPABASE_REVIEWS_SETUP.sql to resume with the same records after correction.
begin;
revoke execute on function public.review_action(jsonb,text) from service_role;
revoke execute on function public.review_page(jsonb,text) from service_role;
commit;
