import { LogCard } from "./LogCard";
import {
  LIVE_SPEED,
  MOCK_STATISTICS_PREFIX,
  SIMULATION_DATASETS,
  formatSseFrame,
  mockStatisticsUrl,
  simulationEvents,
  simulationFor,
  type MockDataset,
  type MockLive,
} from "./LogCard.simulation";
import type { LogCardArgs } from "./LogCard.types";
import {
  parseStatisticsSelection,
  statisticsChartPatch,
  statisticsChartStream,
} from "./statistics/LogCardStatistics.sse";
import { combatLogUpTo } from "./statistics/statistics.fixtures";

/**
 * Storybook-Mock der SSE-Endpunkte: ersetzt window.fetch für Anfragen an /mock/log-card/ (Log-Zeilen) und
 * /mock/log-card-stats/ (Statistik-Chart) und liefert echte text/event-stream-Antworten mit der Simulation.
 * Die Anfragen verlassen den Browser nie, es gibt also keinen Server (und deshalb auch keine Route): gilt nur im
 * Storybook-Fenster, in dem eine der render-Funktionen dieser Datei aufgerufen wurde.
 * Interne Datei: wird nicht über index.ts exportiert.
 */

const MOCK_PREFIX = "/mock/log-card/";

const datasetOf = (url: URL): MockDataset => (url.searchParams.get("dataset") === "5v5" ? "5v5" : "1v1");

/** Streamt die Simulation ab Position skip im Zeitraffer und schließt den Stream am Ende */
function createMockStream(url: URL, signal?: AbortSignal | null): Response {
  const cardId = decodeURIComponent(url.pathname.slice(MOCK_PREFIX.length));
  const events = simulationEvents({
    cardId,
    startedAt: Number(url.searchParams.get("start")),
    dataset: datasetOf(url),
    skip: Number(url.searchParams.get("skip") ?? 0),
    speed: Number(url.searchParams.get("speed") ?? LIVE_SPEED),
    statisticsPanel: url.searchParams.get("stats") !== "0",
  });

  const encoder = new TextEncoder();
  const timers: number[] = [];
  const stop = (): void => timers.forEach((timer) => window.clearTimeout(timer));

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const close = (): void => {
        try {
          controller.close();
        } catch {
          // schon geschlossen
        }
      };

      events.forEach((event, index) => {
        timers.push(
          window.setTimeout(() => {
            try {
              controller.enqueue(encoder.encode(formatSseFrame(event)));
            } catch {
              // Stream ist schon geschlossen (Story gewechselt)
            }
            if (index === events.length - 1) close();
          }, event.delayMs)
        );
      });

      signal?.addEventListener("abort", () => {
        stop();
        close();
      });
    },
    cancel: stop,
  });

  return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });
}

/**
 * Antwort des gemockten Statistik-Endpunkts: liest die Auswahl wie ein Server aus dem Query-Parameter "datastar".
 * Ohne live liefert er den Chart des ganzen Kampfes als einzelnes Event. Mit live folgt er dem laufenden Kampf
 * und schickt mit statisticsChartStream jede Sekunde einen neuen Chart, bis der Kampf zu Ende ist oder der Client
 * die Verbindung abbricht.
 */
function createStatisticsResponse(url: URL, signal?: AbortSignal | null): Response {
  const cardId = decodeURIComponent(url.pathname.slice(MOCK_STATISTICS_PREFIX.length));
  const full = SIMULATION_DATASETS[datasetOf(url)].log;
  const selection = parseStatisticsSelection(url.searchParams.get("datastar"), cardId);
  const headers = { "Content-Type": "text/event-stream" };

  if (url.searchParams.get("live") !== "1") {
    return new Response(formatSseFrame(statisticsChartPatch(cardId, { log: full, selection })), { headers });
  }

  const startedAtMs = Number(url.searchParams.get("t0"));
  const baseSeconds = Number(url.searchParams.get("base"));
  const speed = Number(url.searchParams.get("speed") ?? LIVE_SPEED);
  const load = () => {
    const seconds = baseSeconds + ((Date.now() - startedAtMs) / 1000) * speed;
    return { log: combatLogUpTo(full, seconds), live: seconds < full.durationSeconds };
  };

  const abort = new AbortController();
  signal?.addEventListener("abort", () => abort.abort(), { once: true });
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      void (async () => {
        try {
          for await (const patch of statisticsChartStream({ id: cardId, selection, load, signal: abort.signal })) {
            controller.enqueue(encoder.encode(formatSseFrame(patch)));
          }
        } catch {
          // Stream ist schon geschlossen
        }
        try {
          controller.close();
        } catch {
          // schon geschlossen
        }
      })();
    },
    cancel: () => abort.abort(),
  });

  return new Response(stream, { headers });
}

let mockInstalled = false;

/** Leitet fetch-Aufrufe an die Mock-Endpunkte auf die Simulation um, alles andere läuft normal weiter */
function installMockSse(): void {
  if (mockInstalled || typeof window === "undefined") return;
  mockInstalled = true;

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href, window.location.href);
    if (url.pathname.startsWith(MOCK_PREFIX)) return Promise.resolve(createMockStream(url, init?.signal));
    if (url.pathname.startsWith(MOCK_STATISTICS_PREFIX)) return Promise.resolve(createStatisticsResponse(url, init?.signal));
    return realFetch(input, init);
  };
}

/**
 * Hängt der Card mit Statistiken den gemockten Endpunkt an, damit die Bedienelemente im Storybook funktionieren.
 * Der Mock liefert den Chart für den Beispielkampf, der zu den Daten passt (2 Teilnehmer: 1 gegen 1, sonst 5 gegen 5).
 */
export function withMockStatistics(args: LogCardArgs): LogCardArgs {
  if (!args.statistics) return args;
  installMockSse();

  const id = args.id ?? "log-card";
  const dataset: MockDataset = args.statistics.log.participants.length > 2 ? "5v5" : "1v1";
  return { ...args, id, statistics: { ...args.statistics, url: mockStatisticsUrl(id, dataset) } };
}

/**
 * Render-Funktion für eine Live-Card mit dem Beispielkampf dataset: bereits vorhandene Sections kommen im HTML,
 * der Rest über den simulierten Stream. Hat die Card Statistiken, hält der Statistik-Mock den Chart-Stream offen und
 * liefert den Stand zur aktuellen Kampfzeit (die Ereignisse in args.statistics.log ersetzt der Mock durch diesen Stand).
 */
function createLiveRenderer(dataset: MockDataset): (args: LogCardArgs) => string {
  return (args) => {
    installMockSse();

    const entries = simulationFor(dataset);
    const skip = (args.sections ?? []).reduce((sum, section) => sum + (section.entries?.length ?? 0), 0);
    const lastSeconds = skip > 0 ? (entries[skip - 1]?.seconds ?? 0) : 0;
    // Der Kampf hat vor lastSeconds Sekunden begonnen, damit die Uhrzeit-Darstellung zur aktuellen Zeit passt
    const startedAt = Date.now() - lastSeconds * 1000;
    const id = args.id ?? "log-card-live";

    const live: MockLive = { startedAtMs: Date.now(), baseSeconds: lastSeconds, speed: LIVE_SPEED };
    const params = new URLSearchParams({
      skip: String(skip),
      start: String(startedAt),
      speed: String(LIVE_SPEED),
      dataset,
      stats: args.statistics ? "0" : "1",
    });
    const url = `${MOCK_PREFIX}${encodeURIComponent(id)}?${params.toString()}`;

    const statistics = args.statistics
      ? {
          ...args.statistics,
          log: combatLogUpTo(SIMULATION_DATASETS[dataset].log, lastSeconds),
          url: mockStatisticsUrl(id, dataset, live),
        }
      : undefined;

    return `<div class="max-w-xl">${LogCard({ ...args, id, startedAt, sseUrl: url, statistics })}</div>`;
  };
}

/** Live-Kampf Ronan gegen den Werwolf */
export const renderLiveLogCard = createLiveRenderer("1v1");

/** Live-Kampf 5 gegen 5 */
export const renderLiveGroupLogCard = createLiveRenderer("5v5");
