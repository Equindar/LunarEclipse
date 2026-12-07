import { CombatAction, type CombatActionData, formatCombatActionCode } from "../../ui/combataction";
import { DRAG_COPY_UID_PLACEHOLDER, DragCopySource } from "../../ui/dragcopy";
import { renderAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { buildCombatPlannerPoolShow } from "./CombatPlanner.expressions";
import { combatPlannerSectionTitleTw } from "./CombatPlanner.styles";
import type { CombatPlannerPoolAction, CombatPlannerWeapon } from "./CombatPlanner.types";
import { CombatPlannerPatternEntry } from "./CombatPlannerPatternEntry";

const poolTw = tw`flex flex-wrap gap-2`;

/** Pool einer Waffe: Quellen für das Ziehen. Nur der Pool der ausgewählten Waffe ist sichtbar. */
function renderPool(args: {
  id: string;
  weapon: CombatPlannerWeapon;
  selected: boolean;
  weaponSignal: string;
  firstTarget: string;
}): string {
  const { id, weapon } = args;

  const sources = weapon.actions
    .map((action: CombatPlannerPoolAction, index) => {
      const data: CombatActionData = { base: action.base, tempo: action.tempo, impact: action.impact };

      return DragCopySource({
        value: formatCombatActionCode(data),
        template: CombatPlannerPatternEntry(id, data, DRAG_COPY_UID_PLACEHOLDER),
        defaultTarget: args.firstTarget || undefined,
        disabled: !!action.locked,
        children: CombatAction({
          ...data,
          name: action.name,
          locked: action.locked,
          lockedHint: action.lockedHint,
          size: "sm",
          id: `${id}-pool-${weapon.value}-${index}`,
        }),
      });
    })
    .join("");

  const attrs = {
    "data-slot": "combat-planner-pool",
    "data-weapon": weapon.value,
    "data-show": buildCombatPlannerPoolShow(args.weaponSignal, weapon.value),
    role: "group",
    "aria-label": `Kampfaktionen: ${weapon.label}`,
    style: args.selected ? undefined : "display: none",
    class: poolTw,
  };

  return `<div${renderAttributes(attrs)}>${sources}</div>`;
}

/** Abschnitt "Verfügbare Kampfaktionen": Legende und die Pools aller Waffen */
export function CombatPlannerPoolSection(args: {
  id: string;
  weapons: CombatPlannerWeapon[];
  selected: CombatPlannerWeapon;
  weaponSignal: string;
  firstTarget: string;
}): string {
  const pools = args.weapons
    .map((weapon) =>
      renderPool({
        id: args.id,
        weapon,
        selected: weapon.value === args.selected.value,
        weaponSignal: args.weaponSignal,
        firstTarget: args.firstTarget,
      })
    )
    .join("");

  return `<section aria-label="Verfügbare Kampfaktionen"><h3 class="${combatPlannerSectionTitleTw}">Verfügbare Kampfaktionen</h3><p class="text-muted-foreground mb-3 text-xs">A Angriff, V Verteidigung, N Nutzen, Na Nutzen aggressiv, Nv Nutzen defensiv. Tempo (t) und Wirkung (i) verstärken eine Aktion gegen Energie.</p>${pools}</section>`;
}
