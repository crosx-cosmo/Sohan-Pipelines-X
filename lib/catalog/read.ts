import { withDeadline } from '@/lib/request';
import { CatalogError } from './cache';
import { publicConfig } from './config';

export class MissingRpcError extends CatalogError {
  constructor() {
    super('unavailable');
  }
}

export async function publicRead(path: string, signal?: AbortSignal, body?: Record<string, unknown>) {
  const { origin, key } = publicConfig();
  if (!path.startsWith('/rest/v1/') && !path.startsWith('/storage/v1/object/list/'))
    throw new CatalogError('invalid');
  return withDeadline(
    async (abort) => {
      const headers: Record<string, string> = { apikey: key, Accept: 'application/json' };
      if (key.startsWith('ey')) headers.Authorization = 'Bearer ' + key;
      if (body) headers['Content-Type'] = 'application/json';
      const response = await fetch(origin + path, {
        headers,
        signal: abort,
        credentials: 'omit',
        redirect: 'error',
        method: body ? 'POST' : 'GET',
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      if (response.status === 401 || response.status === 403) throw new CatalogError('denied');
      if (response.status === 404 && path.startsWith('/rest/v1/rpc/')) {
        const errBody: unknown = await response.json().catch(() => null);
        if (
          errBody &&
          typeof errBody === 'object' &&
          'code' in errBody &&
          (errBody as { code?: unknown }).code === 'PGRST202'
        ) {
          throw new MissingRpcError();
        }
      }
      if (!response.ok) throw new CatalogError('unavailable');
      const rows: unknown = await response.json();
      if (!Array.isArray(rows)) throw new CatalogError('invalid');
      return rows as unknown[];
    },
    8000,
    signal
  );
}

export async function collectPages<T>(
  read: (offset: number, limit: number) => Promise<T[]>,
  size = 100
) {
  const all: T[] = [];
  for (let page = 0; page < 1000; page++) {
    const rows = await read(all.length, size);
    if (rows.length > size) throw new CatalogError('invalid');
    all.push(...rows);
    if (rows.length < size) return all;
  }
  throw new CatalogError('unavailable');
}

export function listFolder(bucket: string, prefix: string, signal?: AbortSignal) {
  return collectPages((offset, limit) =>
    publicRead('/storage/v1/object/list/' + encodeURIComponent(bucket), signal, {
      prefix,
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    })
  );
}
