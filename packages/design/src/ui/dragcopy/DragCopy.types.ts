import type { Children } from "../../types/Children";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Richtung der Einfügeposition in einem Ziel (bei umbrechenden Reihen "mixed") */
export type DragCopyOrientation = "vertical" | "horizontal" | "mixed";

/** Signal-State einer DragCopy-Instanz */
export interface DragCopySignals {
  /** Wert der Quelle, die gerade gezogen wird, leer wenn nichts gezogen wird */
  activeId: string;
  /** Text der Live-Region für Screenreader */
  announcement: string;
}

/**
 * Wurzel: verbindet Quellen und Ziele. Erzeugt ein Element mit `display: contents`, die Signale,
 * die Drag-Logik und eine Live-Region. Funktioniert nur mit geladenem Datastar.
 */
export interface DragCopyArgs {
  /** ID der Instanz (Signal-Name wird daraus gebildet). Ohne Angabe wird eine Zufalls-ID erzeugt */
  id?: string;
  /**
   * Datastar-Expression nach dem Ablegen (Event `drag-copy-drop`).
   * `evt.detail` enthält `value` (Wert der Quelle), `itemValue` (Wert des neuen Eintrags),
   * `target` (Name des Ziels) und `index` (Position im Ziel).
   */
  onDrop?: string;
  /** Datastar-Expression beim Aufnehmen einer Quelle (Event `drag-copy-start`, `evt.detail.value`) */
  onDragStart?: string;
  /** Datastar-Expression beim Abbrechen oder Ablegen ausserhalb eines Ziels (Event `drag-copy-cancel`) */
  onDragCancel?: string;
  /** Zusätzliche CSS-Klassen für das Wurzelelement (Standard: "contents") */
  class?: string;
  attributes?: HtmlAttributes;
  /** Inhalt: Quellen und Ziele (auch verschachtelt in anderen Elementen) */
  children?: Children;
}

/** Eine Quelle, aus der Kopien gezogen werden. Die Quelle selbst bleibt unverändert stehen. */
export interface DragCopySourceArgs {
  /** Pflicht: Wert der Quelle (darf kein leerer String sein), kommt im Event als `value` an */
  value: string;
  /**
   * Pflicht: fertiges HTML des Eintrags, der im Ziel eingefügt wird (ein einzelnes Wurzelelement,
   * üblicherweise ein SortableItem). Jedes Vorkommen von `DRAG_COPY_UID_PLACEHOLDER` wird beim
   * Einfügen durch eine eindeutige Kennung ersetzt, damit `value` und IDs je Kopie eindeutig sind.
   */
  template: string;
  /**
   * Optional: Name des Ziels, in das die Quelle per Enter oder Leertaste am Ende eingefügt wird.
   * Mit dieser Angabe ist die Quelle per Tastatur bedienbar (Tastatur-Alternative zum Ziehen).
   */
  defaultTarget?: string;
  /** Quelle kann nicht gezogen werden (z. B. noch nicht erlernte Aktion) */
  disabled?: boolean;
  class?: string;
  attributes?: HtmlAttributes;
  /** Sichtbarer Inhalt der Quelle, z. B. ein CombatAction-Block */
  children?: Children;
}

/**
 * Ein Ziel, in das Quellen gezogen werden. Das Ziel ist der Container der Einträge und ersetzt
 * bei einem Sortable das SortableContent. Die Einträge müssen direkte Kinder sein.
 */
export interface DragCopyTargetArgs {
  /** Pflicht: Name des Ziels (kommt im Event als `target` an) */
  target: string;
  /** Richtung der Einfügeposition (Standard: "mixed") */
  orientation?: DragCopyOrientation;
  class?: string;
  attributes?: HtmlAttributes;
  /** Bereits vorhandene Einträge */
  children?: Children;
}
