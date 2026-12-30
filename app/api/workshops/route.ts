import { publicWorkshops } from '@/lib/catalog/workshops';
import { CatalogError } from '@/lib/catalog/cache';
import { compressJsonResponse } from '@/lib/server/compression';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(req: Request) {
  try {
    return await compressJsonResponse(
      { workshops: await publicWorkshops(req.signal) },
      { headers, request: req }
    );
  } catch (reason) {
    const error = reason instanceof CatalogError ? reason.kind : 'unavailable';
    return await compressJsonResponse(
      { error },
      { status: error === 'denied' ? 403 : 503, headers, request: req }
    );
  }
}

// Snapshot uploads were retired. Only authorized staff may edit the source table.
export async function POST(req: Request) {
  return await compressJsonResponse(
    { error: 'methodNotAllowed' },
    { status: 405, headers: { ...headers, Allow: 'GET, HEAD' }, request: req }
  );
}
