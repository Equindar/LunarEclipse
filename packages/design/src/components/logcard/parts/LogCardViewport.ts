import { Scroller } from "../../../ui/scroller";
import { cn } from "../../../utils/cn";
import { escapeHtml } from "../../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { logCardContentId, logCardViewportId } from "../core/logCardIds";
import { logCardAttributes } from "../core/logCardSignals";
import {
    buildEmptyVisibleExpression,
    buildFollowHandler,
    buildJumpToLatestHandler,
    buildJumpVisibleExpression,
    buildScrollEffect,
} from "./LogCardViewport.expressions";

const DEFAULT_SCROLLER_CLASS = "max-h-96";

/** Bereich um den Scroller; relative für den "Zum Neuesten"-Button */
const logCardViewportTw = tw`relative`;
const logCardJumpTw = tw`bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 absolute right-6 bottom-3 rounded-full border px-3 py-1 text-xs font-medium shadow-sm transition-colors outline-none focus-visible:ring-[3px]`;
const logCardContentTw = tw`flex flex-col gap-5 px-6`;
const logCardEmptyTw = tw`text-muted-foreground px-6 text-sm`;

interface LogCardViewportArgs {
  /** ID der LogCard (Root) */
  id: string;
  /** Läuft der Kampf? Nur dann gibt es Leer-Hinweis und "Zum Neuesten" */
  live: boolean;
  /** Anzahl der Zeilen zu Beginn (steuert den Leer-Hinweis) */
  count: number;
  /** Tailwind-Klassen für den Scroller, vor allem die Höhe (Standard: "max-h-96") */
  scrollerClass?: string;
  /** Die Sections als HTML */
  children?: string;
}

/**
 * Scroller mit den Sections. Im Live-Betrieb folgt er dem neuesten Eintrag, bis der Nutzer nach oben scrollt,
 * und bietet dann "Zum Neuesten" an. Der Container der Sections ist das Ziel für neue Sections per SSE.
 *
 * Annahme zum Scroller des Design-Systems: sein Root-Element ist das scrollende Element und übernimmt
 * class und attributes.
 */
export function LogCardViewport(args: LogCardViewportArgs): string {
  const emptyAttrs: HtmlAttributes = {
    ...logCardAttributes("log-card-empty"),
    "data-show": buildEmptyVisibleExpression(args.id),
    class: logCardEmptyTw,
  };
  if (args.count > 0) emptyAttrs.style = "display: none;";
  const empty = args.live ? `<p${renderAttributes(emptyAttrs)}>Noch keine Einträge</p>` : "";

  const content = `<div id="${escapeHtml(logCardContentId(args.id))}" class="${escapeHtml(logCardContentTw)}" data-slot="log-card-content">${args.children ?? ""}</div>`;

  const scroller = Scroller({
    class: cn(args.scrollerClass ?? DEFAULT_SCROLLER_CLASS),
    attributes: {
      id: logCardViewportId(args.id),
      "data-slot": "log-card-viewport",
      "data-on:scroll": buildFollowHandler(args.id),
      "data-effect": buildScrollEffect(args.id),
    },
    children: `${empty}${content}`,
  });

  const jump = args.live
    ? `<button type="button" data-slot="log-card-jump" style="display: none;" class="${escapeHtml(logCardJumpTw)}" data-show="${escapeHtml(buildJumpVisibleExpression(args.id))}" data-on:click="${escapeHtml(buildJumpToLatestHandler(args.id))}">Zum Neuesten</button>`
    : "";

  return `<div class="${escapeHtml(logCardViewportTw)}">${scroller}${jump}</div>`;
}
