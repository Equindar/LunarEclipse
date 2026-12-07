import type { ComboDefinition } from "@lunareclipse/features/combat";
import { formatCombatActionCode } from "../../ui/combataction";
import { isCombatActionGroupLocked } from "../../ui/combatactiongroup";
import type { CombatPlannerCombo, CombatPlannerWeapon } from "./CombatPlanner.types";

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

/** Codes der nicht gesperrten Pool-Aktionen einer Waffe: nur diese lassen sich in ein Muster ziehen */
export function availableCombatPlannerCodes(weapon: CombatPlannerWeapon): Set<string> {
  return new Set(weapon.actions.filter((action) => !action.locked).map((action) => formatCombatActionCode(action)));
}

/** Kombinationen, die unter der Waffe gelten: für die Waffe freigegeben und mit lauter verfügbaren Aktionen */
export function combosForWeapon(combos: readonly PlannerCombo[], weapon: CombatPlannerWeapon): PlannerCombo[] {
  const available = availableCombatPlannerCodes(weapon);
  return combos.filter(
    (combo) =>
      (!combo.weapons || combo.weapons.includes(weapon.value)) && combo.steps.every((step) => available.has(step)),
  );
}
