import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "../../ui/combobox";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "../../ui/item";
import { escapeHtml } from "../../utils/escapeHtml";
import { combatPlannerWeaponId } from "./CombatPlanner.expressions";
import type { CombatPlannerCharacter, CombatPlannerWeapon } from "./CombatPlanner.types";

/** Charakter mit Waffenauswahl */
export function CombatPlannerCharacterItem(args: {
  id: string;
  character: CombatPlannerCharacter;
  weapons: CombatPlannerWeapon[];
  selected: CombatPlannerWeapon;
}): string {
  const { character, weapons, selected } = args;
  const weaponId = combatPlannerWeaponId(args.id);
  const initials = character.initials ?? character.name.charAt(0).toUpperCase();

  return Item({
    variant: "muted",
    children: [
      ItemMedia({
        children: `<div aria-hidden="true" class="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full text-sm font-medium">${escapeHtml(initials)}</div>`,
      }),
      ItemContent({
        children: [
          ItemTitle({ children: escapeHtml(character.name) }),
          character.description ? ItemDescription({ children: escapeHtml(character.description) }) : "",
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
                    children: weapons.map((weapon) =>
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
}
