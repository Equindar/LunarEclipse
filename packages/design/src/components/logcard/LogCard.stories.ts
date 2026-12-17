import type { Meta, StoryObj } from "@storybook/html-vite";

import { LogCard } from "./LogCard";
import { combatCard, combatSections, combatStart } from "./LogCard.fixtures";
import { renderLiveGroupLogCard, renderLiveLogCard, withMockStatistics } from "./LogCard.mock";
import { combat5v5Log, resultHtmlFromRewards, sectionsFromCombatLog } from "./statistics/statistics.fixtures";
import type { LogCardArgs } from "./LogCard.types";

const meta: Meta<LogCardArgs> = {
  title: "Components/Combat/LogCard",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Eine Card mit drei Tabs: Bericht, Statistiken und Ergebnis. Der Bericht besteht aus Sections mit Log-Zeilen in einem Scroller. Die Zeilen enthalten nur das Delta zum Start (`mm:ss`), die Card bekommt den Startzeitpunkt in UTC (`startedAt`). Ein Toggle wechselt zwischen Dauer `[mm:ss]` und Uhrzeit `[HH:MM:SS]` (UTC). Der RangeSlider über dem Scroller wählt den Zeitraum in 10-Sekunden-Schritten, nur Zeilen und Sections in diesem Bereich (beide Grenzen inklusive) werden angezeigt. Slider, Toggle und Zeilen teilen sich das Signal-Objekt `$<id>`. Die Statistiken (`statistics`) werden aus den Ereignissen des Kampfes berechnet: kumulierte Werte über die Zeit für Schaden und Heilung, je Team oder Teilnehmer, bei Schaden auch nach Art. Im Storybook liefert ein gemockter Endpunkt den Chart zur gewählten Auswahl. Ergebnis (`resultContent`) und, alternativ zu `statistics`, `statisticsContent` sind fertiges HTML. Live-Betrieb (`live`, `sseUrl`): Neue Zeilen kommen per SSE, der Slider wächst mit, und der Scroller bleibt auf dem neuesten Eintrag, bis der Nutzer nach oben scrollt. Die Live-Stories simulieren den Server mit einem gemockten Stream, der am Ende auch Statistiken und Ergebnis liefert. Funktioniert nur mit geladenem Datastar, ohne Datastar sind alle Zeilen im Startbereich sichtbar und Slider und Toggle wirkungslos.",
      },
    },
  },
  argTypes: {
    id: { control: "text" },
    startedAt: { control: "date" },
    timeMode: { control: "select", options: ["duration", "clock"] },
    defaultTab: { control: "select", options: ["report", "statistics", "result"] },
    title: { control: "text" },
    description: { control: "text" },
    rangeLabel: { control: "text" },
    step: { control: "number" },
    from: { control: "number" },
    to: { control: "number" },
    sections: { control: "object" },
    statistics: { control: "object" },
    statisticsContent: { control: "text" },
    resultContent: { control: "text" },
    class: { control: "text" },
  },
  args: {
    id: "log-card-playground",
    startedAt: combatStart,
    timeMode: "duration",
    defaultTab: "report",
    step: 10,
    ...combatCard,
  },
  render: (args) => `<div class="max-w-xl">${LogCard(withMockStatistics(args))}</div>`,
};

export default meta;
type Story = StoryObj<LogCardArgs>;

export const Playground: Story = {};

/**
 * Gruppenkampf 5 gegen 5: Helden gegen ein Werwolfrudel mit Heilerin bzw. Schamanin. Die Log-Zeilen entstehen aus
 * denselben Ereignissen wie die Statistiken. Im Tab "Statistiken" lassen sich Metrik, Teams oder Teilnehmer und
 * bei Schaden die Aufteilung nach Art wählen.
 */
export const Gruppenkampf5gegen5: Story = {
  args: {
    id: "log-card-5v5",
    title: "Gruppenkampf",
    description: "Helden gegen das Werwolfrudel der Mondlichtung",
    startedAt: combat5v5Log.startedAt,
    sections: sectionsFromCombatLog(combat5v5Log),
    statistics: { log: combat5v5Log },
    resultContent: resultHtmlFromRewards(combat5v5Log),
    scrollerClass: "max-h-80",
  },
};

/** Gruppenkampf, der direkt im Tab "Statistiken" startet */
export const Statistiken5gegen5: Story = {
  args: { ...Gruppenkampf5gegen5.args, id: "log-card-5v5-stats", defaultTab: "statistics" },
};

/** Startet im Tab "Ergebnis" */
export const ErgebnisTab: Story = {
  args: { id: "log-card-result-tab", defaultTab: "result" },
};

/** Startet in der Uhrzeit-Darstellung: [HH:MM:SS] in UTC, die Bereichsanzeige zeigt ebenfalls Uhrzeiten */
export const Uhrzeit: Story = {
  args: { id: "log-card-clock", timeMode: "clock" },
};

/** Startbereich 02:00 bis 04:00: spätere und frühere Zeilen sind von Anfang an ausgeblendet */
export const AbZweiBisVierMinuten: Story = {
  args: { id: "log-card-range-2-4", from: 120, to: 240 },
};

/** Enger Ausschnitt von 04:00 bis 04:20: nur die Zeilen 04:05, 04:12 und 04:20 bleiben sichtbar */
export const EngerAusschnitt: Story = {
  args: { id: "log-card-narrow", from: 240, to: 260 },
};

/** Startzeitpunkt als ISO-String mit Zeitzone statt als Epoch */
export const StartAlsIsoString: Story = {
  args: { id: "log-card-iso", startedAt: "2026-11-24T20:15:00Z", timeMode: "clock" },
};

/** Ohne startedAt gibt es nur Dauern, der Toggle entfällt */
export const OhneStartzeitpunkt: Story = {
  args: { id: "log-card-no-start", startedAt: undefined },
};

/** Gröbere Schritte: der Slider rastet alle 60 Sekunden ein */
export const MinutenSchritte: Story = {
  args: { id: "log-card-step-60", step: 60 },
};

/** Ohne Statistiken und Ergebnis zeigen die Tabs einen Platzhalter */
export const OhneStatistikUndErgebnis: Story = {
  args: { id: "log-card-no-extras", statistics: undefined, statisticsContent: undefined, resultContent: undefined },
};

/** Alle Töne einer Log-Zeile: default, muted, success, warning und danger */
export const Tonfarben: Story = {
  args: {
    id: "log-card-tones",
    title: "Tonfarben",
    description: "Die Farbe einer Zeile wird über tone gewählt",
    statistics: undefined,
    statisticsContent: undefined,
    resultContent: undefined,
    sections: [
      {
        title: "Töne",
        entries: [
          { time: "00:01", message: "default: normale Nachricht", tone: "default" },
          { time: "00:02", message: "muted: Status oder Nebensächliches", tone: "muted" },
          { time: "00:03", message: "success: Treffer oder Erfolg", tone: "success" },
          { time: "00:04", message: "warning: Warnung oder Besonderheit", tone: "warning" },
          { time: "00:05", message: "danger: Schaden oder Gefahr", tone: "danger" },
        ],
      },
      {
        title: "Später",
        entries: [{ time: "01:00", message: "Zweite Section, nur zum Umschalten des Sliders." }],
      },
    ],
  },
};

const liveCard = {
  title: "Kampfbericht",
  description: "Live: Ronan gegen den Werwolf der Mondlichtung",
  scrollerClass: "max-h-72",
  live: true,
};

/**
 * Live-Kampf im Zeitraffer (6x): Die Card startet mit der ersten Section, der Rest kommt per SSE.
 * Die Ansicht bleibt auf dem neuesten Eintrag. Scrollt man nach oben, hört das Folgen auf und
 * "Zum Neuesten" erscheint. Die obere Grenze des Sliders wandert mit, solange sie am Maximum steht.
 * Am Ende füllen sich die Tabs "Statistiken" und "Ergebnis".
 */
export const LiveKampf: Story = {
  args: { ...liveCard, id: "log-card-live", sections: combatSections.slice(0, 1) },
  render: renderLiveLogCard,
};

/** Beitritt mitten im Kampf: drei Sections sind schon da, der Scroller steht direkt beim neuesten Eintrag */
export const LiveKampfBeitritt: Story = {
  args: { ...liveCard, id: "log-card-live-join", sections: combatSections.slice(0, 3) },
  render: renderLiveLogCard,
};

/**
 * Live-Gruppenkampf 5 gegen 5: Log-Zeilen und Statistiken kommen aus denselben Ereignissen. Im Tab "Statistiken"
 * wächst der Chart mit dem Kampf mit (die Zeitachse läuft jede Sekunde weiter), auch beim Wechsel von Metrik,
 * Teams oder Teilnehmern. Verlässt man den Tab, bricht der Stream ab, beim Zurückkehren startet ein frischer.
 */
export const LiveGruppenkampf5gegen5: Story = {
  args: {
    id: "log-card-live-5v5",
    title: "Gruppenkampf",
    description: "Live: Helden gegen das Werwolfrudel der Mondlichtung",
    scrollerClass: "max-h-72",
    live: true,
    sections: sectionsFromCombatLog(combat5v5Log).slice(0, 1),
    statistics: { log: combat5v5Log },
  },
  render: renderLiveGroupLogCard,
};

/** Live-Kampf in der Uhrzeit-Darstellung */
export const LiveKampfUhrzeit: Story = {
  args: { ...liveCard, id: "log-card-live-clock", timeMode: "clock", sections: combatSections.slice(0, 1) },
  render: renderLiveLogCard,
};
