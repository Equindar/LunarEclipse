import { CombatAction, type CombatActionData, formatCombatActionCode } from "../../ui/combataction";
import { SortableItem } from "../../ui/sortable";
import { COMBAT_PLANNER_REMOVE_ACTION } from "./CombatPlanner.expressions";

/** Eintrag im Muster: SortableItem mit CombatAction und Entfernen-Button */
export function CombatPlannerPatternEntry(id: string, action: CombatActionData, suffix: string): string {
  return SortableItem({
    value: `${formatCombatActionCode(action)}#${suffix}`,
    asHandle: true,
    children: CombatAction({
      base: action.base,
      tempo: action.tempo,
      impact: action.impact,
      size: "sm",
      id: `${id}-ca-${suffix}`,
      onRemove: COMBAT_PLANNER_REMOVE_ACTION,
    }),
  });
}
