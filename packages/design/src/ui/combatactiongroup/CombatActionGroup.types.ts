import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { CombatActionData, CombatActionSize, CombatActionVariant } from "../combataction";

/** Lernfortschritt einer noch nicht erlernten Kombination, z. B. 3 von 5 Kämpfen */
export interface CombatActionGroupProgress {
  /** Bisher erreichter Stand (ganze Zahl, wird auf 0 bis `total` begrenzt) */
  current: number;
  /** Ziel, ab dem die Kombination erlernt ist (ganze Zahl ab 1) */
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
   * Optional: ID der HoverCard der Gruppe (Name, Beschreibung, Lernfortschritt, Gesamt-Energie).
   * Die einzelnen Aktionen bekommen keine eigene HoverCard. Ohne `id` wird nur die Gruppe gerendert.
   * Die ID muss pro Seite eindeutig sein.
   */
  id?: string;
  /** Darstellung der Aktionen, siehe CombatAction (Standard: "default") */
  variant?: CombatActionVariant;
  /** Grösse der Aktionen (Standard: "default") */
  size?: CombatActionSize;
  /** Kombination ist noch nicht erlernt: gestrichelter Container, abgeblendete Aktionen, aria-disabled */
  locked?: boolean;
  /**
   * Lernfortschritt (braucht `id`). Bei `locked` erscheint er in der HoverCard als SegmentedProgress mit drei Stufen
   * (Anfänger, Fortgeschritten, Experte) und der Prozentzahl der aktiven Stufe. Unabhängig von `locked` bestimmt er, welche
   * Meisterschafts-Boni als erreicht gelten (grün hinterlegt): eine Stufe ist gemeistert, sobald ihr Segment voll ist.
   */
  progress?: CombatActionGroupProgress;
  /**
   * Kombination ist gerade aktiv (z. B. wird im laufenden Kampf ausgeführt): die Umrandung leuchtet dezent und pulsiert.
   * Der Zustand steckt im Attribut `data-active`, das Leuchten ist reines CSS. Bei `locked` hat `locked` Vorrang.
   */
  active?: boolean;
  /** Pfeil zwischen den Aktionen anzeigen (Standard: true) */
  separator?: boolean;
  /** Zusätzliche CSS-Klassen für die Gruppe */
  class?: string;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
}
