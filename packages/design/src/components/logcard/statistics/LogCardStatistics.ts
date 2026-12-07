import { cn } from "../../../utils/cn";
import { createSignals } from "../../../utils/SignalManager";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { tabValueReference } from "../core/logCardTabs";
import { DEFAULT_STATISTICS_SELECTION, normalizeSelection } from "./domain/combatStatistics";
import type { LogCardStatisticsArgs, StatisticsSignals } from "./LogCardStatistics.types";
import { StatisticsChart } from "./parts/StatisticsChart";
import { StatisticsControls } from "./parts/StatisticsControls";
import { statisticsChartContainerId, statisticsViewId } from "./statisticsIds";

const logCardStatisticsTw = tw`flex flex-col gap-4 px-6`;

/**
 * Effekt am Chart-Container: holt den Chart zur gewählten Auswahl vom Server, solange der Tab "Statistiken" offen ist,
 * und neu, sobald sich Metrik, Gruppierung oder Aufteilung ändern. Die Signale werden nur gelesen, damit der Effekt
 * bei einer Änderung neu läuft; Datastar schickt sie beim @get ohnehin als Query-Parameter mit.
 *
 * Bei einem laufenden Kampf hält der Server den Stream offen und schickt laufend neue Charts. Damit der Stream nicht
 * weiterläuft, wenn niemand hinsieht, hat der Aufruf einen eigenen AbortController am Element: Jeder Durchlauf
 * des Effekts bricht den vorherigen Stream ab (Auswahl geändert, Tab verlassen), danach folgt nur dann ein neuer Aufruf,
 * wenn der Tab offen ist. Ohne openWhenHidden pausiert Datastar den Stream außerdem, solange das Browser-Fenster
 * verborgen ist, und holt beim Zurückkehren einen frischen Chart.
 */
function buildFetchEffect(id: string, url: string): string {
  const s = createSignals<StatisticsSignals>(statisticsViewId(id), DEFAULT_STATISTICS_SELECTION);
  const tab = tabValueReference(id);
  return [
    s.signal("metric"),
    s.signal("group"),
    s.signal("split"),
    tab,
    "el._statsAbort?.abort()",
    `${tab} === 'statistics' && @get(${JSON.stringify(url)}, {requestCancellation: (el._statsAbort = new AbortController())})`,
  ].join("; ");
}

/**
 * Inhalt des Tabs "Statistiken": Bedienelemente und ein Chart der kumulierten Werte über die Zeit.
 *
 * Es wird immer nur der Chart der gewählten Auswahl gerendert: Alle Varianten (4 Metriken, Teams oder Teilnehmer,
 * gesamt oder nach Art) würden das HTML bei 5 gegen 5 um ein Vielfaches aufblähen (jeder Datenpunkt bringt Hitbox,
 * Fadenkreuz und Punkte je Serie mit) und bei einem laufenden Kampf jedes Update vervielfachen. Mit url holt sich das Panel jede andere Auswahl vom Server
 * (siehe LogCardStatisticsInput.url); ohne url bleibt es bei der Anfangsauswahl.
 */
export function LogCardStatistics(args: LogCardStatisticsArgs): string {
  const selection = normalizeSelection({ ...DEFAULT_STATISTICS_SELECTION, ...args.selection });
  const interactive = args.url !== undefined && args.url !== "";

  const rootAttrs: HtmlAttributes = {
    ...args.attributes,
    "data-slot": "log-card-statistics-panel",
    class: cn(logCardStatisticsTw, args.class),
  };
  if (interactive) {
    rootAttrs["data-signals"] = createSignals<StatisticsSignals>(statisticsViewId(args.id), selection).dataSignals;
  }

  const chartAttrs: HtmlAttributes = {
    id: statisticsChartContainerId(args.id),
    "data-slot": "log-card-statistics-chart",
  };
  if (interactive && args.url) chartAttrs["data-effect"] = buildFetchEffect(args.id, args.url);

  const controls = interactive ? StatisticsControls({ id: args.id, selection }) : "";
  const chart = StatisticsChart({
    id: args.id,
    log: args.log,
    selection,
    upTo: args.upTo,
    basis: args.basis,
    step: args.step,
  });

  return `<div${renderAttributes(rootAttrs)}>${controls}<div${renderAttributes(chartAttrs)}>${chart}</div></div>`;
}
