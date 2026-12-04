import { CombatActionGroup } from "../../ui/combatactiongroup";
import { escapeHtml } from "../../utils/escapeHtml";
import { tw } from "../../utils/tw";
import type { PlannerCombo } from "./CombatPlanner.combos";
import { COMBAT_PLANNER_UID_PLACEHOLDER } from "./CombatPlanner.expressions";

/**
 * Wrapper einer erkannten Kombination: sitzt flach im Ziel (display: contents). Die Aktionen darin sind per
 * pointer-events abgeschaltet, damit die HoverCard der Gruppe übernimmt; der Entfernen-Button bleibt bedienbar.
 */
const comboWrapperTw = tw`contents [&_[data-slot=combat-action]]:pointer-events-none [&_[data-slot=combat-action]_button]:pointer-events-auto`;

/**
 * Vorlage einer Kombination: CombatActionGroup mit Platzhaltern, in die der Browser die vorhandenen
 * SortableItems des erkannten Abschnitts verschiebt (siehe `regroup()` in CombatPlanner.expressions.ts).
 */
export function CombatPlannerComboTemplate(args: { id: string; combo: PlannerCombo }): string {
  const { id, combo } = args;

  const group = CombatActionGroup({
    id: `${id}-combo-${combo.id}-${COMBAT_PLANNER_UID_PLACEHOLDER}`,
    name: combo.name,
    description: combo.description,
    actions: combo.actions,
    unlock: combo.unlock,
    mastery: combo.mastery,
    size: "sm",
    renderAction: () => `<span data-slot="combo-slot" class="contents"></span>`,
  });

  return `<template data-slot="combat-planner-combo-template" data-combo="${escapeHtml(combo.id)}"><div data-combo-group="${escapeHtml(combo.id)}" class="${comboWrapperTw}">${group}</div></template>`;
}
