import type { Meta, StoryObj } from "@storybook/html-vite";

import { renderIcon } from "../../utils/renderIcon";
import { Button } from "../button";
import { SpeedDial, SpeedDialAction, SpeedDialContent, SpeedDialItem, SpeedDialLabel, SpeedDialTrigger } from "./SpeedDial";
import type { SpeedDialActionArgs, SpeedDialArgs, SpeedDialSide } from "./SpeedDial.types";

type SpeedDialStoryArgs = Omit<SpeedDialArgs, "children" | "attributes" | "onOpenChange"> & {
  /** Abstand des Contents zum Trigger in Pixeln */
  offset?: number;
  /** Abstand zwischen den Aktionen in Pixeln */
  gap?: number;
  /** Labels neben den Aktionen anzeigen */
  withLabels?: boolean;
};

/** Icon-Pfade (Lucide) für die Stories. Im Projekt stattdessen die zentralen Icons verwenden */
const iconBodies = {
  plus: `<path d="M5 12h14"/><path d="M12 5v14"/>`,
  share: `<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>`,
  copy: `<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`,
  mail: `<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>`,
} as const;

type DemoIcon = keyof typeof iconBodies;

const icon = (name: DemoIcon, className = "size-5"): string => renderIcon(iconBodies[name], { class: className });

/** Plus-Icon des Triggers: dreht sich beim Öffnen (über die Gruppe `speed-dial` am Root) */
const triggerIcon = (): string =>
  icon("plus", "size-5 transition-transform duration-200 group-data-[state=open]/speed-dial:rotate-45");

interface DemoAction {
  key: string;
  label: string;
  icon: DemoIcon;
}

const demoActions: DemoAction[] = [
  { key: "share", label: "Teilen", icon: "share" },
  { key: "copy", label: "Kopieren", icon: "copy" },
  { key: "mail", label: "E-Mail", icon: "mail" },
];

interface DemoItemsOptions {
  withLabels?: boolean;
  /** Zusätzliche Args je Aktion (z. B. onClick) */
  actionArgs?: (action: DemoAction) => Partial<SpeedDialActionArgs>;
}

/** Items mit Label (optional) und Aktion. Ohne Label bekommt die Aktion ein aria-label */
const demoItems = (id: string, options: DemoItemsOptions = {}): string[] =>
  demoActions.map((action) => {
    const labelId = `${id}-${action.key}-label`;

    return SpeedDialItem({
      children: [
        options.withLabels ? SpeedDialLabel({ id: labelId, children: action.label }) : "",
        SpeedDialAction({
          speedDialId: id,
          labelId: options.withLabels ? labelId : undefined,
          attributes: options.withLabels ? undefined : { "aria-label": action.label },
          children: icon(action.icon),
          ...options.actionArgs?.(action),
        }),
      ],
    });
  });

/** Vollständiges Speed Dial. IDs müssen pro Story eindeutig sein (die Docs-Seite rendert mehrere Stories) */
const demoDial = (id: string, args: SpeedDialStoryArgs & Pick<SpeedDialArgs, "onOpenChange">, items?: string[]): string =>
  SpeedDial({
    id,
    class: args.class,
    side: args.side,
    activationMode: args.activationMode,
    delay: args.delay,
    disabled: args.disabled,
    defaultOpen: args.defaultOpen,
    onOpenChange: args.onOpenChange,
    children: [
      SpeedDialTrigger({
        speedDialId: id,
        attributes: { "aria-label": "Aktionen" },
        children: triggerIcon(),
      }),
      SpeedDialContent({
        speedDialId: id,
        offset: args.offset,
        gap: args.gap,
        children: items ?? demoItems(id, { withLabels: args.withLabels }),
      }),
    ],
  });

/** Bühne mit Platz in alle Richtungen, damit die Aktionen auf jeder Seite sichtbar sind */
const stage = (content: string, className = "h-80"): string =>
  `<div class="flex items-center justify-center ${className}">${content}</div>`;

const meta: Meta<SpeedDialStoryArgs> = {
  title: "UI-Library/SpeedDial",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Ein schwebender Aktionsbutton, der beim Auslösen weitere Aktionen einblendet. Zustand und Interaktion laufen über Datastar (Signal `$<id>.open`), die Komponente funktioniert nur mit geladenem Datastar. Trigger und Content verweisen über `speedDialId` auf den Root. Positionierung wie `fixed right-4 bottom-4` gehört an den Root, nicht an den Trigger.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    class: { control: "text" },
    side: { control: "select", options: ["top", "right", "bottom", "left"] },
    activationMode: { control: "inline-radio", options: ["click", "hover"] },
    delay: { control: "number" },
    disabled: { control: "boolean" },
    defaultOpen: { control: "boolean" },
    offset: { control: "number" },
    gap: { control: "number" },
    withLabels: { control: "boolean" },
  },
  args: {
    id: "speed-dial-playground",
    side: "top",
    activationMode: "click",
    delay: 250,
    disabled: false,
    defaultOpen: false,
    offset: 8,
    gap: 8,
    withLabels: false,
  },
  render: (args) => stage(demoDial(args.id ?? "speed-dial-playground", args)),
};

export default meta;
type Story = StoryObj<SpeedDialStoryArgs>;

export const Playground: Story = {};

export const WithLabels: Story = {
  render: () => stage(demoDial("speed-dial-labels", { withLabels: true })),
  parameters: {
    docs: {
      description: { story: "Sichtbare Labels neben den Aktionen verbessern die Auffindbarkeit." },
    },
  },
};

export const HoverMode: Story = {
  render: () => stage(demoDial("speed-dial-hover", { activationMode: "hover", delay: 150, withLabels: true })),
  parameters: {
    docs: {
      description: {
        story:
          "Mit `activationMode: \"hover\"` öffnet das Speed Dial beim Überfahren des Triggers und schließt, wenn die Maus Trigger und Aktionen verlässt. `delay` steuert die Verzögerung bis zum Öffnen.",
      },
    },
  },
};

export const ControlledState: Story = {
  render: () => {
    const id = "speed-dial-controlled";
    const open = "$speed_dial_controlled.open";

    // Das Signal `$speed_dial_controlled.open` steuert das Speed Dial; onOpenChange meldet jede Änderung.
    // Die Steuerung steht hinter dem Speed Dial im DOM, damit dessen Signale vorher angelegt sind.
    return `<div class="flex flex-col items-center gap-4" data-signals='{"sdControlledChanges": 0}'>
${stage(demoDial(id, { withLabels: true, onOpenChange: "$sdControlledChanges = $sdControlledChanges + 1" }), "h-64")}
<div class="flex gap-2">
${Button({ variant: "outline", children: "Öffnen", attributes: { type: "button", "data-on:click": `${open} = true` } })}
${Button({ variant: "outline", children: "Schließen", attributes: { type: "button", "data-on:click": `${open} = false` } })}
${Button({ variant: "outline", children: "Umschalten", attributes: { type: "button", "data-on:click": `${open} = !${open}` } })}
</div>
<p class="text-sm text-muted-foreground">Zustand: <span data-text="${open} ? 'offen' : 'geschlossen'">geschlossen</span>, Wechsel: <span data-text="$sdControlledChanges">0</span></p>
</div>`;
  },
  parameters: {
    docs: {
      description: {
        story:
          "Gesteuert wird über das Signal `$<id>.open` (die ID mit `_` statt `-`). `onOpenChange` ist eine Datastar-Expression, die bei jeder Änderung läuft.",
      },
    },
  },
};

export const Sides: Story = {
  render: () => {
    const sides: SpeedDialSide[] = ["top", "right", "bottom", "left"];

    const cells = sides
      .map(
        (side) =>
          `<div class="flex h-72 flex-col items-center justify-center gap-3"><span class="text-sm text-muted-foreground">${side}</span>${demoDial(`speed-dial-side-${side}`, { side, withLabels: true })}</div>`
      )
      .join("");

    return `<div class="grid grid-cols-2 gap-x-24 gap-y-8 p-8">${cells}</div>`;
  },
  parameters: {
    docs: {
      description: { story: "Die Aktionen öffnen sich über `side` nach oben, rechts, unten oder links." },
    },
  },
};

export const ActionHandler: Story = {
  render: () => {
    const id = "speed-dial-actions";

    // "Kopieren" lässt das Speed Dial offen (closeOnSelect: false)
    const items = demoItems(id, {
      withLabels: true,
      actionArgs: (action) => ({
        onClick: `$sdActionMessage = ${JSON.stringify(`${action.label} gewählt`)}`,
        closeOnSelect: action.key !== "copy",
      }),
    });

    return `<div class="flex flex-col items-center gap-4" data-signals='{"sdActionMessage": "Noch nichts gewählt"}'>
${stage(demoDial(id, {}, items), "h-64")}
<p class="text-sm text-muted-foreground" data-text="$sdActionMessage">Noch nichts gewählt</p>
</div>`;
  },
  parameters: {
    docs: {
      description: {
        story:
          "`onClick` einer Aktion ist eine Datastar-Expression und läuft vor dem Schließen. Mit `closeOnSelect: false` bleibt das Speed Dial offen (hier bei \"Kopieren\").",
      },
    },
  },
};

export const Disabled: Story = {
  render: () => stage(demoDial("speed-dial-disabled", { disabled: true }), "h-48"),
};

export const FixedPositioning: Story = {
  render: () =>
    `<div class="relative h-72 w-full"><p class="p-4 text-sm text-muted-foreground">Das Speed Dial ist unten rechts am Viewport fixiert.</p>${demoDial("speed-dial-fixed", { class: "fixed right-4 bottom-4", withLabels: true })}</div>`,
  parameters: {
    docs: {
      // Im iframe bezieht sich `fixed` auf dessen Viewport statt auf die gesamte Docs-Seite
      story: { inline: false, iframeHeight: 320 },
      description: {
        story:
          "`fixed` gehört an den Root (`class`), nicht an den Trigger, damit der Content am Trigger ausgerichtet bleibt.",
      },
    },
  },
};
