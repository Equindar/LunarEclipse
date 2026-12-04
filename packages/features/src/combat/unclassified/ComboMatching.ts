import type { ComboDefinition, ComboMatch, PatternSegment } from "./ComboMatching.types";

function matchesAt(codes: readonly string[], combo: ComboDefinition, start: number): boolean {
  if (start + combo.steps.length > codes.length) return false;
  return combo.steps.every((step, offset) => step === codes[start + offset]);
}

/** Vergleich über Code-Einheiten, damit die Browser-Fassung identisch sortiert */
const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Rangfolge bei gleicher Startposition: länger, erlernt vor gesperrt, höhere priority, id */
function byPrecedence(a: ComboDefinition, b: ComboDefinition): number {
  return (
    b.steps.length - a.steps.length ||
    Number(a.locked ?? false) - Number(b.locked ?? false) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    compareIds(a.id, b.id)
  );
}

/**
 * Sucht Kombinationen von links nach rechts. Jede Aktion gehört höchstens zu einer Gruppe:
 * nach einem Treffer geht die Suche hinter der Gruppe weiter, überlappende Treffer entstehen nie.
 */
export function findComboMatches<C extends ComboDefinition>(
  codes: readonly string[],
  combos: readonly C[],
): ComboMatch<C>[] {
  const candidates = combos.filter((combo) => combo.steps.length > 0).sort(byPrecedence);
  const matches: ComboMatch<C>[] = [];

  let cursor = 0;
  while (cursor < codes.length) {
    const hit = candidates.find((combo) => matchesAt(codes, combo, cursor));
    if (hit) {
      const end = cursor + hit.steps.length;
      matches.push({ combo: hit, start: cursor, end });
      cursor = end;
    } else {
      cursor += 1;
    }
  }
  return matches;
}

/** Teilt ein Muster in Einzelaktionen und Gruppen auf, in der Reihenfolge des Musters. */
export function segmentPattern<C extends ComboDefinition>(
  codes: readonly string[],
  combos: readonly C[],
): PatternSegment<C>[] {
  const segments: PatternSegment<C>[] = [];
  let cursor = 0;

  const pushSingles = (until: number) => {
    for (; cursor < until; cursor += 1) segments.push({ type: "action", index: cursor });
  };

  for (const { combo, start, end } of findComboMatches(codes, combos)) {
    pushSingles(start);
    segments.push({ type: "group", combo, start, end });
    cursor = end;
  }
  pushSingles(codes.length);

  return segments;
}
