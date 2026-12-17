import { createSignals } from "../../../utils/SignalManager";
import type { LogCardTab } from "../LogCard.types";
import { logCardTabsId } from "./logCardIds";

/**
 * Die Tabs der Card und der Zugriff auf deren Signal.
 * Interne Datei: wird nicht über index.ts exportiert.
 */

export const DEFAULT_TAB: LogCardTab = "report";

export const LOG_CARD_TABS: readonly { value: LogCardTab; label: string }[] = [
  { value: "report", label: "Bericht" },
  { value: "statistics", label: "Statistiken" },
  { value: "result", label: "Ergebnis" },
];

/** Das Signal des Tabs-Blocks hat die Form { value } (siehe TabsSignals), hier nur der benötigte Teil */
interface TabsValueSignal {
  value: string;
}

/** Verweis auf den aktiven Tab, z. B. $log_card_live_tabs.value */
export function tabValueReference(id: string): string {
  return createSignals<TabsValueSignal>(logCardTabsId(id), { value: "" }).signal("value");
}
