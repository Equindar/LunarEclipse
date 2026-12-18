import { Tabs, TabsContent, TabsList, TabsTrigger } from "../..";
import { CombatAction, type CombatActionData, formatCombatActionCode } from "../../ui/combataction";
import { CombatActionGroup } from "../../ui/combatactiongroup";
import { DRAG_COPY_UID_PLACEHOLDER, DragCopySource } from "../../ui/dragcopy";
import { renderAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { combosForWeapon, type PlannerCombo } from "./CombatPlanner.combos";
import { buildCombatPlannerPoolShow } from "./CombatPlanner.expressions";
import type { CombatPlannerPoolAction, CombatPlannerWeapon } from "./CombatPlanner.types";
import { CombatPlannerPatternEntry } from "./CombatPlannerPatternEntry";

const poolTw = tw`flex flex-wrap gap-2`;
const comboPoolTw = tw`flex flex-wrap gap-3`;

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

/**
 * Verfügbare Angriffsmuster einer Waffe: die erlernten Kombinationen als CombatActionGroup, ziehbar wie die Aktionen.
 * Beim Ablegen kopiert eine Quelle die Aktionen der Kombination in das Muster; `regroup()` bildet daraus wieder die Gruppe.
 * Gesperrte Kombinationen erscheinen hier nicht, sie zeigt nur die Gruppe im Muster mit ihrem Fortschritt.
 */
function renderComboPool(args: {
  id: string;
  weapon: CombatPlannerWeapon;
  combos: PlannerCombo[];
  selected: boolean;
  weaponSignal: string;
  firstTarget: string;
}): string {
  const { id, weapon } = args;
  const learned = args.combos.filter((combo) => !combo.locked);
  if (learned.length === 0) return "";

  const sources = learned
    .map((combo) =>
      DragCopySource({
        value: `combo:${combo.id}`,
        template: combo.actions
          .map((action, index) => CombatPlannerPatternEntry(id, action, `${DRAG_COPY_UID_PLACEHOLDER}-${index + 1}`))
          .join(""),
        defaultTarget: args.firstTarget || undefined,
        children: CombatActionGroup({
          id: `${id}-pool-${weapon.value}-combo-${combo.id}`,
          name: combo.name,
          description: combo.description,
          actions: combo.actions,
          unlock: combo.unlock,
          mastery: combo.mastery,
          size: "sm",
        }),
      })
    )
    .join("");

  const attrs = {
    "data-slot": "combat-planner-combo-pool",
    "data-weapon": weapon.value,
    "data-show": buildCombatPlannerPoolShow(args.weaponSignal, weapon.value),
    "aria-label": `Verfügbare Angriffsmuster: ${weapon.label}`,
    style: args.selected ? undefined : "display: none",
  };

  return `<section${renderAttributes(attrs)}><div class="${comboPoolTw}">${sources}</div></section>`;
}

const TAB_ACTIONS = "actions";
const TAB_COMBOS = "combos";

/** Tabs "Verfügbare Kampfaktionen" (vorselektiert) und "Verfügbare Angriffsmuster": die Pools aller Waffen, sichtbar ist der der gewählten */
export function CombatPlannerPoolSection(args: {
  id: string;
  weapons: CombatPlannerWeapon[];
  combos: PlannerCombo[];
  selected: CombatPlannerWeapon;
  weaponSignal: string;
  firstTarget: string;
}): string {
  const { id, weaponSignal, firstTarget } = args;
  const tabsId = `${id}-pool-tabs`;

  const pools = args.weapons
    .map((weapon) =>
      renderPool({ id, weapon, selected: weapon.value === args.selected.value, weaponSignal, firstTarget })
    )
    .join("");

  const comboPools = args.weapons
    .map((weapon) =>
      renderComboPool({
        id,
        weapon,
        combos: combosForWeapon(args.combos, weapon),
        selected: weapon.value === args.selected.value,
        weaponSignal,
        firstTarget,
      })
    )
    .join("");

  return Tabs({
    id: tabsId,
    defaultValue: TAB_ACTIONS,
    orientation: "horizontal",
    children:
      TabsList({
        children:
          TabsTrigger({ tabsId, value: TAB_ACTIONS, children: "Verfügbare Kampfaktionen" }) +
          TabsTrigger({ tabsId, value: TAB_COMBOS, children: "Verfügbare Angriffsmuster" }),
      }) +
      TabsContent({ tabsId, value: TAB_ACTIONS, children: pools }) +
      TabsContent({ tabsId, value: TAB_COMBOS, children: comboPools }),
  });
}
