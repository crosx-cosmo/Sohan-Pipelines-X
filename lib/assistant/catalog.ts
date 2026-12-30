import 'server-only';
import { fetchLiveSpareParts, fetchLiveServices, fetchLiveServiceAreas } from '@/lib/supabase-data';
import type { AssistantSources } from './answer';
import { selectTool } from './model';

async function current<T>(pending: Promise<{ data: T[]; error: string | null }>) {
  const result = await pending;
  if (result.error) throw Error('Unavailable public data');
  return result.data;
}
export const sources: AssistantSources = {
  services: () => current(fetchLiveServices()),
  parts: () => current(fetchLiveSpareParts()),
  areas: () => current(fetchLiveServiceAreas()),
  model: selectTool,
};
