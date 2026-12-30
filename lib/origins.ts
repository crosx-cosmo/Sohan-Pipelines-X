export function safeOrigin(raw?: string) {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      url.hostname.includes('*')
    )
      return null;
    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function allowedOrigins() {
  const origins = [process.env.APP_URL, ...(process.env.TRUSTED_APP_ORIGINS ?? '').split(',')];
  return new Set(origins.map(safeOrigin).filter((url): url is string => !!url));
}
