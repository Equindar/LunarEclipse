import { createSignals } from "../../../utils/SignalManager";
import type { HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import type { LogCardSignals } from "../LogCard.types";

/**
 * Signal-Modell der LogCard: pro Card ein Signal-Objekt $<id> (siehe LogCardSignals).
 * Interne Datei: wird nicht über index.ts exportiert.
 */

const EMPTY_SIGNALS: LogCardSignals = {
  from: 0,
  to: 0,
  max: 0,
  clock: false,
  live: false,
  follow: false,
  tail: false,
  count: 0,
};

/** Signal-Manager einer LogCard (Signal-Name = ID mit "-" zu "_"). Ohne state nur zum Bilden der Signal-Verweise */
export const logCardSignals = (id: string, state: LogCardSignals = EMPTY_SIGNALS) =>
  createSignals<LogCardSignals>(id, state);

/** Name des Signal-Objekts einer Card, z. B. "my_card" für die ID "my-card" */
export function signalKey(id: string): string {
  const reference = logCardSignals(id).signal("from");
  return reference.slice(1, reference.length - ".from".length);
}

/** Zufällige ID: log_card_<8 Hex-Zeichen> */
export function createLogCardId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `log_card_${hex}`;
}

/** data-slot je Teil der Card */
export const logCardAttributes = (slot: string): HtmlAttributes => ({ "data-slot": slot });
