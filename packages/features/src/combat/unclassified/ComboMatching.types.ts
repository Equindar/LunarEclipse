/** Kombination als Abfolge von Aktions-Codes, z. B. ["Na", "A", "A:i3"] */
export interface ComboDefinition {
  id: string;
  /** Codes in zeitlicher Reihenfolge, Vergleich ist exakt (A:t3 ist nicht A) */
  steps: readonly string[];
  /** Noch nicht erlernt: verliert bei sonst gleicher Länge gegen erlernte Kombinationen */
  locked?: boolean;
  /** Höherer Wert gewinnt bei sonst gleicher Rangfolge */
  priority?: number;
}

export interface ComboMatch<C extends ComboDefinition = ComboDefinition> {
  combo: C;
  start: number;
  /** exklusiv */
  end: number;
}

export type PatternSegment<C extends ComboDefinition = ComboDefinition> =
  | { type: "action"; index: number }
  | { type: "group"; combo: C; start: number; end: number };
