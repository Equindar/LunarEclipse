import { escapeHtml } from "../../../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../../../utils/renderHtmlAttributes";
import { tw } from "../../../../utils/tw";
import { createSignals } from "../../../../utils/SignalManager";
import {
  isSplitAvailable,
  STATISTICS_GROUPS,
  STATISTICS_METRICS,
  STATISTICS_SPLITS,
  type StatisticsSelection,
} from "../domain/combatStatistics";
import type { StatisticsSignals } from "../LogCardStatistics.types";
import { statisticsViewId } from "../statisticsIds";
import { GROUP_LABELS, METRIC_LABELS, SPLIT_LABELS } from "../statisticsLabels";

const controlsTw = tw`flex flex-col gap-2`;
const segmentedTw = tw`inline-flex flex-wrap items-center gap-0.5 self-start rounded-md border p-0.5 text-xs`;
/** Aktiv ist der Button mit aria-pressed="true" (per Signal gesetzt) */
const segmentedButtonTw = tw`text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 aria-pressed:bg-accent aria-pressed:text-accent-foreground rounded-sm px-2 py-1 font-medium transition-colors outline-none focus-visible:ring-[3px]`;

type SelectionKey = keyof StatisticsSelection;

const signals = (id: string) =>
  createSignals<StatisticsSignals>(statisticsViewId(id), { metric: "damageDealt", group: "team", split: "total" });

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/** Eine Gruppe von Buttons, die genau einen Wert des Signals key wählt */
function segmented<T extends string>(
  id: string,
  key: SelectionKey,
  ariaLabel: string,
  options: SegmentedOption<T>[],
  current: T,
  attributes: HtmlAttributes = {}
): string {
  const s = signals(id);
  const reference = s.signal(key);

  const buttons = options
    .map((option) => {
      const attrs: HtmlAttributes = {
        type: "button",
        "data-slot": `statistics-${key}-${option.value}`,
        "aria-pressed": String(option.value === current),
        "data-attr:aria-pressed": `${reference} === '${option.value}' ? 'true' : 'false'`,
        "data-on:click": s.set(key, `'${option.value}'`),
        class: segmentedButtonTw,
      };
      return `<button${renderAttributes(attrs)}>${escapeHtml(option.label)}</button>`;
    })
    .join("");

  const rootAttrs: HtmlAttributes = {
    ...attributes,
    role: "group",
    "aria-label": ariaLabel,
    "data-slot": `statistics-${key}`,
    class: segmentedTw,
  };
  return `<div${renderAttributes(rootAttrs)}>${buttons}</div>`;
}

/** data-show der Aufteilung: nur bei Schaden und je Team (siehe isSplitAvailable) */
function buildSplitVisibleExpression(id: string): string {
  const s = signals(id);
  return `(${s.signal("metric")} === 'damageDealt' || ${s.signal("metric")} === 'damageTaken') && ${s.signal("group")} === 'team'`;
}

/**
 * Bedienelemente der Statistik: Metrik, Gruppierung und (wo verfügbar) Aufteilung nach Art.
 * Sie setzen nur Signale, den neuen Chart holt sich das Panel per Effekt vom Server.
 */
export function StatisticsControls(args: { id: string; selection: StatisticsSelection }): string {
  const { id, selection } = args;

  const metric = segmented(
    id,
    "metric",
    "Metrik",
    STATISTICS_METRICS.map((value) => ({ value, label: METRIC_LABELS[value] })),
    selection.metric
  );
  const group = segmented(
    id,
    "group",
    "Gruppierung",
    STATISTICS_GROUPS.map((value) => ({ value, label: GROUP_LABELS[value] })),
    selection.group
  );
  const split = segmented(
    id,
    "split",
    "Aufteilung",
    STATISTICS_SPLITS.map((value) => ({ value, label: SPLIT_LABELS[value] })),
    selection.split,
    {
      "data-show": buildSplitVisibleExpression(id),
      style: isSplitAvailable(selection) ? undefined : "display: none;",
    }
  );

  return `<div class="${escapeHtml(controlsTw)}" data-slot="statistics-controls">${metric}<div class="flex flex-wrap items-center gap-2">${group}${split}</div></div>`;
}
