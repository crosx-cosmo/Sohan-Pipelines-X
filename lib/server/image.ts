import sharp from 'sharp';
import { mediaIssue } from '@/lib/media';
import { ApiFailure } from './http';

const formats: Record<string, string> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'heif',
};
export async function decodeImage(input: Uint8Array, contentType: string) {
  if (mediaIssue(contentType, input.byteLength)) throw new ApiFailure(422, 'invalidImage');
  try {
    const image = sharp(input, { failOn: 'warning', limitInputPixels: 20_000_000, unlimited: false });
    const metadata = await image.metadata();
    if (
      metadata.format !== formats[contentType] ||
      !metadata.width ||
      !metadata.height ||
      metadata.width > 8192 ||
      metadata.height > 8192 ||
      (metadata.pages ?? 1) > 1
    )
      throw Error();
    // Always decode and re-encode. Sharp drops original EXIF, GPS and other metadata by default.
    const webp = await image
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .timeout({ seconds: 6 })
      .toBuffer();
    if (mediaIssue('image/webp', webp.byteLength)) throw Error();
    return webp;
  } catch {
    throw new ApiFailure(422, 'invalidImage');
  }
}
