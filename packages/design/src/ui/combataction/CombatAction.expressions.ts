import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type {
    CombatActionBase,
    CombatActionData,
    CombatActionEnergy,
    CombatActionSize,
} from "./CombatAction.types";

/**
 * Die Kampfaktion hat keine Datastar-Logik. Diese Datei enthält die Energieregeln (reine Funktionen,
 * auch serverseitig nutzbar), die Schreibweise `A:t3,i4` und die Attribut-Bausteine.
 * Interne Datei: wird bewusst nicht über index.ts exportiert, CombatAction.ts reicht die
 * öffentlichen Funktionen weiter.
 */

export const COMBAT_ACTION_BASES: readonly CombatActionBase[] = ["A", "V", "N", "Na", "Nv"];

export const DEFAULT_COMBAT_ACTION_SIZE: CombatActionSize = "default";

export const COMBAT_ACTION_LABELS: Record<CombatActionBase, string> = {
  A: "Angriff",
  V: "Verteidigung",
  N: "Nutzen",
  Na: "Nutzen aggressiv",
  Nv: "Nutzen defensiv",
};

const COMBAT_ACTION_EFFECTS: Partial<Record<CombatActionBase, string>> = {
  Na: "+1 Schaden für das nächste A",
  Nv: "+1 Block für das nächste V",
};

export function isCombatActionBase(value: string): value is CombatActionBase {
  return (COMBAT_ACTION_BASES as readonly string[]).includes(value);
}

/** Zusatzeffekt von Na und Nv (leer bei den übrigen Basis-Aktionen) */
export function getCombatActionEffect(base: CombatActionBase): string {
  return COMBAT_ACTION_EFFECTS[base] ?? "";
}

/** Verstärkung auf eine ganze Zahl ab 0 bringen (fehlende oder ungültige Werte werden 0) */
export function normalizeCombatActionLevel(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

const isUtility = (base: CombatActionBase): boolean => base === "N" || base === "Na" || base === "Nv";

/**
 * Energiebilanz einer Kampfaktion.
 * - A und V kosten 1 Energie, jede Verstärkung (Tempo, Wirkung) kostet eine weitere.
 * - N, Na und Nv kosten nur das Tempo. Sie bringen Energie: N 2, Na und Nv je 1,
 *   und jeder Punkt Wirkung erhöht den Gewinn um 2.
 */
export function calcCombatActionEnergy(data: CombatActionData): CombatActionEnergy {
  const tempo = normalizeCombatActionLevel(data.tempo);
  const impact = normalizeCombatActionLevel(data.impact);

  if (!isUtility(data.base)) {
    const cost = 1 + tempo + impact;
    return { cost, gain: 0, net: -cost };
  }

  const gain = (data.base === "N" ? 2 : 1) + impact * 2;
  return { cost: tempo, gain, net: gain - tempo };
}

/** Schreibweise einer Aktion: `A`, `A:t4`, `A:t3,i4` (Verstärkungen mit Wert 0 entfallen) */
export function formatCombatActionCode(data: CombatActionData): string {
  const parts: string[] = [];
  const tempo = normalizeCombatActionLevel(data.tempo);
  const impact = normalizeCombatActionLevel(data.impact);

  if (tempo > 0) parts.push(`t${tempo}`);
  if (impact > 0) parts.push(`i${impact}`);

  return parts.length > 0 ? `${data.base}:${parts.join(",")}` : data.base;
}

const CODE_PATTERN = /^(Na|Nv|A|V|N)(?::([ti]\d+(?:,[ti]\d+)*))?$/;

/** Liest die Schreibweise (`A:t3,i4`). Ungültige oder doppelte Angaben ergeben `null`. */
export function parseCombatActionCode(code: string): Required<CombatActionData> | null {
  const match = CODE_PATTERN.exec(code.trim());
  if (!match) return null;

  const data: Required<CombatActionData> = { base: match[1] as CombatActionBase, tempo: 0, impact: 0 };
  const seen = new Set<string>();

  for (const part of match[2]?.split(",") ?? []) {
    const key = part.charAt(0);
    const level = Number(part.slice(1));

    if (seen.has(key) || !Number.isSafeInteger(level)) return null;
    seen.add(key);

    if (key === "t") data.tempo = level;
    else data.impact = level;
  }

  return data;
}

/** Energiewert mit Vorzeichen: "+7", "\u22127" (Minuszeichen) oder "0" */
export function formatCombatActionEnergy(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `\u2212${Math.abs(value)}`;
  return "0";
}

/** Standard-Attribute des Blocks. Die data-Werte lassen sich im Browser auslesen (z. B. vom Planer). */
export function buildCombatActionDataAttributes(
  data: Required<CombatActionData>,
  energy: CombatActionEnergy,
  locked: boolean
): HtmlAttributes {
  return {
    "data-slot": "combat-action",
    "data-base": data.base,
    "data-tempo": data.tempo,
    "data-impact": data.impact,
    "data-code": formatCombatActionCode(data),
    "data-cost": energy.cost,
    "data-gain": energy.gain,
    "data-net": energy.net,
    "data-locked": locked,
    "aria-disabled": locked ? "true" : undefined,
  };
}

/** Attribute des Entfernen-Buttons */
export function buildCombatActionRemoveAttributes(onRemove: string, label: string): HtmlAttributes {
  return {
    type: "button",
    "data-slot": "combat-action-remove",
    "aria-label": label,
    "data-on:click": onRemove,
  };
}
