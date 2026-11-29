
import { ChartContainer, type ChartDatum, ChartLegendContent, ChartTooltip, LineChart } from "../../../../ui/chart";
import { cn } from "../../../../utils/cn";
import { formatDuration } from "../../core/logCardTime";
import { buildTimeSeries } from "../domain/combatStatistics";
import type { StatisticsChartArgs } from "../LogCardStatistics.types";
import { statisticsPlotId } from "../statisticsIds";
import { METRIC_CHART_LABELS } from "../statisticsLabels";
import { buildStatisticsConfig } from "./StatisticsColors";

const placeholder = `<p class="text-muted-foreground text-sm">Keine Daten</p>`;

/** Zahlen mit deutschem Tausendertrenner */
const formatNumber = (value: number): string => value.toLocaleString("de-DE");

/**
 * Chart der kumulierten Werte über die Zeit (X: Zeit seit dem Start als mm:ss, Y: Summe) für eine Auswahl.
 * Gibt den kompletten Container mit Tooltip, SVG und Legende zurück. Der Server rendert ihn bei jedem Update neu,
 * Datastar morpht ihn über die festen IDs, die Übergänge sind reines CSS.
 */
export function StatisticsChart(args: StatisticsChartArgs): string {
  const { times, series } = buildTimeSeries(args.log, args.selection, {
    step: args.step,
    basis: args.basis,
    upTo: args.upTo,
  });
  if (series.length === 0) return placeholder;

  const keys = series.map((entry) => entry.key);
  const config = buildStatisticsConfig(series, args.log, args.selection);
  const plotId = statisticsPlotId(args.id);

  const data: ChartDatum[] = times.map((seconds, index) => {
    const datum: ChartDatum = { time: formatDuration(seconds) };
    for (const entry of series) datum[entry.key] = entry.values[index];
    return datum;
  });

  // Ohne Werte (z. B. Heilung im Kampf ohne Heiler) bekäme die Y-Achse eine leere Domain
  const peak = Math.max(...series.flatMap((entry) => entry.values));
  const label = `${METRIC_CHART_LABELS[args.selection.metric]} im Verlauf`;

  const chart = LineChart({
    id: plotId,
    config,
    data,
    xKey: "time",
    series: keys,
    curve: "monotone",
    showYAxis: true,
    margin: { left: 44, right: 12 },
    xMaxTicks: 6,
    yDomain: peak > 0 ? undefined : [0, 1],
    yTickFormatter: formatNumber,
    valueFormatter: formatNumber,
    label,
  });

  return ChartContainer({
    id: plotId,
    config,
    class: cn("aspect-auto h-64 w-full", args.class),
    children: [ChartTooltip({ id: plotId, config, series: keys }), chart, ChartLegendContent({ config, series: keys })],
  });
}
