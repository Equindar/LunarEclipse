import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { renderIcon } from "../../utils/renderIcon";
import { tw } from "../../utils/tw";
import { CombatAction, formatCombatActionEnergy, type CombatActionEnergy } from "../combataction";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hovercard";
import { SegmentedProgress } from "../segmentedprogress";
import {
    applyCombatActionGroupMastery,
    buildCombatActionGroupAttributes,
    calcCombatActionGroupEnergy,
    COMBAT_ACTION_GROUP_LEARN_MAX,
    COMBAT_ACTION_GROUP_LEARN_STAGES,
    COMBAT_ACTION_GROUP_MASTERY_BONUSES,
    COMBAT_ACTION_GROUP_SEPARATOR_ICON,
    formatCombatActionGroupCode,
    getCombatActionGroupMastery,
    normalizeCombatActionGroupProgress,
} from "./CombatActionGroup.expressions";
import type { CombatActionGroupArgs } from "./CombatActionGroup.types";

/*
 * Die Kampfaktionsgruppe ist eine Eigenentwicklung (keine Vorlage aus shadcn/ui oder Dice UI).
 * Sie setzt auf CombatAction auf: dieselben Blöcke, zusammengefasst in einem Container mit Namen.
 */

export {
    calcCombatActionGroupEnergy,
    formatCombatActionGroupCode,
    parseCombatActionGroupCode
} from "./CombatActionGroup.expressions";
export type { CombatActionGroupArgs, CombatActionGroupProgress } from "./CombatActionGroup.types";

/** Basis-Klassen der Gruppe (Container und Label untereinander) */
export const combatActionGroupTw = tw`group/combat-action-group inline-flex w-fit max-w-full flex-col items-center gap-1.5`;

const combatActionGroupItemsTw = tw`bg-muted/40 relative flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border p-1.5`;

/** Noch nicht erlernt: gestrichelte, gedämpfte Umrandung */
const combatActionGroupLockedTw = tw`border-dashed border-muted-foreground/40`;

/**
 * Leuchten der Umrandung (aktiv): eigene Ebene über dem Rahmen, damit nur die Umrandung pulsiert und nicht die Aktionen.
 * Die Ebene ist immer da und wird über das Attribut `data-active` am Root sichtbar (reines CSS, per Datastar umschaltbar).
 * Die Animation nutzt das eingebaute `animate-pulse` von Tailwind und läuft nicht bei reduzierter Bewegung.
 */
const combatActionGroupGlowTw = tw`pointer-events-none absolute -inset-px rounded-lg border border-primary/70 opacity-0 shadow-[0_0_10px_-1px] shadow-primary/50 transition-opacity group-data-[active]/combat-action-group:opacity-100 group-data-[active]/combat-action-group:motion-safe:animate-pulse`;

const combatActionGroupLabelTw = tw`max-w-full truncate text-center font-medium`;
const combatActionGroupLabelLockedTw = tw`text-muted-foreground`;
const combatActionGroupSeparatorTw = tw`text-muted-foreground size-3.5 shrink-0`;

/** Zeile eines Meisterschafts-Bonus: gemeistert grün hinterlegt, sonst gedämpft */
const combatActionGroupBonusTw = tw`flex items-center justify-between gap-3 rounded-md px-2 py-1`;
const combatActionGroupBonusMasteredTw = tw`bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-100`;
const combatActionGroupBonusOpenTw = tw`text-muted-foreground`;

/** Klassen der Gruppe (Basis und eigene Klassen) */
export function combatActionGroupVariants(args: Pick<CombatActionGroupArgs, "class">): string {
  return cn(combatActionGroupTw, args.class);
}

/**
 * Lernfortschritt in der HoverCard: Beschriftung mit Prozentzahl der aktiven Stufe, darunter ein SegmentedProgress mit drei Segmenten
 * (Anfänger, Fortgeschritten, Experte) und die Namen der Stufen, die aktuelle hervorgehoben.
 * Die Skala läuft von 0 bis 300, jede Stufe füllt ein Segment (100 Punkte): 101 ist 1 % in "Fortgeschritten".
 * Annahme zu SegmentedProgress: `SegmentedProgress({ value, min, max, segments, attributes })`, jedes Segment füllt sich über
 * seinen Anteil von min bis max (hier 100 Punkte je Segment).
 */
function renderLearnProgress(args: Pick<CombatActionGroupArgs, "progress">): string {
  const progress = normalizeCombatActionGroupProgress(args.progress);
  if (!progress) return "";

  // Prozentzahl der aktiven Stufe, mit geschütztem Leerzeichen
  const percentText = `${progress.percent}\u00a0%`;

  const bar = SegmentedProgress({
    value: progress.value,
    min: 0,
    max: COMBAT_ACTION_GROUP_LEARN_MAX,
    segments: COMBAT_ACTION_GROUP_LEARN_STAGES.length,
    attributes: { "aria-label": "Lernfortschritt" },
  });
  const stages = `<div aria-hidden="true" class="grid grid-cols-3 gap-1 text-center text-[11px]">${COMBAT_ACTION_GROUP_LEARN_STAGES.map(
    (label, index) =>
      `<span class="${index === progress.stage ? "text-foreground font-medium" : "text-muted-foreground"}">${escapeHtml(label)}</span>`
  ).join("")}</div>`;

  return `<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between text-xs"><span class="text-muted-foreground">Lernfortschritt</span><span class="font-medium tabular-nums">${percentText}</span></div><div class="flex flex-col gap-1">${bar}${stages}</div></div>`;
}

/**
 * Meisterschafts-Boni als Liste: je Stufe eine Zeile, gemeistert grün hinterlegt (`data-mastered`, für Screenreader
 * zusätzlich "(erreicht)"). Gemeistert ist eine Stufe, sobald ihr Segment voll ist. Die Anzeige hängt nur von `progress` ab,
 * nicht von `locked`.
 */
function renderMasteryBonuses(mastery: readonly boolean[]): string {
  const items = COMBAT_ACTION_GROUP_MASTERY_BONUSES.map((bonus, index) => {
    const mastered = !!mastery[index];
    const itemClass = cn(combatActionGroupBonusTw, mastered ? combatActionGroupBonusMasteredTw : combatActionGroupBonusOpenTw);

    return `<li${mastered ? " data-mastered" : ""} class="${escapeHtml(itemClass)}"><span class="font-medium">${escapeHtml(bonus.title)}</span><span>${escapeHtml(bonus.text)}</span>${mastered ? '<span class="sr-only">(erreicht)</span>' : ""}</li>`;
  }).join("");

  return `<ul class="flex flex-col gap-1 text-xs">${items}</ul>`;
}

/**
 * Inhalt der HoverCard: Name, Beschreibung, (nur bei locked) Lernfortschritt, Meisterschafts-Boni und die Energie-Gesamtkosten.
 * Die Gesamtkosten sind der Netto-Wert der Aktionen (Gewinn minus Kosten, "\u2212" heißt Verbrauch). Ist "Experte" gemeistert,
 * sind die Kosten um den Bonus gesenkt.
 */
function renderDetails(args: CombatActionGroupArgs, energy: CombatActionEnergy, locked: boolean): string {
  const mastery = getCombatActionGroupMastery(args.progress);
  const total = applyCombatActionGroupMastery(energy, mastery);

  const description = args.description
    ? `<p class="text-muted-foreground text-xs">${escapeHtml(args.description)}</p>`
    : "";
  const title = `<div class="flex flex-col gap-1"><span class="font-medium">${escapeHtml(args.name)}</span>${description}</div>`;
  const learn = locked ? renderLearnProgress(args) : "";
  const bonuses = renderMasteryBonuses(mastery);
  const list = `<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs"><dt class="text-muted-foreground">Energie-Gesamtkosten</dt><dd class="text-right font-medium tabular-nums">${escapeHtml(formatCombatActionEnergy(total.net))}</dd></dl>`;

  return `<div class="flex flex-col gap-3">${title}${learn}${bonuses}${list}</div>`;
}

/**
 * Kombination mehrerer Kampfaktionen als Gruppe: die Aktionen in einem Container, darunter der Name der Kombination.
 * Gedacht für erlernte Kombinationen aus dem Pattern-Matching, z. B. "Aufgeladener Schlag" (`Na + A + A:i3`).
 * Mit `id` bekommt die Gruppe eine HoverCard (Name, Beschreibung, Lernfortschritt bei `locked`, Meisterschafts-Boni,
 * Energie-Gesamtkosten); sie ersetzt die
 * HoverCards der einzelnen Aktionen, die in der Gruppe nie erscheinen. Funktioniert nur mit geladenem Datastar.
 * Zustände der Umrandung: `locked` gestrichelt und gedämpft, `active` leuchtet dezent (locked hat Vorrang).
 */
export function CombatActionGroup(args: CombatActionGroupArgs): string {
  if (args.actions.length === 0) {
    throw new Error("CombatActionGroup braucht mindestens eine Aktion");
  }

  const locked = !!args.locked;
  const size = args.size ?? "default";
  const active = !locked && !!args.active;
  const showSeparator = args.separator ?? true;

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildCombatActionGroupAttributes(formatCombatActionGroupCode(args.actions), args.name, locked, active),
    class: combatActionGroupVariants({ class: args.class }),
  };

  const separator = renderIcon(COMBAT_ACTION_GROUP_SEPARATOR_ICON, { class: combatActionGroupSeparatorTw });

  // Ohne id der einzelnen Aktionen rendert CombatAction nur den Block, die HoverCard gehört der Gruppe
  const items = args.actions
    .map((action) => CombatAction({ ...action, variant: args.variant, size, locked }))
    .join(showSeparator ? separator : "");

  const itemsClass = cn(combatActionGroupItemsTw, locked && combatActionGroupLockedTw);
  const labelClass = cn(combatActionGroupLabelTw, size === "sm" ? "text-[11px]" : "text-xs", locked && combatActionGroupLabelLockedTw);
  const glow = locked ? "" : `<span aria-hidden="true" data-slot="combat-action-group-glow" class="${combatActionGroupGlowTw}"></span>`;

  const group = `<div${renderAttributes(attrs)}><div data-slot="combat-action-group-items" class="${escapeHtml(itemsClass)}">${glow}${items}</div><span data-slot="combat-action-group-label" class="${escapeHtml(labelClass)}">${escapeHtml(args.name)}</span></div>`;
  if (!args.id) return group;

  return HoverCard({
    id: args.id,
    children: [
      HoverCardTrigger({ id: args.id, asChild: true, class: "inline-flex max-w-full", children: group }),
      HoverCardContent({ id: args.id, children: renderDetails(args, calcCombatActionGroupEnergy(args.actions), locked) }),
    ],
  });
}
