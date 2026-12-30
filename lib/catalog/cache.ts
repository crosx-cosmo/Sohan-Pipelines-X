// One resource instance per immutable public projection. Never store staff or customer rows here.
export const PUBLIC_TTL = 180_000;
export type CatalogFailure = 'configuration' | 'unavailable' | 'denied' | 'invalid';
export class CatalogError extends Error {
  constructor(readonly kind: CatalogFailure) {
    super(kind);
  }
}
export type CatalogResult<T> = {
  data: T[];
  error: CatalogFailure | null;
  stale: boolean;
  fetchedAt: number;
};
export function publicResource<T>(
  fetchRows: (signal: AbortSignal, force: boolean) => Promise<T[]>,
  now: () => number = Date.now
) {
  let snapshot: CatalogResult<T> | null = null;
  let generation = 0;
  let pending: { forced: boolean; abort: AbortController; promise: Promise<CatalogResult<T>> } | null =
    null;
  function peek() {
    if (!snapshot || snapshot.error || snapshot.stale) return null;
    // Server render time and phone time may differ. A negative age must
    // trigger a refresh instead of extending a three-minute cache for hours.
    const age = now() - snapshot.fetchedAt;
    return age >= 0 && age < PUBLIC_TTL ? snapshot.data : null;
  }
  function clear() {
    generation++;
    pending?.abort.abort();
    pending = null;
    snapshot = null;
  }
  function seed(result: CatalogResult<T>) {
    if (result.error || result.stale || pending) return;
    if (snapshot && (snapshot.fetchedAt >= result.fetchedAt || result.fetchedAt > now())) return;
    snapshot = result;
  }
  function read(force = false): Promise<CatalogResult<T>> {
    if (pending && (!force || pending.forced)) return pending.promise;
    if (!force && snapshot && peek() !== null && !snapshot.error) return Promise.resolve(snapshot);
    const ticket = ++generation;
    pending?.abort.abort();
    const abort = new AbortController();
    async function run(): Promise<CatalogResult<T>> {
      let result: CatalogResult<T>;
      try {
        const data = await fetchRows(abort.signal, force);
        result = { data, error: null, stale: false, fetchedAt: now() };
      } catch (reason) {
        const error = reason instanceof CatalogError ? reason.kind : 'unavailable';
        const previous = error === 'unavailable' ? snapshot : null;
        result = {
          data: previous?.data ?? [],
          error,
          stale: !!previous,
          fetchedAt: previous?.fetchedAt ?? 0,
        };
      }
      if (ticket !== generation)
        return (
          pending?.promise ?? snapshot ?? { data: [], error: 'unavailable', stale: false, fetchedAt: 0 }
        );
      snapshot = result.error && !result.stale ? null : result;
      return result;
    }
    // The fetch adapter can throw before returning a promise. Release the slot
    // after registration and only if this is still the current request.
    const promise = run().finally(() => {
      if (ticket === generation) pending = null;
    });
    pending = { forced: force, abort, promise };
    return promise;
  }
  return { read, clear, peek, seed };
}
