import type { LogCardSignalsPatch } from "../LogCard.types";
import {
  logCardContentId,
  logCardEntriesId,
  logCardResultId,
  logCardSectionId,
  logCardStatisticsId,
} from "./logCardIds";
import { signalKey } from "./logCardSignals";

/**
 * Schnittstelle der LogCard für den Server: Ziele und Signal-Patches für Datastar-SSE-Events.
 * Zeilen und Sections hängt der Server per datastar-patch-elements mit mode "append" an,
 * die Tabs "Statistiken" und "Ergebnis" füllt er mit mode "inner".
 */

/** Selector des Containers aller Sections: Ziel für neue Sections (mode append) */
export function logCardContentSelector(id: string): string {
  return `#${logCardContentId(id)}`;
}

/** Selector der Zeilenliste einer Section: Ziel für neue Zeilen (mode append) */
export function logCardEntriesSelector(id: string, sectionIndex: number): string {
  return `#${logCardEntriesId(logCardSectionId(id, sectionIndex))}`;
}

/** Selector des Inhalts im Tab "Statistiken" (mode inner) */
export function logCardStatisticsSelector(id: string): string {
  return `#${logCardStatisticsId(id)}`;
}

/** Selector des Inhalts im Tab "Ergebnis" (mode inner) */
export function logCardResultSelector(id: string): string {
  return `#${logCardResultId(id)}`;
}

/**
 * Datenteil eines datastar-patch-signals-Events für die Card, z. B. { live: false } am Ende des Kampfes.
 * Der Rückgabewert ist das JSON, das hinter "signals " in die data-Zeile gehört.
 */
export function logCardSignalsPatch(id: string, patch: LogCardSignalsPatch): string {
  return JSON.stringify({ [signalKey(id)]: patch });
}

/**
 * data-Zeilen für das HTML eines datastar-patch-elements-Events (jeweils "elements <Zeile>").
 * Enthält das HTML Zeilenumbrüche (z. B. ein <style> mit mehrzeiligem CSS), muss jede Zeile ein eigenes
 * data-Feld bekommen, sonst ist der Frame ungültig.
 */
export function logCardElementsLines(html: string): string[] {
  return html.split(/\r?\n/).map((line) => `elements ${line}`);
}
