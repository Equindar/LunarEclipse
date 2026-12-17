import type { PlannerCombo } from "./CombatPlanner.combos";
import { COMBAT_PLANNER_UID_PLACEHOLDER } from "./CombatPlanner.expressions";
import { combatPlannerSectionTitleTw } from "./CombatPlanner.styles";
import type { CombatPlannerPattern } from "./CombatPlanner.types";
import { CombatPlannerComboTemplate } from "./CombatPlannerComboTemplate";
import { CombatPlannerPatternItem } from "./CombatPlannerPatternItem";

/**
 * Abschnitt "Kampf-Aktionsmuster-Planer": die Muster, der Leer-Hinweis, die Vorlagen für neue Muster und
 * Kombinationen sowie die Statuszeile für Hinweise.
 */
export function CombatPlannerPatternList(args: {
  id: string;
  patterns: CombatPlannerPattern[];
  combos: PlannerCombo[];
}): string {
  const { id, patterns, combos } = args;

  const items = patterns
    .map((pattern, index) =>
      CombatPlannerPatternItem({
        id,
        uid: `p${index + 1}`,
        name: `Muster ${index + 1}`,
        chance: pattern.chance,
        actions: pattern.actions,
      })
    )
    .join("");

  const patternTemplate = `<template data-slot="combat-planner-pattern-template">${CombatPlannerPatternItem({
    id,
    uid: COMBAT_PLANNER_UID_PLACEHOLDER,
    name: "Muster",
    chance: 0,
    actions: [],
  })}</template>`;

  const comboTemplates = combos.map((combo) => CombatPlannerComboTemplate({ id, combo })).join("");

  return `<section aria-label="Kampf-Aktionsmuster-Planer"><h3 class="${combatPlannerSectionTitleTw}">Kampf-Aktionsmuster-Planer</h3><div data-slot="combat-planner-patterns" class="flex flex-col gap-3">${items}</div><p data-slot="combat-planner-empty" class="text-muted-foreground text-sm"${patterns.length > 0 ? " hidden" : ""}>Noch kein Muster angelegt.</p>${patternTemplate}${comboTemplates}<p data-slot="combat-planner-note" role="status" aria-live="polite" class="text-muted-foreground mt-2 min-h-5 text-xs"></p></section>`;
}
