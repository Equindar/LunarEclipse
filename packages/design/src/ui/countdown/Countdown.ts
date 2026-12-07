import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { withSlot } from "../../utils/withSlot";
import {
    buildClassExpression,
    buildStartExpression,
    buildStateExpression,
    buildTextExpression,
    countdownSignals,
    defaultFormat,
    formatSeconds,
    normalizeSeconds,
    resolveWarn,
} from "./Countdown.expressions";
import type { CountdownArgs, CountdownChainItem } from "./Countdown.types";

/**
 * Basis-Klassen des Countdowns. font-nunito muss im Tailwind-Theme definiert sein (--font-nunito),
 * tabular-nums verhindert, dass die Anzeige beim Herunterzählen springt.
 */
const countdownTw = tw`font-nunito tabular-nums transition-colors`;

function countdownVariants(args: Pick<CountdownArgs, "class"> = {}): string {
  return cn(countdownTw, args.class);
}

/**
 * Countdown: ein `<span role="timer">` mit eigenem Signal-Namensraum `$<id>`.
 *
 * - Läuft ab, sobald `active` true ist (Standard) oder ein Vorgänger ihn über `nextId` aktiviert.
 * - Ab `warnAt` Sekunden Restzeit wird die Schrift jede `warnEvery`-te Sekunde für `warnDuration` ms
 *   in der Warnfarbe dargestellt und wechselt danach zurück auf die Default-Farbe.
 * - Nach Ablauf wird der Countdown mit der ID `nextId` aktiv.
 *
 * Funktioniert nur mit geladenem Datastar. Ohne Datastar bleibt der initiale Text stehen.
 */
export function Countdown(args: CountdownArgs): string {
  const duration = normalizeSeconds(args.duration);
  const active = args.active ?? true;
  const format = args.format ?? defaultFormat(duration);
  const warn = resolveWarn(args);
  const s = countdownSignals(args.id, duration, active);

  // Nutzer-Attribute zuerst, die Standard-Attribute der Komponente überschreiben sie
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "countdown"),
    id: args.id,
    role: "timer",
    class: countdownVariants(args),
    "data-state": active ? "active" : "pending",
    "data-signals": s.dataSignals,
    "data-text": buildTextExpression(s, format),
    "data-class": buildClassExpression(s, warn),
    "data-attr:data-state": buildStateExpression(s),
    "data-effect": buildStartExpression(args.id, duration, warn, args.nextId),
  };

  return `<span${renderAttributes(attrs)}>${escapeHtml(formatSeconds(duration, format))}</span>`;
}

/**
 * Verkettet mehrere Countdowns: der erste ist aktiv, jeder weitere startet, wenn sein Vorgänger abgelaufen ist.
 * Die IDs lauten `<prefix>-1`, `<prefix>-2` usw. (Präfix muss auf der Seite eindeutig sein).
 * Die Ergebnisse können an beliebigen Stellen im Markup mit `Countdown()` gerendert werden.
 */
export function chainCountdowns(prefix: string, items: CountdownChainItem[]): CountdownArgs[] {
  return items.map((item, index) => ({
    ...item,
    id: `${prefix}-${index + 1}`,
    active: index === 0,
    nextId: index < items.length - 1 ? `${prefix}-${index + 2}` : undefined,
  }));
}
