import { cn } from "../../../utils/cn";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { logCardAttributes, logCardSignals } from "../core/logCardSignals";
import { DEFAULT_TIME_MODE } from "../core/logCardTime";
import type { LogCardTimeToggleArgs } from "../LogCard.types";

/** Umschalter Dauer / Uhrzeit: aktiv ist der Button, der zum data-mode der Card passt */
const logCardToggleTw = tw`inline-flex shrink-0 items-center rounded-md border p-0.5 text-xs`;
const logCardToggleButtonTw = tw`text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm px-2 py-1 font-medium transition-colors outline-none focus-visible:ring-[3px]`;
const logCardToggleDurationTw = tw`group-data-[mode=duration]/log-card:bg-accent group-data-[mode=duration]/log-card:text-accent-foreground`;
const logCardToggleClockTw = tw`group-data-[mode=clock]/log-card:bg-accent group-data-[mode=clock]/log-card:text-accent-foreground`;

/** Wert für aria-pressed der Buttons als String ("true" oder "false") */
function buildPressedExpression(id: string, forClock: boolean): string {
  const ref = logCardSignals(id).signal("clock");
  return forClock ? `${ref} ? 'true' : 'false'` : `${ref} ? 'false' : 'true'`;
}

/** Klick-Handler der Buttons */
function buildSetClockHandler(id: string, clock: boolean): string {
  return logCardSignals(id).set("clock", String(clock));
}

/**
 * Umschalter zwischen Dauer [mm:ss] und Uhrzeit [HH:MM:SS] (UTC).
 * Setzt das Signal clock der Card; die Card spiegelt es per data-mode, daran hängen die Sichtbarkeit der Zeitangaben
 * und die Hervorhebung des aktiven Buttons.
 */
export function LogCardTimeToggle(args: LogCardTimeToggleArgs): string {
  const mode = args.mode ?? DEFAULT_TIME_MODE;

  const rootAttrs: HtmlAttributes = {
    ...args.attributes,
    ...logCardAttributes("log-card-time-toggle"),
    role: "group",
    "aria-label": "Zeitanzeige",
    class: cn(logCardToggleTw, args.class),
  };

  const button = (forClock: boolean): string => {
    const attrs: HtmlAttributes = {
      type: "button",
      "data-slot": forClock ? "log-card-time-toggle-clock" : "log-card-time-toggle-duration",
      "aria-pressed": String((mode === "clock") === forClock),
      "data-attr:aria-pressed": buildPressedExpression(args.id, forClock),
      "data-on:click": buildSetClockHandler(args.id, forClock),
      class: cn(logCardToggleButtonTw, forClock ? logCardToggleClockTw : logCardToggleDurationTw),
    };
    return `<button${renderAttributes(attrs)}>${forClock ? "Uhrzeit (UTC)" : "Dauer"}</button>`;
  };

  return `<div${renderAttributes(rootAttrs)}>${button(false)}${button(true)}</div>`;
}
