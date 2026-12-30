import { isRecord } from '@/lib/booking/contract';
import { assetPath, MAX_MEDIA_BYTES, MEDIA_TYPES } from '@/lib/media';
import { withDeadline } from '@/lib/request';
import { publicConfig } from '@/lib/catalog/config';
import { database, serverConfig } from '@/lib/server/database';
import { ApiFailure, apiResponse, readBinary, requireBrowser } from '@/lib/server/http';
import { decodeImage } from '@/lib/server/image';

export const runtime = 'nodejs';

async function authorize(req: Request) {
  const bearer = req.headers.get('authorization') ?? '';
  if (!/^Bearer [^\s]{1,8192}$/.test(bearer)) throw new ApiFailure(401, 'authenticationRequired');
  const { origin, key } = publicConfig();
  await withDeadline(
    async (signal) => {
      const response = await fetch(origin + '/auth/v1/user', {
        headers: { apikey: key, Authorization: bearer },
        cache: 'no-store',
        redirect: 'error',
        signal,
      });
      if (response.status === 429) throw new ApiFailure(429, 'limited', 60);
      if (response.status >= 500) throw new ApiFailure(503, 'unavailable');
      if (!response.ok) throw new ApiFailure(401, 'authenticationRequired');
      const identity: unknown = await response.json();
      if (
        !isRecord(identity) ||
        !isRecord(identity.app_metadata) ||
        identity.app_metadata.role !== 'staff'
      )
        throw new ApiFailure(403, 'forbidden');
    },
    5000,
    req.signal
  );
}

export async function POST(req: Request) {
  return apiResponse(
    'media.create',
    async () => {
      requireBrowser(req);
      const type = (req.headers.get('content-type') ?? '').trim().toLowerCase();
      if (!MEDIA_TYPES.includes(type)) throw new ApiFailure(415, 'unsupportedImage');
      let target;
      try {
        target = assetPath(req.headers.get('x-photo-kind'), req.headers.get('x-record-id'));
      } catch {
        throw new ApiFailure(400, 'invalid');
      }
      await authorize(req);
      await database(req)('asset_quota', {});
      const body = await decodeImage(await readBinary(req, MAX_MEDIA_BYTES), type);
      const { origin, headers } = serverConfig();
      const url = origin + '/storage/v1/object/' + encodeURIComponent(target.bucket) + '/' + target.path;
      await withDeadline(
        async (signal) => {
          const result = await fetch(url, {
            method: 'POST',
            signal,
            redirect: 'error',
            cache: 'no-store',
            body: new Uint8Array(body),
            headers: {
              ...headers,
              'Content-Type': 'image/webp',
              'Cache-Control': 'max-age=31536000',
              'x-upsert': 'false',
            },
          });
          if (!result.ok) throw new ApiFailure(503, 'uploadFailed');
          const receipt: unknown = await result.json();
          if (!isRecord(receipt) || receipt.Key !== target.bucket + '/' + target.path)
            throw new ApiFailure(503, 'uploadFailed');
        },
        9000,
        req.signal
      );
      return { path: target.path };
    },
    201,
    req
  );
}
