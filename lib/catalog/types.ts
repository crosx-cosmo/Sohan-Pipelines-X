export interface DbService {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number | null;
  pricing_label?: string | null;
  duration: string | null;
  active: boolean;
  created_at: string;
  image_path?: string | null;
  image_url?: string | null;
}

/**
 * Exact schema matching Supabase `public.service_areas` table:
 * - id: uuid (primary key)
 * - district: text (not null)
 * - subdivision: text
 * - block: text
 * - locality: text (not null)
 * - pincode: text
 * - active: boolean (default true)
 * - created_at: timestamptz
 */
export interface DbServiceArea {
  id: string;
  district: string;
  subdivision: string | null;
  block: string | null;
  locality: string;
  pincode: string | null;
  active: boolean;
  created_at: string;
  image_path?: string | null;
  image_url?: string | null;
}

export type LiveServiceArea = DbServiceArea;

import type { CatalogResult } from './cache';
import type { DbWorkshopAddress } from '@/lib/workshop-mapping';
export interface Directory {
  services: CatalogResult<DbService>;
  areas: CatalogResult<DbServiceArea>;
  workshops: CatalogResult<DbWorkshopAddress>;
}
