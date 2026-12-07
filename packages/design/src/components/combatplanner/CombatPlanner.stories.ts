import type { Meta, StoryObj } from "@storybook/html-vite";

import { CombatPlanner } from "./CombatPlanner";
import type { CombatPlannerArgs, CombatPlannerWeapon } from "./CombatPlanner.types";

const WEAPONS: CombatPlannerWeapon[] = [
  {
    value: "wooden-dagger",
    label: "Holz-Dolch (Training)",
    actions: [
      { base: "A", },
      { base: "A", tempo: 1 },
      { base: "A", impact: 3 },
      { base: "V", },
      { base: "V", tempo: 1 },
      { base: "N", },
      { base: "N", tempo: 1, impact: 1 },
      { base: "Na", tempo: 1, impact: 1 },

    ],
  },
  {
    value: "dagger",
    label: "Dolch",
    actions: [
      { base: "A", tempo: 4 },
      { base: "A", tempo: 3, impact: 1 },
      { base: "V", tempo: 3, impact: 1 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 1 },
      { base: "Nv", tempo: 1, impact: 1 },
    ],
  },
  {
    value: "schwert",
    label: "Schwert",
    actions: [
      { base: "A", tempo: 2, impact: 2 },
      { base: "A", tempo: 2, impact: 1 },
      { base: "V", tempo: 2, impact: 2 },
      { base: "V", tempo: 1, impact: 3 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 1 },
      { base: "Nv", impact: 2 },
    ],
  },
  {
    value: "axt",
    label: "Axt",
    actions: [
      { base: "A", tempo: 1, impact: 5 },
      { base: "A", tempo: 1, impact: 4 },
      { base: "V", tempo: 1, impact: 4 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 2 },
      { base: "Nv", tempo: 1, impact: 2 },
    ],
  },
];

const CHARACTER = { name: "Kaelen", description: "Level 12, Kämpfer" };

const meta: Meta<CombatPlannerArgs> = {
  title: "Components/Combat/CombatPlanner",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Kampfplaner als Card: Charakter mit Waffenauswahl, Pool der möglichen Kampfaktionen (A, V, N, Na, Nv, verstärkt durch Tempo und Wirkung) und mehrere Aktionsmuster mit Einsatzwahrscheinlichkeit. Aktionen werden aus dem Pool in ein Muster gezogen (DragCopy) und dort umsortiert (Sortable). Je Muster zeigt der Planer die Netto-Energie und die nötige Startenergie, darunter die Summe der Wahrscheinlichkeiten. Funktioniert nur mit geladenem Datastar. Das Event `combat-planner-change` liefert bei jeder Änderung Waffe, Muster und Wahrscheinlichkeiten.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    weapon: { control: "select", options: WEAPONS.map((weapon) => weapon.value) },
    title: { control: "text" },
    description: { control: "text" },
    onChange: { control: "text" },
    class: { control: "text" },
  },
  args: {
    id: "combat-planner-playground",
    character: CHARACTER,
    weapons: WEAPONS,
    weapon: "schwert",
    patterns: [
      {
        chance: 60,
        actions: [
          { base: "A", tempo: 2, impact: 2 },
          { base: "A", tempo: 2, impact: 1 },
          { base: "V", tempo: 2, impact: 2 },
        ],
      },
      {
        chance: 40,
        actions: [
          { base: "Nv", impact: 2 },
          { base: "V", tempo: 1, impact: 3 },
          { base: "Na", tempo: 1, impact: 1 },
        ],
      },
    ],
    combos: [
      { id: "n-a-a", name: "Nachsetzen", weapons: ["schwert"], actions: [{ base: "N" }, { base: "A" }, { base: "A" }], unlock: { current: 10, total: 10 } },
      { id: "a-n-a", name: "Wechselschlag", actions: [{ base: "A" }, { base: "N" }, { base: "A" }], unlock: { current: 4, total: 10 } },
      { id: "n-a-a3", name: "Aufgeladener Schlag", actions: [{ base: "N" }, { base: "A" }, { base: "A", impact: 3 }], unlock: { current: 10, total: 10 }, mastery: 105 },
    ],
  },
  render: (args) => CombatPlanner(args),
};

export default meta;
type Story = StoryObj<CombatPlannerArgs>;

export const Playground: Story = {};

/** Ohne Angaben startet ein leeres Muster mit 100 % */
export const Empty: Story = {
  args: { id: "combat-planner-empty", patterns: undefined },
};

/** Ohne Muster: "Muster hinzufügen" legt das erste an */
export const NoPatterns: Story = {
  args: { id: "combat-planner-no-patterns", patterns: [] },
};

/** Axt: wenige, langsame Aktionen mit viel Wirkung */
export const Axe: Story = {
  args: {
    id: "combat-planner-axe",
    weapon: "axt",
    patterns: [
      {
        chance: 100,
        actions: [
          { base: "N", tempo: 1 },
          { base: "A", tempo: 1, impact: 5 },
        ],
      },
    ],
  },
};
