import { UUID_V4 } from './contract';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const key = 'sohan.pending.v1';
const lifetime = 30 * 60 * 1000;

export function clearPending(store?: Store) {
  try {
    (store ?? window.sessionStorage).removeItem(key);
  } catch {
    /* storage is optional */
  }
}

export function savePending(id: string, store?: Store, now = Date.now()) {
  if (!UUID_V4.test(id)) return;
  try {
    (store ?? window.sessionStorage).setItem(key, JSON.stringify({ id, at: now }));
  } catch {
    /* retry still works in memory */
  }
}

export function loadPending(store?: Store, now = Date.now()): string | null {
  try {
    const raw = (store ?? window.sessionStorage).getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (
      typeof value?.id === 'string' &&
      UUID_V4.test(value.id) &&
      Number.isFinite(value.at) &&
      now >= value.at &&
      now - value.at < lifetime
    )
      return value.id;
  } catch {
    /* invalid and disabled storage are both safe to ignore */
  }
  clearPending(store);
  return null;
}
