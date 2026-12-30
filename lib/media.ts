export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export type PhotoKind = 'workshop' | 'part';

export function mediaIssue(type: string, size: number) {
  if (!MEDIA_TYPES.includes(type)) return 'Choose a JPEG, PNG, WebP or AVIF photo.';
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_MEDIA_BYTES)
    return 'Choose a non-empty image up to 5 MB.';
  return null;
}
export function assetPath(kind: unknown, id: unknown) {
  if (
    (kind !== 'part' && kind !== 'workshop') ||
    typeof id !== 'string' ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)
  )
    throw new Error('Invalid asset owner');
  const folder = kind === 'part' ? 'parts' : 'workshop';
  const bucket = kind === 'part' ? 'spare-part-images' : 'Plumbing Assets';
  return { bucket, path: folder + '/' + id + '-' + crypto.randomUUID() + '.webp' };
}
