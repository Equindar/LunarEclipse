import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hovercard";
import { Icon } from "../icon";
import {
    buildCombatActionDataAttributes,
    buildCombatActionRemoveAttributes,
    calcCombatActionEnergy,
    COMBAT_ACTION_LABELS,
    DEFAULT_COMBAT_ACTION_SIZE,
    formatCombatActionCode,
    formatCombatActionEnergy,
    getCombatActionEffect,
    isCombatActionBase,
    normalizeCombatActionLevel,
} from "./CombatAction.expressions";
import type {
    CombatActionArgs,
    CombatActionBase,
    CombatActionData,
    CombatActionEnergy,
    CombatActionSize,
} from "./CombatAction.types";

/*
 * Die Kampfaktion ist eine Eigenentwicklung (keine Vorlage aus shadcn/ui oder Dice UI).
 * Optik und Tokens orientieren sich an Badge und Item: bg-card, border, rounded-md.
 */

export {
    calcCombatActionEnergy,
    COMBAT_ACTION_BASES,
    COMBAT_ACTION_LABELS,
    formatCombatActionCode,
    formatCombatActionEnergy,
    getCombatActionEffect,
    parseCombatActionCode
} from "./CombatAction.expressions";

/** Basis-Klassen des Blocks */
const combatActionTw = tw`group/combat-action inline-flex w-fit max-w-full shrink-0 items-center rounded-md border border-l-4 bg-card text-card-foreground shadow-xs select-none`;

/** Klassen je Grösse */
const combatActionSizeTw: Record<CombatActionSize, string> = {
  default: tw`h-9 gap-2 pr-2.5 pl-1.5 text-sm`,
  sm: tw`h-7 gap-1.5 pr-2 pl-1 text-xs`,
};

/** Farbbalken links je Basis-Aktion (Standardpalette von Tailwind, bis eigene Tokens existieren) */
const combatActionBarTw: Record<CombatActionBase, string> = {
  A: tw`border-l-red-600 dark:border-l-red-400`,
  V: tw`border-l-blue-600 dark:border-l-blue-400`,
  N: tw`border-l-amber-600 dark:border-l-amber-400`,
  Na: tw`border-l-orange-600 dark:border-l-orange-400`,
  Nv: tw`border-l-teal-600 dark:border-l-teal-400`,
};

/** Kürzel der Basis-Aktion (gefüllte Fläche in der Farbe des Balkens) */
const combatActionChipTw: Record<CombatActionBase, string> = {
  A: tw`bg-red-600 text-white dark:bg-red-400 dark:text-red-950`,
  V: tw`bg-blue-600 text-white dark:bg-blue-400 dark:text-blue-950`,
  N: tw`bg-amber-600 text-white dark:bg-amber-400 dark:text-amber-950`,
  Na: tw`bg-orange-600 text-white dark:bg-orange-400 dark:text-orange-950`,
  Nv: tw`bg-teal-600 text-white dark:bg-teal-400 dark:text-teal-950`,
};

const combatActionChipBaseTw = tw`inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-sm px-1.5 text-xs font-semibold`;
const combatActionLockedTw = tw`cursor-not-allowed border-dashed opacity-60`;
const combatActionCodeTw = tw`font-mono text-xs`;
const combatActionNameTw = tw`text-muted-foreground truncate text-xs`;
const combatActionEnergyTw = tw`text-xs font-semibold tabular-nums`;
const combatActionRemoveTw = tw`text-muted-foreground hover:text-foreground -mr-1 inline-flex size-5 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg:not([class*='size-'])]:size-3.5`;

/** Farbe des Energiewerts: Gewinn grün, Verbrauch gelb, ausgeglichen gedämpft */
function energyColorTw(net: number): string {
  if (net > 0) return tw`text-green-700 dark:text-green-400`;
  if (net < 0) return tw`text-amber-700 dark:text-amber-400`;
  return tw`text-muted-foreground`;
}

/** Klassen des Blocks (Basis, Grösse, Farbe der Basis-Aktion, gesperrt und eigene Klassen) */
export function combatActionVariants(
  args: Pick<CombatActionArgs, "base" | "size" | "locked" | "class">
): string {
  return cn(
    combatActionTw,
    combatActionSizeTw[args.size ?? DEFAULT_COMBAT_ACTION_SIZE],
    combatActionBarTw[args.base],
    args.locked && combatActionLockedTw,
    args.class
  );
}

/** Beschreibung für Screenreader, der sichtbare Inhalt ist aria-hidden */
function buildSrText(data: Required<CombatActionData>, energy: CombatActionEnergy, name: string, locked: boolean): string {
  const parts = [COMBAT_ACTION_LABELS[data.base]];
  if (name) parts.push(name);
  if (data.tempo > 0) parts.push(`Tempo ${data.tempo}`);
  if (data.impact > 0) parts.push(`Wirkung ${data.impact}`);
  parts.push(`Energie netto ${formatCombatActionEnergy(energy.net)}`);
  if (locked) parts.push("gesperrt");
  return parts.join(", ");
}

/** Inhalt der HoverCard: Titel, Werte, Energie, Effekt und (gesperrt) der Hinweis */
function renderDetails(
  data: Required<CombatActionData>,
  energy: CombatActionEnergy,
  name: string,
  locked: boolean,
  lockedHint: string
): string {
  const rows: [string, string][] = [
    ["Tempo", String(data.tempo)],
    ["Wirkung", String(data.impact)],
    ["Energiekosten", String(energy.cost)],
    ["Energiegewinn", String(energy.gain)],
    ["Netto", formatCombatActionEnergy(energy.net)],
  ];
  const effect = getCombatActionEffect(data.base);

  const title = `<div class="flex items-center gap-2"><span aria-hidden="true" class="${escapeHtml(cn(combatActionChipBaseTw, combatActionChipTw[data.base]))}">${data.base}</span><span class="font-medium">${escapeHtml(name || COMBAT_ACTION_LABELS[data.base])}</span><span class="text-muted-foreground font-mono text-xs">${escapeHtml(formatCombatActionCode(data))}</span></div>`;

  const list = `<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">${rows
    .map(([label, value]) => `<dt class="text-muted-foreground">${label}</dt><dd class="text-right font-medium tabular-nums">${escapeHtml(value)}</dd>`)
    .join("")}</dl>`;

  const effectText = effect ? `<p class="text-xs">${escapeHtml(effect)}</p>` : "";
  const hint = locked && lockedHint ? `<p class="text-muted-foreground text-xs">${escapeHtml(lockedHint)}</p>` : "";

  return `<div class="flex flex-col gap-3">${title}${list}${effectText}${hint}</div>`;
}

/**
 * Kampfaktion als Block: Kürzel der Basis-Aktion, Verstärkung (`t3,i4`), optionaler Name und Netto-Energie.
 * Mit `id` kommt eine HoverCard mit allen Details dazu (funktioniert nur mit geladenem Datastar).
 * Mit `onRemove` rendert der Block einen Entfernen-Button.
 */
export function CombatAction(args: CombatActionArgs): string {
  if (!isCombatActionBase(args.base)) {
    throw new Error(`Ungültige Basis-Aktion für CombatAction: "${String(args.base)}"`);
  }

  const data: Required<CombatActionData> = {
    base: args.base,
    tempo: normalizeCombatActionLevel(args.tempo),
    impact: normalizeCombatActionLevel(args.impact),
  };
  const energy = calcCombatActionEnergy(data);
  const locked = !!args.locked;
  const name = args.name ?? "";
  const code = formatCombatActionCode(data);
  const params = code.includes(":") ? code.slice(code.indexOf(":") + 1) : "";

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildCombatActionDataAttributes(data, energy, locked),
    class: combatActionVariants({ base: data.base, size: args.size, locked, class: args.class }),
  };

  const parts = [
    `<span class="sr-only">${escapeHtml(buildSrText(data, energy, name, locked))}</span>`,
    `<span aria-hidden="true" class="${escapeHtml(cn(combatActionChipBaseTw, combatActionChipTw[data.base]))}">${data.base}</span>`,
  ];
  if (params) parts.push(`<span aria-hidden="true" class="${combatActionCodeTw}">${escapeHtml(params)}</span>`);
  if (name) parts.push(`<span aria-hidden="true" class="${combatActionNameTw}">${escapeHtml(name)}</span>`);
  parts.push(
    `<span aria-hidden="true" class="${escapeHtml(cn(combatActionEnergyTw, energyColorTw(energy.net)))}">${formatCombatActionEnergy(energy.net)}</span>`
  );
  if (args.onRemove) {
    parts.push(
      `<button${renderAttributes(buildCombatActionRemoveAttributes(args.onRemove, `Entfernen: ${code}`))} class="${escapeHtml(combatActionRemoveTw)}">${Icon({ name: "close" })}</button>`
    );
  }

  const block = `<div${renderAttributes(attrs)}>${parts.join("")}</div>`;
  if (!args.id) return block;

  return HoverCard({
    id: args.id,
    children: [
      HoverCardTrigger({ id: args.id, asChild: true, class: "inline-flex max-w-full", children: block }),
      HoverCardContent({ id: args.id, children: renderDetails(data, energy, name, locked, args.lockedHint ?? "") }),
    ],
  });
}
