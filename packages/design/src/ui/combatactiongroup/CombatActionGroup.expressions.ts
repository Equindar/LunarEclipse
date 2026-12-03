import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { type CombatActionData, type CombatActionEnergy, calcCombatActionEnergy, formatCombatActionCode, parseCombatActionCode } from "../combataction";
import type { CombatActionGroupUnlock } from "./CombatActionGroup.types";

/**
 * Die Kampfaktionsgruppe hat keine Datastar-Logik. Diese Datei enthält die Schreibweise der Kombination
 * (`Na + A + A:i3`, reine Funktionen, auch serverseitig für das Pattern-Matching nutzbar), die Freischaltung,
 * die Meisterschaft und die Attribut-Bausteine.
 * Interne Datei: wird bewusst nicht über index.ts exportiert, CombatActionGroup.ts reicht die
 * öffentlichen Funktionen weiter.
 */

const PATTERN_SEPARATOR = " + ";

/** Inneres des Pfeil-Icons zwischen den Aktionen (Lucide "chevron-right", Lizenz ISC) */
export const COMBAT_ACTION_GROUP_SEPARATOR_ICON = '<path d="m9 18 6-6-6-6" />';

/** Schreibweise einer Kombination: `Na + A + A:i3` (Verstärkungen mit Wert 0 entfallen) */
export function formatCombatActionGroupCode(actions: readonly CombatActionData[]): string {
  return actions.map(formatCombatActionCode).join(PATTERN_SEPARATOR);
}

/** Liest die Schreibweise (`Na + A + A:i3`). Leere oder ungültige Angaben ergeben `null`. */
export function parseCombatActionGroupCode(code: string): Required<CombatActionData>[] | null {
  if (!code.trim()) return null;

  const actions: Required<CombatActionData>[] = [];
  for (const part of code.split("+")) {
    const action = parseCombatActionCode(part);
    if (!action) return null;
    actions.push(action);
  }

  return actions;
}

/** Gesamt-Energie einer Kombination: Kosten und Gewinn aller Aktionen addiert, net ist gain minus cost */
export function calcCombatActionGroupEnergy(actions: readonly CombatActionData[]): CombatActionEnergy {
  const total: CombatActionEnergy = { cost: 0, gain: 0, net: 0 };

  for (const action of actions) {
    const energy = calcCombatActionEnergy(action);
    total.cost += energy.cost;
    total.gain += energy.gain;
    total.net += energy.net;
  }

  return total;
}

/* ------------------------------------------------------------------------------------------------
 * Freischaltung: eine Kombination ist gesperrt, bis sie z. B. 10x im Kampf eingesetzt wurde.
 * Unabhängig von der Meisterschaft.
 * ---------------------------------------------------------------------------------------------- */

/**
 * Freischaltung für die Anzeige: ganze Zahlen, `current` auf 0 bis `total` begrenzt.
 * Ungültige Angaben (`total` unter 1 oder keine Zahl) ergeben `null`, dann gilt die Kombination als freigeschaltet.
 */
export function normalizeCombatActionGroupUnlock(unlock: CombatActionGroupUnlock | undefined): CombatActionGroupUnlock | null {
  if (!unlock || !Number.isFinite(unlock.total) || unlock.total < 1) return null;

  const total = Math.trunc(unlock.total);
  const current = Number.isFinite(unlock.current) ? Math.min(total, Math.max(0, Math.trunc(unlock.current))) : 0;

  return { current, total };
}

/** Gesperrt, solange die Einsätze das Ziel noch nicht erreicht haben */
export function isCombatActionGroupLocked(unlock: CombatActionGroupUnlock | undefined): boolean {
  const normalized = normalizeCombatActionGroupUnlock(unlock);

  return !!normalized && normalized.current < normalized.total;
}

/* ------------------------------------------------------------------------------------------------
 * Meisterschaft: Skala von 0 bis 300, je Stufe ein Segment des SegmentedProgress.
 * Beginnt mit dem Freischalten bei 0 ("Novize").
 * ---------------------------------------------------------------------------------------------- */

/** Stufen der Meisterschaft: je ein Segment des SegmentedProgress */
export const COMBAT_ACTION_GROUP_LEARN_STAGES: readonly string[] = ["Novize", "Adept", "Meister"];

/** Punkte je Stufe auf der Skala des SegmentedProgress: jede Stufe füllt ein Segment, 100 Punkte entsprechen 100 % der Stufe */
export const COMBAT_ACTION_GROUP_LEARN_STAGE_POINTS = 100;

/** Obergrenze der Skala (min ist 0): 300 bei drei Stufen, damit jedes Segment für sich ansteuerbar ist */
export const COMBAT_ACTION_GROUP_LEARN_MAX = COMBAT_ACTION_GROUP_LEARN_STAGES.length * COMBAT_ACTION_GROUP_LEARN_STAGE_POINTS;

/** Stufe zu einem Wert der Skala: Index in COMBAT_ACTION_GROUP_LEARN_STAGES und Prozent bezogen auf diese Stufe */
export interface CombatActionGroupLearnStage {
  /** Index der aktiven Stufe */
  stage: number;
  /** Fortschritt innerhalb der aktiven Stufe in Prozent (0 bis 100) */
  percent: number;
}

/**
 * Aktive Stufe und deren Prozentwert zu einem Wert von 0 bis COMBAT_ACTION_GROUP_LEARN_MAX.
 * Die Prozentangabe bezieht sich nur auf das aktive Segment: 101 ist 1 % in "Fortgeschrittener".
 * Ein volles Segment bleibt aktiv, bis der Wert darüber hinausgeht: 100 ist 100 % in "Novize", 0 ist 0 % in "Novize".
 */
export function resolveCombatActionGroupLearnStage(value: number): CombatActionGroupLearnStage {
  const size = COMBAT_ACTION_GROUP_LEARN_STAGE_POINTS;
  const clamped = Math.min(COMBAT_ACTION_GROUP_LEARN_MAX, Math.max(0, Math.round(value)));
  const stage = Math.min(COMBAT_ACTION_GROUP_LEARN_STAGES.length - 1, Math.max(0, Math.ceil(clamped / size) - 1));

  return { stage, percent: clamped - stage * size };
}

/** Meisterschaftswert auf 0 bis COMBAT_ACTION_GROUP_LEARN_MAX begrenzt und gerundet; ungültige oder fehlende Werte ergeben 0 */
export function normalizeCombatActionGroupMastery(mastery: number | undefined): number {
  if (mastery === undefined || !Number.isFinite(mastery)) return 0;

  return Math.min(COMBAT_ACTION_GROUP_LEARN_MAX, Math.max(0, Math.round(mastery)));
}

/** Senkung der Gesamt-Energiekosten durch die Meisterung "Experte" */
export const COMBAT_ACTION_GROUP_MASTERY_COST_REDUCTION = 2;

/** Bonus einer Meisterschaftsstufe */
export interface CombatActionGroupMasteryBonus {
  /** Name der Stufe */
  title: string;
  /** Wirkung des Bonus */
  text: string;
}

/**
 * Gleich bleibende Boni für die Meisterung einer Kombination, je Stufe in der Reihenfolge von
 * COMBAT_ACTION_GROUP_LEARN_STAGES (Novize, Adept, Meister).
 */
export const COMBAT_ACTION_GROUP_MASTERY_BONUSES: readonly CombatActionGroupMasteryBonus[] = [
  { title: "Novize", text: "+1 Basis-Tempo" },
  { title: "Adept", text: "+1 Basis-Wirkung" },
  { title: "Meister", text: `\u2212${COMBAT_ACTION_GROUP_MASTERY_COST_REDUCTION} Gesamt-Energiekosten` },
];

/**
 * Welche Stufen gemeistert sind (gleiche Reihenfolge wie COMBAT_ACTION_GROUP_LEARN_STAGES): eine Stufe gilt als gemeistert,
 * sobald ihr Segment voll ist (Wert ab 100 Novize, ab 200 Adept, 300 Meister).
 * Eine gesperrte Kombination hat keine Meisterschaft, also auch keine gemeisterten Stufen.
 */
export function getCombatActionGroupMastery(mastery: number | undefined, locked: boolean): boolean[] {
  const value = locked ? 0 : normalizeCombatActionGroupMastery(mastery);

  return COMBAT_ACTION_GROUP_LEARN_STAGES.map((_, stage) => value >= (stage + 1) * COMBAT_ACTION_GROUP_LEARN_STAGE_POINTS);
}

/**
 * Gesamt-Energie mit Meisterschafts-Bonus: ist die letzte Stufe (Meister) gemeistert, sinken die Kosten um
 * COMBAT_ACTION_GROUP_MASTERY_COST_REDUCTION, höchstens bis 0. Der Gewinn bleibt, `net` wird neu berechnet.
 */
export function applyCombatActionGroupMastery(energy: CombatActionEnergy, mastery: readonly boolean[]): CombatActionEnergy {
  if (!mastery[mastery.length - 1]) return energy;

  const cost = Math.max(0, energy.cost - COMBAT_ACTION_GROUP_MASTERY_COST_REDUCTION);
  return { cost, gain: energy.gain, net: energy.gain - cost };
}

/** Standard-Attribute der Gruppe. data-pattern lässt sich im Browser auslesen (z. B. vom Planer). */
export function buildCombatActionGroupAttributes(
  pattern: string,
  name: string,
  locked: boolean,
  active: boolean
): HtmlAttributes {
  return {
    "data-slot": "combat-action-group",
    "data-pattern": pattern,
    "data-locked": locked,
    "data-active": active,
    role: "group",
    "aria-label": name,
    "aria-disabled": locked ? "true" : undefined,
  };
}
