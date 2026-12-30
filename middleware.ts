import { site, indexableRequest } from '@/lib/site-origin';
import { NextRequest, NextResponse } from 'next/server';
import { allowedOrigins, safeOrigin } from '@/lib/origins';
import { MAX_MEDIA_BYTES } from '@/lib/media';
import { DEFAULT_PUBLIC_SUPABASE_URL } from '@/lib/catalog/config';

const allowed = new Set(['GET', 'HEAD', 'OPTIONS', 'POST', 'PATCH', 'DELETE']);
const reads = new Set(['GET', 'HEAD', 'OPTIONS']);

function policy(tls: boolean, includeFrameAncestors: boolean) {
  const storage = safeOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? DEFAULT_PUBLIC_SUPABASE_URL;
  const socket = storage.replace(/^http/, 'ws');
  const analytics = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || process.env.NEXT_PUBLIC_GTM_ID;
  const tag = analytics ? 'https://www.googletagmanager.com' : '';
  const collect = analytics
    ? 'https://www.google-analytics.com https://region1.google-analytics.com'
    : '';
  const preview = Array.from(allowedOrigins()).join(' ');
  const development = process.env.NODE_ENV === 'development';
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' " + (development ? "'unsafe-eval' " : '') + tag,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https://api.qrserver.com " + [storage, tag, collect].join(' '),
    "connect-src 'self' " + [storage, socket, tag, collect].join(' '),
    "frame-src 'self' https://www.google.com",
  ];
  if (includeFrameAncestors) {
    directives.push("frame-ancestors 'self' " + preview);
  }
  if (tls) {
    directives.push('upgrade-insecure-requests');
  }
  return directives.map((d) => d.trim().replace(/\s+/g, ' ')).join('; ');
}

function apply(response: NextResponse, api: boolean, tls: boolean) {
  const h = response.headers;
  const hasExplicitOrigins = allowedOrigins().size > 0;
  const isProd = process.env.NODE_ENV === 'production';
  const enforceFrameAncestors = isProd && hasExplicitOrigins;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'no-referrer');
  h.set('X-DNS-Prefetch-Control', 'off');
  h.set('X-Permitted-Cross-Domain-Policies', 'none');
  h.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()');
  if (tls) h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  h.set('Content-Security-Policy', policy(tls, enforceFrameAncestors));
  if (!enforceFrameAncestors) {
    h.set('Content-Security-Policy-Report-Only', policy(tls, true));
  }
  if (api) {
    h.set('Cache-Control', 'private, no-store');
    h.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

// Authoritative operation quotas are atomic Postgres counters. Never trust arbitrary forwarding headers.
export function middleware(req: NextRequest) {
  const api = req.nextUrl.pathname.startsWith('/api/');
  const tls = req.nextUrl.protocol === 'https:';
  function reject(status: number, code: string) {
    const requestId = crypto.randomUUID();
    return apply(
      NextResponse.json({ code, requestId }, { status, headers: { 'X-Request-Id': requestId } }),
      true,
      tls
    );
  }
  if (!allowed.has(req.method)) return reject(405, 'methodNotAllowed');
  if (api && !reads.has(req.method)) {
    const origin = req.headers.get('origin');
    if (!origin || !allowedOrigins().has(origin)) return reject(403, 'forbidden');
    const media = req.nextUrl.pathname === '/api/assets';
    if (Number(req.headers.get('content-length')) > (media ? MAX_MEDIA_BYTES : 65536))
      return reject(413, 'tooLarge');
    if (
      !media &&
      req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
    )
      return reject(415, 'jsonRequired');
  }
  const response = apply(NextResponse.next(), api, tls);
  if (!indexableRequest(site, req.nextUrl) || req.headers.get('host') !== new URL(site.origin).host) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)',
  ],
};
