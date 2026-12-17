import { escapeHtml } from "../../../utils/escapeHtml";
import { tw } from "../../../utils/tw";
import { logCardSignals } from "../core/logCardSignals";
import { tabValueReference } from "../core/logCardTabs";
import type { LogTimeMode } from "../LogCard.types";
import { LogCardTimeToggle } from "./LogCardTimeToggle";

const logCardHeaderTw = tw`flex items-start justify-between gap-4 px-6`;
const logCardHeaderTextTw = tw`grid auto-rows-min gap-1.5`;
const logCardHeaderActionsTw = tw`ml-auto flex shrink-0 items-center gap-3`;
const logCardTitleTw = tw`leading-none font-semibold`;
const logCardDescriptionTw = tw`text-muted-foreground text-sm`;

/** Live-Hinweis mit pulsierendem Punkt (ohne Animation bei reduzierter Bewegung) */
const logCardLiveTw = tw`text-destructive inline-flex items-center gap-1.5 text-xs font-medium`;
const logCardLiveDotTw = tw`bg-destructive size-2 rounded-full motion-safe:animate-pulse`;

interface LogCardHeaderArgs {
  /** ID der LogCard (Root) */
  id: string;
  title?: string;
  description?: string;
  /** Läuft der Kampf? Dann zeigt der Header den Live-Hinweis (er verschwindet, sobald live false wird) */
  live: boolean;
  /** Mit Toggle zwischen Dauer und Uhrzeit (nur sinnvoll mit Startzeitpunkt) und dessen Startmodus */
  timeToggle?: { mode: LogTimeMode; visible: boolean };
}

/** data-show des Live-Hinweises */
function buildLiveVisibleExpression(id: string): string {
  return logCardSignals(id).signal("live");
}

/** data-show des Toggles: die Zeitdarstellung betrifft nur den Bericht */
function buildToggleVisibleExpression(id: string): string {
  return `${tabValueReference(id)} === 'report'`;
}

/**
 * Header: Titel und Beschreibung links, Live-Hinweis und Toggle rechts.
 * Gibt einen leeren String zurück, wenn es nichts anzuzeigen gibt.
 */
export function LogCardHeader(args: LogCardHeaderArgs): string {
  const hasText = Boolean(args.title || args.description);

  const liveBadge = args.live
    ? `<span class="${escapeHtml(logCardLiveTw)}" data-slot="log-card-live" data-show="${escapeHtml(buildLiveVisibleExpression(args.id))}"><span class="${escapeHtml(logCardLiveDotTw)}" aria-hidden="true"></span>Live</span>`
    : "";

  const toggle = args.timeToggle
    ? LogCardTimeToggle({
        id: args.id,
        mode: args.timeToggle.mode,
        attributes: {
          "data-show": buildToggleVisibleExpression(args.id),
          style: args.timeToggle.visible ? undefined : "display: none;",
        },
      })
    : "";

  if (!hasText && !liveBadge && !toggle) return "";

  const text = hasText
    ? `<div class="${escapeHtml(logCardHeaderTextTw)}">${
        args.title ? `<div class="${escapeHtml(logCardTitleTw)}" data-slot="log-card-title">${escapeHtml(args.title)}</div>` : ""
      }${
        args.description
          ? `<div class="${escapeHtml(logCardDescriptionTw)}" data-slot="log-card-description">${escapeHtml(args.description)}</div>`
          : ""
      }</div>`
    : "";
  const actions =
    liveBadge || toggle ? `<div class="${escapeHtml(logCardHeaderActionsTw)}">${liveBadge}${toggle}</div>` : "";

  return `<div class="${escapeHtml(logCardHeaderTw)}" data-slot="log-card-header">${text}${actions}</div>`;
}
