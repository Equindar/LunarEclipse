import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { CombatActionData, CombatActionSize, CombatActionVariant } from "../combataction";

/** Freischaltung einer Kombination: wie oft sie im Kampf eingesetzt wurde, z. B. 3 von 10 Einsätzen */
export interface CombatActionGroupUnlock {
  /** Bisherige Einsätze (ganze Zahl, wird auf 0 bis `total` begrenzt) */
  current: number;
  /** Einsätze, ab denen die Kombination freigeschaltet ist (ganze Zahl ab 1) */
  total: number;
}

/**
 * Gruppe von Kampfaktionen mit Namen, z. B. die erlernte Kombination "Aufgeladener Schlag" aus
 * `Na + A + A:i3`. Die Aktionen stehen in der angegebenen Reihenfolge in einem Container, der Name darunter.
 */
export interface CombatActionGroupArgs {
  /** Name der Kombination, steht als Label unter dem Container (z. B. "Aufgeladener Schlag") */
  name: string;
  /** Aktionen in der Reihenfolge, in der sie im Kampf ausgeführt werden (mindestens eine) */
  actions: CombatActionData[];
  /** Kurze Beschreibung der Kombination (erscheint in der HoverCard unter dem Namen) */
  description?: string;
  /**
   * Optional: ID der HoverCard der Gruppe (Name, Beschreibung, Freischaltung bzw. Meisterschaft, Gesamt-Energie).
   * Die einzelnen Aktionen bekommen keine eigene HoverCard. Ohne `id` wird nur die Gruppe gerendert.
   * Die ID muss pro Seite eindeutig sein.
   */
  id?: string;
  /** Darstellung der Aktionen, siehe CombatAction (Standard: "default") */
  variant?: CombatActionVariant;
  /** Grösse der Aktionen (Standard: "default") */
  size?: CombatActionSize;
  /**
   * Freischaltung. Solange `current` unter `total` liegt, ist die Kombination gesperrt (locked): gestrichelter Container,
   * abgeblendete Aktionen, aria-disabled; die HoverCard zeigt dann den Freischalt-Fortschritt (z. B. 3 / 10 Einsätze).
   * Ohne Angabe oder bei ungültigen Werten gilt die Kombination als freigeschaltet.
   * Die Freischaltung ist losgelöst von der Meisterschaft.
   */
  unlock?: CombatActionGroupUnlock;
  /**
   * Meisterschaft als Punktwert auf der Skala 0 bis 300: je 100 Punkte eine Stufe (Anfänger, Fortgeschrittener, Experte).
   * Gilt nur für freigeschaltete Kombinationen und beginnt bei 0 (Anfänger, 0 %). Eine Stufe ist gemeistert, sobald ihr
   * Segment voll ist; die gemeisterten Boni erscheinen grün hinterlegt in der HoverCard. Ohne Angabe gilt 0.
   */
  mastery?: number;
  /**
   * Kombination ist gerade aktiv (z. B. wird im laufenden Kampf ausgeführt): die Umrandung leuchtet dezent und pulsiert.
   * Der Zustand steckt im Attribut `data-active`, das Leuchten ist reines CSS. Bei gesperrter Kombination ist `active` wirkungslos.
   */
  active?: boolean;
  /** Pfeil zwischen den Aktionen anzeigen (Standard: true) */
  separator?: boolean;
  /**
   * Eigene Darstellung je Aktion (z. B. setzt der Kampfplaner hier Platzhalter für seine SortableItems ein).
   * Ohne Angabe rendert die Gruppe CombatAction. Trenner zwischen den Aktionen bleiben Sache der Gruppe.
   */
  renderAction?: (action: CombatActionData, index: number) => string;
  /** Zusätzliche CSS-Klassen für die Gruppe */
  class?: string;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
}
