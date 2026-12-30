-- ==============================================================================
-- ⚠️  DEPRECATED / LEGACY — DO NOT RUN THIS FILE
-- ==============================================================================
-- This script predates the current Sohan-Pipelines-X backend and CONFLICTS with
-- the authoritative migration stack documented in SUPABASE_SETUP.md:
--   sql/001_privacy.sql -> RECEIVE_BOOKING.sql -> FIND_BOOKING_RLS_FIX.sql ->
--   SUPABASE_REVIEWS_SETUP.sql -> sql/005_catalog.sql ->
--   SUPABASE_WORKSHOP_SETUP.sql -> sql/006_assets.sql -> sql/007_indexes.sql
--
-- Running this file after SPX migrations will weaken security by:
--   1. Switching policies to public.admin_users/is_admin() instead of app_metadata.role='staff'
--   2. Re-opening anon SELECT on all columns of spare_parts (including purchase_price/reorder_level)
--   3. Re-opening anon SELECT on all rows of services, service_areas, and reviews
--   4. Granting anon direct EXECUTE on rate-limit-free RPCs (submit_review, find_booking, etc.)
--   5. Using SET search_path = public instead of SET search_path = ''
-- ==============================================================================
-- SOHAN PIPELINES — COMPLETE SUPABASE SECURITY & RLS HARDENING MIGRATION (LEGACY)
-- ==============================================================================
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query -> Run.
--
-- IMPORTANT POST-MIGRATION STEPS:
-- 1. Disable public sign-ups in Supabase Dashboard:
--    Authentication -> Sign In / Providers -> User Signups -> OFF
-- 2. Add your admin user UUID(s) to public.admin_users:
--    INSERT INTO public.admin_users (user_id) VALUES ('<YOUR-ADMIN-AUTH-USER-UUID>')
--    ON CONFLICT (user_id) DO NOTHING;
-- ==============================================================================

-- ==============================================================================
-- 1. ADMIN ROLE TABLE & is_admin() HELPER
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Lock down direct table access; manage admins via Supabase Dashboard / SQL Editor
REVOKE ALL ON TABLE public.admin_users FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ==============================================================================
-- 2. REPLACE ALL "TO authenticated USING (true)" WRITE POLICIES WITH is_admin()
--    Tables: workshop_addresses, spare_parts, service_areas, services
--    Storage: bucket 'Plumbing Assets'
-- ==============================================================================

-- Drop any legacy permissive write policies on target tables before recreating strict ones
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('workshop_addresses', 'spare_parts', 'service_areas', 'services')
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- 2A. public.workshop_addresses
ALTER TABLE public.workshop_addresses ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.workshop_addresses TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.workshop_addresses TO authenticated;

DROP POLICY IF EXISTS "Allow public read access to active workshop_addresses" ON public.workshop_addresses;
CREATE POLICY "Allow public read access to active workshop_addresses"
  ON public.workshop_addresses
  FOR SELECT
  TO anon, authenticated
  USING (coalesce(is_active, true) = true);

DROP POLICY IF EXISTS "Allow authenticated read access to all workshop_addresses" ON public.workshop_addresses;
DROP POLICY IF EXISTS "Allow admin read access to all workshop_addresses" ON public.workshop_addresses;
CREATE POLICY "Allow admin read access to all workshop_addresses"
  ON public.workshop_addresses
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Allow admin insert on workshop_addresses"
  ON public.workshop_addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin update on workshop_addresses"
  ON public.workshop_addresses
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin delete on workshop_addresses"
  ON public.workshop_addresses
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 2B. public.spare_parts
ALTER TABLE public.spare_parts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.spare_parts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.spare_parts TO authenticated;

DROP POLICY IF EXISTS "Allow public read-only access on spare_parts" ON public.spare_parts;
CREATE POLICY "Allow public read-only access on spare_parts"
  ON public.spare_parts
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow admin insert on spare_parts"
  ON public.spare_parts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin update on spare_parts"
  ON public.spare_parts
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin delete on spare_parts"
  ON public.spare_parts
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 2C. public.service_areas
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.service_areas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.service_areas TO authenticated;

DROP POLICY IF EXISTS "Allow public read-only access on service_areas" ON public.service_areas;
CREATE POLICY "Allow public read-only access on service_areas"
  ON public.service_areas
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow admin insert on service_areas"
  ON public.service_areas
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin update on service_areas"
  ON public.service_areas
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin delete on service_areas"
  ON public.service_areas
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 2D. public.services
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.services TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.services TO authenticated;

DROP POLICY IF EXISTS "Allow public read-only access on services" ON public.services;
CREATE POLICY "Allow public read-only access on services"
  ON public.services
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow admin insert on services"
  ON public.services
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin update on services"
  ON public.services
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin delete on services"
  ON public.services
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 2E. Storage bucket 'Plumbing Assets'
DROP POLICY IF EXISTS "Allow public read access to Plumbing Assets workshop images" ON storage.objects;
CREATE POLICY "Allow public read access to Plumbing Assets workshop images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'Plumbing Assets');

DROP POLICY IF EXISTS "Allow authenticated admin upload to Plumbing Assets workshop folder" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin upload to Plumbing Assets workshop folder" ON storage.objects;
CREATE POLICY "Allow admin upload to Plumbing Assets workshop folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    AND bucket_id = 'Plumbing Assets'
    AND (storage.foldername(name))[1] = 'workshop'
  );

DROP POLICY IF EXISTS "Allow authenticated admin update in Plumbing Assets workshop folder" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin update in Plumbing Assets workshop folder" ON storage.objects;
CREATE POLICY "Allow admin update in Plumbing Assets workshop folder"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id = 'Plumbing Assets'
    AND (storage.foldername(name))[1] = 'workshop'
  )
  WITH CHECK (
    public.is_admin()
    AND bucket_id = 'Plumbing Assets'
    AND (storage.foldername(name))[1] = 'workshop'
  );

DROP POLICY IF EXISTS "Allow authenticated admin delete in Plumbing Assets workshop folder" ON storage.objects;
DROP POLICY IF EXISTS "Allow admin delete in Plumbing Assets workshop folder" ON storage.objects;
CREATE POLICY "Allow admin delete in Plumbing Assets workshop folder"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    AND bucket_id = 'Plumbing Assets'
    AND (storage.foldername(name))[1] = 'workshop'
  );

-- ==============================================================================
-- 3. REVIEWS TABLE HARDENING, submit_review() & increment_review_helpful()
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id text UNIQUE NOT NULL,
  booking_uuid uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_role text NOT NULL DEFAULT 'Homeowner',
  locality text NOT NULL DEFAULT 'Midnapore',
  service_name text NOT NULL,
  booking_status text NOT NULL DEFAULT 'Completed',
  work_date text,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  metrics jsonb NOT NULL DEFAULT '{"workmanship":5,"punctuality":5,"pricingTransparency":5,"siteCleanliness":5}'::jsonb,
  headline text NOT NULL,
  comment text NOT NULL,
  highlights text[] NOT NULL DEFAULT '{}',
  would_recommend boolean NOT NULL DEFAULT true,
  helpful_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enforce one review per booking (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS reviews_booking_id_upper_uidx
  ON public.reviews (UPPER(TRIM(booking_id)));

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Remove broken public INSERT & USING (true) UPDATE policies
DROP POLICY IF EXISTS "Allow public read of verified reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow public submission of verified booking reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow public update of verified booking reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow admin insert on reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow admin update on reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow admin delete on reviews" ON public.reviews;

-- Public can only SELECT reviews; direct writes are restricted to admins
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reviews FROM anon;
GRANT SELECT ON TABLE public.reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.reviews TO authenticated;

CREATE POLICY "Allow public read of verified reviews"
  ON public.reviews
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Direct table inserts are restricted to admins AND properly qualify reviews.booking_id
CREATE POLICY "Allow admin insert on reviews"
  ON public.reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    AND EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE UPPER(TRIM(b.booking_id)) = UPPER(TRIM(reviews.booking_id))
    )
  );

CREATE POLICY "Allow admin update on reviews"
  ON public.reviews
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Allow admin delete on reviews"
  ON public.reviews
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- SECURITY DEFINER function for verified customer review submission
-- Enforces: matching Booking ID + phone, status = 'completed', one review per booking (no overwrite)
DROP FUNCTION IF EXISTS public.submit_review(text, text, text, text, text, text, integer, jsonb, text, text, text[], boolean);

CREATE OR REPLACE FUNCTION public.submit_review(
  p_booking_id text,
  p_phone text,
  p_customer_name text,
  p_customer_role text DEFAULT 'Homeowner',
  p_locality text DEFAULT 'Midnapore',
  p_service_name text DEFAULT 'Plumbing Service',
  p_rating integer DEFAULT 5,
  p_metrics jsonb DEFAULT '{"workmanship":5,"punctuality":5,"pricingTransparency":5,"siteCleanliness":5}'::jsonb,
  p_headline text DEFAULT '',
  p_comment text DEFAULT '',
  p_highlights text[] DEFAULT '{}'::text[],
  p_would_recommend boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking_id text := UPPER(TRIM(COALESCE(p_booking_id, '')));
  v_phone_10 text := RIGHT(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), 10);
  v_booking record;
  v_inserted public.reviews;
  v_rating integer := LEAST(5, GREATEST(1, COALESCE(p_rating, 5)));
  v_customer_name text := NULLIF(TRIM(COALESCE(p_customer_name, '')), '');
  v_comment text := NULLIF(TRIM(COALESCE(p_comment, '')), '');
  v_headline text;
BEGIN
  IF v_booking_id = '' OR length(v_phone_10) <> 10 THEN
    RAISE EXCEPTION 'BOOKING_NOT_VERIFIED' USING ERRCODE = 'P0001';
  END IF;

  IF v_customer_name IS NULL OR v_comment IS NULL OR length(v_comment) < 5 THEN
    RAISE EXCEPTION 'INVALID_REVIEW_PAYLOAD' USING ERRCODE = '22023';
  END IF;

  SELECT
    b.id,
    b.booking_id,
    b.status,
    b.preferred_date,
    b.created_at,
    c.full_name AS db_customer_name,
    s.name AS db_service_name,
    bl.city AS db_locality
  INTO v_booking
  FROM public.bookings b
  INNER JOIN public.customers c ON c.id = b.customer_id
  LEFT JOIN public.services s ON s.id = b.service_id
  LEFT JOIN public.booking_locations bl ON bl.booking_id = b.id
  WHERE UPPER(TRIM(b.booking_id)) = v_booking_id
    AND RIGHT(regexp_replace(COALESCE(c.phone, ''), '\D', '', 'g'), 10) = v_phone_10
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_VERIFIED' USING ERRCODE = 'P0001';
  END IF;

  IF LOWER(TRIM(COALESCE(v_booking.status, ''))) <> 'completed' THEN
    RAISE EXCEPTION 'BOOKING_NOT_COMPLETED' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.reviews r
    WHERE UPPER(TRIM(r.booking_id)) = v_booking_id
  ) THEN
    RAISE EXCEPTION 'REVIEW_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  v_headline := COALESCE(
    NULLIF(TRIM(COALESCE(p_headline, '')), ''),
    'Verified Work Review — ' || COALESCE(NULLIF(TRIM(p_service_name), ''), v_booking.db_service_name, 'Plumbing Service')
  );

  INSERT INTO public.reviews (
    booking_id,
    booking_uuid,
    customer_name,
    customer_role,
    locality,
    service_name,
    booking_status,
    work_date,
    rating,
    metrics,
    headline,
    comment,
    highlights,
    would_recommend,
    helpful_count
  )
  VALUES (
    UPPER(TRIM(v_booking.booking_id)),
    v_booking.id,
    v_customer_name,
    COALESCE(NULLIF(TRIM(p_customer_role), ''), 'Homeowner'),
    COALESCE(NULLIF(TRIM(p_locality), ''), v_booking.db_locality, 'Midnapore'),
    COALESCE(NULLIF(TRIM(p_service_name), ''), v_booking.db_service_name, 'Plumbing Service'),
    'Completed',
    COALESCE(v_booking.preferred_date::text, v_booking.created_at::text),
    v_rating,
    COALESCE(p_metrics, '{"workmanship":5,"punctuality":5,"pricingTransparency":5,"siteCleanliness":5}'::jsonb),
    v_headline,
    v_comment,
    COALESCE(p_highlights, '{}'::text[]),
    COALESCE(p_would_recommend, true),
    0
  )
  RETURNING * INTO v_inserted;

  RETURN to_jsonb(v_inserted);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_review(text, text, text, text, text, text, integer, jsonb, text, text, text[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_review(text, text, text, text, text, text, integer, jsonb, text, text, text[], boolean) TO anon, authenticated;

-- SECURITY DEFINER function to atomically increment helpful_count by 1
DROP FUNCTION IF EXISTS public.increment_review_helpful(uuid);

CREATE OR REPLACE FUNCTION public.increment_review_helpful(p_review_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_count integer;
BEGIN
  UPDATE public.reviews
  SET helpful_count = LEAST(99999, COALESCE(helpful_count, 0) + 1)
  WHERE id = p_review_id
  RETURNING helpful_count INTO v_new_count;

  RETURN v_new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_review_helpful(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_review_helpful(uuid) TO anon, authenticated;

-- ==============================================================================
-- 4. SECURE BOOKING RPCs & LOCK DOWN anon SELECT ON SENSITIVE BOOKING TABLES
-- ==============================================================================
DROP FUNCTION IF EXISTS public.find_booking(text, text);

CREATE OR REPLACE FUNCTION public.find_booking(
  p_booking_id text,
  p_phone text
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', b.id,
    'booking_id', b.booking_id,
    'customer_name', c.full_name,
    'service_name', s.name,
    'urgency', b.urgency,
    'status', b.status,
    'preferred_date', b.preferred_date,
    'preferred_time', b.preferred_time,
    'address', COALESCE(bl.formatted_address, b.address),
    'area', bl.city,
    'created_at', b.created_at,
    'status_history', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'status', h.status,
            'note', h.note,
            'created_at', h.created_at
          )
          ORDER BY h.created_at ASC
        )
        FROM public.booking_status_history h
        WHERE h.booking_id = b.id
      ),
      '[]'::jsonb
    )
  )
  FROM public.bookings b
  INNER JOIN public.customers c ON c.id = b.customer_id
  INNER JOIN public.services s ON s.id = b.service_id
  LEFT JOIN public.booking_locations bl ON bl.booking_id = b.id
  WHERE UPPER(TRIM(b.booking_id)) = UPPER(TRIM(p_booking_id))
    AND length(RIGHT(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), 10)) = 10
    AND RIGHT(regexp_replace(COALESCE(c.phone, ''), '\D', '', 'g'), 10)
      = RIGHT(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), 10)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.find_booking(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_booking(text, text) TO anon, authenticated;

-- SECURITY DEFINER booking creation RPC so anon needs ZERO SELECT privileges on bookings/customers
DROP FUNCTION IF EXISTS public.create_booking(text, text, uuid, text, date, text, text, text, text);

CREATE OR REPLACE FUNCTION public.create_booking(
  p_customer_name text,
  p_customer_phone text,
  p_service_id uuid,
  p_urgency text,
  p_preferred_date date DEFAULT NULL,
  p_preferred_time text DEFAULT NULL,
  p_address text DEFAULT '',
  p_area text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id uuid;
  v_booking record;
  v_clean_name text := NULLIF(TRIM(COALESCE(p_customer_name, '')), '');
  v_clean_phone text := NULLIF(TRIM(COALESCE(p_customer_phone, '')), '');
  v_clean_address text := NULLIF(TRIM(COALESCE(p_address, '')), '');
BEGIN
  IF v_clean_name IS NULL OR v_clean_phone IS NULL OR v_clean_address IS NULL THEN
    RAISE EXCEPTION 'MISSING_REQUIRED_FIELDS' USING ERRCODE = '22023';
  END IF;

  IF p_urgency NOT IN ('emergency', 'today', 'flexible') THEN
    RAISE EXCEPTION 'INVALID_URGENCY' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.customers (full_name, phone)
  VALUES (v_clean_name, v_clean_phone)
  RETURNING id INTO v_customer_id;

  INSERT INTO public.bookings (
    customer_id,
    service_id,
    urgency,
    preferred_date,
    preferred_time,
    address,
    additional_notes,
    status
  )
  VALUES (
    v_customer_id,
    p_service_id,
    p_urgency,
    p_preferred_date,
    NULLIF(TRIM(COALESCE(p_preferred_time, '')), ''),
    v_clean_address,
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    'pending'
  )
  RETURNING id, booking_id, status, created_at INTO v_booking;

  INSERT INTO public.booking_locations (
    booking_id,
    formatted_address,
    city
  )
  VALUES (
    v_booking.id,
    v_clean_address,
    NULLIF(TRIM(COALESCE(p_area, '')), '')
  );

  RETURN jsonb_build_object(
    'id', v_booking.id,
    'booking_id', v_booking.booking_id,
    'status', v_booking.status,
    'created_at', v_booking.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking(text, text, uuid, text, date, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking(text, text, uuid, text, date, text, text, text, text) TO anon, authenticated;

-- Ensure anon has NO SELECT privileges on sensitive customer/booking tables
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;

REVOKE SELECT ON TABLE
  public.bookings,
  public.customers,
  public.booking_locations,
  public.booking_status_history
FROM anon;

-- Remove any SELECT policies targeting anon or public on those 4 sensitive tables
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('bookings', 'customers', 'booking_locations', 'booking_status_history')
      AND cmd IN ('SELECT', 'ALL')
      AND (roles && ARRAY['anon', 'public']::name[])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- ==============================================================================
-- 5. VERIFICATION QUERY: CONFIRM anon HAS NO SELECT ON BOOKING TABLES
--    Expected:
--    - Query A returns has_anon_select = false and rls_enabled = true for all 4 tables
--    - Query B returns 0 rows
-- ==============================================================================
SELECT
  t.table_name,
  has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') AS has_anon_select,
  c.relrowsecurity AS rls_enabled
FROM (
  VALUES
    ('bookings'),
    ('customers'),
    ('booking_locations'),
    ('booking_status_history')
) AS t(table_name)
JOIN pg_class c
  ON c.relname = t.table_name
JOIN pg_namespace n
  ON n.oid = c.relnamespace AND n.nspname = 'public'
ORDER BY t.table_name;

SELECT
  tablename,
  policyname,
  cmd,
  roles,
  qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('bookings', 'customers', 'booking_locations', 'booking_status_history')
  AND cmd IN ('SELECT', 'ALL')
  AND (roles && ARRAY['anon', 'public']::name[]);
