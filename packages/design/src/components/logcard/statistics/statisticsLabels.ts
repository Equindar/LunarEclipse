import type { StatisticsGroup, StatisticsMetric, StatisticsSplit } from "./domain/combatStatistics";

/** Beschriftungen der Statistik-Oberfläche. Interne Datei: wird nicht über index.ts exportiert. */

export const METRIC_LABELS: Record<StatisticsMetric, string> = {
  damageDealt: "Schaden erteilt",
  damageTaken: "Schaden erlitten",
  healingDone: "Heilung gewirkt",
  healingReceived: "Heilung erhalten",
};

/** Titel des Charts, kumuliert über die Zeit */
export const METRIC_CHART_LABELS: Record<StatisticsMetric, string> = {
  damageDealt: "Erteilter Schaden",
  damageTaken: "Erlittener Schaden",
  healingDone: "Gewirkte Heilung",
  healingReceived: "Erhaltene Heilung",
};

export const GROUP_LABELS: Record<StatisticsGroup, string> = {
  team: "Teams",
  participant: "Teilnehmer",
};

export const SPLIT_LABELS: Record<StatisticsSplit, string> = {
  total: "Gesamt",
  school: "Nach Art",
};
