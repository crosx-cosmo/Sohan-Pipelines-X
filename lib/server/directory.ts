import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { fetchLiveServiceAreas, fetchLiveServices } from '@/lib/catalog/services';
import { fetchLiveWorkshops } from '@/lib/catalog/workshops';
import type { Directory } from '@/lib/catalog/types';

async function loadDirectory(): Promise<Directory> {
  const options = { forceRefresh: true };
  const [services, areas, workshops] = await Promise.all([
    fetchLiveServices(options),
    fetchLiveServiceAreas(options),
    fetchLiveWorkshops(options),
  ]);
  return { services, areas, workshops };
}
class DirectoryUnavailable extends Error {
  constructor(readonly result: Directory) {
    super('Directory temporarily unavailable');
  }
}
// Public, language-independent, publishable-key projections only. Never cache a failed read.
const readCached = unstable_cache(
  async () => {
    const snapshot = await loadDirectory();
    if (snapshot.services.error || snapshot.areas.error || snapshot.workshops.error)
      throw new DirectoryUnavailable(snapshot);
    return snapshot;
  },
  ['directory-v1', process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'unconfigured'],
  { revalidate: 180 }
);

export const readDirectory = cache(async () => {
  try {
    return await readCached();
  } catch (error) {
    if (error instanceof DirectoryUnavailable) return error.result;
    return loadDirectory();
  }
});
