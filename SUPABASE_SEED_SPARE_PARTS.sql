-- Retired entry point. The previous grant exposed all supplier and purchase fields.
-- Use sql/005_catalog.sql and sql/006_assets.sql in the order given in SUPABASE_SETUP.md.
-- This file intentionally changes no grants and seeds no data.
select to_regprocedure('public.public_spare_parts(integer,integer,text[])') is not null as has_public_inventory;
