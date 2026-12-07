import type { ComboDefinition } from "@lunareclipse/features/combat";
import { formatCombatActionCode } from "../../ui/combataction";
import { isCombatActionGroupLocked } from "../../ui/combatactiongroup";
import type { CombatPlannerCombo } from "./CombatPlanner.types";

/** Kombination mit den Feldern des Planers und denen des Matchings */
export type PlannerCombo = CombatPlannerCombo & ComboDefinition;

/**
 * Wandelt die Kombinationen des Planers in das Format des Matchings um: Schritte als Codes, gesperrt wie in der Gruppe.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 */
export function toPlannerCombos(combos: CombatPlannerCombo[] = []): PlannerCombo[] {
  return combos.map((combo) => {
    if (combo.actions.length === 0) {
      throw new Error(`Kombination "${combo.id}" für CombatPlanner braucht mindestens eine Aktion`);
    }
    return {
      ...combo,
      steps: combo.actions.map(formatCombatActionCode),
      locked: isCombatActionGroupLocked(combo.unlock),
    };
  });
}
