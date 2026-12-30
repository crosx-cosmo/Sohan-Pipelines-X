import 'server-only';
import { safeOrigin } from '@/lib/origins';
import { isRecord } from '@/lib/booking/contract';
import { withDeadline } from '@/lib/request';
import { ApiFailure, clientScope } from './http';

export type RpcName =
  | 'receive_booking'
  | 'lookup_booking'
  | 'recover_booking'
  | 'review_page'
  | 'review_action'
  | 'assistant_quota'
  | 'asset_quota';
export type CallRpc = (name: RpcName, params: Record<string, unknown>) => Promise<unknown>;

// Only these server-defined procedures can be called. Never forward caller headers or a caller-supplied URL.
export function database(request: Request): CallRpc {
  return async (name, params) => {
    const { origin, headers } = serverConfig();
    return withDeadline(
      async (signal) => {
        const res = await fetch(new URL('/rest/v1/rpc/' + name, origin), {
          method: 'POST',
          headers,
          cache: 'no-store',
          redirect: 'error',
          signal,
          body: JSON.stringify({ ...params, p_scope: clientScope(request) }),
        });
        const out: unknown = await res.json();
        if (!res.ok) {
          const code = isRecord(out) ? out.code : null;
          if (code === 'PT409') throw new ApiFailure(409, 'conflict');
          if (code === 'PT410') throw new ApiFailure(410, 'serviceUnavailable');
          if (code === 'PT403') throw new ApiFailure(403, 'verificationRequired');
          if (code === 'PT422') throw new ApiFailure(422, 'rejected');
          if (code === 'PT429' || res.status === 429) throw new ApiFailure(429, 'limited', 60);
          throw new ApiFailure(503, 'unavailable');
        }
        if (isRecord(out) && out.denied === true) throw new ApiFailure(403, 'verificationRequired');
        if (isRecord(out) && out.limited === true) throw new ApiFailure(429, 'limited', 60);
        return out;
      },
      8000,
      request.signal
    );
  };
}

export function serverConfig() {
  const origin = safeOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.SUPABASE_SECRET_KEY;
  if (
    !origin ||
    !key ||
    key.startsWith('sb_publishable_') ||
    key === process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    throw new ApiFailure(503, 'unconfigured');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: key };
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key;
  return { origin, headers };
}
