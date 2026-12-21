// Keep one read in flight. An event during a read schedules one more snapshot.
export function createQueueSync({ read, publish, failed, busy }) {
  let active = true;
  let running = false;
  let pending = false;
  let controller;
  let known = null;
  const announced = new Set();

  async function refresh() {
    if (!active) return;
    if (running) {
      pending = true;
      return;
    }
    running = true;
    busy(true);
    do {
      pending = false;
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const rows = await read(controller.signal);
        if (!active) return;
        const arrivals = rows.filter(row => row.status === 'WAITING' &&
          (known ? !known.has(row.id) : announced.has(row.id)));
        known = new Set(rows.map(row => row.id));
        for (const id of known) announced.delete(id);
        publish(rows, arrivals);
      } catch (error) {
        if (active) failed(error);
      } finally {
        clearTimeout(timeout);
      }
    } while (active && pending);
    running = false;
    if (active) busy(false);
  }

  return {
    refresh,
    notify(event) {
      if (event?.action === 'CHECKED_IN' && event.id) announced.add(event.id);
      return refresh();
    },
    stop() {
      active = false;
      controller?.abort();
    }
  };
}
