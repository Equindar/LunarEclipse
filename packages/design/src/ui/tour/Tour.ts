import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderChildren } from "../../utils/renderChildren";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { withSlot } from "../../utils/withSlot";
import { Button } from "../button";
import { Icon } from "../icon";
import {
    buildCloseExpression,
    buildEffectHandler,
    buildEscapeHandler,
    buildFocusInHandler,
    buildIsFirstExpression,
    buildIsLastExpression,
    buildNextExpression,
    buildNextTextExpression,
    buildPointerDownOutsideHandler,
    buildPrevExpression,
    buildResizeHandler,
    buildScrollHandler,
    buildStartExpression,
    buildStepCounterExpression,
    createTourId,
    DEFAULT_ARROW_HEIGHT,
    DEFAULT_ARROW_WIDTH,
    STEP_KEYDOWN_HANDLER,
    tourSignals,
} from "./Tour.expressions";
import type {
    TourArgs,
    TourArrowArgs,
    TourCloseArgs,
    TourNextArgs,
    TourPartArgs,
    TourPrevArgs,
    TourSignals,
    TourSkipArgs,
    TourSpotlightArgs,
    TourSpotlightRingArgs,
    TourStepArgs,
    TourStepCounterArgs,
} from "./Tour.types";

/*
 * Popover-Elemente (popover="manual") liegen im Top-Layer. Ein Portal ist deshalb nicht nötig.
 * Die UA-Styles von [popover] (inset, margin, width, padding, border, background, overflow) werden hier überschrieben.
 * Achtung: Ein display-Utility (flex) schlägt das UA-display:none, deshalb steht am Schritt
 * [&:not(:popover-open)]:hidden.
 */
const spotlightTw = tw`fixed inset-0 z-50 m-0 size-full max-h-none max-w-none border-0 bg-black/80 p-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0`;
const spotlightRingTw = tw`pointer-events-none fixed inset-auto z-50 m-0 overflow-visible border-0 bg-transparent p-0 border-ring ring-[3px] ring-ring/50`;
const stepTw = tw`fixed inset-auto z-50 m-0 flex w-80 flex-col gap-4 overflow-visible rounded-lg border bg-popover p-2.5 text-popover-foreground shadow-md outline-none [&:not(:popover-open)]:hidden`;
const headerTw = tw`flex flex-col gap-1.5 text-center sm:text-left`;
const titleTw = tw`text-base leading-none font-medium tracking-tight`;
const descriptionTw = tw`text-sm text-muted-foreground`;
const footerTw = tw`flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end`;
const stepCounterTw = tw`text-sm text-muted-foreground`;
const closeTw = tw`absolute top-4 right-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`;
const arrowTw = tw`block fill-popover stroke-border`;

/** Entfernt undefined-Werte, damit nur gesetzte Optionen im JSON-Attribut landen */
function definedOptions(options: Record<string, unknown>): string | undefined {
  const entries = Object.entries(options).filter(([, value]) => value !== undefined);
  return entries.length > 0 ? JSON.stringify(Object.fromEntries(entries)) : undefined;
}

/** Signal-Referenz für die Steuerung von außen, z. B. `tourSignal("meine-tour", "value")` ergibt `$meine_tour.value` */
export function tourSignal(id: string, property: keyof TourSignals): string {
  return tourSignals(id).signal(property);
}

/** Datastar-Expression zum Starten der Tour (optional ab einem bestimmten Schritt), z. B. für `data-on:click` */
export function tourStart(id: string, step?: number): string {
  return buildStartExpression(id, step);
}

/** Datastar-Expression zum Beenden der Tour */
export function tourStop(id: string): string {
  return buildCloseExpression(id);
}

/**
 * Wurzel der Tour: hält die Signale (`$<id>.open`, `$<id>.value`), berechnet Maske und Positionen
 * und enthält Seiteninhalt, Spotlight, Ring und Schritte. Funktioniert nur mit geladenem Datastar
 * und einem Browser mit Popover API.
 */
export function Tour(args: TourArgs = {}): string {
  const id = args.id ?? createTourId();
  const signals = tourSignals(id, args.open ?? false, args.value ?? 0);

  const attrs: HtmlAttributes = {
    "data-signals": signals.dataSignals,
    ...withSlot(args.attributes, "tour"),
  };
  // data-signals bleibt an erster Stelle, Datastar muss die Signale vor dem Effect kennen
  attrs["data-signals"] = signals.dataSignals;
  attrs.id = id;
  if (args.dir) attrs.dir = args.dir;
  if (args.class) attrs.class = args.class;

  const options = definedOptions({
    alignOffset: args.alignOffset,
    sideOffset: args.sideOffset,
    spotlightPadding: args.spotlightPadding,
    autoScroll: args.autoScroll,
    scrollBehavior: args.scrollBehavior,
    scrollOffset: args.scrollOffset,
    dismissible: args.dismissible,
    modal: args.modal,
    closeOnEscape: args.closeOnEscape,
  });
  if (options) attrs["data-tour-options"] = options;

  attrs["data-effect"] = buildEffectHandler(id);
  attrs["data-on:keydown__window"] = buildEscapeHandler(id);
  attrs["data-on:pointerdown__document"] = buildPointerDownOutsideHandler(id);
  attrs["data-on:focusin__document"] = buildFocusInHandler(id);
  attrs["data-on:resize__window"] = buildResizeHandler(id);
  attrs["data-on:scroll__window__capture"] = buildScrollHandler(id);

  if (args.onOpenChange) attrs["data-on:tour-open-change"] = args.onOpenChange;
  if (args.onValueChange) attrs["data-on:tour-value-change"] = args.onValueChange;
  if (args.onComplete) attrs["data-on:tour-complete"] = args.onComplete;
  if (args.onSkip) attrs["data-on:tour-skip"] = args.onSkip;

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Abdunkelnde Fläche mit Aussparung um das Ziel (clip-path) */
export function TourSpotlight(args: TourSpotlightArgs = {}): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "tour-spotlight"),
    popover: "manual",
    "data-state": "closed",
    class: cn(spotlightTw, args.class),
  };
  if (args.forceMount) attrs["data-force-mount"] = true;

  return `<div${renderAttributes(attrs)}></div>`;
}

/** Ring um das Ziel (Position und Größe setzt der Effect am Root) */
export function TourSpotlightRing(args: TourSpotlightRingArgs = {}): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "tour-spotlight-ring"),
    popover: "manual",
    "data-state": "closed",
    class: cn(spotlightRingTw, args.class),
  };
  if (args.forceMount) attrs["data-force-mount"] = true;

  return `<div${renderAttributes(attrs)}></div>`;
}

/**
 * Ein Schritt der Tour. Die Reihenfolge im Markup bestimmt die Reihenfolge der Tour.
 * Enthält der Schritt keinen TourFooter, wird `footer` angehängt.
 */
export function TourStep(args: TourStepArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "tour-step"),
    popover: "manual",
    tabindex: -1,
    "data-tour-target": args.target,
    class: cn(stepTw, args.class),
    "data-on:keydown": STEP_KEYDOWN_HANDLER,
  };

  // "required" der Vorlage hat dort keine Funktion und wird nicht ausgegeben
  const options = definedOptions({
    side: args.side,
    sideOffset: args.sideOffset,
    align: args.align,
    alignOffset: args.alignOffset,
    collisionPadding: args.collisionPadding,
    arrowPadding: args.arrowPadding,
    sticky: args.sticky,
    hideWhenDetached: args.hideWhenDetached,
    avoidCollisions: args.avoidCollisions,
  });
  if (options) attrs["data-tour-options"] = options;
  if (args.forceMount) attrs["data-force-mount"] = true;
  if (args.onStepEnter) attrs["data-on:tour-step-enter"] = args.onStepEnter;
  if (args.onStepLeave) attrs["data-on:tour-step-leave"] = args.onStepLeave;

  const body = renderChildren(args.children);
  const footer = body.includes('data-slot="tour-footer"') ? "" : (args.footer ?? "");

  return `<div${renderAttributes(attrs)}>${body}${footer}</div>`;
}

/** Pfeil am Panel, zeigt auf das Ziel. Position und Drehung setzt der Effect am Root */
export function TourArrow(args: TourArrowArgs = {}): string {
  const svgAttrs: HtmlAttributes = {
    ...args.attributes,
    viewBox: "0 0 30 10",
    preserveAspectRatio: "none",
    width: args.width ?? DEFAULT_ARROW_WIDTH,
    height: args.height ?? DEFAULT_ARROW_HEIGHT,
    class: cn(arrowTw, args.class),
  };
  const shape = args.children !== undefined ? renderChildren(args.children) : '<polygon points="0,0 30,0 15,10"></polygon>';

  return `<span data-slot="tour-arrow" style="position: absolute;"><svg${renderAttributes(svgAttrs)}>${shape}</svg></span>`;
}

export function TourHeader(args: TourPartArgs = {}): string {
  const attrs: HtmlAttributes = { ...withSlot(args.attributes, "tour-header"), class: cn(headerTw, args.class) };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

export function TourTitle(args: TourPartArgs = {}): string {
  const attrs: HtmlAttributes = { ...withSlot(args.attributes, "tour-title"), class: cn(titleTw, args.class) };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

export function TourDescription(args: TourPartArgs = {}): string {
  const attrs: HtmlAttributes = { ...withSlot(args.attributes, "tour-description"), class: cn(descriptionTw, args.class) };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

export function TourFooter(args: TourPartArgs = {}): string {
  const attrs: HtmlAttributes = { ...withSlot(args.attributes, "tour-footer"), class: cn(footerTw, args.class) };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Schließen-Button oben rechts im Schritt */
export function TourClose(args: TourCloseArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "tour-close"),
    type: "button",
    "aria-label": args.label ?? "Close tour",
    class: cn(closeTw, args.class),
    "data-on:click": buildCloseExpression(args.id),
  };
  const content = args.children !== undefined ? renderChildren(args.children) : Icon({ name: "close" });

  return `<button${renderAttributes(attrs)}>${content}</button>`;
}

/** Zurück-Button, im ersten Schritt deaktiviert */
export function TourPrev(args: TourPrevArgs): string {
  const { id, label, children, attributes, variant, ...rest } = args;

  return Button({
    ...rest,
    variant: variant ?? "outline",
    attributes: {
      ...withSlot(attributes, "tour-prev"),
      type: "button",
      "aria-label": label ?? "Previous step",
      "data-on:click": buildPrevExpression(id),
      "data-attr:disabled": buildIsFirstExpression(id),
    },
    children: children ?? `${Icon({ name: "chevron-left" })}Previous`,
  });
}

/** Weiter-Button, im letzten Schritt mit dem Text "Finish" (schließt die Tour ab) */
export function TourNext(args: TourNextArgs): string {
  const { id, label, nextText, finishText, children, attributes, ...rest } = args;
  const next = nextText ?? "Next";
  const finish = finishText ?? "Finish";

  const defaultChildren =
    `<span data-text="${escapeHtml(buildNextTextExpression(id, next, finish))}">${next}</span>` +
    `<span class="contents" style="display: none;" data-show="${escapeHtml(`!(${buildIsLastExpression(id)})`)}">${Icon({ name: "chevron-right" })}</span>`;

  return Button({
    ...rest,
    attributes: {
      ...withSlot(attributes, "tour-next"),
      type: "button",
      "aria-label": label ?? "Next step",
      "data-on:click": buildNextExpression(id),
    },
    children: children ?? defaultChildren,
  });
}

/** Überspringen-Button, beendet die Tour */
export function TourSkip(args: TourSkipArgs): string {
  const { id, label, children, attributes, variant, ...rest } = args;

  return Button({
    ...rest,
    variant: variant ?? "outline",
    attributes: {
      ...withSlot(attributes, "tour-skip"),
      type: "button",
      "aria-label": label ?? "Skip tour",
      "data-on:click": buildCloseExpression(id),
    },
    children: children ?? "Skip",
  });
}

/** Zähler "aktueller Schritt / Gesamtzahl" */
export function TourStepCounter(args: TourStepCounterArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "tour-step-counter"),
    class: cn(stepCounterTw, args.class),
  };
  if (args.children === undefined) {
    attrs["data-text"] = buildStepCounterExpression(args.id, args.format ?? "{current} / {total}");
  }

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}
