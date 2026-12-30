import { promisify } from 'node:util';
import * as zlib from 'node:zlib';

export type SupportedEncoding = 'zstd' | 'br' | 'gzip' | 'deflate';
export type CompressionMode = 'dynamic' | 'static';

type ZstdFn = (
  buf: Buffer,
  options: { params?: Record<number, number> },
  callback: (err: Error | null, result: Buffer) => void
) => void;

// Node 22.15+ exposes native zstdCompress; keep a runtime check for portability across Node minor versions.
const zlibRuntime = zlib as unknown as {
  zstdCompress?: ZstdFn;
  constants: typeof zlib.constants & { ZSTD_c_compressionLevel?: number };
};

const zstdCompressAsync =
  typeof zlibRuntime.zstdCompress === 'function'
    ? promisify(zlibRuntime.zstdCompress)
    : null;
const brotliCompressAsync = promisify(zlib.brotliCompress);
const gzipAsync = promisify(zlib.gzip);
const deflateAsync = promisify(zlib.deflate);

/**
 * Priority order when client quality weights tie:
 * Zstandard (when runtime supports it) -> Brotli -> Gzip -> Deflate.
 */
export const ENCODING_PRIORITY: readonly SupportedEncoding[] = zstdCompressAsync
  ? ['zstd', 'br', 'gzip', 'deflate']
  : ['br', 'gzip', 'deflate'];

export const MIN_COMPRESS_BYTES = 512;

export function hasZstdSupport(): boolean {
  return zstdCompressAsync !== null;
}

const COMPRESSIBLE_TYPE_RE =
  /^(?:text\/[^\s;]+|application\/(?:json|javascript|ecmascript|xml|xhtml\+xml|manifest\+json|ld\+json|wasm)|image\/svg\+xml|font\/(?:ttf|otf)|application\/vnd\.ms-fontobject)(?:\s*;|$)/i;

export function isCompressibleContentType(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  return COMPRESSIBLE_TYPE_RE.test(contentType.trim());
}

/**
 * Parses an RFC 9110 Accept-Encoding header and picks the highest-priority
 * encoding accepted by the client (respecting q-values, q=0 exclusions, and *).
 */
export function negotiateEncoding(
  acceptEncoding: string | null | undefined,
  available: readonly SupportedEncoding[] = ENCODING_PRIORITY
): SupportedEncoding | null {
  if (!acceptEncoding || available.length === 0) return null;

  const weights = new Map<string, number>();
  let wildcardQ: number | null = null;

  for (const rawPart of acceptEncoding.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;

    const segments = part.split(';');
    const token = segments[0]?.trim().toLowerCase();
    if (!token) continue;

    let q = 1;
    let valid = true;

    for (let i = 1; i < segments.length; i++) {
      const param = segments[i]?.trim();
      if (!param) continue;
      const match = /^q\s*=\s*(.+)$/i.exec(param);
      if (!match) continue;
      const parsed = Number(match[1]);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
        valid = false;
        break;
      }
      q = parsed;
    }

    if (!valid) continue;

    if (token === '*') {
      wildcardQ = wildcardQ === null ? q : Math.max(wildcardQ, q);
    } else if (token === 'x-gzip') {
      const prev = weights.get('gzip');
      weights.set('gzip', prev === undefined ? q : Math.min(prev, q));
    } else {
      const prev = weights.get(token);
      weights.set(token, prev === undefined ? q : Math.min(prev, q));
    }
  }

  let bestEncoding: SupportedEncoding | null = null;
  let bestQ = 0;

  for (const encoding of available) {
    const explicit = weights.get(encoding);
    const q = explicit !== undefined ? explicit : (wildcardQ ?? 0);
    if (q > bestQ) {
      bestQ = q;
      bestEncoding = encoding;
    }
  }

  return bestEncoding;
}

export function mergeVaryHeader(existing: string | null | undefined, value: string): string {
  const tokens = (existing ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const lower = new Set(tokens.map((item) => item.toLowerCase()));
  if (!lower.has(value.toLowerCase())) {
    tokens.push(value);
  }
  return tokens.join(', ');
}

export async function compressBuffer(
  input: Buffer,
  encoding: SupportedEncoding,
  mode: CompressionMode = 'dynamic'
): Promise<Buffer> {
  if (encoding === 'zstd') {
    if (!zstdCompressAsync) {
      throw new Error('zstd compression is not supported by this Node runtime');
    }
    const levelKey = zlibRuntime.constants.ZSTD_c_compressionLevel;
    const params =
      typeof levelKey === 'number' ? { [levelKey]: mode === 'static' ? 19 : 5 } : undefined;
    return zstdCompressAsync(input, params ? { params } : {});
  }

  if (encoding === 'br') {
    return brotliCompressAsync(input, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: mode === 'static' ? 11 : 4,
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: input.byteLength,
      },
    });
  }

  if (encoding === 'gzip') {
    return gzipAsync(input, {
      level: mode === 'static' ? zlib.constants.Z_BEST_COMPRESSION : 6,
    });
  }

  return deflateAsync(input, {
    level: mode === 'static' ? zlib.constants.Z_BEST_COMPRESSION : 6,
  });
}

export async function compressJsonResponse(
  data: unknown,
  options: {
    status?: number;
    headers?: HeadersInit;
    request?: Request;
    minBytes?: number;
  } = {}
): Promise<Response> {
  const status = options.status ?? 200;
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }
  headers.set('Vary', mergeVaryHeader(headers.get('Vary'), 'Accept-Encoding'));

  const rawText = JSON.stringify(data);
  const rawBuffer = Buffer.from(rawText, 'utf8');
  const minBytes = options.minBytes ?? MIN_COMPRESS_BYTES;

  if (rawBuffer.byteLength < minBytes || !options.request) {
    headers.set('Content-Length', String(rawBuffer.byteLength));
    return new Response(rawBuffer, { status, headers });
  }

  const encoding = negotiateEncoding(options.request.headers.get('accept-encoding'));
  if (!encoding) {
    headers.set('Content-Length', String(rawBuffer.byteLength));
    return new Response(rawBuffer, { status, headers });
  }

  try {
    const compressed = await compressBuffer(rawBuffer, encoding, 'dynamic');
    if (compressed.byteLength >= rawBuffer.byteLength) {
      headers.set('Content-Length', String(rawBuffer.byteLength));
      return new Response(rawBuffer, { status, headers });
    }
    headers.set('Content-Encoding', encoding);
    headers.set('Content-Length', String(compressed.byteLength));
    return new Response(new Uint8Array(compressed), { status, headers });
  } catch {
    headers.set('Content-Length', String(rawBuffer.byteLength));
    return new Response(rawBuffer, { status, headers });
  }
}
