import { mediaIssue, type PhotoKind } from './media';
import { isRecord } from './booking/contract';
import { withDeadline } from './request';

export async function uploadPhoto(file: File, kind: PhotoKind, owner: string) {
  const issue = mediaIssue(file.type, file.size);
  if (issue) return { error: issue, imagePath: null };
  try {
    const { getSupabase } = await import('./supabase');
    const { data } = await getSupabase().auth.getSession();
    if (!data.session) throw Error();
    const token = data.session.access_token;
    const path = await withDeadline(async (signal) => {
      const res = await fetch('/api/assets', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        signal,
        body: file,
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': file.type,
          'X-Photo-Kind': kind,
          'X-Record-Id': owner,
        },
      });
      const body: unknown = await res.json();
      if (!res.ok || !isRecord(body) || typeof body.path !== 'string') throw Error();
      return body.path;
    }, 25_000);
    return { imagePath: path, error: null };
  } catch {
    return { imagePath: null, error: 'Image was not saved. Check staff access and photo format.' };
  }
}
