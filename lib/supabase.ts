import { createClient } from '@supabase/supabase-js';
import { publicConfig } from './catalog/config';

const { origin: resolvedUrl, key: resolvedPublishableKey } = publicConfig();

export const supabaseUrl = resolvedUrl;
export const supabasePublishableKey = resolvedPublishableKey;

// Staff sessions last for the tab only (sessionStorage). The SDK also runs without web storage.
function sessionStore() {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

function create() {
  const { origin, key } = publicConfig();
  const storage = sessionStore();
  return createClient(origin, key, {
    auth: {
      storage,
      storageKey: 'sohan-staff-v1',
      persistSession: !!storage,
      autoRefreshToken: typeof window !== 'undefined',
      detectSessionInUrl: false,
    },
  });
}

let client: ReturnType<typeof create> | undefined;

export function getSupabase() {
  return (client ??= create());
}

/**
 * Compatibility singleton export for existing frontend components.
 * Uses the same tab-scoped sessionStorage client as getSupabase().
 */
export const supabase = getSupabase();
