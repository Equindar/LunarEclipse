import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../../ui/tabs";
import { escapeHtml } from "../../../utils/escapeHtml";
import { tw } from "../../../utils/tw";
import { logCardResultId, logCardStatisticsId, logCardTabsId } from "../core/logCardIds";
import { LOG_CARD_TABS } from "../core/logCardTabs";
import type { LogCardTab } from "../LogCard.types";

const logCardPlaceholderTw = tw`text-muted-foreground px-6 text-sm`;

interface LogCardTabsArgs {
  /** ID der LogCard (Root) */
  id: string;
  /** Initial gewählter Tab */
  defaultTab: LogCardTab;
  /** Inhalt des Tabs "Bericht" (Slider und Scroller) als HTML */
  report: string;
  /** Inhalt des Tabs "Statistiken" als HTML (ohne Angabe: Platzhalter) */
  statistics?: string;
  /** Inhalt des Tabs "Ergebnis" als HTML (ohne Angabe: Platzhalter) */
  result?: string;
}

const placeholder = (text: string): string => `<p class="${escapeHtml(logCardPlaceholderTw)}">${escapeHtml(text)}</p>`;

/**
 * Die drei Tabs der Card: Bericht, Statistiken und Ergebnis.
 * Statistiken und Ergebnis stecken in je einem Container mit fester ID, damit der Server sie per SSE füllen kann.
 *
 * Annahme zu den Tabs des Design-Systems: Tabs, TabsList, TabsTrigger und TabsContent mit den Args aus Tabs.types.ts,
 * das Signal des Tabs-Blocks heißt $<tabsId>.value.
 */
export function LogCardTabs(args: LogCardTabsArgs): string {
  const tabsId = logCardTabsId(args.id);

  const triggers = LOG_CARD_TABS.map((tab) => TabsTrigger({ tabsId, value: tab.value, children: tab.label })).join("");

  const panel = (value: LogCardTab, content: string): string => TabsContent({ tabsId, value, children: content });

  const report = panel("report", `<div class="flex flex-col gap-6" data-slot="log-card-report">${args.report}</div>`);
  const statistics = panel(
    "statistics",
    `<div id="${escapeHtml(logCardStatisticsId(args.id))}" data-slot="log-card-statistics">${args.statistics ?? placeholder("Noch keine Statistiken")}</div>`
  );
  const result = panel(
    "result",
    `<div id="${escapeHtml(logCardResultId(args.id))}" data-slot="log-card-result">${args.result ?? placeholder("Noch kein Ergebnis")}</div>`
  );

  return Tabs({
    id: tabsId,
    defaultValue: args.defaultTab,
    class: "gap-4",
    children: [TabsList({ class: "mx-6", children: triggers }), report, statistics, result],
  });
}
