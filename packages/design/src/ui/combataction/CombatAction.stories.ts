import type { Meta, StoryObj } from "@storybook/html-vite";

import {
    calcCombatActionEnergy,
    COMBAT_ACTION_BASES,
    COMBAT_ACTION_LABELS,
    COMBAT_ACTION_VARIANTS,
    CombatAction,
    formatCombatActionCode,
    formatCombatActionEnergy,
    getCombatActionName,
} from "./CombatAction";
import type { CombatActionArgs, CombatActionData } from "./CombatAction.types";

/** Im Playground steuert `withDetails`, ob eine `id` und damit die HoverCard mitgegeben wird */
type CombatActionStoryArgs = CombatActionArgs & { withDetails?: boolean };

const row = (content: string[]): string => `<div class="flex flex-wrap items-center gap-2">${content.join("")}</div>`;

const reinforcedExamples: CombatActionData[] = [
  { base: "A", tempo: 4 },
  { base: "A", tempo: 3, impact: 4 },
  { base: "A", tempo: 1, impact: 5 },
  { base: "V", tempo: 2, impact: 2 },
  { base: "N", tempo: 1, impact: 3 },
  { base: "Na", tempo: 1, impact: 1 },
  { base: "Nv", impact: 2 },
];

const meta: Meta<CombatActionStoryArgs> = {
  title: "UI-Library/CombatAction",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Kampfaktion als Block: Kürzel der Basis-Aktion (A, V, N, Na, Nv) und, wenn vorhanden, Tempo und Wirkung als Zahl mit Icon. Die Variante `detailed` zeigt zusätzlich die Notation (`t3,i4`) und die Netto-Energie. Eigenentwicklung, gedacht für Kampfplaner, Inventar und Kampfbericht. Mit `id` erscheinen die Details in einer HoverCard; diese funktioniert nur mit geladenem Datastar. Die Energieregeln stehen als reine Funktionen (`calcCombatActionEnergy`) zur Verfügung.",
      },
    },
  },
  argTypes: {
    base: { control: "select", options: [...COMBAT_ACTION_BASES] },
    variant: { control: "select", options: [...COMBAT_ACTION_VARIANTS] },
    tempo: { control: { type: "number", min: 0, step: 1 } },
    impact: { control: { type: "number", min: 0, step: 1 } },
    name: { control: "text" },
    locked: { control: "boolean" },
    lockedHint: { control: "text" },
    size: { control: "select", options: ["default", "sm"] },
    onRemove: { control: "text" },
    withDetails: { control: "boolean" },
    class: { control: "text" },
  },
  args: {
    base: "A",
    variant: "default",
    tempo: 2,
    impact: 4,
    size: "default",
    locked: false,
    withDetails: true,
  },
  render: ({ withDetails, ...args }) =>
    CombatAction({ ...args, id: withDetails ? "combat-action-playground" : undefined }),
};

export default meta;
type Story = StoryObj<CombatActionStoryArgs>;

export const Playground: Story = {};

/** Beide Varianten im Vergleich: `default` zeigt nur Kürzel und Werte, `detailed` zusätzlich Notation und Netto-Energie */
export const Variants: Story = {
  render: () =>
    `<div class="flex flex-col gap-3">${[
      CombatAction({ base: "A", tempo: 3, impact: 4, variant: "default", id: "combat-action-variants-0" }),
      CombatAction({ base: "A", tempo: 3, impact: 4, variant: "detailed", id: "combat-action-variants-1" }),
    ]
      .map((block) => row([block]))
      .join("")}</div>`,
};

/** Die fünf Basis-Aktionen ohne Verstärkung: nur das Kürzel, die Details stehen in der HoverCard */
export const BaseActions: Story = {
  render: () =>
    row(COMBAT_ACTION_BASES.map((base, index) => CombatAction({ base, id: `combat-action-bases-${index}` }))),
};

/** Verstärkung durch Energie: Tempo (Timer) macht schneller, Wirkung (Flamme) stärker. Werte mit 0 entfallen */
export const Reinforced: Story = {
  render: () =>
    row(reinforcedExamples.map((action, index) => CombatAction({ ...action, id: `combat-action-reinforced-${index}` }))),
};

/** Variante `detailed` mit Notation und Netto-Energie (bisherige Darstellung, ohne linken Balken) */
export const Detailed: Story = {
  render: () =>
    row(
      reinforcedExamples.map((action, index) =>
        CombatAction({ ...action, variant: "detailed", id: `combat-action-detailed-${index}` })
      )
    ),
};

/**
 * Name der Aktion in der HoverCard: die Art mit Suffix ab Tempo bzw. Wirkung 2 (einstellbar über
 * COMBAT_ACTION_SUFFIX_THRESHOLD). Im Block selbst steht der Name nie, nur das Kürzel und die Werte
 */
export const Names: Story = {
  render: () => {
    const examples: CombatActionData[] = [
      { base: "A" },
      { base: "A", tempo: 1, impact: 1 },
      { base: "A", tempo: 2 },
      { base: "A", impact: 2 },
      { base: "A", tempo: 3, impact: 4 },
      { base: "V", tempo: 2, impact: 2 },
      { base: "Na", impact: 3 },
    ];

    const rows = examples
      .map((example, index) => {
        const block = CombatAction({ ...example, id: `combat-action-names-${index}` });
        return `<tr class="border-b"><td class="py-1 pr-4">${block}</td><td class="py-1">${getCombatActionName(example)}</td></tr>`;
      })
      .join("");

    return `<table class="text-sm"><thead><tr class="border-b text-left"><th class="py-1 pr-4">Aktion</th><th class="py-1">Name in der HoverCard</th></tr></thead><tbody>${rows}</tbody></table>`;
  },
};

/** Noch nicht erlernte Aktion: gestrichelt und abgeblendet, Name und Hinweis erscheinen in der HoverCard */
export const Locked: Story = {
  render: () =>
    CombatAction({
      base: "A",
      tempo: 1,
      impact: 4,
      name: "Kraftvoller Hieb",
      locked: true,
      lockedHint: "Wird erlernt, wenn ein passendes Aktionsmuster ausgerüstet und mehrfach im Kampf eingesetzt wurde.",
      id: "combat-action-locked-0",
    }),
};

/** Beide Grössen */
export const Sizes: Story = {
  render: () =>
    row([
      CombatAction({ base: "A", tempo: 3, impact: 4, size: "default" }),
      CombatAction({ base: "A", tempo: 3, impact: 4, size: "sm" }),
      CombatAction({ base: "Nv", impact: 2, size: "sm" }),
    ]),
};

/** Mit `onRemove` rendert der Block einen Entfernen-Button. Die Expression läuft als data-on:click (Datastar) */
export const Removable: Story = {
  render: () =>
    row(
      [
        { base: "A", tempo: 2, impact: 2 },
        { base: "V", tempo: 2, impact: 2 },
        { base: "N", tempo: 1 },
      ].map((action) =>
        CombatAction({
          ...(action as CombatActionData),
          onRemove: "el.closest('[data-slot=combat-action]').remove()",
        })
      )
    ),
};

/** Energieregeln als Tabelle, berechnet mit `calcCombatActionEnergy` */
export const EnergyRules: Story = {
  render: () => {
    const examples: CombatActionData[] = [
      { base: "A" },
      { base: "V" },
      { base: "A", tempo: 2, impact: 4 },
      { base: "N" },
      { base: "N", tempo: 1, impact: 3 },
      { base: "Na" },
      { base: "Na", tempo: 1, impact: 1 },
      { base: "Nv" },
      { base: "Nv", impact: 2 },
    ];

    const rows = examples
      .map((example) => {
        const energy = calcCombatActionEnergy(example);
        return `<tr class="border-b"><td class="py-1 pr-4 font-mono">${formatCombatActionCode(example)}</td><td class="py-1 pr-4">${COMBAT_ACTION_LABELS[example.base]}</td><td class="py-1 pr-4 text-right tabular-nums">${energy.cost}</td><td class="py-1 pr-4 text-right tabular-nums">${energy.gain}</td><td class="py-1 text-right tabular-nums">${formatCombatActionEnergy(energy.net)}</td></tr>`;
      })
      .join("");

    return `<table class="text-sm"><thead><tr class="border-b text-left"><th class="py-1 pr-4">Aktion</th><th class="py-1 pr-4">Art</th><th class="py-1 pr-4 text-right">Kosten</th><th class="py-1 pr-4 text-right">Gewinn</th><th class="py-1 text-right">Netto</th></tr></thead><tbody>${rows}</tbody></table>`;
  },
};
