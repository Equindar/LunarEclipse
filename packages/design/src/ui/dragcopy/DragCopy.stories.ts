import type { Meta, StoryObj } from "@storybook/html-vite";
import { CombatAction, type CombatActionData, formatCombatActionCode } from "../combataction";
import { Sortable, SortableItem } from "../sortable";
import { DRAG_COPY_UID_PLACEHOLDER, DragCopy, DragCopySource, DragCopyTarget } from "./DragCopy";
import type { DragCopyArgs } from "./DragCopy.types";

const REMOVE = "el.closest('[data-slot=sortable-item]').remove()";

/** Eintrag im Ziel: SortableItem mit eindeutigem Wert (Platzhalter wird je Kopie ersetzt) */
const copyItem = (action: CombatActionData): string =>
  SortableItem({
    value: `${formatCombatActionCode(action)}#${DRAG_COPY_UID_PLACEHOLDER}`,
    asHandle: true,
    children: CombatAction({ ...action, size: "sm", onRemove: REMOVE }),
  });

/** Quelle im Pool: der Block bleibt stehen, `defaultTarget` ermöglicht die Tastatur */
const poolSource = (action: CombatActionData, defaultTarget: string, locked = false): string =>
  DragCopySource({
    value: formatCombatActionCode(action),
    template: copyItem(action),
    defaultTarget,
    disabled: locked,
    children: CombatAction({ ...action, size: "sm", locked }),
  });

const POOL: CombatActionData[] = [
  { base: "A", tempo: 2, impact: 2 },
  { base: "A", tempo: 1, impact: 4 },
  { base: "V", tempo: 2, impact: 2 },
  { base: "N", tempo: 1 },
  { base: "Na", tempo: 1, impact: 1 },
  { base: "Nv", impact: 2 },
];

const panelTw = "flex flex-col gap-2 rounded-lg border p-3";
const targetTw = "flex min-h-11 flex-wrap items-center gap-2 rounded-md border border-dashed p-2";

const meta: Meta<DragCopyArgs> = {
  title: "UI-Library/DragCopy",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Kopiert Einträge aus einer Quelle (Pool) per Ziehen in ein oder mehrere Ziele. Der Pool-Block bleibt stehen, am Zeiger hängt eine Kopie, und im Ziel erscheint an der Einfügestelle eine halbtransparente Vorschau des neuen Eintrags. Das Umsortieren im Ziel übernimmt das Sortable. Mit `defaultTarget` an der Quelle lässt sich auch per Tastatur (Enter oder Leertaste) einfügen. Funktioniert nur mit geladenem Datastar.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    onDrop: { control: "text" },
    onDragStart: { control: "text" },
    onDragCancel: { control: "text" },
    class: { control: "text" },
  },
  args: { id: "drag-copy-playground" },
  render: (args) =>
    DragCopy({
      ...args,
      class: "flex flex-col gap-3",
      children: [
        `<div class="${panelTw}"><div class="text-muted-foreground text-xs font-medium uppercase">Pool</div><div class="flex flex-wrap gap-2">${POOL.map((action) => poolSource(action, "muster-1")).join("")}</div></div>`,
        `<div class="${panelTw}"><div class="text-muted-foreground text-xs font-medium uppercase">Muster 1</div>${Sortable({
          id: "drag-copy-playground-muster-1",
          orientation: "mixed",
          children: DragCopyTarget({ target: "muster-1", class: targetTw }),
        })}</div>`,
      ],
    }),
};

export default meta;
type Story = StoryObj<DragCopyArgs>;

export const Playground: Story = {};

/** Mehrere Ziele: dieselben Quellen lassen sich in jedes Muster ziehen */
export const MultipleTargets: Story = {
  render: () =>
    DragCopy({
      id: "drag-copy-multiple",
      class: "flex flex-col gap-3",
      children: [
        `<div class="${panelTw}"><div class="text-muted-foreground text-xs font-medium uppercase">Pool</div><div class="flex flex-wrap gap-2">${POOL.map((action) => poolSource(action, "a")).join("")}</div></div>`,
        ...["a", "b"].map(
          (name) =>
            `<div class="${panelTw}"><div class="text-muted-foreground text-xs font-medium uppercase">Muster ${name.toUpperCase()}</div>${Sortable({
              id: `drag-copy-multiple-${name}`,
              orientation: "mixed",
              children: DragCopyTarget({
                target: name,
                class: targetTw,
                children: name === "a" ? [copyItem(POOL[0]!), copyItem(POOL[2]!)] : [],
              }),
            })}</div>`
        ),
      ],
    }),
};

/** Gesperrte Quelle (z. B. noch nicht erlernte Aktion): lässt sich nicht ziehen */
export const DisabledSource: Story = {
  render: () =>
    DragCopy({
      id: "drag-copy-disabled",
      class: "flex flex-col gap-3",
      children: [
        `<div class="${panelTw}"><div class="flex flex-wrap gap-2">${poolSource(POOL[0]!, "ziel")}${poolSource({ base: "A", tempo: 1, impact: 4 }, "ziel", true)}</div></div>`,
        `<div class="${panelTw}">${DragCopyTarget({ target: "ziel", class: targetTw })}</div>`,
      ],
    }),
};

/** Mit `onDrop` lässt sich auf das Ablegen reagieren: `evt.detail` enthält `value`, `itemValue`, `target` und `index` */
export const WithCallbacks: Story = {
  args: { id: "drag-copy-callbacks", onDrop: "el.setAttribute('data-last-drop', evt.detail.target + ':' + evt.detail.index)" },
};
