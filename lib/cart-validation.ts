import { isRecord } from './booking/contract';

export type Selection = { id: string; quantity: number };
export const CART_KEY = 'sohan_pipelines_cart_v2';
export const OLD_CART_KEY = 'sohan_pipelines_cart_v1';
export const CART_TTL = 30 * 86400_000;
export const MAX_LINES = 100;
export const MAX_UNITS = 9999;
export const validId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-z0-9_-]{1,80}$/i.test(id);
export const validUnits = (q: unknown): q is number =>
  typeof q === 'number' && Number.isSafeInteger(q) && q > 0 && q <= MAX_UNITS;

export function restoreCart(input: unknown, now = Date.now()): Selection[] {
  const legacy = Array.isArray(input);
  const rows = legacy
    ? input
    : isRecord(input) &&
        input.version === 2 &&
        typeof input.updatedAt === 'number' &&
        Number.isSafeInteger(input.updatedAt) &&
        input.updatedAt <= now &&
        now - input.updatedAt < CART_TTL
      ? input.items
      : null;
  if (!Array.isArray(rows)) return [];
  const seen = new Map<string, Selection>();
  for (const row of rows) {
    if (!isRecord(row) || !validId(row.id) || !validUnits(row.quantity)) continue;
    if (
      legacy &&
      (typeof row.name !== 'string' ||
        !row.name.trim() ||
        (row.stock != null &&
          (typeof row.stock !== 'number' || !Number.isSafeInteger(row.stock) || row.stock < 1)))
    )
      continue;
    // A duplicate in an old tab is not a second order. Last valid value wins.
    const quantity =
      legacy && typeof row.stock === 'number' ? Math.min(row.stock, row.quantity) : row.quantity;
    if (seen.size < MAX_LINES || seen.has(row.id)) seen.set(row.id, { id: row.id, quantity });
  }
  return Array.from(seen.values());
}

export function saveCart(storage: Storage, items: readonly Selection[], now = Date.now()) {
  if (items.length)
    storage.setItem(
      CART_KEY,
      JSON.stringify({
        version: 2,
        updatedAt: now,
        items: items.map(({ id, quantity }) => ({ id, quantity })),
      })
    );
  else storage.removeItem(CART_KEY);
  storage.removeItem(OLD_CART_KEY);
}

export function readCart(storage: Storage, now = Date.now()) {
  const current = storage.getItem(CART_KEY);
  const value = current ?? storage.getItem(OLD_CART_KEY);
  if (!value) return [];
  let parsed: unknown;
  try {
    if (value.length <= 200_000) parsed = JSON.parse(value);
  } catch {
    /* discard corrupt device state */
  }
  const items = restoreCart(parsed, now);
  if (!current || !items.length || Array.isArray(parsed)) {
    try {
      saveCart(storage, items, now);
    } catch {
      /* Retain selections in memory if migration cannot be written. */
    }
  }
  return items;
}

export function addSelection(items: Selection[], id: string, quantity: number, stock: number | null) {
  const previous = items.find((row) => row.id === id)?.quantity ?? 0;
  const result = (reason: 'invalid' | 'full' | 'limit' | 'added', added = 0, next = items) => ({
    reason,
    added,
    items: next,
  });
  if (
    !validId(id) ||
    !validUnits(quantity) ||
    (stock !== null && (!Number.isSafeInteger(stock) || stock < 0))
  )
    return result('invalid');
  if (!previous && items.length >= MAX_LINES) return result('full');
  const added = Math.max(0, Math.min(stock ?? MAX_UNITS, MAX_UNITS, previous + quantity) - previous);
  if (!added) return result('limit');
  const next = previous
    ? items.map((item) => (item.id === id ? { id, quantity: previous + added } : item))
    : [...items, { id, quantity: added }];
  return result(added === quantity ? 'added' : 'limit', added, next);
}
