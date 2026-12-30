import { isRecord } from '@/lib/booking/contract';
import { imageKey, matchImages } from '@/lib/catalog-index';
import { paise } from '@/lib/money';
import { CatalogError, publicResource } from './cache';
import { resolveCoverage } from './coverage';
import { catalogImages } from './images';
import { collectPages, publicRead } from './read';
import type { DbService, DbServiceArea } from './types';

const columns = {
  services: 'id,name,slug,description,price,pricing_label,duration,active,created_at',
  service_areas: 'id,district,subdivision,block,locality,pincode,active,created_at',
};
const order = {
  services: 'price.asc.nullslast,id.asc',
  service_areas: 'district.asc,locality.asc,id.asc',
};
const optional = (v: unknown) => (typeof v === 'string' ? v : null);
function required(v: unknown) {
  if (typeof v !== 'string' || !v.trim()) throw new CatalogError('invalid');
  return v;
}
function activeRows(table: keyof typeof columns, signal: AbortSignal) {
  return collectPages(async (offset, limit) => {
    const query = new URLSearchParams({
      select: columns[table],
      order: order[table],
      active: 'eq.true',
      offset: String(offset),
      limit: String(limit),
    });
    const rows = await publicRead('/rest/v1/' + table + '?' + query, signal);
    return rows.map((row) => {
      if (!isRecord(row) || typeof row.active !== 'boolean') throw new CatalogError('invalid');
      return row;
    });
  }).then((rows) => rows.filter((row) => row.active === true));
}

const services = publicResource<DbService>(async (signal, force) => {
  const [rows, photos] = await Promise.all([activeRows('services', signal), catalogImages(force)]);
  const byId = matchImages(
    photos.services,
    rows.map((row) => required(row.id))
  );
  const result = rows.map((row) => {
    const value = paise(row.price);
    const id = required(row.id);
    return {
      id,
      name: required(row.name),
      slug: required(row.slug),
      description: optional(row.description),
      active: true,
      price: value === null ? null : value / 100,
      pricing_label: optional(row.pricing_label),
      duration: optional(row.duration),
      created_at: required(row.created_at),
      image_url: byId.get(imageKey(id)) ?? null,
    };
  });
  return result.sort(
    (a, b) =>
      Number(!!b.image_url) - Number(!!a.image_url) ||
      (a.price ?? Infinity) - (b.price ?? Infinity) ||
      a.id.localeCompare(b.id)
  );
});

const areas = publicResource<DbServiceArea>(async (signal, force) => {
  const [rows, photos] = await Promise.all([activeRows('service_areas', signal), catalogImages(force)]);
  const byId = matchImages(
    photos.areas,
    rows.map((row) => required(row.id))
  );
  return rows.map((row) => {
    const id = required(row.id);
    const address = resolveCoverage({
      locality: required(row.locality),
      district: optional(row.district) ?? '',
      pincode: optional(row.pincode),
      block: optional(row.block),
      subdivision: optional(row.subdivision),
    });
    return {
      id,
      active: true,
      created_at: required(row.created_at),
      image_url: byId.get(imageKey(id)) ?? null,
      ...address,
    };
  });
});

export const getCachedServices = services.peek;
export const getCachedServiceAreas = areas.peek;
export const seedServices = services.seed;
export const seedAreas = areas.seed;
export function fetchLiveServices({ forceRefresh = false } = {}) {
  return services.read(forceRefresh);
}
export function fetchLiveServiceAreas({ forceRefresh = false } = {}) {
  return areas.read(forceRefresh);
}
