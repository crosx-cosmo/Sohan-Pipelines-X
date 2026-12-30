import { isRecord } from '@/lib/booking/contract';
import {
  getWorkshopImageUrl,
  normalizeWorkshopStoragePath,
  WORKSHOP_BUCKET_NAME,
  WORKSHOP_FOLDER_NAME,
  type DbWorkshopAddress,
} from '@/lib/workshop-mapping';
import { CatalogError, publicResource } from './cache';
import { collectPages, listFolder, publicRead } from './read';
import { matchImages, imageKey, type CatalogImage } from '@/lib/catalog-index';

const columns =
  'id,name,address_line_1,address_line_2,landmark,city,district,state,postal_code,is_active,image_path,created_at,updated_at';
const optional = (value: unknown) => (typeof value === 'string' ? value : null);
function required(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) throw new CatalogError('invalid');
  return value;
}
function project(row: unknown): DbWorkshopAddress {
  if (!isRecord(row) || typeof row.is_active !== 'boolean') throw new CatalogError('invalid');
  const image_path = row.image_path === '' ? '' : normalizeWorkshopStoragePath(optional(row.image_path));
  const updated_at = optional(row.updated_at) ?? undefined;
  return {
    id: required(row.id),
    name: required(row.name),
    address_line_1: required(row.address_line_1),
    address_line_2: optional(row.address_line_2),
    landmark: optional(row.landmark),
    city: required(row.city),
    district: required(row.district),
    state: required(row.state),
    postal_code: required(row.postal_code),
    is_active: row.is_active,
    image_path,
    created_at: optional(row.created_at) ?? undefined,
    updated_at,
    image_url: getWorkshopImageUrl(image_path, updated_at),
  };
}

async function withImages(rows: DbWorkshopAddress[], signal?: AbortSignal) {
  if (!rows.some((row) => !row.image_url && row.image_path !== '')) return rows;
  const objects = await listFolder(WORKSHOP_BUCKET_NAME, WORKSHOP_FOLDER_NAME, signal).catch(() => []);
  const photos: CatalogImage[] = [];
  for (const file of objects) {
    if (!isRecord(file) || typeof file.name !== 'string') continue;
    const name = file.name;
    const url = getWorkshopImageUrl(
      WORKSHOP_FOLDER_NAME + '/' + name,
      optional(file.updated_at) ?? optional(file.id)
    );
    if (!url) continue;
    photos.push({ path: WORKSHOP_FOLDER_NAME + '/' + name, url });
  }
  const byId = matchImages(
    photos,
    rows.map((row) => row.id)
  );
  return rows.map((row) => ({
    ...row,
    image_url: row.image_path === '' ? null : (row.image_url ?? byId.get(imageKey(row.id)) ?? null),
  }));
}

// Public calls always use the publishable key, even in a signed-in staff browser.
export async function publicWorkshops(signal?: AbortSignal) {
  const rows = await collectPages((offset, limit) => {
    const params = new URLSearchParams({
      select: columns,
      is_active: 'eq.true',
      order: 'updated_at.desc,id.asc',
      offset: String(offset),
      limit: String(limit),
    });
    return publicRead('/rest/v1/workshop_addresses?' + params, signal);
  });
  return withImages(rows.filter((row) => isRecord(row) && row.is_active === true).map(project), signal);
}

const active = publicResource(publicWorkshops);
export const clearWorkshopsCache = active.clear;
export const getCachedWorkshops = active.peek;
export const seedWorkshops = active.seed;
export async function fetchLiveWorkshops({ forceRefresh = false }: { forceRefresh?: boolean } = {}) {
  const result = await active.read(forceRefresh);
  return { ...result, rlsBlocked: result.error === 'denied', isLiveDb: !result.error };
}

// Separate, uncached read. RLS checks trusted app_metadata for every statement.
export async function staffWorkshops() {
  const { getSupabase } = await import('@/lib/supabase');
  const { data, error } = await getSupabase().auth.getUser();
  if (error || data.user?.app_metadata?.role !== 'staff') throw new CatalogError('denied');
  const rows = await collectPages(async (offset, limit) => {
    const response = await getSupabase()
      .from('workshop_addresses')
      .select(columns)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(offset, offset + limit - 1);
    if (response.error || !response.data) throw new CatalogError('unavailable');
    return response.data.map(project);
  });
  return withImages(rows);
}
