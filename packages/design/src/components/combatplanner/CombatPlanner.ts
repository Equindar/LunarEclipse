import { Button } from "../../ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../../ui/card";
import { CombatAction, type CombatActionData, formatCombatActionCode } from "../../ui/combataction";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "../../ui/combobox";
import { DRAG_COPY_UID_PLACEHOLDER, DragCopy, DragCopySource, DragCopyTarget } from "../../ui/dragcopy";
import { Icon } from "../../ui/icon";
import { Input } from "../../ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemFooter, ItemHeader, ItemMedia, ItemTitle } from "../../ui/item";
import { Sortable, SortableItem } from "../../ui/sortable";
import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";

import {
    buildCombatPlannerAttributes,
    buildCombatPlannerCall,
    buildCombatPlannerPoolShow,
    COMBAT_PLANNER_ID_PATTERN,
    COMBAT_PLANNER_REMOVE_ACTION,
    COMBAT_PLANNER_REMOVE_PATTERN,
    COMBAT_PLANNER_UID_PLACEHOLDER,
    combatPlannerWeaponId,
    combatPlannerWeaponSignal,
    formatCombatPatternEnergy,
    formatCombatPlannerTotal,
} from "./CombatPlanner.expressions";
import type {
    CombatPlannerArgs,
    CombatPlannerPattern,
    CombatPlannerPoolAction,
    CombatPlannerWeapon,
} from "./CombatPlanner.types";

/*
 * Der Kampfplaner ist eine Eigenentwicklung. Er setzt Card, Item, Combobox, Input, Button, Sortable,
 * DragCopy und CombatAction zusammen. Hier entsteht nur Layout und Zusammenbau, die Logik steckt in
 * CombatPlanner.expressions.ts.
 */

export {
    formatCombatPatternEnergy,
    formatCombatPlannerTotal,
    summarizeCombatPattern
} from "./CombatPlanner.expressions";

const DEFAULT_TITLE = "Kampfplaner";
const DEFAULT_DESCRIPTION = "Waffe wählen, Aktionen in Muster ziehen und die Einsatzwahrscheinlichkeit festlegen.";

const sectionTitleTw = tw`text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase`;
const poolTw = tw`flex flex-wrap gap-2`;
const targetTw = tw`flex min-h-11 w-full flex-wrap items-center gap-2 rounded-md border border-dashed p-2 empty:before:text-muted-foreground empty:before:text-xs empty:before:content-['Aktionen_hierher_ziehen']`;
const totalTw = tw`text-sm font-semibold data-[valid=false]:text-amber-700 data-[valid=true]:text-green-700 dark:data-[valid=false]:text-amber-400 dark:data-[valid=true]:text-green-400`;
const barTw = tw`h-full rounded-full transition-[width] data-[valid=false]:bg-amber-500 data-[valid=true]:bg-green-600`;

function assertId(value: string, what: string): void {
  if (!COMBAT_PLANNER_ID_PATTERN.test(value)) {
    throw new Error(`Ungültiger ${what} für CombatPlanner: "${value}" (erlaubt: a-z, 0-9 und Bindestrich)`);
  }
}

/** Aktionen, die sich in ein Muster ziehen lassen: Codes der nicht gesperrten Pool-Aktionen */
function availableCodes(weapon: CombatPlannerWeapon): Set<string> {
  return new Set(weapon.actions.filter((action) => !action.locked).map((action) => formatCombatActionCode(action)));
}

/** Eintrag im Muster: SortableItem mit CombatAction und Entfernen-Button */
function patternItem(id: string, action: CombatActionData, suffix: string): string {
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

/** Ein Aktionsmuster als Item: Kopf mit Name, Wahrscheinlichkeit und Entfernen, Inhalt mit Ziel, Fuss mit Energie */
function renderPattern(args: {
  id: string;
  uid: string;
  name: string;
  chance: number;
  actions: CombatActionData[];
}): string {
  const { id, uid } = args;
  const chanceId = `${id}-chance-${uid}`;

  const items = args.actions.map((action, index) => patternItem(id, action, `${uid}-${index + 1}`)).join("");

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
      children: DragCopyTarget({ target: `${id}-muster-${uid}`, class: targetTw, children: items }),
    }),
  });

  const footer = ItemFooter({
    children: `<span data-slot="combat-planner-energy" class="text-muted-foreground text-xs">${escapeHtml(formatCombatPatternEnergy(args.actions))}</span>`,
  });

  return Item({ variant: "outline", attributes: { "data-pattern": true }, children: [header, content, footer] });
}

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
        template: patternItem(id, data, DRAG_COPY_UID_PLACEHOLDER),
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
 * Kampfplaner als Card: Charakter mit Waffenauswahl, Pool der möglichen Kampfaktionen und
 * Aktionsmuster mit Wahrscheinlichkeit. Funktioniert nur mit geladenem Datastar.
 * Die Waffe liegt im Signal der Combobox, den aktuellen Wert liefert das Event `combat-planner-change`.
 */
export function CombatPlanner(args: CombatPlannerArgs): string {
  assertId(args.id, "id");
  if (args.weapons.length === 0) throw new Error("`CombatPlanner` braucht mindestens eine Waffe");
  args.weapons.forEach((weapon) => assertId(weapon.value, "weapon.value"));

  const selected = args.weapons.find((weapon) => weapon.value === (args.weapon ?? args.weapons[0]!.value));
  if (!selected) throw new Error(`Unbekannte Waffe für CombatPlanner: "${String(args.weapon)}"`);

  const patterns: CombatPlannerPattern[] = args.patterns ?? [{ chance: 100, actions: [] }];
  patterns.forEach((pattern) => {
    if (!Number.isFinite(pattern.chance) || pattern.chance < 0 || pattern.chance > 100) {
      throw new Error(`Ungültige Wahrscheinlichkeit für CombatPlanner: ${String(pattern.chance)} (erlaubt: 0 bis 100)`);
    }
  });
  const available = availableCodes(selected);
  patterns.forEach((pattern) =>
    pattern.actions.forEach((action) => {
      const code = formatCombatActionCode(action);
      if (!available.has(code)) {
        throw new Error(`Aktion "${code}" steht für die Waffe "${selected.value}" nicht zur Verfügung`);
      }
    })
  );

  const { id } = args;
  const weaponId = combatPlannerWeaponId(id);
  const weaponSignal = combatPlannerWeaponSignal(id);
  const firstTarget = patterns.length > 0 ? `${id}-muster-p1` : "";
  const initials = args.character.initials ?? args.character.name.charAt(0).toUpperCase();

  const total = patterns.reduce((sum, pattern) => sum + pattern.chance, 0);
  const valid = total === 100;

  // Charakter mit Waffenauswahl
  const character = Item({
    variant: "muted",
    children: [
      ItemMedia({
        children: `<div aria-hidden="true" class="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full text-sm font-medium">${escapeHtml(initials)}</div>`,
      }),
      ItemContent({
        children: [
          ItemTitle({ children: escapeHtml(args.character.name) }),
          args.character.description ? ItemDescription({ children: escapeHtml(args.character.description) }) : "",
        ],
      }),
      ItemActions({
        children: [
          `<span class="text-muted-foreground text-xs">Angelegte Waffe</span>`,
          Combobox({
            id: weaponId,
            value: selected.value,
            label: selected.label,
            children: [
              ComboboxInput({ id: weaponId, placeholder: "Waffe wählen", class: "w-44", attributes: { "aria-label": "Angelegte Waffe" } }),
              ComboboxContent({
                id: weaponId,
                children: [
                  ComboboxEmpty({ children: "Keine Waffe gefunden" }),
                  ComboboxList({
                    id: weaponId,
                    children: args.weapons.map((weapon) =>
                      ComboboxItem({ id: weaponId, value: weapon.value, label: weapon.label, children: escapeHtml(weapon.label) })
                    ),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Pools, Muster und Vorlage für neue Muster
  const pools = args.weapons
    .map((weapon) =>
      renderPool({ id, weapon, selected: weapon.value === selected.value, weaponSignal, firstTarget })
    )
    .join("");

  const renderedPatterns = patterns
    .map((pattern, index) =>
      renderPattern({ id, uid: `p${index + 1}`, name: `Muster ${index + 1}`, chance: pattern.chance, actions: pattern.actions })
    )
    .join("");

  const patternTemplate = `<template data-slot="combat-planner-pattern-template">${renderPattern({
    id,
    uid: COMBAT_PLANNER_UID_PLACEHOLDER,
    name: "Muster",
    chance: 0,
    actions: [],
  })}</template>`;

  const body = DragCopy({
    id: `${id}-dnd`,
    class: "flex flex-col gap-6",
    children: [
      character,
      `<section aria-label="Verfügbare Kampfaktionen"><h3 class="${sectionTitleTw}">Verfügbare Kampfaktionen</h3><p class="text-muted-foreground mb-3 text-xs">A Angriff, V Verteidigung, N Nutzen, Na Nutzen aggressiv, Nv Nutzen defensiv. Tempo (t) und Wirkung (i) verstärken eine Aktion gegen Energie.</p>${pools}</section>`,
      `<section aria-label="Kampf-Aktionsmuster-Planer"><h3 class="${sectionTitleTw}">Kampf-Aktionsmuster-Planer</h3><div data-slot="combat-planner-patterns" class="flex flex-col gap-3">${renderedPatterns}</div><p data-slot="combat-planner-empty" class="text-muted-foreground text-sm"${patterns.length > 0 ? " hidden" : ""}>Noch kein Muster angelegt.</p>${patternTemplate}<p data-slot="combat-planner-note" role="status" aria-live="polite" class="text-muted-foreground mt-2 min-h-5 text-xs"></p></section>`,
    ],
  });

  const footer = CardFooter({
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

  return Card({
    class: cn("w-full max-w-4xl", args.class),
    attributes: {
      ...args.attributes,
      ...buildCombatPlannerAttributes({ id, weapon: selected.value, weaponSignal, onChange: args.onChange }),
    },
    children: [
      CardHeader({
        children: [
          CardTitle({ children: escapeHtml(args.title ?? DEFAULT_TITLE) }),
          CardDescription({ children: escapeHtml(args.description ?? DEFAULT_DESCRIPTION) }),
        ],
      }),
      CardContent({ children: body }),
      footer,
    ],
  });
}
