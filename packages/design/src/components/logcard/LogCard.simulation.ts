import { logCardSectionId } from "./core/logCardIds";
import {
  logCardContentSelector,
  logCardElementsLines,
  logCardEntriesSelector,
  logCardResultSelector,
  logCardSignalsPatch,
  logCardStatisticsSelector,
} from "./core/logCardSse";
import { combatResultHtml, combatSections } from "./LogCard.fixtures";
import type { LogCardSectionInput } from "./LogCard.types";
import { LogCardEntry } from "./parts/LogCardEntry";
import { LogCardSection } from "./parts/LogCardSection";
import type { CombatLog } from "./statistics/domain/combatLog.types";
import { LogCardStatistics } from "./statistics/LogCardStatistics";
import {
  combat1v1Log,
  combat5v5Log,
  resultHtmlFromRewards,
  sectionsFromCombatLog,
} from "./statistics/statistics.fixtures";

/**
 * Simulation eines Live-Kampfes als Folge von Datastar-SSE-Events, ohne Browser- oder Storybook-Abhängigkeit.
 * Genutzt vom Mock im Storybook (LogCard.mock.ts) und für einen Dev-Server (siehe simulationEvents).
 * Interne Datei: wird nicht über index.ts exportiert.
 */

/** Beispielkämpfe der Simulation */
export type MockDataset = "1v1" | "5v5";

export interface SimulationDataset {
  /** Der Kampf mit allen Ereignissen (Quelle der Statistiken) */
  log: CombatLog;
  /** Die Log-Zeilen des Berichts, nach Sections gegliedert */
  sections: LogCardSectionInput[];
  /** Inhalt des Tabs "Ergebnis" am Ende des Kampfes */
  resultHtml: string;
}

export const SIMULATION_DATASETS: Record<MockDataset, SimulationDataset> = {
  "1v1": { log: combat1v1Log, sections: combatSections, resultHtml: combatResultHtml },
  "5v5": { log: combat5v5Log, sections: sectionsFromCombatLog(combat5v5Log), resultHtml: resultHtmlFromRewards(combat5v5Log) },
};

/** Zeitraffer: 1 Sekunde echte Zeit entspricht so vielen Sekunden Kampfzeit */
export const LIVE_SPEED = 6;
/** Mindestabstand zwischen zwei Zeilen in Millisekunden (mehrere Zeilen in derselben Sekunde kommen leicht versetzt) */
const LIVE_MIN_GAP_MS = 40;
/** Pause zwischen der letzten Zeile und dem Kampfende in Millisekunden */
const LIVE_END_GAP_MS = 500;

export const MOCK_STATISTICS_PREFIX = "/mock/log-card-stats/";

/** Zeitbezug eines laufenden Kampfes: damit der Statistik-Mock weiß, wie weit der Kampf gerade ist */
export interface MockLive {
  /** Echtzeit (Epoch in Millisekunden), zu der die Card gerendert wurde */
  startedAtMs: number;
  /** Kampfzeit in Sekunden, bei der die Card gerendert wurde */
  baseSeconds: number;
  speed: number;
}

/**
 * URL des gemockten Statistik-Endpunkts für die Card cardId (der Mock braucht die ID für das Ziel des Patches).
 * Mit live liefert der Mock einen Stream, der dem Kampf folgt, sonst den Chart des ganzen Kampfes.
 */
export function mockStatisticsUrl(cardId: string, dataset: MockDataset, live?: MockLive): string {
  const params = new URLSearchParams({ dataset });
  if (live) {
    params.set("live", "1");
    params.set("t0", String(live.startedAtMs));
    params.set("base", String(live.baseSeconds));
    params.set("speed", String(live.speed));
  }
  return `${MOCK_STATISTICS_PREFIX}${encodeURIComponent(cardId)}?${params.toString()}`;
}

export interface SimulatedEntry {
  sectionIndex: number;
  /** Erste Zeile ihrer Section: dann kommt die ganze Section neu in die Card */
  first: boolean;
  section: LogCardSectionInput;
  entry: NonNullable<LogCardSectionInput["entries"]>[number];
  seconds: number;
}

const cache = new Map<MockDataset, SimulatedEntry[]>();

/** Alle Zeilen eines Beispielkampfes in zeitlicher Reihenfolge */
export function simulationFor(dataset: MockDataset): SimulatedEntry[] {
  const cached = cache.get(dataset);
  if (cached) return cached;

  const entries = SIMULATION_DATASETS[dataset].sections.flatMap((section, sectionIndex) =>
    (section.entries ?? []).map((entry, index) => ({
      sectionIndex,
      first: index === 0,
      section,
      entry,
      seconds: Number(entry.time.slice(0, 2)) * 60 + Number(entry.time.slice(3, 5)),
    }))
  );
  cache.set(dataset, entries);
  return entries;
}

/** Ein Datastar-SSE-Event: Name und data-Zeilen (ohne "data: "-Präfix) */
export interface SimulationEvent {
  /** Wartezeit in Millisekunden seit dem Start des Streams (aufsteigend) */
  delayMs: number;
  event: "datastar-patch-elements" | "datastar-patch-signals";
  lines: string[];
}

/** Ein SSE-Frame als Text, so wie er über die Leitung geht */
export function formatSseFrame(event: Pick<SimulationEvent, "event" | "lines">): string {
  return `event: ${event.event}\n${event.lines.map((line) => `data: ${line}`).join("\n")}\n\n`;
}

const patchElements = (selector: string, elements: string, mode: "append" | "inner"): Pick<SimulationEvent, "event" | "lines"> => ({
  event: "datastar-patch-elements",
  lines: [`mode ${mode}`, `selector ${selector}`, ...logCardElementsLines(elements)],
});

/** Ein neuer Eintrag: die erste Zeile einer Section bringt die Section mit, alle weiteren hängen sich an */
function entryEvent(cardId: string, startedAt: number, item: SimulatedEntry): Pick<SimulationEvent, "event" | "lines"> {
  if (item.first) {
    const section = LogCardSection({
      ...item.section,
      id: cardId,
      sectionId: logCardSectionId(cardId, item.sectionIndex),
      startedAt,
      entries: [item.entry],
      announce: true,
    });
    return patchElements(logCardContentSelector(cardId), section, "append");
  }
  const entry = LogCardEntry({ ...item.entry, cardId, startedAt, announce: true });
  return patchElements(logCardEntriesSelector(cardId, item.sectionIndex), entry, "append");
}

interface SimulationOptions {
  /** ID der LogCard, an die sich die Events richten */
  cardId: string;
  /** Startzeitpunkt der Card (Epoch in Millisekunden), derselbe Wert wie bei der Card selbst */
  startedAt: number;
  /** Beispielkampf (Standard: "1v1") */
  dataset?: MockDataset;
  /** Anzahl der Zeilen, die die Card schon im HTML hat (Standard: 0) */
  skip?: number;
  /** Zeitraffer (Standard: LIVE_SPEED) */
  speed?: number;
  /**
   * Am Ende das Statistik-Panel einfügen (Standard: true). Mit false ändert die Simulation den Tab "Statistiken"
   * nicht: die Card hat das Panel schon und holt sich laufend neue Charts (siehe statisticsChartStream).
   */
  statisticsPanel?: boolean;
}

/**
 * Alle Events des Live-Kampfes mit ihrer Wartezeit: die Zeilen ab skip, danach (optional) das Statistik-Panel,
 * das Ergebnis und das Ende des Kampfes ({ live: false }). Die Wartezeiten folgen der Kampfzeit der Zeilen,
 * damit sie mit dem Chart-Stream des Statistik-Mocks im Gleichklang bleiben.
 *
 * Für einen Hono-Dev-Server: Events der Reihe nach senden, vor jedem delayMs seit dem Start abwarten, z. B.
 *   for (const event of simulationEvents(options)) {
 *     await stream.sleep(event.delayMs - sent); sent = event.delayMs;
 *     await stream.writeSSE({ event: event.event, data: event.lines.join("\n") });
 *   }
 */
export function simulationEvents(options: SimulationOptions): SimulationEvent[] {
  const dataset = options.dataset ?? "1v1";
  const entries = simulationFor(dataset);
  const skip = options.skip ?? 0;
  const speed = options.speed ?? LIVE_SPEED;
  const events: SimulationEvent[] = [];

  const baseSeconds = skip > 0 ? (entries[skip - 1]?.seconds ?? 0) : 0;
  let elapsed = 0;
  for (const item of entries.slice(skip)) {
    elapsed = Math.max(((item.seconds - baseSeconds) / speed) * 1000, elapsed + LIVE_MIN_GAP_MS);
    events.push({ delayMs: elapsed, ...entryEvent(options.cardId, options.startedAt, item) });
  }

  elapsed += LIVE_END_GAP_MS;
  if (options.statisticsPanel ?? true) {
    const statistics = LogCardStatistics({
      id: options.cardId,
      log: SIMULATION_DATASETS[dataset].log,
      url: mockStatisticsUrl(options.cardId, dataset),
    });
    events.push({ delayMs: elapsed, ...patchElements(logCardStatisticsSelector(options.cardId), statistics, "inner") });
  }
  events.push({
    delayMs: elapsed,
    ...patchElements(logCardResultSelector(options.cardId), SIMULATION_DATASETS[dataset].resultHtml, "inner"),
  });
  events.push({
    delayMs: elapsed,
    event: "datastar-patch-signals",
    lines: [`signals ${logCardSignalsPatch(options.cardId, { live: false })}`],
  });
  return events;
}
