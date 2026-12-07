import { Button } from "../../ui/button";
import type { CombatActionData } from "../../ui/combataction";
import { DragCopyTarget } from "../../ui/dragcopy";
import { Icon } from "../../ui/icon";
import { Input } from "../../ui/input";
import { Item, ItemContent, ItemFooter, ItemHeader } from "../../ui/item";
import { Sortable } from "../../ui/sortable";
import { escapeHtml } from "../../utils/escapeHtml";
import { tw } from "../../utils/tw";
import { COMBAT_PLANNER_REMOVE_PATTERN, formatCombatPatternEnergy } from "./CombatPlanner.expressions";
import { CombatPlannerPatternEntry } from "./CombatPlannerPatternEntry";

const targetTw = tw`flex min-h-11 w-full flex-wrap items-center gap-2 rounded-md border border-dashed p-2 empty:before:text-muted-foreground empty:before:text-xs empty:before:content-['Aktionen_hierher_ziehen']`;

/** Ein Aktionsmuster als Item: Kopf mit Name, Wahrscheinlichkeit und Entfernen, Inhalt mit Ziel, Fuss mit Energie */
export function CombatPlannerPatternItem(args: {
  id: string;
  uid: string;
  name: string;
  chance: number;
  actions: CombatActionData[];
}): string {
  const { id, uid } = args;
  const chanceId = `${id}-chance-${uid}`;

  const entries = args.actions
    .map((action, index) => CombatPlannerPatternEntry(id, action, `${uid}-${index + 1}`))
    .join("");

  const header = ItemHeader({
    children: [
      `<span data-slot="combat-planner-pattern-name" class="text-sm font-semibold">${escapeHtml(args.name)}</span>`,
      `<div class="ml-auto flex items-center gap-2"><label for="${chanceId}" class="text-muted-foreground text-xs">Wahrscheinlichkeit</label>${Input({
        type: "number",
        id: chanceId,
        value: String(args.chance),
        class: "h-8 w-20 text-right",
        attributes: { "data-chance": true, min: 0, max: 100, step: 1 },
      })}<span class="text-muted-foreground text-sm" aria-hidden="true">%</span>${Button({
        variant: "ghost",
        size: "icon",
        class: "size-8",
        attributes: { type: "button", "aria-label": "Muster entfernen", "data-on:click": COMBAT_PLANNER_REMOVE_PATTERN },
        children: Icon({ name: "close" }),
      })}</div>`,
    ],
  });

  const content = ItemContent({
    class: "w-full flex-none",
    children: Sortable({
      id: `${id}-sortable-${uid}`,
      orientation: "mixed",
      children: DragCopyTarget({ target: `${id}-muster-${uid}`, class: targetTw, children: entries }),
    }),
  });

  const footer = ItemFooter({
    children: `<span data-slot="combat-planner-energy" class="text-muted-foreground text-xs">${escapeHtml(formatCombatPatternEnergy(args.actions))}</span>`,
  });

  return Item({ variant: "outline", attributes: { "data-pattern": true }, children: [header, content, footer] });
}
