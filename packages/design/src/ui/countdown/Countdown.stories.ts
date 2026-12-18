import type { Meta, StoryObj } from "@storybook/html-vite";

import { chainCountdowns, Countdown } from "./Countdown";
import type { CountdownArgs } from "./Countdown.types";

const meta: Meta<CountdownArgs> = {
  title: "UI-Library/Countdown",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Zählt von einer Dauer in Sekunden herunter und nutzt die Schrift font-nunito. Ab einer einstellbaren Restzeit (warnAt) wird die Schrift jede x-te Sekunde (warnEvery) kurz rot und wechselt danach zurück auf die Default-Farbe. Jeder Countdown braucht eine eigene id, weil sie als Datastar-Signal-Namensraum dient. Über nextId (oder chainCountdowns) wird nach Ablauf der nächste Countdown aktiv. Funktioniert nur mit geladenem Datastar.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    duration: { control: { type: "number", min: 0 } },
    active: { control: "boolean" },
    nextId: { control: "text" },
    format: { control: "select", options: ["ss", "mm:ss", "hh:mm:ss"] },
    warnAt: { control: { type: "number", min: 0 } },
    warnEvery: { control: { type: "number", min: 1 } },
    warnDuration: { control: { type: "number", min: 1 } },
    warnClass: { control: "text" },
    class: { control: "text" },
    attributes: { table: { disable: true } },
  },
  args: {
    id: "countdown-playground",
    duration: 20,
    active: true,
    format: "mm:ss",
    warnAt: 10,
    warnEvery: 1,
    warnDuration: 500,
    class: "text-5xl font-bold",
  },
  render: (args) => `<div class="p-8">${Countdown(args)}</div>`,
};

export default meta;
type Story = StoryObj<CountdownArgs>;

export const Playground: Story = {};

/** Rot jede zweite Sekunde: bei warnAt 10 und warnEvery 2 also bei 10, 8, 6, 4 und 2 */
export const WarnungJedeZweiteSekunde: Story = {
  render: () =>
    `<div class="p-8">${Countdown({
      id: "countdown-warn-every-2",
      duration: 14,
      warnAt: 10,
      warnEvery: 2,
      class: "text-5xl font-bold",
    })}</div>`,
};

/** Eigene Warnfarbe und längere Rotfärbung */
export const EigeneWarnfarbe: Story = {
  render: () =>
    `<div class="p-8">${Countdown({
      id: "countdown-warn-custom",
      duration: 8,
      warnAt: 5,
      warnEvery: 1,
      warnDuration: 800,
      warnClass: "text-orange-500!",
      class: "text-5xl font-bold",
    })}</div>`,
};

/** Drei verkettete Countdowns: der nächste wird aktiv, sobald der vorherige abgelaufen ist */
export const Sequenz: Story = {
  render: () => {
    const labels = ["Vorbereitung", "Kampf", "Erholung"];

    const items = chainCountdowns("countdown-sequence", [
      { duration: 5, class: "text-3xl font-bold" },
      { duration: 12, warnAt: 5, warnEvery: 1, class: "text-3xl font-bold" },
      { duration: 8, warnAt: 3, warnEvery: 1, class: "text-3xl font-bold" },
    ]);

    const rows = items
      .map(
        (item, index) =>
          `<div class="flex items-baseline gap-4"><span class="w-32 text-sm text-muted-foreground">${labels[index] ?? ""}</span>${Countdown(item)}</div>`
      )
      .join("");

    return `<div class="flex flex-col gap-3 p-8">${rows}</div>`;
  },
};

/** Mehrere unabhängige Countdowns nebeneinander, jeder mit eigener id */
export const MehrereUnabhaengige: Story = {
  render: () =>
    `<div class="flex flex-wrap gap-8 p-8">${[
      Countdown({ id: "countdown-multi-a", duration: 15, warnAt: 5, class: "text-3xl font-bold" }),
      Countdown({ id: "countdown-multi-b", duration: 30, warnAt: 10, warnEvery: 2, class: "text-3xl font-bold" }),
      Countdown({ id: "countdown-multi-c", duration: 45, class: "text-3xl font-bold" }),
    ].join("")}</div>`,
};

/** Anzeigeformate */
export const Formate: Story = {
  render: () =>
    `<div class="flex flex-col gap-3 p-8">${[
      Countdown({ id: "countdown-format-ss", duration: 90, format: "ss", class: "text-2xl" }),
      Countdown({ id: "countdown-format-mmss", duration: 90, format: "mm:ss", class: "text-2xl" }),
      Countdown({ id: "countdown-format-hhmmss", duration: 3725, format: "hh:mm:ss", class: "text-2xl" }),
    ].join("")}</div>`,
};
