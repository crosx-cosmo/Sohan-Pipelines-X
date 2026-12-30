export type CatalogImage = { path: string; url: string };
const uuid = /^([a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})(?:[-_]|$)/i;
export const imageKey = (s: string) => s.normalize('NFC').trim().toLowerCase();

// Legacy stems may contain delimiters. Only the longest complete, known ID can own a suffix.
// Storage names are bounded to 240 code units. Never consider individual UUID segments as IDs.
function owner(stem: string, known: Set<string>) {
  if (known.has(stem)) return stem;
  const key = uuid.exec(stem);
  if (key) return known.has(key[1]) ? key[1] : null;
  for (let i = stem.length - 1; i > 0; i--) {
    if (stem[i] !== '-' && stem[i] !== '_') continue;
    const prefix = stem.slice(0, i);
    if (known.has(prefix)) return prefix;
  }
  return null;
}

export function matchImages(files: Iterable<CatalogImage>, ids: Iterable<string>) {
  const known = new Set<string>();
  for (const id of ids) if (id.trim()) known.add(imageKey(id));
  const exact = new Map<string, string>();
  const suffix = new Map<string, string>();
  const priorities = new Map<string, string>();
  for (const file of files) {
    const name = file.path.slice(file.path.lastIndexOf('/') + 1);
    if (name.length > 240 || name.startsWith('.') || !/\.(jpe?g|webp|avif|png)$/i.test(name)) continue;
    const stem = imageKey(name.slice(0, name.lastIndexOf('.')));
    const id = owner(stem, known);
    if (!id) continue;
    const full = stem === id;
    const target = full ? exact : suffix;
    const rankKey = (full ? '=' : '+') + id;
    const rank =
      (file.path.indexOf('/') === file.path.lastIndexOf('/') ? '0' : '1') +
      imageKey(file.path) +
      '\0' +
      file.path +
      '\0' +
      file.url;
    const prev = priorities.get(rankKey);
    if (prev === undefined || rank < prev) {
      priorities.set(rankKey, rank);
      target.set(id, file.url);
    }
  }
  for (const [key, url] of exact) suffix.set(key, url);
  return suffix;
}
