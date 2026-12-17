import type { CombatActionData } from "../../ui/combataction";
import type { CombatActionGroupUnlock } from "../../ui/combatactiongroup";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Eine Aktion im Pool einer Waffe */
export interface CombatPlannerPoolAction extends CombatActionData {
  /** Eigener Name, z. B. "Kraftvoller Hieb" */
  name?: string;
  /** Noch nicht erlernt: wird angezeigt, lässt sich aber nicht in ein Muster ziehen */
  locked?: boolean;
  /** Hinweis für gesperrte Aktionen, erscheint in der HoverCard der Aktion */
  lockedHint?: string;
}

/** Eine Waffe mit ihrem Aktionspool */
export interface CombatPlannerWeapon {
  /** Wert der Waffe (nur a-z, 0-9 und Bindestrich, wird für IDs und Signale genutzt) */
  value: string;
  /** Anzeigename im Dropdown */
  label: string;
  /** Pool der möglichen Kampfaktionen */
  actions: CombatPlannerPoolAction[];
}

export interface CombatPlannerCharacter {
  name: string;
  /** Zusatzzeile, z. B. "Level 12, Kämpfer" */
  description?: string;
  /** Kürzel im Avatar (Standard: erster Buchstabe des Namens) */
  initials?: string;
}

/** Ein Aktionsmuster: Abfolge von Aktionen und die Wahrscheinlichkeit, mit der es eingesetzt wird */
export interface CombatPlannerPattern {
  /** Wahrscheinlichkeit in Prozent (0 bis 100) */
  chance: number;
  /** Aktionen in der Reihenfolge des Einsatzes */
  actions: CombatActionData[];
}

/**
 * Bekannte Kombination, die im Muster erkannt und als CombatActionGroup dargestellt wird.
 * Alles, was hier übergeben wird, steht im ausgelieferten HTML: nur Kombinationen übergeben, die der Spieler kennt.
 */
export interface CombatPlannerCombo {
  /** Eindeutige ID (nur a-z, 0-9 und Bindestrich) */
  id: string;
  name: string;
  description?: string;
  /** Aktionen in der Reihenfolge des Einsatzes (mindestens eine), exakter Vergleich */
  actions: CombatActionData[];
    /**
   * Waffen (`value`), unter denen die Kombination gilt. Ohne Angabe gilt sie für jede Waffe, deren Pool alle
   * Aktionen der Kombination enthält. Eine unbekannte Waffe wirft einen Fehler.
   */
  weapons?: string[];
  /** Gesperrt, solange `current` unter `total` liegt, siehe CombatActionGroup */
  unlock?: CombatActionGroupUnlock;
  /** Meisterschaft 0 bis 300 */
  mastery?: number;
}

/** Wert des Planers, wie ihn `getValue()` und das Event `combat-planner-change` liefern */
export interface CombatPlannerValue {
  weapon: string;
  patterns: { chance: number; actions: string[] }[];
}

export interface CombatPlannerArgs {
  /** Pflicht: ID des Planers (nur a-z, 0-9 und Bindestrich). Alle IDs und Signale darin leiten sich davon ab */
  id: string;
  character: CombatPlannerCharacter;
  /** Verfügbare Waffen (mindestens eine) */
  weapons: CombatPlannerWeapon[];
  /** Ausgewählte Waffe (Standard: die erste) */
  weapon?: string;
  /**
   * Vorhandene Muster (Standard: ein leeres Muster mit 100 %). Jede Aktion muss im Pool der
   * ausgewählten Waffe stehen und darf nicht gesperrt sein.
   */
  patterns?: CombatPlannerPattern[];
  /**
   * Bekannte Kombinationen. Der Browser erkennt sie im Muster (von links, ohne Überlappung, exakter Vergleich)
   * und zeigt sie als CombatActionGroup. Die Anzeige ist rein kosmetisch.
   */
  combos?: CombatPlannerCombo[];
  /** Titel der Card (Standard: "Kampfplaner") */
  title?: string;
  /** Beschreibung der Card */
  description?: string;
  /**
   * Datastar-Expression bei jeder Änderung von Waffe, Mustern oder Wahrscheinlichkeiten
   * (Event `combat-planner-change`, `evt.detail` ist ein CombatPlannerValue).
   */
  onChange?: string;
  /** Zusätzliche CSS-Klassen für die Card */
  class?: string;
  /** Zusätzliche HTML-Attribute der Card */
  attributes?: HtmlAttributes;
}
