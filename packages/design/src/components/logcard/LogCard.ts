import { cn } from "../../utils/cn";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { logCardSectionId } from "./core/logCardIds";
import { createLogCardId, logCardAttributes, logCardSignals } from "./core/logCardSignals";
import { DEFAULT_TAB } from "./core/logCardTabs";
import { ceilToStep, clampRange, DEFAULT_TIME_MODE, parseDelta, parseStartedAt, resolveStep } from "./core/logCardTime";
import type { LogCardArgs, LogTimeMode } from "./LogCard.types";
import { LogCardHeader } from "./parts/LogCardHeader";
import { LogCardRange } from "./parts/LogCardRange";
import { buildTailEffect } from "./parts/LogCardRange.expressions";
import { LogCardSection } from "./parts/LogCardSection";
import { LogCardTabs } from "./parts/LogCardTabs";
import { LogCardViewport } from "./parts/LogCardViewport";
import { LogCardStatistics } from "./statistics/LogCardStatistics";

/** Card-Klassen wie shadcn/ui Card (Base-Variante); group/log-card steuert die Zeitanzeige per data-mode */
const logCardTw = tw`group/log-card bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm`;

/** Wert für data-mode am Root: "clock" oder "duration" (steuert per Tailwind-group, welche Zeitangabe sichtbar ist) */
function buildModeExpression(id: string): string {
  return logCardSignals(id).conditional("clock", "'clock'", "'duration'");
}

/** data-init des Roots: öffnet den SSE-Stream. openWhenHidden verhindert ein Neuverbinden (und doppelte Zeilen) beim Tab-Wechsel */
function buildSseInitExpression(url: string): string {
  return `@get(${JSON.stringify(url)}, {openWhenHidden: true})`;
}

/**
 * Card mit drei Tabs: Bericht, Statistiken und Ergebnis.
 *
 * Der Bericht besteht aus Sections mit Log-Zeilen in einem Scroller. Die Zeilen enthalten nur das Delta zum Start
 * ("mm:ss"); mit startedAt (UTC) lässt sich per Toggle zwischen Dauer [mm:ss] und Uhrzeit [HH:MM:SS] umschalten.
 * Ein RangeSlider über dem Scroller wählt den Zeitraum, nur die Zeilen und Sections in diesem Bereich werden angezeigt.
 *
 * Live-Betrieb (live: true, optional sseUrl): Neue Zeilen und Sections kommen per SSE, der Slider wächst mit,
 * seine obere Grenze wandert mit, solange sie am Maximum steht, und der Scroller bleibt auf dem neuesten Eintrag,
 * bis der Nutzer nach oben scrollt. Ein Button "Zum Neuesten" setzt das Folgen wieder.
 *
 * Alles ist über das Signal-Objekt $<id> verbunden (siehe LogCardSignals).
 */
export function LogCard(args: LogCardArgs = {}): string {
  const id = args.id ?? createLogCardId();
  const sections = args.sections ?? [];
  const startMs = parseStartedAt(args.startedAt);
  const hasClock = startMs !== undefined;
  const mode: LogTimeMode = hasClock ? (args.timeMode ?? DEFAULT_TIME_MODE) : "duration";
  const step = resolveStep(args.step);
  const live = args.live ?? false;
  const defaultTab = args.defaultTab ?? DEFAULT_TAB;

  const allSeconds = sections.flatMap((section) => (section.entries ?? []).map((entry) => parseDelta(entry.time)));
  const count = allSeconds.length;
  const min = 0;
  const max = count > 0 ? ceilToStep(Math.max(...allSeconds), step) : 0;
  const hasRange = count > 0 || live;

  const { from, to } = clampRange(min, max, step, args.from, args.to);
  const signals = logCardSignals(id, {
    from,
    to,
    max,
    clock: mode === "clock",
    live,
    follow: args.follow ?? live,
    tail: live && to === max,
    count,
  });

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...logCardAttributes("log-card"),
    id,
    "data-mode": mode,
    "data-signals": signals.dataSignals,
    "data-effect": buildTailEffect(id),
    class: cn(logCardTw, args.class),
  };
  if (hasClock) attrs["data-attr:data-mode"] = buildModeExpression(id);
  if (args.sseUrl) attrs["data-init"] = buildSseInitExpression(args.sseUrl);

  const header = LogCardHeader({
    id,
    title: args.title,
    description: args.description,
    live,
    timeToggle: hasClock && hasRange ? { mode, visible: defaultTab === "report" } : undefined,
  });

  const range = hasRange
    ? LogCardRange({ id, min, max, step, from, to, startedAt: startMs, mode, label: args.rangeLabel })
    : "";

  const sectionsHtml = sections
    .map((section, index) =>
      LogCardSection({ ...section, id, sectionId: logCardSectionId(id, index), startedAt: startMs, from, to })
    )
    .join("");

  const viewport = LogCardViewport({
    id,
    live,
    count,
    scrollerClass: args.scrollerClass,
    children: sectionsHtml,
  });

  const tabs = LogCardTabs({
    id,
    defaultTab,
    report: `${range}${viewport}`,
    statistics: args.statistics ? LogCardStatistics({ ...args.statistics, id }) : args.statisticsContent,
    result: args.resultContent,
  });

  return `<div${renderAttributes(attrs)}>${header}${tabs}</div>`;
}
