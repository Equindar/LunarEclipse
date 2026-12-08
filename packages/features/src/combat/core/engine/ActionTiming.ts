export const ACTION_ROUND_MS = 2000;
const TEMPO_K = 4; // Balancing-Regler

/** Ganzzahlig, in (windowStart, windowStart + 2000]; gleiches Tempo = gleicher Zeitpunkt */
export function scheduledAt(windowStartMs: number, totalTempo: number): number {
  const offset = Math.round((ACTION_ROUND_MS * TEMPO_K) / (TEMPO_K + Math.max(0, totalTempo)));
  return windowStartMs + offset;
}
