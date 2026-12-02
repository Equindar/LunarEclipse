import type { Meta, StoryObj } from "@storybook/html-vite";
import { type CombatActionData, formatCombatActionEnergy } from "../combataction";
import {
    calcCombatActionGroupEnergy,
    CombatActionGroup,
    formatCombatActionGroupCode,
    parseCombatActionGroupCode,
} from "./CombatActionGroup";
import type { CombatActionGroupArgs } from "./CombatActionGroup.types";

const chargedStrike: CombatActionData[] = [{ base: "Na" }, { base: "A" }, { base: "A", impact: 3 }];
const chargedStrikeDescription = "Erst Kraft sammeln, dann zwei Hiebe, der zweite mit voller Wucht.";

const row = (content: string[]): string => `<div class="flex flex-wrap items-start gap-4">${content.join("")}</div>`;

const meta: Meta<CombatActionGroupArgs> = {
  title: "UI-Library/CombatActionGroup",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Kombination mehrerer Kampfaktionen als Gruppe: die Aktionen in einem Container (optional mit Pfeilen dazwischen), darunter der Name. Gedacht für erlernte Kombinationen aus dem Pattern-Matching, z. B. \"Aufgeladener Schlag\" (`Na + A + A:i3`). Eigenentwicklung auf Basis von CombatAction. Die Umrandung kennt zwei Zustände: `locked` (noch nicht erlernt, gestrichelt und gedämpft) und `active` (leuchtet dezent und pulsiert, Zustand im Attribut `data-active`). Mit `id` bekommt die Gruppe eine HoverCard (Name, Beschreibung, Lernfortschritt bei `locked` als SegmentedProgress mit den Stufen Anfänger, Fortgeschritten und Experte, Gesamt-Energie), die einzelnen Aktionen zeigen keine eigene. Die HoverCard funktioniert nur mit geladenem Datastar. Die Schreibweise der Kombination steht als reine Funktionen (`formatCombatActionGroupCode`, `parseCombatActionGroupCode`) zur Verfügung.",
      },
    },
  },
  argTypes: {
    name: { control: "text" },
    actions: { control: "object" },
    description: { control: "text" },
    progress: { control: "object" },
    variant: { control: "select", options: ["default", "detailed"] },
    size: { control: "select", options: ["default", "sm"] },
    locked: { control: "boolean" },
    active: { control: "boolean" },
    separator: { control: "boolean" },
    id: { control: "text" },
    class: { control: "text" },
  },
  args: {
    name: "Aufgeladener Schlag",
    actions: chargedStrike,
    description: chargedStrikeDescription,
    progress: { current: 3, total: 5 },
    variant: "default",
    size: "default",
    locked: false,
    active: false,
    separator: true,
    id: "combat-action-group-playground",
  },
  render: (args) => CombatActionGroup(args),
};

export default meta;
type Story = StoryObj<CombatActionGroupArgs>;

export const Playground: Story = {};

/** Erlernte Kombination: Na + A + A:i3, nach fünf Kämpfen mit diesem Muster als "Aufgeladener Schlag" freigeschaltet */
export const Learned: Story = {
  render: () =>
    CombatActionGroup({
      name: "Aufgeladener Schlag",
      actions: chargedStrike,
      description: chargedStrikeDescription,
      id: "combat-action-group-learned",
    }),
};

/** Mehrere Kombinationen nebeneinander */
export const Collection: Story = {
  render: () =>
    row([
      CombatActionGroup({
        name: "Aufgeladener Schlag",
        actions: chargedStrike,
        description: chargedStrikeDescription,
        id: "combat-action-group-collection-0",
      }),
      CombatActionGroup({
        name: "Doppelhieb",
        description: "Zwei schnelle Hiebe hintereinander.",
        actions: [{ base: "A", tempo: 3 }, { base: "A", tempo: 3 }],
        id: "combat-action-group-collection-1",
      }),
      CombatActionGroup({
        name: "Gegenstoss",
        description: "Parade, kurz Kraft sammeln, dann der Konter.",
        actions: [{ base: "V", impact: 2 }, { base: "Nv" }, { base: "A", tempo: 2, impact: 2 }],
        id: "combat-action-group-collection-2",
      }),
    ]),
};

/** Aktiv (z. B. im laufenden Kampf): die Umrandung leuchtet dezent und pulsiert. Der Zustand steckt in `data-active` */
export const Active: Story = {
  render: () =>
    row([
      CombatActionGroup({
        name: "Aufgeladener Schlag",
        actions: chargedStrike,
        description: chargedStrikeDescription,
        active: true,
        id: "combat-action-group-active-0",
      }),
      CombatActionGroup({ name: "Nicht aktiv", actions: chargedStrike, id: "combat-action-group-active-1" }),
    ]),
};

/** Alle drei Zustände: aktiv, normal und noch nicht erlernt (gestrichelt, gedämpft) */
export const States: Story = {
  render: () =>
    row([
      CombatActionGroup({ name: "Aktiv", actions: chargedStrike, active: true, id: "combat-action-group-states-0" }),
      CombatActionGroup({ name: "Erlernt", actions: chargedStrike, id: "combat-action-group-states-1" }),
      CombatActionGroup({
        name: "Nicht erlernt",
        actions: chargedStrike,
        locked: true,
        progress: { current: 1, total: 5 },
        id: "combat-action-group-states-2",
      }),
    ]),
};

/** Noch nicht erlernt: gestrichelter, gedämpfter Container, abgeblendete Aktionen, gedämpftes Label. Die HoverCard zeigt den Lernfortschritt als SegmentedProgress */
export const Locked: Story = {
  render: () =>
    CombatActionGroup({
      name: "Aufgeladener Schlag",
      actions: chargedStrike,
      description: chargedStrikeDescription,
      locked: true,
      progress: { current: 3, total: 5 },
      id: "combat-action-group-locked",
    }),
};

/** Lernfortschritt in den drei Stufen: die HoverCard zeigt den SegmentedProgress und die Prozentzahl der aktiven Stufe (Skala 0 bis 300, 101 ist 1 % in Fortgeschritten) */
export const LearnProgress: Story = {
  render: () =>
    row(
      [
        { current: 1, total: 5 },
        { current: 2, total: 5 },
        { current: 3, total: 5 },
        { current: 4, total: 5 },
        { current: 5, total: 5 },
      ].map((progress, index) =>
        CombatActionGroup({
          name: `${progress.current} von ${progress.total}`,
          actions: chargedStrike,
          description: chargedStrikeDescription,
          locked: true,
          progress,
          id: `combat-action-group-learn-progress-${index}`,
        })
      )
    ),
};

/**
 * Meisterschafts-Boni in der HoverCard: gemeisterte Stufen sind grün hinterlegt (Segment voll), bei Experte sinken die
 * Energie-Gesamtkosten um 2 (bei Na + A + A:i3 sind es −4, mit gemeistertem Experte −2)
 */
export const Mastery: Story = {
  render: () =>
    row(
      [
        { current: 1, total: 5 },
        { current: 2, total: 5 },
        { current: 4, total: 5 },
        { current: 5, total: 5 },
      ].map((progress, index) =>
        CombatActionGroup({
          name: `${progress.current} von ${progress.total}`,
          actions: chargedStrike,
          description: chargedStrikeDescription,
          progress,
          id: `combat-action-group-mastery-${index}`,
        })
      )
    ),
};

/** Gesamt-Energie einer Kombination, berechnet mit `calcCombatActionGroupEnergy` (die HoverCard zeigt nur Netto als Energie-Gesamtkosten, bei gemeistertem Experte um den Bonus gesenkt) */
export const TotalEnergy: Story = {
  render: () => {
    const combos: { name: string; actions: CombatActionData[] }[] = [
      { name: "Aufgeladener Schlag", actions: chargedStrike },
      { name: "Doppelhieb", actions: [{ base: "A", tempo: 3 }, { base: "A", tempo: 3 }] },
      { name: "Gegenstoss", actions: [{ base: "V", impact: 2 }, { base: "Nv" }, { base: "A", tempo: 2, impact: 2 }] },
    ];

    const rows = combos
      .map(({ name, actions }) => {
        const energy = calcCombatActionGroupEnergy(actions);
        return `<tr class="border-b"><td class="py-1 pr-4">${name}</td><td class="py-1 pr-4 font-mono">${formatCombatActionGroupCode(actions)}</td><td class="py-1 pr-4 text-right tabular-nums">${energy.cost}</td><td class="py-1 pr-4 text-right tabular-nums">${energy.gain}</td><td class="py-1 text-right tabular-nums">${formatCombatActionEnergy(energy.net)}</td></tr>`;
      })
      .join("");

    return `<table class="text-sm"><thead><tr class="border-b text-left"><th class="py-1 pr-4">Kombination</th><th class="py-1 pr-4">Schreibweise</th><th class="py-1 pr-4 text-right">Kosten</th><th class="py-1 pr-4 text-right">Gewinn</th><th class="py-1 text-right">Netto</th></tr></thead><tbody>${rows}</tbody></table>`;
  },
};

/** Beide Darstellungen der Aktionen */
export const Variants: Story = {
  render: () =>
    row([
      CombatActionGroup({ name: "default", actions: chargedStrike, variant: "default", id: "combat-action-group-variants-0" }),
      CombatActionGroup({ name: "detailed", actions: chargedStrike, variant: "detailed", id: "combat-action-group-variants-1" }),
    ]),
};

/** Beide Grössen */
export const Sizes: Story = {
  render: () =>
    row([
      CombatActionGroup({ name: "default", actions: chargedStrike, size: "default", id: "combat-action-group-sizes-0" }),
      CombatActionGroup({ name: "sm", actions: chargedStrike, size: "sm", id: "combat-action-group-sizes-1" }),
    ]),
};

/** Ohne Pfeile zwischen den Aktionen */
export const WithoutSeparator: Story = {
  render: () =>
    CombatActionGroup({
      name: "Aufgeladener Schlag",
      actions: chargedStrike,
      separator: false,
      id: "combat-action-group-without-separator",
    }),
};

/** Schreibweise der Kombination: `formatCombatActionGroupCode` und `parseCombatActionGroupCode` */
export const PatternCode: Story = {
  render: () => {
    const codes = ["Na + A + A:i3", "A:t3 + A:t3", "V:t2,i2 + Nv + A:t2,i2", "A + X", ""];

    const rows = codes
      .map((code) => {
        const actions = parseCombatActionGroupCode(code);
        const result = actions ? formatCombatActionGroupCode(actions) : "ungültig";
        return `<tr class="border-b"><td class="py-1 pr-4 font-mono">${code || "(leer)"}</td><td class="py-1 font-mono">${result}</td></tr>`;
      })
      .join("");

    return `<table class="text-sm"><thead><tr class="border-b text-left"><th class="py-1 pr-4">Eingabe</th><th class="py-1">Gelesen und neu formatiert</th></tr></thead><tbody>${rows}</tbody></table>`;
  },
};
