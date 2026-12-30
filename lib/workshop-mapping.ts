import { publicAsset, publicConfig } from './catalog/config';
import { mediaIssue } from './media';

/**
 * Exact existing public Supabase Storage bucket and folder used by the Admin Panel
 * for Workshop photographs:
 * - Bucket: "Plumbing Assets" (PUBLIC)
 * - Folder: "workshop"
 * - Path format: "workshop/{unique-workshop-id}-{uuid}.webp"
 */
export const WORKSHOP_BUCKET_NAME = 'Plumbing Assets';
export const WORKSHOP_FOLDER_NAME = 'workshop';
export const WORKSHOP_FOLDER_PREFIX = 'workshop/';

export interface DbWorkshopAddress {
  id: string;
  name: string;
  address_line_1: string;
  address_line_2: string | null;
  landmark: string | null;
  city: string;
  district: string;
  state: string;
  postal_code: string;
  is_active: boolean;
  image_path: string | null;
  created_at?: string;
  updated_at?: string;
  image_url?: string | null;
}

export interface WorkshopImageSource {
  id?: string | null;
  image_path?: string | null;
  image_url?: string | null;
  updated_at?: string | null;
}

export const WORKSHOP_RLS_SETUP_SQL = `-- Run sql/001_privacy.sql, SUPABASE_WORKSHOP_SETUP.sql, and sql/006_assets.sql in Supabase SQL Editor.
-- Only trusted Auth users with app_metadata.role = 'staff' may write to public.workshop_addresses.
-- Server image uploads go strictly through POST /api/assets with server-side Sharp WebP normalization.`;

/**
 * Normalizes a storage path saved in `public.workshop_addresses.image_path`
 * into a bucket-relative object path inside the `"Plumbing Assets"` bucket.
 */
export function normalizeWorkshopStoragePath(
  rawPath?: string | null
): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let path = rawPath.trim();
  try {
    if (/^https?:/i.test(path)) {
      const url = new URL(path);
      if (url.origin !== publicConfig().origin) return null;
      path = url.pathname;
    }
    path = decodeURIComponent(path.split('?')[0])
      .replace(/^\/+/, '')
      .replace(/^storage\/v1\/object\/public\/Plumbing Assets\//i, '')
      .replace(/^Plumbing Assets\//i, '');
    if (!path.includes('/')) path = WORKSHOP_FOLDER_PREFIX + path;
    return /^workshop\/[\p{L}\p{N}_ -][\p{L}\p{N}_. -]{0,180}\.(?:jpe?g|png|webp|avif)$/iu.test(
      path
    ) && path.startsWith(WORKSHOP_FOLDER_PREFIX)
      ? path
      : null;
  } catch {
    return null;
  }
}

/**
 * Generates the public URL for a Workshop's image from the existing
 * `"Plumbing Assets"` Supabase Storage bucket (`"workshop/"` folder).
 */
export function getWorkshopImageUrl(
  input?: WorkshopImageSource | string | null,
  versionOverride?: string | null
): string | null {
  if (!input) return null;
  const rawPath =
    typeof input === 'string'
      ? input
      : input.image_path || input.image_url || null;
  const versionTag =
    versionOverride ||
    (typeof input === 'object' && input !== null ? input.updated_at : null) ||
    null;
  if (!rawPath || typeof rawPath !== 'string') return null;
  const path = normalizeWorkshopStoragePath(rawPath);
  return path ? publicAsset(path, versionTag, WORKSHOP_BUCKET_NAME) : null;
}

/**
 * Formats the complete human-readable address for a Workshop record.
 */
export function formatWorkshopFullAddress(
  workshop: Partial<DbWorkshopAddress>,
  isBn = false
): string {
  const parts: string[] = [];
  if (workshop.address_line_1?.trim()) {
    parts.push(workshop.address_line_1.trim());
  }
  if (workshop.address_line_2?.trim()) {
    parts.push(workshop.address_line_2.trim());
  }
  if (workshop.landmark?.trim()) {
    const lm = workshop.landmark.trim();
    parts.push(
      lm.toLowerCase().startsWith('near') ||
        lm.toLowerCase().startsWith('landmark')
        ? lm
        : (isBn ? 'চেনার উপায় · ' : 'Landmark · ') + lm
    );
  }
  if (workshop.city?.trim()) {
    const c = workshop.city.trim();
    if (!parts.some((p) => p.toLowerCase() === c.toLowerCase())) {
      parts.push(c);
    }
  }
  if (workshop.district?.trim()) {
    parts.push((isBn ? 'জেলা · ' : 'District · ') + workshop.district.trim());
  }
  if (workshop.state?.trim()) {
    parts.push(workshop.state.trim());
  }
  if (workshop.postal_code?.trim()) {
    parts.push((isBn ? 'পিন ' : 'PIN ') + workshop.postal_code.trim());
  }
  return parts.join(', ');
}

/**
 * Formats a concise street/locality summary line for headers and subtitles.
 */
export function formatWorkshopShortAddress(
  workshop: Partial<DbWorkshopAddress>
): string {
  const segments = [
    workshop.address_line_1?.trim(),
    workshop.address_line_2?.trim(),
    workshop.landmark?.trim(),
    workshop.city?.trim(),
  ].filter(Boolean) as string[];
  const unique: string[] = [];
  for (const seg of segments) {
    if (!unique.some((u) => u.toLowerCase() === seg.toLowerCase())) {
      unique.push(seg);
    }
  }
  return unique.join(', ');
}

/**
 * Validates a Workshop image file before uploading to `"Plumbing Assets/workshop"`.
 */
export function validateWorkshopImageFile(file: File) {
  return mediaIssue(file.type, file.size);
}

/**
 * Uploads Workshop photos strictly through the server-authenticated POST /api/assets endpoint
 * (Sharp decode, EXIF stripping, WebP normalization, immutable UUID path).
 */
export async function uploadWorkshopImageToBucket(file: File, id: string) {
  const { uploadPhoto } = await import('./upload');
  return uploadPhoto(file, 'workshop', id);
}

/**
 * Retained for frontend compatibility. Per Sohan-Pipelines-X storage safety policy,
 * prior working images are NOT deleted during edits; cleanup runs separately after
 * owner reference verification using sql/006_asset_inventory.sql.
 */
export async function safelyRemoveUnusedWorkshopImage(
  _oldImagePath: string | null | undefined,
  _allWorkshops: DbWorkshopAddress[],
  _excludeWorkshopId?: string
): Promise<void> {
  void _oldImagePath;
  void _allWorkshops;
  void _excludeWorkshopId;
}
