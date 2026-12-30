import { safeOrigin } from './origins';
import { pageContent, type PageRoute } from './pages';

type Settings = { appUrl?: string; legacyUrl?: string; production?: boolean; indexing?: boolean };
export type Site = { origin: string; index: boolean };

// APP_URL is owned by the operator. Never derive canonical or QR links from a request Host header.
export function resolveSite({ appUrl, legacyUrl, production, indexing }: Settings): Site {
  const primary = safeOrigin(appUrl);
  const legacy = safeOrigin(legacyUrl);
  const fallback = appUrl?.trim() ? null : legacy;
  const origin = primary ?? fallback ?? 'http://localhost:3000';
  const host = new URL(origin).hostname;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host) || host.endsWith('.localhost');
  return {
    origin,
    index: Boolean(
      production &&
      indexing &&
      primary &&
      !local &&
      origin.startsWith('https:') &&
      (!legacyUrl?.trim() || legacy === primary)
    ),
  };
}

export const site = resolveSite({
  appUrl: process.env.APP_URL,
  legacyUrl: process.env.NEXT_PUBLIC_SITE_URL,
  production: process.env.NODE_ENV === 'production',
  indexing: process.env.ALLOW_INDEXING === 'true',
});
export const siteOrigin = site.origin;
export const publicRoutes = [
  '/',
  ...(Object.keys(pageContent) as PageRoute[]).filter((path) => path !== '/find-booking'),
] as const;
const indexable = new Set<string>(publicRoutes);

export function indexableRequest(settings: Site, url: Pick<URL, 'origin' | 'pathname' | 'search'>) {
  return settings.index && url.origin === settings.origin && indexable.has(url.pathname) && !url.search;
}
