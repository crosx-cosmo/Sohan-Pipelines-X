import { publicAsset, publicConfig } from './catalog/config';

export const SPARE_PARTS_BUCKET_NAME = 'spare-part-images';
export const SPARE_PARTS_FOLDER_PREFIX = 'parts/';

export interface SparePartImageSource {
  image_path?: string | null;
  image_url?: string | null;
}

export function normalizeSparePartStoragePath(rawPath: string) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return null;
  let path = rawPath.trim();
  try {
    if (/^https?:/i.test(path)) {
      const url = new URL(path);
      if (url.origin !== publicConfig().origin) return null;
      path = url.pathname;
    }
    path = decodeURIComponent(path.split('?')[0])
      .replace(/^\/+/, '')
      .replace(
        /^storage\/v1\/object\/public\/(?:spare-part-images|Spare Parts)\//i,
        ''
      )
      .replace(/^(?:spare-part-images|Spare Parts)\//i, '');
    if (!path.includes('/')) path = SPARE_PARTS_FOLDER_PREFIX + path;
    return /^parts\/[\p{L}\p{N}_ -][\p{L}\p{M}\p{N}_.() -]{0,180}\.(?:jpe?g|webp|png|avif)$/iu.test(
      path
    ) && path.startsWith(SPARE_PARTS_FOLDER_PREFIX)
      ? path
      : null;
  } catch {
    return null;
  }
}

export function getSparePartImageUrl(
  source?: SparePartImageSource | string | null
) {
  const raw =
    typeof source === 'string'
      ? source
      : source?.image_path || source?.image_url;
  const path = raw ? normalizeSparePartStoragePath(raw) : null;
  return path ? publicAsset(path, null, SPARE_PARTS_BUCKET_NAME) : null;
}

export async function uploadSparePartImageToBucket(file: File, id: string) {
  const { uploadPhoto } = await import('./upload');
  return uploadPhoto(file, 'part', id);
}
