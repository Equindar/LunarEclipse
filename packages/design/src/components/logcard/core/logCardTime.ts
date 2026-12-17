import type { LogCardStart, LogTimeMode } from "../LogCard.types";

/**
 * Reine Zeitlogik der LogCard: kein HTML, kein Datastar.
 * Alle Zeiten sind Sekunden seit dem Start des Geschehens.
 * Interne Datei: wird nicht über index.ts exportiert.
 */

export const DEFAULT_STEP_SECONDS = 10;
export const DEFAULT_TIME_MODE: LogTimeMode = "duration";

/** Schrittweite: positive Zahl, sonst der Standard */
export function resolveStep(step?: number): number {
  return step !== undefined && Number.isFinite(step) && step > 0 ? step : DEFAULT_STEP_SECONDS;
}

/** Rundet auf das nächste Vielfache der Schrittweite auf */
export function ceilToStep(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

/**
 * Begrenzt den Startbereich auf [min, max], rastet ihn auf die Schrittweite ein und stellt sicher, dass from <= to gilt.
 * Fehlende Werte werden durch die Grenzen ersetzt.
 */
export function clampRange(
  min: number,
  max: number,
  step: number,
  from?: number,
  to?: number
): { from: number; to: number } {
  const snap = (value: number): number => min + Math.round((value - min) / step) * step;
  const bound = (value: number, lower: number, upper: number): number => Math.min(Math.max(value, lower), upper);

  const lower = bound(snap(from ?? min), min, max);
  const upper = bound(snap(to ?? max), lower, max);
  return { from: lower, to: upper };
}

/**
 * Wandelt ein Delta "mm:ss" in Sekunden um. mm darf größer als 59 sein.
 * Wirft bei ungültigem Format.
 */
export function parseDelta(value: string): number {
  const match = /^(\d+):([0-5]\d)$/.exec(value.trim());
  if (!match) {
    throw new RangeError(`LogCard: Ungültige Zeitangabe "${value}", erwartet wird das Delta im Format "mm:ss".`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Wandelt den Startzeitpunkt in Millisekunden seit Epoch um.
 * Strings brauchen eine Zeitzone (Z oder Offset), sonst würde die lokale Zeit gelten.
 * Gibt undefined zurück, wenn nichts angegeben ist; wirft bei ungültigen Werten.
 */
export function parseStartedAt(value?: LogCardStart): number | undefined {
  if (value === undefined || value === "") return undefined;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError(`LogCard: Ungültiger Startzeitpunkt "${value}".`);
    return value;
  }

  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(value.trim())) {
    throw new RangeError(
      `LogCard: Der Startzeitpunkt "${value}" braucht eine Zeitzone, z. B. "2026-11-24T20:15:00Z" (UTC).`
    );
  }

  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new RangeError(`LogCard: Ungültiger Startzeitpunkt "${value}".`);
  return ms;
}

/** Dauer als "mm:ss" (mm wächst bei Bedarf über 59 hinaus) */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Uhrzeit in UTC als "HH:MM:SS" */
export function formatClock(startMs: number, seconds: number): string {
  return new Date(startMs + seconds * 1000).toISOString().slice(11, 19);
}

/** Text der Bereichsanzeige: "00:20" oder "00:20 bis 04:10" (bzw. als Uhrzeit) */
export function formatRangeLabel(from: number, to: number, mode: LogTimeMode, startMs?: number): string {
  const format = (seconds: number): string =>
    mode === "clock" && startMs !== undefined ? formatClock(startMs, seconds) : formatDuration(seconds);
  return from === to ? format(from) : `${format(from)} bis ${format(to)}`;
}

/** Liegt [start, end] (für eine einzelne Zeile start = end) im gewählten Bereich? */
export function isInRange(from: number, to: number, start: number, end: number): boolean {
  return from <= end && start <= to;
}
