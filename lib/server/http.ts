import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { isRecord } from '@/lib/booking/contract';
import { allowedOrigins } from '@/lib/origins';
export { allowedOrigins } from '@/lib/origins';
import { withDeadline } from '@/lib/request';
import { compressJsonResponse } from '@/lib/server/compression';

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: number
  ) {
    super(code);
  }
}

export function requireBrowser(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || !allowedOrigins().has(origin)) throw new ApiFailure(403, 'forbidden');
}

export async function readBinary(req: Request, limit: number): Promise<Uint8Array> {
  requireBrowser(req);
  if (Number(req.headers.get('content-length')) > limit) throw new ApiFailure(413, 'tooLarge');
  const reader = req.body?.getReader();
  if (!reader) throw new ApiFailure(400, 'invalid');
  try {
    return await withDeadline(
      async (signal) => {
        const chunks: Uint8Array[] = [];
        let size = 0;
        signal.addEventListener(
          'abort',
          () => {
            void reader.cancel().catch(() => undefined);
          },
          { once: true }
        );
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit) {
            void reader.cancel().catch(() => undefined);
            throw new ApiFailure(413, 'tooLarge');
          }
          chunks.push(value);
        }
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        return bytes;
      },
      limit > 65536 ? 12000 : 5000,
      req.signal
    );
  } catch (error) {
    if (error instanceof ApiFailure) throw error;
    if (error instanceof Error && error.name === 'TimeoutError') throw new ApiFailure(408, 'timeout');
    throw new ApiFailure(400, 'invalid');
  }
}

export async function readBody(req: Request, limit = 16384): Promise<Record<string, unknown>> {
  requireBrowser(req);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new ApiFailure(415, 'jsonRequired');
  const bytes = await readBinary(req, limit);
  try {
    const body: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (isRecord(body)) return body;
  } catch {
    /* Invalid JSON or invalid UTF-8. */
  }
  throw new ApiFailure(400, 'invalid');
}

// Only honor an explicitly configured single-IP header overwritten by the deployment proxy.
// Without that assurance the shared anonymous quota applies across all instances.
export function clientScope(req: Request) {
  const header = process.env.TRUSTED_CLIENT_IP_HEADER?.toLowerCase();
  const ip =
    header && ['x-real-ip', 'cf-connecting-ip', 'x-client-ip'].includes(header)
      ? req.headers.get(header)?.trim()
      : null;
  if (!ip || !isIP(ip)) return 'anonymous';
  return createHash('sha256')
    .update(new Date().toISOString().slice(0, 10) + '|' + ip)
    .digest('hex');
}

export async function apiResponse(
  operation: string,
  run: () => Promise<unknown>,
  success = 200,
  request?: Request
) {
  const id = randomUUID();
  const started = Date.now();
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Request-Id': id,
    'X-Content-Type-Options': 'nosniff',
  });
  let status = success;
  try {
    const value = await run();
    return await compressJsonResponse(value, { status, headers, request });
  } catch (error) {
    const fault = error instanceof ApiFailure ? error : new ApiFailure(503, 'unavailable');
    status = fault.status;
    if (fault.retryAfter) headers.set('Retry-After', String(fault.retryAfter));
    return await compressJsonResponse({ code: fault.code, requestId: id }, { status, headers, request });
  } finally {
    if (process.env.LOG_OPERATIONS === 'true')
      console.info(JSON.stringify({ id, operation, durationMs: Date.now() - started, status }));
  }
}
