import type { Meta, StoryObj } from "@storybook/html-vite";

import { Button } from "../button";
import {
    Tour,
    TourArrow,
    TourClose,
    TourDescription,
    TourFooter,
    TourHeader,
    TourNext,
    TourPrev,
    TourSkip,
    TourSpotlight,
    TourSpotlightRing,
    TourStep,
    TourStepCounter,
    TourTitle,
    tourSignal,
    tourStart,
    tourStop,
} from "./Tour";
import type { TourArgs, TourSide, TourStepArgs } from "./Tour.types";

type TourStoryArgs = Omit<TourArgs, "children" | "id"> &
  Pick<TourStepArgs, "side" | "align" | "arrowPadding" | "hideWhenDetached" | "avoidCollisions" | "sticky"> & {
    /** Wirkt auf alle Schritte der Story (Abstand zwischen Ziel und Panel) */
    stepSideOffset?: number;
  };

const cardTw = "rounded-lg border bg-card p-4 text-card-foreground shadow-sm";

/** Die drei Ziel-Karten der Docs-Seite. IDs müssen pro Story eindeutig sein (Präfix) */
const cards = (prefix: string): string =>
  `<div class="grid gap-4 sm:grid-cols-3">
    <div id="${prefix}-analytics" class="${cardTw}"><h3 class="font-medium">Analytics</h3><p class="text-sm text-muted-foreground">Track your performance metrics</p></div>
    <div id="${prefix}-projects" class="${cardTw}"><h3 class="font-medium">Projects</h3><p class="text-sm text-muted-foreground">Manage your active projects</p></div>
    <div id="${prefix}-team" class="${cardTw}"><h3 class="font-medium">Team</h3><p class="text-sm text-muted-foreground">Collaborate with teammates</p></div>
  </div>`;

/** Gemeinsamer Footer mit Zähler, Überspringen, Zurück und Weiter */
const footer = (id: string): string =>
  TourFooter({
    children: [
      TourStepCounter({ id, class: "me-auto self-center" }),
      TourSkip({ id }),
      TourPrev({ id }),
      TourNext({ id }),
    ],
  });

/** Ein Schritt mit Pfeil, Schließen-Button und Text; der Footer kommt über `footer` des Schritts */
const step = (id: string, target: string, title: string, description: string, options: Partial<TourStepArgs> = {}): string =>
  TourStep({
    target,
    footer: footer(id),
    ...options,
    children: [
      TourArrow(),
      TourClose({ id }),
      TourHeader({ children: [TourTitle({ children: title }), TourDescription({ children: description })] }),
    ],
  });

const defaultSteps = (id: string, options: Partial<TourStepArgs> = {}): string =>
  [
    step(id, `#${id}-analytics`, "Analytics", "Hier siehst du die wichtigsten Kennzahlen.", options),
    step(id, `#${id}-projects`, "Projects", "Hier verwaltest du deine aktiven Projekte.", options),
    step(id, `#${id}-team`, "Team", "Hier arbeitest du mit deinem Team zusammen.", options),
  ].join("");

const startButton = (id: string, text = "Start Tour"): string =>
  Button({ children: text, attributes: { "data-on:click": tourStart(id) } });

/** Komplette Tour: Seiteninhalt, Spotlight, Ring und Schritte */
const demoTour = (id: string, args: Partial<TourArgs> = {}, stepOptions: Partial<TourStepArgs> = {}, extra = ""): string =>
  Tour({
    ...args,
    id,
    children: `<div class="flex flex-col gap-6 p-6">
      <div class="flex items-center gap-2">${startButton(id)}${extra}</div>
      ${cards(id)}
    </div>${TourSpotlight()}${TourSpotlightRing()}${defaultSteps(id, stepOptions)}`,
  });

const meta: Meta<TourStoryArgs> = {
  title: "UI-Library/Tour",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Eine geführte Tour, die Elemente hervorhebt und Schritt für Schritt erklärt. Port von Dice UI (Base, auf Basis von shadcn/ui). Funktioniert nur mit geladenem Datastar und einem Browser mit Popover API. Die Ziele werden per CSS-Selektor angegeben, die Steuerung läuft über die Signale `$<id>.open` und `$<id>.value`.",
      },
      story: { inline: false, iframeHeight: 520 },
    },
    layout: "fullscreen",
  },
  argTypes: {
    side: { control: "select", options: ["top", "right", "bottom", "left"] },
    align: { control: "select", options: ["start", "center", "end"] },
    sticky: { control: "select", options: ["partial", "always"] },
    sideOffset: { control: "number" },
    alignOffset: { control: "number" },
    stepSideOffset: { control: "number" },
    arrowPadding: { control: "number" },
    spotlightPadding: { control: "number" },
    scrollBehavior: { control: "select", options: ["auto", "smooth", "instant"] },
    dir: { control: "select", options: ["ltr", "rtl"] },
    autoScroll: { control: "boolean" },
    dismissible: { control: "boolean" },
    modal: { control: "boolean" },
    closeOnEscape: { control: "boolean" },
    hideWhenDetached: { control: "boolean" },
    avoidCollisions: { control: "boolean" },
  },
  args: {
    side: "bottom",
    align: "center",
    sticky: "partial",
    sideOffset: 16,
    alignOffset: 0,
    spotlightPadding: 4,
    autoScroll: true,
    dismissible: true,
    modal: true,
    closeOnEscape: true,
    hideWhenDetached: false,
    avoidCollisions: true,
  },
  render: ({ side, align, arrowPadding, hideWhenDetached, avoidCollisions, sticky, stepSideOffset, ...root }) =>
    demoTour("tour-playground", root, { side, align, arrowPadding, hideWhenDetached, avoidCollisions, sticky, sideOffset: stepSideOffset }),
};

export default meta;
type Story = StoryObj<TourStoryArgs>;

/** Alle Controls. Gestartet wird die Tour über den Button */
export const Playground: Story = {};

/** Drei Schritte mit Zähler, Überspringen, Zurück und Weiter */
export const Default: Story = {
  render: () => demoTour("tour-default"),
};

/**
 * Steuerung von außen: Beliebige Elemente setzen die Signale `$tour_controlled.open` und `$tour_controlled.value`
 * oder lesen sie aus. Die Callbacks `onComplete` und `onSkip` laufen als Datastar-Expressions.
 */
export const Controlled: Story = {
  render: () => {
    const id = "tour-controlled";
    const open = tourSignal(id, "open");
    const value = tourSignal(id, "value");
    const status = `<p class="text-sm text-muted-foreground">Läuft: <span data-text="${open} ? 'ja' : 'nein'">nein</span>, Schritt: <span data-text="${value} + 1">1</span>, Ereignis: <span id="${id}-event">-</span></p>`;
    const jump = (index: number, text: string): string =>
      Button({ variant: "outline", children: text, attributes: { "data-on:click": tourStart(id, index) } });
    const controls = `${jump(1, "Ab Schritt 2")}${jump(2, "Ab Schritt 3")}${Button({
      variant: "outline",
      children: "Beenden",
      attributes: { "data-on:click": tourStop(id) },
    })}`;

    return Tour({
      id,
      onComplete: `document.getElementById('${id}-event').textContent = 'abgeschlossen'`,
      onSkip: `document.getElementById('${id}-event').textContent = 'übersprungen'`,
      children: `<div class="flex flex-col gap-6 p-6">
        <div class="flex flex-wrap items-center gap-2">${startButton(id)}${controls}</div>
        ${status}
        ${cards(id)}
      </div>${TourSpotlight()}${TourSpotlightRing()}${defaultSteps(id)}`,
    });
  },
};

/** Der Ring um das Ziel wird über `class` gestaltet. Mehrere Ringe sind möglich */
export const CustomSpotlightStyling: Story = {
  render: () => {
    const id = "tour-ring";

    return Tour({
      id,
      children: `<div class="flex flex-col gap-6 p-6">
        <div class="flex items-center gap-2">${startButton(id)}</div>
        ${cards(id)}
      </div>${TourSpotlight()}${TourSpotlightRing({ class: "rounded-lg border-2 border-primary" })}${TourSpotlightRing({ class: "rounded-xl ring-2 ring-blue-500 ring-offset-2" })}${TourSpotlightRing({ class: "rounded-lg animate-pulse border-2 border-primary" })}${defaultSteps(id)}`,
    });
  },
};

/** Globaler Abstand am Root, einzelne Schritte überschreiben ihn */
export const GlobalOffset: Story = {
  render: () => {
    const id = "tour-offset";

    return Tour({
      id,
      sideOffset: 16,
      alignOffset: 0,
      children: `<div class="flex flex-col gap-6 p-6">
        <div class="flex items-center gap-2">${startButton(id)}</div>
        ${cards(id)}
      </div>${TourSpotlight()}${TourSpotlightRing()}${[
        step(id, `#${id}-analytics`, "Schritt 1", "Nutzt den globalen Abstand von 16 Pixeln.", { side: "bottom" }),
        step(id, `#${id}-projects`, "Schritt 2", "Überschreibt den Abstand mit 32 Pixeln.", { side: "top", sideOffset: 32 }),
        step(id, `#${id}-team`, "Schritt 3", "Nutzt wieder den globalen Abstand.", { side: "bottom" }),
      ].join("")}`,
    });
  },
};

/** Alle vier Seiten. Ein Schritt ohne Platz weicht automatisch auf die Gegenseite aus */
export const Sides: Story = {
  render: () => {
    const id = "tour-sides";
    const sides: TourSide[] = ["top", "right", "bottom", "left"];
    const items = sides
      .map((side) => `<div id="${id}-${side}" class="${cardTw} w-48 text-center text-sm">Ziel (${side})</div>`)
      .join("");
    const steps = sides
      .map((side) => step(id, `#${id}-${side}`, `Seite: ${side}`, `Das Panel steht an der Seite "${side}".`, { side }))
      .join("");

    return Tour({
      id,
      children: `<div class="flex flex-col gap-6 p-6">
        <div class="flex items-center gap-2">${startButton(id)}</div>
        <div class="flex flex-wrap items-center justify-center gap-24 py-24">${items}</div>
      </div>${TourSpotlight()}${TourSpotlightRing()}${steps}`,
    });
  },
};

/** Rechts-nach-links-Layout: Ausrichtung (start/end) und Pfeil folgen der Schreibrichtung */
export const Rtl: Story = {
  render: () => demoTour("tour-rtl", { dir: "rtl" }, { side: "bottom", align: "start" }),
};

/** Ohne Modal und ohne Schließen per Klick außerhalb: Die Seite bleibt scrollbar, nur Escape und die Buttons beenden die Tour */
export const NonModal: Story = {
  render: () => demoTour("tour-non-modal", { modal: false, dismissible: false }),
};
