import type { HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import type { CombatLog } from "./domain/combatLog.types";
import type { StatisticsBasis, StatisticsSelection } from "./domain/combatStatistics";

/** Signal-Objekt der Auswahl ($<id>_statsview): welche Metrik, Gruppierung und Aufteilung der Chart zeigt */
export type StatisticsSignals = StatisticsSelection;

/** Gemeinsame Angaben für den Chart und das Panel */
export interface LogCardStatisticsInput {
  /** Der Kampf mit seinen Ereignissen */
  log: CombatLog;
  /** Anfangsauswahl (Standard: erteilter Schaden je Team, gesamt) */
  selection?: Partial<StatisticsSelection>;
  /** Nur Ereignisse bis zu dieser Zeit in Sekunden anzeigen (Standard: Ende des Kampfes) */
  upTo?: number;
  /** Rohwert oder angewendeter Wert (Standard: "effective") */
  basis?: StatisticsBasis;
  /** Abstand der Zeitpunkte in Sekunden (Standard: 10) */
  step?: number;
  /**
   * URL des Endpunkts, der den Chart zur gewählten Auswahl liefert (GET, Antwort als Datastar-SSE).
   * Datastar schickt die Signale automatisch als Query-Parameter "datastar" mit. Der Server liest die Auswahl mit
   * parseStatisticsSelection und antwortet mit statisticsChartPatch; bei einem laufenden Kampf hält er den Stream offen
   * und schickt mit statisticsChartStream laufend neue Charts. Der Abruf läuft nur, solange der Tab "Statistiken"
   * offen ist. Ohne url gibt es nur den Chart der Anfangsauswahl ohne Bedienelemente.
   */
  url?: string;
}

export interface LogCardStatisticsArgs extends LogCardStatisticsInput {
  /** Pflicht: ID der LogCard (Root), sie bildet den Namensraum der Signale und DOM-IDs */
  id: string;
  class?: string;
  attributes?: HtmlAttributes;
}

export interface StatisticsChartArgs {
  /** ID der LogCard (Root) */
  id: string;
  log: CombatLog;
  selection: StatisticsSelection;
  upTo?: number;
  basis?: StatisticsBasis;
  step?: number;
  class?: string;
}
