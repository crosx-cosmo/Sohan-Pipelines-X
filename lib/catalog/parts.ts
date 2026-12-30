import { isRecord } from '@/lib/booking/contract';
import { getSparePartImageUrl, normalizeSparePartStoragePath } from '@/lib/spare-parts-mapping';
import { paise } from '@/lib/money';
import { CatalogError, publicResource } from './cache';
import { collectPages, MissingRpcError, publicRead } from './read';

export interface DbSparePart {
  id: string;
  name: string;
  category?: string | null;
  sku?: string | null;
  stock?: number | null;
  selling_price?: number | null;
  image_path?: string | null;
  created_at?: string;
  supplier_name?: string | null;
  brand?: string | null;
  description?: string | null;
  image_url?: string | null;
  unit?: string | null;
}

const optional = (v: unknown) => (typeof v === 'string' ? v : null);
export function projectPart(row: unknown): DbSparePart {
  if (
    !isRecord(row) ||
    typeof row.id !== 'string' ||
    !row.id.trim() ||
    typeof row.name !== 'string' ||
    !row.name.trim()
  )
    throw new CatalogError('invalid');
  const image_path =
    typeof row.image_path === 'string' ? normalizeSparePartStoragePath(row.image_path) : null;
  const cost = paise(row.selling_price);
  const stock =
    typeof row.stock === 'number' && Number.isSafeInteger(row.stock) && row.stock >= 0
      ? row.stock
      : null;
  return {
    id: row.id,
    name: row.name,
    category: optional(row.category),
    sku: optional(row.sku),
    stock,
    selling_price: cost === null ? null : cost / 100,
    created_at: optional(row.created_at) ?? undefined,
    supplier_name: optional(row.supplier_name),
    image_path,
    image_url: getSparePartImageUrl(image_path),
  };
}

async function partPage(offset: number, limit: number, signal: AbortSignal, ids?: string[]) {
  if (ids && ids.some((id) => !/^[a-z0-9_-]{1,80}$/i.test(id))) {
    throw new CatalogError('invalid');
  }
  const params = new URLSearchParams({
    select: 'id,name,category,sku,stock,selling_price,image_path,created_at,supplier_name',
    order: 'created_at.desc.nullslast,id.asc',
    p_skip: String(offset),
    p_take: String(limit),
    limit: String(limit),
  });
  if (ids) {
    params.set('p_ids', '{' + ids.join(',') + '}');
  }
  try {
    const rows = await publicRead('/rest/v1/rpc/public_spare_parts?' + params, signal);
    return rows.map(projectPart);
  } catch (error) {
    if (!(error instanceof MissingRpcError)) throw error;
    // Temporary pre-migration fallback until sql/005_catalog.sql creates public.public_spare_parts.
    // Strictly select public storefront columns only — never purchase_price, reorder_level, or supplier_id.
    const fallbackParams = new URLSearchParams({
      select: 'id,name,category,sku,stock,selling_price,image_path,created_at',
      order: 'created_at.desc.nullslast,id.asc',
      offset: String(offset),
      limit: String(limit),
    });
    if (ids) {
      fallbackParams.set('id', 'in.(' + ids.join(',') + ')');
    }
    const rows = await publicRead('/rest/v1/spare_parts?' + fallbackParams, signal);
    return rows.map(projectPart);
  }
}

const all = publicResource((signal) => collectPages((offset, limit) => partPage(offset, limit, signal)));
const preview = publicResource((signal) => partPage(0, 2, signal));
export function clearSparePartsCache() {
  all.clear();
  preview.clear();
}
export const getCachedSpareParts = all.peek;
export function fetchLiveSpareParts({ forceRefresh = false } = {}) {
  return all.read(forceRefresh);
}
export function previewParts({ forceRefresh = false } = {}) {
  return preview.read(forceRefresh);
}
export function partsById(ids: string[], signal: AbortSignal) {
  if (!ids.length) return Promise.resolve([]);
  const distinct = Array.from(new Set(ids));
  if (distinct.length > 100) throw new CatalogError('invalid');
  return partPage(0, distinct.length, signal, distinct);
}

export async function staffPart(id: string) {
  const { getSupabase } = await import('@/lib/supabase');
  const client = getSupabase();
  const { data, error } = await client
    .from('spare_parts')
    .select('purchase_price,reorder_level')
    .eq('id', id)
    .single();
  if (error || !data) throw new CatalogError('denied');
  return { purchase: data.purchase_price ?? null, reorder: data.reorder_level ?? null };
}
export const seedParts = all.seed;
