import { cn } from "../../../utils/cn";
import { escapeHtml } from "../../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { logCardAttributes, logCardSignals } from "../core/logCardSignals";
import {
  ceilToStep,
  formatClock,
  formatDuration,
  isInRange,
  parseDelta,
  parseStartedAt,
  resolveStep,
} from "../core/logCardTime";
import type { LogCardEntryArgs, LogEntryTone } from "../LogCard.types";

const DEFAULT_TONE: LogEntryTone = "default";

/**
 * Zeilen: ab sm eine Reihe "[Zeit] Nachricht". Darunter (Mobile) steht die Zeit allein in der ersten Zeile und die
 * Nachricht, leicht eingerückt, in der zweiten.
 */
const logCardEntryTw = tw`flex flex-col gap-0.5 sm:flex-row sm:gap-2`;
const logCardTimeTw = tw`text-muted-foreground shrink-0 tabular-nums`;
const logCardMessageTw = tw`min-w-0 pl-3 break-words sm:pl-0`;
/** Dauer ist sichtbar, solange die Card nicht im Modus "clock" ist; die Uhrzeit umgekehrt */
const logCardTimeDurationTw = tw`group-data-[mode=clock]/log-card:hidden`;
const logCardTimeClockTw = tw`hidden group-data-[mode=clock]/log-card:inline`;

/** Farbe der Nachricht je Ton */
const logEntryToneTw: Record<LogEntryTone, string> = {
  default: tw`text-foreground`,
  muted: tw`text-muted-foreground`,
  success: tw`text-emerald-600 dark:text-emerald-400`,
  warning: tw`text-amber-600 dark:text-amber-400`,
  danger: tw`text-destructive`,
};

/** Sichtbarkeit einer Zeile per data-show, z. B. $card.from <= 252 && 252 <= $card.to */
function buildVisibleExpression(id: string, seconds: number): string {
  const s = logCardSignals(id);
  return `${s.signal("from")} <= ${seconds} && ${seconds} <= ${s.signal("to")}`;
}

/**
 * data-init einer nachträglich eingefügten Zeile: hebt das Maximum des Sliders an und erhöht count.
 * Dadurch genügt dem Server ein einziger Patch (die Zeile selbst), kein zusätzlicher Signal-Patch.
 * ceilSeconds ist die Zeit der Zeile, auf die Schrittweite aufgerundet.
 */
function buildAnnounceExpression(id: string, ceilSeconds: number): string {
  const s = logCardSignals(id);
  return [
    s.set("max", `Math.max(${s.signal("max")}, ${ceilSeconds})`),
    s.set("count", `${s.signal("count")} + 1`),
  ].join("; ");
}

/**
 * Eine einzelne Zeile. Für nachträglich per SSE eingefügte Zeilen announce: true setzen:
 * die Zeile hebt dann beim Einfügen das Maximum des Sliders an und löst das Nachscrollen aus.
 */
export function LogCardEntry(args: LogCardEntryArgs): string {
  const tone = args.tone ?? DEFAULT_TONE;
  const startMs = parseStartedAt(args.startedAt);
  const seconds = parseDelta(args.time);

  const attrs: HtmlAttributes = {
    id: args.id,
    ...logCardAttributes("log-card-entry"),
    "data-tone": tone,
    "data-show": buildVisibleExpression(args.cardId, seconds),
    class: cn(logCardEntryTw, logEntryToneTw[tone]),
  };
  if (args.announce) {
    attrs["data-init"] = buildAnnounceExpression(args.cardId, ceilToStep(seconds, resolveStep(args.step)));
  }
  if (args.from !== undefined && args.to !== undefined && !isInRange(args.from, args.to, seconds, seconds)) {
    attrs.style = "display: none;";
  }

  const duration = `<span class="${escapeHtml(logCardTimeDurationTw)}">[${escapeHtml(formatDuration(seconds))}]</span>`;
  const clock =
    startMs === undefined
      ? ""
      : `<span class="${escapeHtml(logCardTimeClockTw)}">[${escapeHtml(formatClock(startMs, seconds))}]</span>`;

  return `<li${renderAttributes(attrs)}><span class="${escapeHtml(logCardTimeTw)}">${duration}${clock}</span><span class="${escapeHtml(logCardMessageTw)}">${escapeHtml(args.message)}</span></li>`;
}
