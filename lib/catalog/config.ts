import { CatalogError } from './cache';

export const DEFAULT_PUBLIC_SUPABASE_URL = 'https://jlfqodfdqkbunqfgffut.supabase.co';
const DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_YFmgzG2dgPYxm-zCpQRUig_MSYh6T5O';

export function publicConfig() {
  const origin = (
    process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_PUBLIC_SUPABASE_URL
  ).trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ).trim();

  if (!origin || !key || key.startsWith('sb_secret_')) {
    throw new CatalogError('configuration');
  }

  try {
    const url = new URL(origin);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    ) {
      throw new Error();
    }
    return { origin: url.origin, key };
  } catch {
    throw new CatalogError('configuration');
  }
}

export function publicAsset(
  path: string,
  version?: string | null,
  bucket = 'Plumbing Assets'
) {
  if (
    !path ||
    path
      .split('/')
      .some((piece) => !piece || piece === '.' || piece === '..' || piece.includes('\\'))
  ) {
    return null;
  }

  try {
    const { origin } = publicConfig();
    const object = [bucket, ...path.split('/')]
      .map(encodeURIComponent)
      .join('/');
    return (
      origin +
      '/storage/v1/object/public/' +
      object +
      (version ? '?v=' + encodeURIComponent(version) : '')
    );
  } catch {
    return null;
  }
}
