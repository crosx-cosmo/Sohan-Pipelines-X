import { isRecord } from '@/lib/booking/contract';
import { SPARE_PARTS_BUCKET_NAME } from '@/lib/spare-parts-mapping';
import type { CatalogImage } from '@/lib/catalog-index';
import { publicAsset } from './config';
import { listFolder } from './read';
import { publicResource } from './cache';

export type Folders = { services: CatalogImage[]; areas: CatalogImage[] };
const namespaces = { services: 'catalog-services', areas: 'catalog-service-areas' };
const blocked = new Set(['parts', 'workshop', ...Object.values(namespaces)]);

function image(folder: string, row: unknown): CatalogImage | null {
  if (!isRecord(row) || typeof row.name !== 'string' || typeof row.id !== 'string' || !row.id)
    return null;
  const name = row.name;
  if (
    name.startsWith('.') ||
    name.length > 240 ||
    /[/\\?#\u0000-\u001f]/.test(name) ||
    !/\.(jpe?g|webp|avif|png)$/i.test(name)
  )
    return null;
  const tag = [row.updated_at, row.version, row.id].find(
    (x): x is string => typeof x === 'string' && x.length > 0
  );
  const path = folder + '/' + name;
  const url = publicAsset(path, tag, SPARE_PARTS_BUCKET_NAME);
  return url ? { path, url } : null;
}
export async function loadFolders(list: (path: string) => Promise<unknown[]>) {
  const prefixes = new Set(['']);
  for (const row of await list('')) {
    if (
      !isRecord(row) ||
      row.id ||
      typeof row.name !== 'string' ||
      !row.name ||
      blocked.has(row.name.toLowerCase())
    )
      continue;
    if (row.name.length > 120 || row.name.startsWith('.') || /[/\\?#\u0000-\u001f]/.test(row.name))
      continue;
    prefixes.add(row.name + '/');
  }
  const tasks = Array.from(prefixes).flatMap((prefix) =>
    (['services', 'areas'] as const).map((kind) => ({ kind, path: prefix + namespaces[kind] }))
  );
  const results: CatalogImage[][] = Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const index = next++;
      const folder = tasks[index].path;
      results[index] = (await list(folder)).flatMap((file) => {
        const candidate = image(folder, file);
        return candidate ? [candidate] : [];
      });
    }
  }
  await Promise.all(Array.from({ length: Math.min(tasks.length, 4) }, worker));
  const collected: Folders = { services: [], areas: [] };
  for (let i = 0; i < tasks.length; i++)
    for (const entry of results[i]) collected[tasks[i].kind].push(entry);
  return collected;
}

const images = publicResource(async (signal) => [
  await loadFolders((path) => listFolder(SPARE_PARTS_BUCKET_NAME, path, signal)),
]);
export const invalidateImages = images.clear;
export async function catalogImages(force = false) {
  const result = await images.read(force);
  // Photos are optional. A storage outage cannot turn a valid service list into an empty one.
  return result.data[0] ?? { services: [], areas: [] };
}
