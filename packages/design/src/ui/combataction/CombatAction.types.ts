import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Basis-Aktion: A Angriff, V Verteidigung, N Nutzen, Na Nutzen aggressiv, Nv Nutzen defensiv */
export type CombatActionBase = "A" | "V" | "N" | "Na" | "Nv";

/** Grösse des Blocks */
export type CombatActionSize = "default" | "sm";

/**
 * Darstellung des Blocks.
 * - `default`: Kürzel der Basis-Aktion plus Tempo (oben) und Wirkung (unten) untereinander als Zahl mit Icon (nur Werte ab 1, ein fehlender Wert lässt seinen Platz leer)
 * - `detailed`: zusätzlich die Notation (`t3,i4`) und die Netto-Energie, die HoverCard nennt auch Kosten und Gewinn
 */
export type CombatActionVariant = "default" | "detailed";

/**
 * Eine Kampfaktion als reine Daten: Basis-Aktion plus Verstärkung durch Energie.
 * Schreibweise als Text: `A:t3,i4` ist ein Angriff mit Tempo 3 und Wirkung 4 (i von impact),
 * `A` entspricht `A:t0,i0`.
 */
export interface CombatActionData {
  base: CombatActionBase;
  /** Verstärkung Tempo (Standard: 0, ganze Zahl ab 0) */
  tempo?: number;
  /** Verstärkung Wirkung (Standard: 0, ganze Zahl ab 0) */
  impact?: number;
}

/** Energiebilanz einer Kampfaktion */
export interface CombatActionEnergy {
  /** Energie, die der Einsatz kostet */
  cost: number;
  /** Energie, die der Einsatz bringt */
  gain: number;
  /** gain minus cost */
  net: number;
}

export interface CombatActionArgs extends CombatActionData {
  /**
   * Optional: ID der HoverCard mit den Details (Tempo, Wirkung, Energie, Effekt).
   * Ohne `id` wird nur der Block gerendert. Die ID muss pro Seite eindeutig sein.
   */
  id?: string;
  /** Darstellung (Standard: "default") */
  variant?: CombatActionVariant;
  /**
   * Eigener Name der Aktion, z. B. "Kraftvoller Hieb". Erscheint nur in der HoverCard (und für Screenreader),
   * nicht im Block. Ohne Angabe nennt die HoverCard die Art mit Suffix, z. B. "Angriff (schnell, stark)".
   */
  name?: string;
  /** Aktion ist noch nicht erlernt: gestrichelter Rahmen, abgeblendet, aria-disabled */
  locked?: boolean;
  /** Hinweis für gesperrte Aktionen (erscheint in der HoverCard, braucht `id`) */
  lockedHint?: string;
  /** Grösse (Standard: "default") */
  size?: CombatActionSize;
  /**
   * Datastar-Expression für einen Entfernen-Button am Ende des Blocks (data-on:click).
   * Ohne Angabe wird kein Button gerendert.
   */
  onRemove?: string;
  /** Zusätzliche CSS-Klassen für den Block */
  class?: string;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
}
