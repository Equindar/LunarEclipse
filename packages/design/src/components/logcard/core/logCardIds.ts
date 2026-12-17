/**
 * DOM-IDs der Teile einer LogCard, alle abgeleitet aus der ID der Card.
 * Interne Datei: wird nicht über index.ts exportiert (öffentlich sind nur die Selector-Helfer in logCardSse.ts
 * und logCardSectionId).
 */

/** ID des Tabs-Blocks */
export const logCardTabsId = (id: string): string => `${id}-tabs`;

/** ID des Scrollers (das scrollende Element) */
export const logCardViewportId = (id: string): string => `${id}-viewport`;

/** ID des Containers aller Sections */
export const logCardContentId = (id: string): string => `${id}-content`;

/** ID des Inhalts im Tab "Statistiken" */
export const logCardStatisticsId = (id: string): string => `${id}-statistics`;

/** ID des Inhalts im Tab "Ergebnis" */
export const logCardResultId = (id: string): string => `${id}-result`;

/** DOM-ID der Section mit dem Index index (0-basiert) */
export const logCardSectionId = (id: string, index: number): string => `${id}-section-${index}`;

/** ID der Zeilenliste einer Section */
export const logCardEntriesId = (sectionId: string): string => `${sectionId}-entries`;
