const MAX_TIMEOUT_MS = 2 ** 31 - 1; // Obergrenze von setTimeout (~24,8 Tage)

const timers = new Map<string, NodeJS.Timeout>();

/**
 * Führt `task` zum Zeitpunkt `timestamp` (ms seit Epoch) aus.
 * Liegt der Zeitpunkt in der Vergangenheit, läuft der Task sofort.
 * Ein erneuter Aufruf mit demselben `key` ersetzt den bestehenden Timer.
 */
export function scheduleAt(key: string, timestamp: number, task: () => Promise<void> | void): void {
  cancelScheduled(key);

  const delay = Math.max(0, timestamp - Date.now());

  const timer = setTimeout(
    () => {
      timers.delete(key);
      if (delay > MAX_TIMEOUT_MS) {
        scheduleAt(key, timestamp, task);
        return;
      }
      Promise.resolve(task()).catch((error) => console.error(`[scheduleAt] "${key}":`, error));
    },
    Math.min(delay, MAX_TIMEOUT_MS),
  );

  timers.set(key, timer);
}

export function cancelScheduled(key: string): void {
  const timer = timers.get(key);
  if (timer) clearTimeout(timer);
  timers.delete(key);
}
