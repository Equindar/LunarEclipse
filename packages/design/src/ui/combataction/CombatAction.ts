import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { renderIcon } from "../../utils/renderIcon";
import { tw } from "../../utils/tw";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hovercard";
import { Icon } from "../icon";
import {
    buildCombatActionDataAttributes,
    buildCombatActionRemoveAttributes,
    calcCombatActionEnergy,
    COMBAT_ACTION_IMPACT_ICON,
    COMBAT_ACTION_TEMPO_ICON,
    DEFAULT_COMBAT_ACTION_SIZE,
    DEFAULT_COMBAT_ACTION_VARIANT,
    formatCombatActionCode,
    formatCombatActionEnergy,
    getCombatActionEffect,
    getCombatActionName,
    isCombatActionBase,
    normalizeCombatActionLevel,
} from "./CombatAction.expressions";
import type {
    CombatActionArgs,
    CombatActionBase,
    CombatActionData,
    CombatActionEnergy,
    CombatActionSize,
    CombatActionVariant,
} from "./CombatAction.types";

/*
 * Die Kampfaktion ist eine Eigenentwicklung (keine Vorlage aus shadcn/ui oder Dice UI).
 * Optik und Tokens orientieren sich an Badge und Item: bg-card, border, rounded-md.
 */

export type {
    CombatActionArgs,
    CombatActionBase,
    CombatActionData,
    CombatActionEnergy,
    CombatActionSize,
    CombatActionVariant
} from "./CombatAction.types";

export {
    calcCombatActionEnergy,
    COMBAT_ACTION_BASES,
    COMBAT_ACTION_IMPACT_SUFFIX,
    COMBAT_ACTION_LABELS,
    COMBAT_ACTION_SUFFIX_THRESHOLD,
    COMBAT_ACTION_TEMPO_SUFFIX,
    COMBAT_ACTION_VARIANTS,
    formatCombatActionCode,
    formatCombatActionEnergy,
    getCombatActionEffect,
    getCombatActionName,
    parseCombatActionCode
} from "./CombatAction.expressions";

/** Basis-Klassen des Blocks */
export const combatActionTw = tw`group/combat-action inline-flex w-fit max-w-full shrink-0 items-center rounded-md border bg-card text-card-foreground shadow-xs select-none`;

/**
 * Klassen je Variante und Grösse.
 * default: Tempo und Wirkung stehen untereinander, der Block ist so hoch, dass beide Zeilen plus Padding hineinpassen
 * (Kürzel füllt die volle Innenhöhe, siehe combatActionBlockChipTw). Padding ringsum gleich, damit auch ein einzelnes Kürzel mittig sitzt.
 */
export const combatActionSizeTw: Record<CombatActionVariant, Record<CombatActionSize, string>> = {
  default: {
    default: tw`h-11 gap-1.5 p-1 text-sm`,
    sm: tw`h-9 gap-1 p-0.5 text-xs`,
  },
  detailed: {
    default: tw`h-9 gap-2 pr-2.5 pl-1.5 text-sm`,
    sm: tw`h-7 gap-1.5 pr-2 pl-1 text-xs`,
  },
};

/** Kürzel der Basis-Aktion (gefüllte Fläche, Standardpalette von Tailwind, bis eigene Tokens existieren) */
export const combatActionChipTw: Record<CombatActionBase, string> = {
  A: tw`bg-red-600 text-white dark:bg-red-400 dark:text-red-950`,
  V: tw`bg-blue-600 text-white dark:bg-blue-400 dark:text-blue-950`,
  N: tw`bg-amber-600 text-white dark:bg-amber-400 dark:text-amber-950`,
  Na: tw`bg-orange-600 text-white dark:bg-orange-400 dark:text-orange-950`,
  Nv: tw`bg-teal-600 text-white dark:bg-teal-400 dark:text-teal-950`,
};

/** Kürzel in der Variante default: füllt die gesamte Innenhöhe des Blocks (Höhe der beiden gestapelten Werte) */
const combatActionBlockChipTw: Record<CombatActionSize, string> = {
  default: tw`inline-flex min-w-8 shrink-0 items-center justify-center self-stretch rounded-sm px-2 text-sm font-semibold`,
  sm: tw`inline-flex min-w-6 shrink-0 items-center justify-center self-stretch rounded-sm px-1.5 text-xs font-semibold`,
};

const combatActionChipBaseTw = tw`inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-sm px-1.5 text-xs font-semibold`;
const combatActionLockedTw = tw`cursor-not-allowed border-dashed opacity-60`;
const combatActionCodeTw = tw`font-mono text-xs`;
const combatActionEnergyTw = tw`text-xs font-semibold tabular-nums`;
const combatActionLevelsTw = tw`flex shrink-0 flex-col justify-between self-stretch`;
const combatActionLevelTw: Record<CombatActionSize, string> = {
  default: tw`flex h-3.5 items-center gap-0.5 text-xs leading-none font-medium tabular-nums`,
  sm: tw`flex h-3 items-center gap-0.5 text-[11px] leading-none font-medium tabular-nums`,
};
const combatActionRemoveTw = tw`text-muted-foreground hover:text-foreground -mr-1 inline-flex size-5 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg:not([class*='size-'])]:size-3.5`;

/** Farbe des Energiewerts: Gewinn grün, Verbrauch gelb, ausgeglichen gedämpft */
function energyColorTw(net: number): string {
  if (net > 0) return tw`text-green-700 dark:text-green-400`;
  if (net < 0) return tw`text-amber-700 dark:text-amber-400`;
  return tw`text-muted-foreground`;
}

/** Klassen des Blocks (Basis, Variante und Grösse, gesperrt und eigene Klassen) */
export function combatActionVariants(
  args: Pick<CombatActionArgs, "variant" | "size" | "locked" | "class">
): string {
  return cn(
    combatActionTw,
    combatActionSizeTw[args.variant ?? DEFAULT_COMBAT_ACTION_VARIANT][args.size ?? DEFAULT_COMBAT_ACTION_SIZE],
    args.locked && combatActionLockedTw,
    args.class
  );
}

/** Beschreibung für Screenreader, der sichtbare Inhalt ist aria-hidden */
function buildSrText(data: Required<CombatActionData>, energy: CombatActionEnergy, name: string, locked: boolean): string {
  const parts = [getCombatActionName(data)];
  if (name) parts.push(name);
  if (data.tempo > 0) parts.push(`Tempo ${data.tempo}`);
  if (data.impact > 0) parts.push(`Wirkung ${data.impact}`);
  parts.push(`Energie netto ${formatCombatActionEnergy(energy.net)}`);
  if (locked) parts.push("gesperrt");
  return parts.join(", ");
}

/** Eine Zeile mit Icon und Wert (Tempo oder Wirkung) */
function renderLevel(iconBody: string, value: number, size: CombatActionSize): string {
  const icon = renderIcon(iconBody, { class: size === "sm" ? "size-3 shrink-0" : "size-3.5 shrink-0" });
  return `<span class="${combatActionLevelTw[size]}">${icon}${value}</span>`;
}

/** Leere Zeile als Platzhalter, damit Tempo oben und Wirkung unten an ihrem Platz bleiben */
function renderLevelPlaceholder(size: CombatActionSize): string {
  return `<span class="${combatActionLevelTw[size]}"></span>`;
}

/**
 * Tempo (oben) und Wirkung (unten) untereinander. Fehlt ein Wert (0), bleibt seine Zeile als leerer Platz erhalten,
 * der andere Wert rutscht nicht in die Mitte. Fehlen beide, entfällt der ganze Bereich.
 */
function renderLevels(data: Required<CombatActionData>, size: CombatActionSize): string {
  if (data.tempo === 0 && data.impact === 0) return "";

  const tempo = data.tempo > 0 ? renderLevel(COMBAT_ACTION_TEMPO_ICON, data.tempo, size) : renderLevelPlaceholder(size);
  const impact = data.impact > 0 ? renderLevel(COMBAT_ACTION_IMPACT_ICON, data.impact, size) : renderLevelPlaceholder(size);
  return `<span aria-hidden="true" class="${combatActionLevelsTw}">${tempo}${impact}</span>`;
}

/**
 * Inhalt der HoverCard.
 * default: Titel (eigener Name oder Art mit Suffix, z. B. "Angriff (schnell)"), Tempo, Wirkung, Energie netto, Effekt und (gesperrt) der Hinweis.
 * detailed: zusätzlich die Notation im Titel sowie Energiekosten und Energiegewinn.
 */
function renderDetails(
  data: Required<CombatActionData>,
  energy: CombatActionEnergy,
  name: string,
  locked: boolean,
  lockedHint: string,
  variant: CombatActionVariant
): string {
  const detailed = variant === "detailed";
  const rows: [string, string][] = detailed
    ? [
        ["Tempo", String(data.tempo)],
        ["Wirkung", String(data.impact)],
        ["Energiekosten", String(energy.cost)],
        ["Energiegewinn", String(energy.gain)],
        ["Netto", formatCombatActionEnergy(energy.net)],
      ]
    : [
        ["Tempo", String(data.tempo)],
        ["Wirkung", String(data.impact)],
        ["Energie", formatCombatActionEnergy(energy.net)],
      ];
  const effect = getCombatActionEffect(data.base);

  const code = detailed
    ? `<span class="text-muted-foreground font-mono text-xs">${escapeHtml(formatCombatActionCode(data))}</span>`
    : "";
  const title = `<div class="flex items-center gap-2"><span aria-hidden="true" class="${escapeHtml(cn(combatActionChipBaseTw, combatActionChipTw[data.base]))}">${data.base}</span><span class="font-medium">${escapeHtml(name || getCombatActionName(data))}</span>${code}</div>`;

  const list = `<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">${rows
    .map(([label, value]) => `<dt class="text-muted-foreground">${label}</dt><dd class="text-right font-medium tabular-nums">${escapeHtml(value)}</dd>`)
    .join("")}</dl>`;

  const effectText = effect ? `<p class="text-xs">${escapeHtml(effect)}</p>` : "";
  const hint = locked && lockedHint ? `<p class="text-muted-foreground text-xs">${escapeHtml(lockedHint)}</p>` : "";

  return `<div class="flex flex-col gap-3">${title}${list}${effectText}${hint}</div>`;
}

/**
 * Kampfaktion als Block.
 * - `variant: "default"`: Kürzel der Basis-Aktion, daneben Tempo (oben) und Wirkung (unten) untereinander als Zahl mit Icon
 *   (nur Werte ab 1; fehlt einer, bleibt sein Platz leer). Das Kürzel ist so hoch wie der Block innen.
 * - `variant: "detailed"`: Kürzel, Notation (`t3,i4`) und Netto-Energie.
 * Der Name (`name` oder die Art mit Suffix) erscheint nur in der HoverCard, nicht im Block.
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
  const variant = args.variant ?? DEFAULT_COMBAT_ACTION_VARIANT;
  const size = args.size ?? DEFAULT_COMBAT_ACTION_SIZE;
  const name = args.name ?? "";
  const code = formatCombatActionCode(data);
  const params = code.includes(":") ? code.slice(code.indexOf(":") + 1) : "";

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildCombatActionDataAttributes(data, energy, locked, variant),
    class: combatActionVariants({ variant, size, locked, class: args.class }),
  };

  const chipTw = variant === "detailed" ? combatActionChipBaseTw : combatActionBlockChipTw[size];
  const parts = [
    `<span class="sr-only">${escapeHtml(buildSrText(data, energy, name, locked))}</span>`,
    `<span aria-hidden="true" class="${escapeHtml(cn(chipTw, combatActionChipTw[data.base]))}">${data.base}</span>`,
  ];

  if (variant === "detailed") {
    if (params) parts.push(`<span aria-hidden="true" class="${combatActionCodeTw}">${escapeHtml(params)}</span>`);
    parts.push(
      `<span aria-hidden="true" class="${escapeHtml(cn(combatActionEnergyTw, energyColorTw(energy.net)))}">${formatCombatActionEnergy(energy.net)}</span>`
    );
  } else {
    const levels = renderLevels(data, size);
    if (levels) parts.push(levels);
  }

  if (args.onRemove) {
    parts.push(
      `<button${renderAttributes(buildCombatActionRemoveAttributes(args.onRemove, `Entfernen: ${name || getCombatActionName(data)}`))} class="${escapeHtml(combatActionRemoveTw)}">${Icon({ name: "close" })}</button>`
    );
  }

  const block = `<div${renderAttributes(attrs)}>${parts.join("")}</div>`;
  if (!args.id) return block;

  return HoverCard({
    id: args.id,
    children: [
      HoverCardTrigger({ id: args.id, asChild: true, class: "inline-flex max-w-full", children: block }),
      HoverCardContent({
        id: args.id,
        children: renderDetails(data, energy, name, locked, args.lockedHint ?? "", variant),
      }),
    ],
  });
}
