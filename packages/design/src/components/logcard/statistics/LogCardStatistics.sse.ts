import { createSignals } from "../../../utils/SignalManager";
import { logCardElementsLines } from "../core/logCardSse";
import type { CombatLog } from "./domain/combatLog.types";
import { normalizeSelection, type StatisticsSelection } from "./domain/combatStatistics";
import type { LogCardStatisticsInput } from "./LogCardStatistics.types";
import { StatisticsChart } from "./parts/StatisticsChart";
import { statisticsChartContainerId, statisticsViewId } from "./statisticsIds";

/**
 * Schnittstelle der Statistik für den Server: Auswahl aus der Anfrage lesen und den Chart als SSE-Event ausliefern.
 */

/** Name des Signal-Objekts der Auswahl in der Anfrage, z. B. "my_card_statsview" für die ID "my-card" */
function statisticsSignalKey(id: string): string {
  const reference = createSignals<StatisticsSelection>(statisticsViewId(id), normalizeSelection(undefined)).signal("metric");
  // $<name>.metric -> <name>
  return reference.slice(1, reference.length - ".metric".length);
}

/** Selector des Chart-Containers: Ziel für den Chart (datastar-patch-elements, mode inner) */
export function logCardStatisticsChartSelector(id: string): string {
  return `#${statisticsChartContainerId(id)}`;
}

/**
 * Liest die Auswahl der Card id aus den Signalen einer Datastar-Anfrage.
 * signals ist der Wert des Query-Parameters "datastar" (JSON-Text) oder das bereits geparste Objekt.
 * Die Eingabe kommt vom Client: ungültige Werte fallen auf den Standard zurück.
 */
export function parseStatisticsSelection(signals: unknown, id: string): StatisticsSelection {
  let parsed: unknown = signals;
  if (typeof signals === "string") {
    try {
      parsed = JSON.parse(signals);
    } catch {
      return normalizeSelection(undefined);
    }
  }
  if (typeof parsed !== "object" || parsed === null) return normalizeSelection(undefined);

  return normalizeSelection((parsed as Record<string, unknown>)[statisticsSignalKey(id)]);
}

/** Ein Datastar-SSE-Event: Name und data-Zeilen (ohne "data: "-Präfix) */
export interface StatisticsPatchEvent {
  event: "datastar-patch-elements";
  lines: string[];
}

/**
 * Event, das den Chart der Auswahl in den Container der Card einfügt (mode inner, Datastar morpht über die IDs).
 * Bei einem laufenden Kampf nach jeder Änderung erneut senden, am besten gebündelt (höchstens etwa einmal pro Sekunde).
 */
export function statisticsChartPatch(
  id: string,
  input: LogCardStatisticsInput & { selection: StatisticsSelection }
): StatisticsPatchEvent {
  const html = StatisticsChart({
    id,
    log: input.log,
    selection: input.selection,
    upTo: input.upTo,
    basis: input.basis,
    step: input.step,
  });
  return {
    event: "datastar-patch-elements",
    lines: ["mode inner", `selector ${logCardStatisticsChartSelector(id)}`, ...logCardElementsLines(html)],
  };
}

/** Stand eines Kampfes zu einem Zeitpunkt */
export interface StatisticsSnapshot {
  /**
   * Der Kampf mit allen bisherigen Ereignissen. Bei einem laufenden Kampf muss durationSeconds mitwachsen:
   * es bestimmt, wie weit die Zeitachse des Charts reicht (auch wenn zuletzt kein Ereignis dazukam).
   */
  log: CombatLog;
  /** Läuft der Kampf noch? Mit false endet der Stream nach dem letzten Patch */
  live: boolean;
}

export interface StatisticsChartStreamOptions {
  /** ID der LogCard (Root) */
  id: string;
  /** Auswahl, wie sie parseStatisticsSelection liefert */
  selection: StatisticsSelection;
  /** Lädt den aktuellen Stand; wird bei jedem Durchlauf erneut aufgerufen */
  load: () => StatisticsSnapshot | Promise<StatisticsSnapshot>;
  /** Abstand zwischen zwei Durchläufen in Millisekunden (Standard: 1000). Das bündelt viele Ereignisse zu einem Patch */
  intervalMs?: number;
  /** Beendet den Stream, z. B. wenn der Client die Verbindung schließt (Request-Signal des Servers) */
  signal?: AbortSignal;
  /** Rohwert oder angewendeter Wert (Standard: "effective") */
  basis?: LogCardStatisticsInput["basis"];
  /** Abstand der Zeitpunkte im Chart in Sekunden (Standard: 10) */
  step?: number;
}

const DEFAULT_STREAM_INTERVAL_MS = 1000;

/** Wartet ms Millisekunden oder bis das Signal abbricht, je nachdem was zuerst eintritt */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

/**
 * Chart-Patches für einen laufenden Kampf: sendet sofort den aktuellen Chart und danach in festem Abstand einen neuen,
 * aber nur, wenn er sich geändert hat. Endet nach dem Patch zum Stand mit live false (der letzte Stand ist also
 * enthalten) oder sobald das Signal abbricht. Ein beendeter Kampf liefert genau einen Patch.
 *
 * Für Hono:
 *   return streamSSE(c, async (stream) => {
 *     for await (const patch of statisticsChartStream({ id, selection, signal: c.req.raw.signal, load })) {
 *       await stream.writeSSE({ event: patch.event, data: patch.lines.join("\n") });
 *     }
 *   });
 */
export async function* statisticsChartStream(
  options: StatisticsChartStreamOptions
): AsyncGenerator<StatisticsPatchEvent, void, undefined> {
  const intervalMs = options.intervalMs !== undefined && options.intervalMs > 0 ? options.intervalMs : DEFAULT_STREAM_INTERVAL_MS;
  let previous: string | undefined;

  while (!options.signal?.aborted) {
    const snapshot = await options.load();
    if (options.signal?.aborted) return;

    const patch = statisticsChartPatch(options.id, {
      log: snapshot.log,
      selection: options.selection,
      basis: options.basis,
      step: options.step,
    });
    const signature = patch.lines.join("\n");
    if (signature !== previous) {
      previous = signature;
      yield patch;
    }

    if (!snapshot.live) return;
    await wait(intervalMs, options.signal);
  }
}
