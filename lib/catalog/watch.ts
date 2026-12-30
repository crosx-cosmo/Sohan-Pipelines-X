type Watched = 'spare_parts' | 'workshop_addresses' | 'services' | 'service_areas';
type Listener = (force: boolean) => void;
type Watch = { listeners: Set<Listener>; notify: (force: boolean) => void; stop: () => void };
const watches = new Map<Watched, Watch>();

function connect(table: Watched): Watch {
  const listeners = new Set<Listener>();
  let release: (() => void) | undefined;
  let stopped = false;
  let invalidated = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function notify(force: boolean) {
    invalidated ||= force;
    if (stopped || document.visibilityState === 'hidden' || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (document.visibilityState === 'hidden') return;
      const refresh = invalidated;
      invalidated = false;
      listeners.forEach((fn) => fn(refresh));
    }, 160);
  }
  const visible = () => notify(false);
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('focus', visible);
  import('@/lib/supabase')
    .then(({ getSupabase }) => {
      if (stopped) return;
      const client = getSupabase();
      const channel = client
        .channel('catalog-' + table)
        .on(
          'postgres_changes',
          { schema: 'public', event: '*', table: 'catalog_versions', filter: 'resource=eq.' + table },
          () => notify(true)
        )
        .subscribe();
      release = () => {
        void client.removeChannel(channel);
      };
    })
    .catch(() => {
      /* Availability also refreshes on returning to a stale tab. */
    });
  return {
    listeners,
    notify,
    stop() {
      stopped = true;
      clearTimeout(timer);
      release?.();
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', visible);
    },
  };
}
export function observeTable(table: Watched, callback: Listener) {
  const watch = watches.get(table) ?? connect(table);
  watches.set(table, watch);
  watch.listeners.add(callback);
  return () => {
    watch.listeners.delete(callback);
    if (!watch.listeners.size && watches.get(table) === watch) {
      watches.delete(table);
      watch.stop();
    }
  };
}
export function notifyTable(table: Watched) {
  watches.get(table)?.notify(true);
}
