import { cn } from "../../../utils/cn";
import { escapeHtml } from "../../../utils/escapeHtml";
import { renderAttributes, type HtmlAttributes } from "../../../utils/renderHtmlAttributes";
import { tw } from "../../../utils/tw";
import { logCardAttributes } from "../core/logCardSignals";
import { clampRange, DEFAULT_TIME_MODE, formatRangeLabel, parseStartedAt, resolveStep } from "../core/logCardTime";
import type { LogCardRangeArgs } from "../LogCard.types";
import {
  buildFromInputHandler,
  buildFromLayerExpression,
  buildInputEffect,
  buildRangeLabelExpression,
  buildRangeStyleExpression,
  buildToInputHandler,
} from "./LogCardRange.expressions";

const DEFAULT_RANGE_LABEL = "Zeitraum";

/** Bereich mit Beschriftung, Anzeige und Slider */
const logCardRangeTw = tw`flex flex-col gap-2 px-6`;
const logCardRangeHeaderTw = tw`flex items-center justify-between gap-2 text-sm`;

/**
 * Der Slider besteht aus zwei übereinanderliegenden nativen Range-Inputs.
 * Die Inputs selbst sind für die Maus durchlässig (pointer-events-none), nur die Regler (Thumbs) nehmen Klicks an.
 */
const logCardSliderTw = tw`relative h-5`;
const logCardTrackTw = tw`absolute inset-x-2 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted`;
const logCardFillTw = tw`absolute inset-y-0 rounded-full bg-primary`;
const logCardInputTw = tw`pointer-events-none absolute inset-0 m-0 h-5 w-full appearance-none bg-transparent outline-none disabled:opacity-50 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-background [&::-moz-range-thumb]:shadow-sm [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-sm [&:focus-visible::-moz-range-thumb]:ring-[3px] [&:focus-visible::-moz-range-thumb]:ring-ring/50 [&:focus-visible::-webkit-slider-thumb]:ring-[3px] [&:focus-visible::-webkit-slider-thumb]:ring-ring/50`;

/**
 * RangeSlider mit zwei Reglern (untere und obere Grenze in Sekunden, standardmäßig in 10-Sekunden-Schritten)
 * und einer Anzeige des gewählten Bereichs, die dem Toggle folgt (Dauer oder Uhrzeit).
 * Das Maximum ist das Signal max und wächst im Live-Betrieb mit; die Inputs folgen ihm per data-effect.
 * Funktioniert nur mit geladenem Datastar, sonst bleiben alle Zeilen im Startbereich sichtbar.
 */
export function LogCardRange(args: LogCardRangeArgs): string {
  const step = resolveStep(args.step);
  const { from, to } = clampRange(args.min, args.max, step, args.from, args.to);
  const mode = args.mode ?? DEFAULT_TIME_MODE;
  const startMs = parseStartedAt(args.startedAt);
  const disabled = args.max <= args.min;
  const span = Math.max(args.max - args.min, 1);
  const label = args.label ?? DEFAULT_RANGE_LABEL;

  // Startwerte für die Darstellung ohne Datastar (identisch zu den Expressions)
  const fillStyle = `left: ${((from - args.min) / span) * 100}%; right: ${((args.max - to) / span) * 100}%`;
  const fromLayer = from >= (args.min + args.max) / 2 ? "z-index: 30" : "z-index: 10";

  const inputBase: HtmlAttributes = {
    type: "range",
    min: args.min,
    max: args.max,
    step,
    disabled,
    class: logCardInputTw,
  };

  const fromAttrs: HtmlAttributes = {
    ...inputBase,
    value: from,
    style: fromLayer,
    "aria-label": "Von",
    "data-slot": "log-card-range-from",
    "data-on:input": buildFromInputHandler(args.id),
    "data-effect": buildInputEffect(args.id, "from", args.min),
    "data-attr:style": buildFromLayerExpression(args.id, args.min),
  };

  const toAttrs: HtmlAttributes = {
    ...inputBase,
    class: cn(logCardInputTw, "z-20"),
    value: to,
    "aria-label": "Bis",
    "data-slot": "log-card-range-to",
    "data-on:input": buildToInputHandler(args.id),
    "data-effect": buildInputEffect(args.id, "to", args.min),
  };

  const rootAttrs: HtmlAttributes = {
    ...args.attributes,
    ...logCardAttributes("log-card-range"),
    class: cn(logCardRangeTw, args.class),
  };

  const valueAttrs: HtmlAttributes = {
    "data-slot": "log-card-range-value",
    class: "font-medium tabular-nums",
    "aria-live": "off",
    "data-text": buildRangeLabelExpression(args.id, startMs),
  };

  const fillAttrs: HtmlAttributes = {
    class: logCardFillTw,
    style: fillStyle,
    "data-attr:style": buildRangeStyleExpression(args.id, args.min),
  };

  return `<div${renderAttributes(rootAttrs)}><div class="${escapeHtml(logCardRangeHeaderTw)}"><span class="text-muted-foreground">${escapeHtml(label)}</span><span${renderAttributes(valueAttrs)}>${escapeHtml(formatRangeLabel(from, to, mode, startMs))}</span></div><div class="${escapeHtml(logCardSliderTw)}"><div class="${escapeHtml(logCardTrackTw)}"><div${renderAttributes(fillAttrs)}></div></div><input${renderAttributes(fromAttrs)}><input${renderAttributes(toAttrs)}></div></div>`;
}
