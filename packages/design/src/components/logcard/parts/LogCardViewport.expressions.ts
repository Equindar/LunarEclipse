import { logCardSignals } from "../core/logCardSignals";
import { tabValueReference } from "../core/logCardTabs";

/**
 * Datastar-Expressions des Scrollers: Folgen des neuesten Eintrags und "Zum Neuesten".
 * Interne Datei: wird nicht über index.ts exportiert.
 */

/** Abstand zum unteren Rand (px), bis zu dem der Nutzer als "am neuesten Eintrag" gilt */
const FOLLOW_THRESHOLD_PX = 24;

/** Scroll-Handler des Scrollers: follow ist true, solange der Nutzer am unteren Rand steht */
export function buildFollowHandler(id: string): string {
  const s = logCardSignals(id);
  return s.set("follow", `el.scrollHeight - el.scrollTop - el.clientHeight < ${FOLLOW_THRESHOLD_PX}`);
}

/**
 * Effekt des Scrollers: scrollt nach unten, wenn die Card live ist und folgt.
 * Läuft beim Start, bei jedem neuen Eintrag (count), wenn follow wieder gesetzt wird und beim Wechsel des Tabs:
 * ein ausgeblendeter Scroller verliert seine Position, beim Zurückwechseln zum Bericht muss er neu nach unten.
 * requestAnimationFrame wartet, bis der neue Eintrag (bzw. der Tab) eingeblendet ist; sofortiges Scrollen statt
 * "smooth", damit der Scroll-Handler mitten in der Animation follow nicht auf false setzt.
 */
export function buildScrollEffect(id: string): string {
  const s = logCardSignals(id);
  return `${s.signal("count")}; ${tabValueReference(id)}; ${s.signal("live")} && ${s.signal("follow")} && requestAnimationFrame(() => el.scrollTo(0, el.scrollHeight))`;
}

/** Klick-Handler des "Zum Neuesten"-Buttons: setzt follow, der Scroll-Effekt scrollt dann nach unten */
export function buildJumpToLatestHandler(id: string): string {
  return logCardSignals(id).set("follow", "true");
}

/** data-show des "Zum Neuesten"-Buttons: nur live und solange die Ansicht nicht am Ende steht */
export function buildJumpVisibleExpression(id: string): string {
  const s = logCardSignals(id);
  return `${s.signal("live")} && !${s.signal("follow")}`;
}

/** data-show des Leer-Hinweises, solange noch kein Eintrag da ist */
export function buildEmptyVisibleExpression(id: string): string {
  const s = logCardSignals(id);
  return `${s.signal("count")} === 0`;
}
