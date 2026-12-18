import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import { DragCopy } from "../../ui/dragcopy";
import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { combosForWeapon } from "./CombatPlanner.combos";

import { buildCombatPlannerAttributes, combatPlannerWeaponSignal } from "./CombatPlanner.expressions";
import type { CombatPlannerArgs } from "./CombatPlanner.types";
import { resolveCombatPlanner } from "./CombatPlanner.validation";
import { CombatPlannerCharacterItem } from "./CombatPlannerCharacterItem";
import { CombatPlannerFooter } from "./CombatPlannerFooter";
import { CombatPlannerPatternList } from "./CombatPlannerPatternList";
import { CombatPlannerPoolSection } from "./CombatPlannerPoolSection";

/*
 * Der Kampfplaner ist eine Eigenentwicklung. Er setzt Card, Item, Combobox, Input, Button, Sortable,
 * DragCopy und CombatAction zusammen. Hier entsteht nur der Zusammenbau der Card; die Teile stehen in
 * CombatPlanner*.ts (Charakter, Pool, Musterliste, Fuss), die Prüfung in CombatPlanner.validation.ts und die
 * Logik im Browser in CombatPlanner.expressions.ts.
 */

export {
    formatCombatPatternEnergy,
    formatCombatPlannerTotal,
    summarizeCombatPattern
} from "./CombatPlanner.expressions";

const DEFAULT_TITLE = "Kampfplaner";
const DEFAULT_DESCRIPTION = "Waffe wählen, Aktionen in Muster ziehen und die Einsatzwahrscheinlichkeit festlegen.";

/**
 * Kampfplaner als Card: Charakter mit Waffenauswahl, Pool der möglichen Kampfaktionen und
 * Aktionsmuster mit Wahrscheinlichkeit. Funktioniert nur mit geladenem Datastar.
 * Die Waffe liegt im Signal der Combobox, den aktuellen Wert liefert das Event `combat-planner-change`.
 * Bekannte Kombinationen (`combos`) erkennt der Browser im Muster und zeigt sie als CombatActionGroup.
 */
export function CombatPlanner(args: CombatPlannerArgs): string {
  const { selected, patterns, combos } = resolveCombatPlanner(args);

  const { id } = args;
  const weaponSignal = combatPlannerWeaponSignal(id);
  const firstTarget = patterns.length > 0 ? `${id}-muster-p1` : "";

  const body = DragCopy({
    id: `${id}-dnd`,
    class: "flex flex-col gap-6",
    children: [
      CombatPlannerCharacterItem({ id, character: args.character, weapons: args.weapons, selected }),
      CombatPlannerPoolSection({ id, weapons: args.weapons, combos, selected, weaponSignal, firstTarget }),
      CombatPlannerPatternList({ id, patterns, combos }),
    ],
  });

  const clientCombos = combos.map(({ id: comboId, steps, locked }) => ({
    id: comboId,
    steps,
    locked,
    weapons: args.weapons
      .filter((weapon) => combosForWeapon(combos, weapon).some((combo) => combo.id === comboId))
      .map((weapon) => weapon.value),
  }));

  return Card({
    class: cn("w-full max-w-4xl", args.class),
    attributes: {
      ...args.attributes,
      ...buildCombatPlannerAttributes({
        id,
        weapon: selected.value,
        weaponSignal,
        combos: clientCombos,
        onChange: args.onChange,
      }),
    },
    children: [
      CardHeader({
        children: [
          CardTitle({ children: escapeHtml(args.title ?? DEFAULT_TITLE) }),
          CardDescription({ children: escapeHtml(args.description ?? DEFAULT_DESCRIPTION) }),
        ],
      }),
      CardContent({ children: body }),
      CombatPlannerFooter({ patterns }),
    ],
  });
}
