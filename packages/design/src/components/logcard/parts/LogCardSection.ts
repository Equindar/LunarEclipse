import { cn } from "../../../utils/cn";
import { escapeHtml } from "../../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { logCardEntriesId } from "../core/logCardIds";
import { logCardAttributes } from "../core/logCardSignals";
import type { LogCardSectionArgs } from "../LogCard.types";
import { LogCardEntry } from "./LogCardEntry";

/**
 * Section: blendet sich selbst aus, wenn keine ihrer Zeilen sichtbar ist (Zeilen blenden sich per
 * style="display: none" aus). So bleibt die Section auch richtig, wenn der Server später weitere Zeilen anhängt.
 */
const logCardSectionTw = tw`flex flex-col gap-1.5 [&:not(:has(li:not([style*='display:_none'])))]:hidden`;
const logCardSectionTitleTw = tw`text-muted-foreground text-xs font-medium tracking-wide uppercase`;
/** Mobile: größerer Abstand zwischen den Zeilen, damit klar ist, welche Zeit zu welcher Nachricht gehört */
const logCardEntriesTw = tw`flex flex-col gap-2.5 font-mono text-sm sm:gap-1`;

/**
 * Eine Section: eine Gruppe von Log-Zeilen mit optionaler Überschrift.
 * Jede Zeile blendet sich per data-show selbst ein oder aus, die Section verschwindet, wenn keine Zeile sichtbar ist
 * (auch eine Section ohne Zeilen bleibt unsichtbar).
 */
export function LogCardSection(args: LogCardSectionArgs): string {
  const attrs: HtmlAttributes = {
    ...args.attributes,
    id: args.sectionId,
    ...logCardAttributes("log-card-section"),
    class: cn(logCardSectionTw, args.class),
  };

  const title = args.title
    ? `<h3 class="${escapeHtml(logCardSectionTitleTw)}" data-slot="log-card-section-title">${escapeHtml(args.title)}</h3>`
    : "";

  const items = (args.entries ?? [])
    .map((entry) =>
      LogCardEntry({
        ...entry,
        cardId: args.id,
        startedAt: args.startedAt,
        step: args.step,
        announce: args.announce,
        from: args.from,
        to: args.to,
      })
    )
    .join("");

  const listAttrs: HtmlAttributes = {
    id: args.sectionId ? logCardEntriesId(args.sectionId) : undefined,
    class: logCardEntriesTw,
  };

  return `<section${renderAttributes(attrs)}>${title}<ul${renderAttributes(listAttrs)}>${items}</ul></section>`;
}
