import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { renderIcon } from "../../utils/renderIcon";
import { tw } from "../../utils/tw";
import {
    CombatAction,
    formatCombatActionEnergy,
    type CombatActionData,
    type CombatActionEnergy,
} from "../combataction";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hovercard";
import { Progress } from "../progress";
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
    isCombatActionGroupLocked,
    normalizeCombatActionGroupMastery,
    normalizeCombatActionGroupUnlock,
    resolveCombatActionGroupLearnStage,
} from "./CombatActionGroup.expressions";
import type { CombatActionGroupArgs, CombatActionGroupUnlock } from "./CombatActionGroup.types";

/*
 * Die Kampfaktionsgruppe ist eine Eigenentwicklung (keine Vorlage aus shadcn/ui oder Dice UI).
 * Sie setzt auf CombatAction auf: dieselben Blöcke, zusammengefasst in einem Container mit Namen.
 */

export {
    calcCombatActionGroupEnergy,
    formatCombatActionGroupCode,
    isCombatActionGroupLocked,
    parseCombatActionGroupCode
} from "./CombatActionGroup.expressions";
export type { CombatActionGroupArgs, CombatActionGroupUnlock } from "./CombatActionGroup.types";

/** Basis-Klassen der Gruppe (Container und Label untereinander) */
export const combatActionGroupTw = tw`group/combat-action-group inline-flex w-fit max-w-full flex-col items-center gap-1.5`;

const combatActionGroupItemsTw = tw`bg-muted/40 relative flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border p-1.5`;

/** Noch nicht freigeschaltet: gestrichelte, gedämpfte Umrandung */
const combatActionGroupLockedTw = tw`border-dashed border-muted-foreground/40`;

/**
 * Leuchten der Umrandung (aktiv): eigene Ebene über dem Rahmen, damit nur die Umrandung pulsiert und nicht die Aktionen.
 * Die Ebene ist immer da und wird über das Attribut `data-active` am Root sichtbar (reines CSS, per Datastar umschaltbar).
 * Die Animation nutzt das eingebaute `animate-pulse` von Tailwind und läuft nicht bei reduzierter Bewegung.
 */
const combatActionGroupGlowTw = tw`pointer-events-none absolute -inset-px rounded-lg border border-primary/70 opacity-0 shadow-[0_0_10px_-1px] shadow-primary/50 transition-opacity group-data-active/combat-action-group:opacity-100 group-data-active/combat-action-group:motion-safe:animate-pulse`;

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
 * Freischalt-Fortschritt in der HoverCard (nur bei gesperrter Kombination): Beschriftung mit "3 / 10 Einsätze",
 * darunter ein einfacher Progress. Ohne gültige Angabe wird nichts gezeigt.
 * Annahme zu Progress: `Progress({ value, max, attributes })`.
 */
function renderUnlockProgress(unlock: CombatActionGroupUnlock | undefined): string {
  const normalized = normalizeCombatActionGroupUnlock(unlock);
  if (!normalized) return "";

  const bar = Progress({
    value: normalized.current,
    max: normalized.total,
    attributes: { "aria-label": "Freischaltung" },
  });

  return `<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between text-xs"><span class="text-muted-foreground">Freischaltung</span><span class="font-medium tabular-nums">${normalized.current}\u00a0/\u00a0${normalized.total}\u00a0Einsätze</span></div>${bar}</div>`;
}

/**
 * Meisterschaft in der HoverCard (nur bei freigeschalteter Kombination): Beschriftung mit Prozentzahl der aktiven Stufe,
 * darunter ein SegmentedProgress mit drei Segmenten (Novize, Fortgeschrittener, Meister) und die Namen der Stufen,
 * die aktuelle hervorgehoben. Die Skala läuft von 0 bis 300, jede Stufe füllt ein Segment (100 Punkte): 101 ist 1 % in
 * "Fortgeschrittener", 0 ist 0 % in "Novize".
 * Annahme zu SegmentedProgress: `SegmentedProgress({ value, min, max, segments, attributes })`, jedes Segment füllt sich über
 * seinen Anteil von min bis max (hier 100 Punkte je Segment).
 */
function renderMasteryProgress(mastery: number | undefined): string {
  const value = normalizeCombatActionGroupMastery(mastery);
  const { stage, percent } = resolveCombatActionGroupLearnStage(value);

  // Prozentzahl der aktiven Stufe, mit geschütztem Leerzeichen
  const percentText = `${percent}\u00a0%`;

  const bar = SegmentedProgress({
    value,
    min: 0,
    max: COMBAT_ACTION_GROUP_LEARN_MAX,
    segments: COMBAT_ACTION_GROUP_LEARN_STAGES.length,
    attributes: { "aria-label": "Meisterschaft" },
  });
  const stages = `<div aria-hidden="true" class="grid grid-cols-3 gap-1 text-center text-[11px]">${COMBAT_ACTION_GROUP_LEARN_STAGES.map(
    (label, index) =>
      `<span class="${index === stage ? "text-foreground font-medium" : "text-muted-foreground"}">${escapeHtml(label)}</span>`
  ).join("")}</div>`;

  return `<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between text-xs"><span class="text-muted-foreground">Meisterschaft</span><span class="font-medium tabular-nums">${percentText}</span></div><div class="flex flex-col gap-1">${bar}${stages}</div></div>`;
}

/**
 * Meisterschafts-Boni als Liste: je Stufe eine Zeile, gemeistert grün hinterlegt (`data-mastered`, für Screenreader
 * zusätzlich "(erreicht)"). Gemeistert ist eine Stufe, sobald ihr Segment voll ist.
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
 * Inhalt der HoverCard: Name, Beschreibung und die Energie-Gesamtkosten. Dazwischen hängt der Inhalt vom Zustand ab:
 * gesperrt zeigt nur den Freischalt-Fortschritt, freigeschaltet die Meisterschaft (SegmentedProgress) mit den Boni.
 * Die Gesamtkosten sind der Netto-Wert der Aktionen (Gewinn minus Kosten, "\u2212" heißt Verbrauch). Ist "Meister" gemeistert,
 * sind die Kosten um den Bonus gesenkt.
 */
function renderDetails(args: CombatActionGroupArgs, energy: CombatActionEnergy, locked: boolean): string {
  const stages = getCombatActionGroupMastery(args.mastery, locked);
  const total = applyCombatActionGroupMastery(energy, stages);

  const description = args.description
    ? `<p class="text-muted-foreground text-xs">${escapeHtml(args.description)}</p>`
    : "";
  const title = `<div class="flex flex-col gap-1"><span class="font-medium">${escapeHtml(args.name)}</span>${description}</div>`;
  const body = locked
    ? renderUnlockProgress(args.unlock)
    : `${renderMasteryProgress(args.mastery)}${renderMasteryBonuses(stages)}`;
  const list = `<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs"><dt class="text-muted-foreground">Energie-Gesamtkosten</dt><dd class="text-right font-medium tabular-nums">${escapeHtml(formatCombatActionEnergy(total.net))}</dd></dl>`;

  return `<div class="flex flex-col gap-3">${title}${body}${list}</div>`;
}

/**
 * Kombination mehrerer Kampfaktionen als Gruppe: die Aktionen in einem Container, darunter der Name der Kombination.
 * Gedacht für erlernte Kombinationen aus dem Pattern-Matching, z. B. "Aufgeladener Schlag" (`Na + A + A:i3`).
 * Mit `id` bekommt die Gruppe eine HoverCard (Name, Beschreibung, bei gesperrter Kombination die Freischaltung, sonst
 * Meisterschaft und Boni, dazu die Energie-Gesamtkosten); sie ersetzt die HoverCards der einzelnen Aktionen, die in der
 * Gruppe nie erscheinen. Funktioniert nur mit geladenem Datastar.
 * Gesperrt ist eine Kombination, solange `unlock` das Ziel nicht erreicht hat (z. B. 10 Einsätze im Kampf); die Meisterschaft
 * (`mastery`, 0 bis 300) ist davon losgelöst und beginnt nach dem Freischalten bei 0 ("Novize").
 * Zustände der Umrandung: gesperrt gestrichelt und gedämpft, `active` leuchtet dezent (gesperrt hat Vorrang).
 * Mit `renderAction` ersetzt der Aufrufer die Darstellung der einzelnen Aktionen (Trenner und Rahmen bleiben).
 */
export function CombatActionGroup(args: CombatActionGroupArgs): string {
  if (args.actions.length === 0) {
    throw new Error("CombatActionGroup braucht mindestens eine Aktion");
  }

  const locked = isCombatActionGroupLocked(args.unlock);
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
  const renderItem =
    args.renderAction ??
    ((action: CombatActionData) => CombatAction({ ...action, variant: args.variant, size, locked }));
  const items = args.actions.map((action, index) => renderItem(action, index)).join(showSeparator ? separator : "");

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
