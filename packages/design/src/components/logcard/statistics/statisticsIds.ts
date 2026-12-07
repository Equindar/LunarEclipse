/**
 * IDs der Statistik-Teile, abgeleitet aus der ID der LogCard.
 * Interne Datei: wird nicht über index.ts exportiert (öffentlich ist logCardStatisticsChartSelector).
 */

/** Container, in den der Server den Chart per SSE einfügt (mode inner) */
export const statisticsChartContainerId = (id: string): string => `${id}-stats-chart`;

/** ID des Charts selbst (Signal-Namensraum des Tooltips und Basis der IDs im SVG) */
export const statisticsPlotId = (id: string): string => `${id}-stats-plot`;

/** ID, aus der das Signal-Objekt der Auswahl abgeleitet wird */
export const statisticsViewId = (id: string): string => `${id}-statsview`;
