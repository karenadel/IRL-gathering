// Coalesce focus, polling and user-action refreshes without dropping a mutation.
type RefreshTask = () => unknown | Promise<unknown>;
export function createRefreshCoordinator(interval = 60_000, now: () => number = Date.now) {
  let pending: Promise<void> | undefined;
  let trailing: RefreshTask | undefined;
  let generation = 0;
  let started = -Infinity;
  const request = (load: RefreshTask, force = false): Promise<void> => {
    if (pending) { if (force) trailing = load; return pending; }
    if (!force && now() - started < interval) return Promise.resolve();
    const ticket = generation;
    started = now();
    const work = Promise.resolve().then(async () => { if (ticket === generation) await load(); });
    const result = work.finally(() => {
      if (pending !== result) return;
      pending = undefined;
      const again = ticket === generation ? trailing : undefined;
      trailing = undefined;
      if (again) return request(again, true);
    });
    pending = result;
    return result;
  };
  return {
    request,
    delay: () => Math.max(0, interval - (now() - started)) || interval,
    reset() { generation++; pending = undefined; trailing = undefined; started = -Infinity; },
  };
}
