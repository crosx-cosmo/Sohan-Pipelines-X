// A deadline covers reading the response body too. Abort cancels native fetch, while
// Promise.race also handles custom adapters which do not observe AbortSignal.
export async function withDeadline<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
  parent?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(parent?.reason);
  if (parent?.aborted) throw parent.reason;
  parent?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    ms
  );
  try {
    const stopped = new Promise<never>((_, reject) =>
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })
    );
    return await Promise.race([run(controller.signal), stopped]);
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener('abort', cancel);
  }
}

export async function requestJson(
  path: string,
  body: unknown,
  method = 'POST',
  parent?: AbortSignal,
  ms = 10000
) {
  return withDeadline(
    async (signal) => {
      const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
        credentials: 'same-origin',
        signal,
        redirect: 'error',
      });
      const result: unknown = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, result };
    },
    ms,
    parent
  );
}
