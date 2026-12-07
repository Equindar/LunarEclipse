import { Button } from "../../ui/button";
import { CardFooter } from "../../ui/card";
import { escapeHtml } from "../../utils/escapeHtml";
import { tw } from "../../utils/tw";
import { buildCombatPlannerCall, formatCombatPlannerTotal } from "./CombatPlanner.expressions";
import type { CombatPlannerPattern } from "./CombatPlanner.types";

const totalTw = tw`text-sm font-semibold data-[valid=false]:text-amber-700 data-[valid=true]:text-green-700 dark:data-[valid=false]:text-amber-400 dark:data-[valid=true]:text-green-400`;
const barTw = tw`h-full rounded-full transition-[width] data-[valid=false]:bg-amber-500 data-[valid=true]:bg-green-600`;

/** Fuss der Card: Summe der Wahrscheinlichkeiten mit Balken und die Buttons für Verteilen und Hinzufügen */
export function CombatPlannerFooter(args: { patterns: CombatPlannerPattern[] }): string {
  const total = args.patterns.reduce((sum, pattern) => sum + pattern.chance, 0);
  const valid = total === 100;

  return CardFooter({
    class: "border-t flex-wrap gap-3",
    children: [
      `<span data-slot="combat-planner-total" data-valid="${valid}" class="${totalTw}">${escapeHtml(formatCombatPlannerTotal(total))}</span>`,
      `<div class="bg-muted h-2 min-w-32 flex-1 overflow-hidden rounded-full" aria-hidden="true"><div data-slot="combat-planner-bar" data-valid="${valid}" class="${barTw}" style="width: ${Math.min(total, 100)}%"></div></div>`,
      Button({
        variant: "outline",
        size: "sm",
        attributes: { type: "button", "data-on:click": buildCombatPlannerCall("normalize") },
        children: "Auf 100 % verteilen",
      }),
      Button({
        variant: "outline",
        size: "sm",
        attributes: { type: "button", "data-on:click": buildCombatPlannerCall("addPattern") },
        children: "Muster hinzufügen",
      }),
    ],
  });
}
