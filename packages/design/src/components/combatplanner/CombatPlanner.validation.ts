import { formatCombatActionCode } from "../../ui/combataction";
import { type PlannerCombo, toPlannerCombos } from "./CombatPlanner.combos";
import { COMBAT_PLANNER_ID_PATTERN } from "./CombatPlanner.expressions";
import type { CombatPlannerArgs, CombatPlannerPattern, CombatPlannerWeapon } from "./CombatPlanner.types";

/**
 * Prüfung und Normalisierung der Args des Planers.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 */

export function assertCombatPlannerId(value: string, what: string): void {
  if (!COMBAT_PLANNER_ID_PATTERN.test(value)) {
    throw new Error(`Ungültiger ${what} für CombatPlanner: "${value}" (erlaubt: a-z, 0-9 und Bindestrich)`);
  }
}

/** Aktionen, die sich in ein Muster ziehen lassen: Codes der nicht gesperrten Pool-Aktionen */
function availableCodes(weapon: CombatPlannerWeapon): Set<string> {
  return new Set(weapon.actions.filter((action) => !action.locked).map((action) => formatCombatActionCode(action)));
}

export interface ResolvedCombatPlanner {
  /** Ausgewählte Waffe */
  selected: CombatPlannerWeapon;
  /** Muster (Standard: ein leeres Muster mit 100 %) */
  patterns: CombatPlannerPattern[];
  /** Kombinationen im Format des Matchings */
  combos: PlannerCombo[];
}

export function resolveCombatPlanner(args: CombatPlannerArgs): ResolvedCombatPlanner {
  assertCombatPlannerId(args.id, "id");
  if (args.weapons.length === 0) throw new Error("`CombatPlanner` braucht mindestens eine Waffe");
  args.weapons.forEach((weapon) => assertCombatPlannerId(weapon.value, "weapon.value"));

  const selected = args.weapons.find((weapon) => weapon.value === (args.weapon ?? args.weapons[0]!.value));
  if (!selected) throw new Error(`Unbekannte Waffe für CombatPlanner: "${String(args.weapon)}"`);

  const patterns: CombatPlannerPattern[] = args.patterns ?? [{ chance: 100, actions: [] }];
  patterns.forEach((pattern) => {
    if (!Number.isFinite(pattern.chance) || pattern.chance < 0 || pattern.chance > 100) {
      throw new Error(`Ungültige Wahrscheinlichkeit für CombatPlanner: ${String(pattern.chance)} (erlaubt: 0 bis 100)`);
    }
  });
  const available = availableCodes(selected);
  patterns.forEach((pattern) =>
    pattern.actions.forEach((action) => {
      const code = formatCombatActionCode(action);
      if (!available.has(code)) {
        throw new Error(`Aktion "${code}" steht für die Waffe "${selected.value}" nicht zur Verfügung`);
      }
    })
  );

  const combos = toPlannerCombos(args.combos);
  combos.forEach((combo) => assertCombatPlannerId(combo.id, "combo.id"));
  if (new Set(combos.map((combo) => combo.id)).size !== combos.length) {
    throw new Error("`CombatPlanner` braucht eindeutige ids für die Kombinationen");
  }

  return { selected, patterns, combos };
}
