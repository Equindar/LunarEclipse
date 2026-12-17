import { cn } from "../../utils/cn";
import { renderChildren } from "../../utils/renderChildren";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { withSlot } from "../../utils/withSlot";
import { Button } from "../button";
import {
    buildActionClickHandler,
    buildContentBindings,
    buildContentEnterHandler,
    buildContentLeaveHandler,
    buildContentStyle,
    buildKeydownHandler,
    buildOpenChangeEffect,
    buildOutsideClickHandler,
    buildRootBindings,
    buildRootDataAttributes,
    buildStaggerStyle,
    buildTriggerBindings,
    buildTriggerClickHandler,
    buildTriggerEnterHandler,
    buildTriggerLeaveHandler,
    DEFAULT_ACTIVATION_MODE,
    DEFAULT_DELAY_MS,
    DEFAULT_GAP_PX,
    DEFAULT_OFFSET_PX,
    DEFAULT_SIDE,
    finiteOr,
    generateSpeedDialId,
    speedDialContentId,
    speedDialSignals,
    speedDialTriggerId,
} from "./SpeedDial.expressions";
import type {
    SpeedDialActionArgs,
    SpeedDialArgs,
    SpeedDialContentArgs,
    SpeedDialItemArgs,
    SpeedDialLabelArgs,
    SpeedDialSide,
    SpeedDialTriggerArgs,
} from "./SpeedDial.types";

/**
 * Basis-Klassen des Roots (Dice UI, Base-Variante). `group/speed-dial` macht den Root zur Gruppe:
 * Content, Items und Icons richten sich über `group-data-[state=...]/speed-dial` und
 * `group-data-[side=...]/speed-dial` nach Zustand und Seite des Roots (kein Kontext zwischen den Teilen nötig).
 */
const speedDialTw = tw`group/speed-dial relative flex flex-col items-end`;

/**
 * CSS-Variablen je Seite: Versatz der Items im geschlossenen Zustand und Transform-Origin.
 * Die Variablen erben an Content und Items.
 */
const speedDialSideTw: Record<SpeedDialSide, string> = {
  top: tw`[--speed-dial-closed-y:0.5rem] [--speed-dial-transform-origin:bottom_center]`,
  bottom: tw`[--speed-dial-closed-y:-0.5rem] [--speed-dial-transform-origin:top_center]`,
  left: tw`[--speed-dial-closed-x:0.5rem] [--speed-dial-transform-origin:right_center]`,
  right: tw`[--speed-dial-closed-x:-0.5rem] [--speed-dial-transform-origin:left_center]`,
};

/**
 * Basis-Klassen des Contents. Der Content ist immer im DOM (die Vorlage hängt ihn nach der Animation aus):
 * geschlossen ist er unsichtbar (nach Ablauf der gestaffelten Ausblend-Animation) und nicht anklickbar.
 */
const speedDialContentTw = tw`absolute z-50 flex gap-(--speed-dial-gap) transition-[visibility] duration-0 group-data-[state=closed]/speed-dial:pointer-events-none group-data-[state=closed]/speed-dial:invisible group-data-[state=closed]/speed-dial:delay-[calc((var(--speed-dial-count)_-_1)_*_var(--speed-dial-item-delay)_+_var(--speed-dial-animation-duration))]`;

/** Position und Richtung des Contents je Seite (Klassen der Vorlage, als Gruppen-Varianten) */
const speedDialContentSideTw: Record<SpeedDialSide, string> = {
  top: tw`group-data-[side=top]/speed-dial:right-0 group-data-[side=top]/speed-dial:bottom-[calc(100%_+_var(--speed-dial-offset))] group-data-[side=top]/speed-dial:flex-col-reverse group-data-[side=top]/speed-dial:items-end`,
  bottom: tw`group-data-[side=bottom]/speed-dial:top-[calc(100%_+_var(--speed-dial-offset))] group-data-[side=bottom]/speed-dial:right-0 group-data-[side=bottom]/speed-dial:flex-col group-data-[side=bottom]/speed-dial:items-end`,
  left: tw`group-data-[side=left]/speed-dial:top-0 group-data-[side=left]/speed-dial:right-[calc(100%_+_var(--speed-dial-offset))] group-data-[side=left]/speed-dial:flex-row-reverse group-data-[side=left]/speed-dial:items-center`,
  right: tw`group-data-[side=right]/speed-dial:top-0 group-data-[side=right]/speed-dial:left-[calc(100%_+_var(--speed-dial-offset))] group-data-[side=right]/speed-dial:flex-row group-data-[side=right]/speed-dial:items-center`,
};

/**
 * Basis-Klassen eines Items. Die Verzögerung der Staffelung (--speed-dial-delay) hängt vom Zustand ab:
 * beim Öffnen von vorn nach hinten, beim Schließen von hinten nach vorn (wie in der Vorlage).
 * --speed-dial-index setzt der Content, --speed-dial-count ebenfalls.
 */
const speedDialItemTw = tw`flex items-center gap-1.5 transition-all duration-(--speed-dial-animation-duration) [transition-delay:var(--speed-dial-delay)] group-data-[state=closed]/speed-dial:translate-x-[var(--speed-dial-closed-x,0px)] group-data-[state=closed]/speed-dial:translate-y-[var(--speed-dial-closed-y,0px)] group-data-[state=closed]/speed-dial:opacity-0 group-data-[state=closed]/speed-dial:[--speed-dial-delay:calc((var(--speed-dial-count)_-_var(--speed-dial-index)_-_1)_*_var(--speed-dial-item-delay))] group-data-[state=open]/speed-dial:translate-x-0 group-data-[state=open]/speed-dial:translate-y-0 group-data-[state=open]/speed-dial:opacity-100 group-data-[state=open]/speed-dial:[--speed-dial-delay:calc(var(--speed-dial-index)_*_var(--speed-dial-item-delay))]`;

/** Ausrichtung des Items je Seite */
const speedDialItemSideTw: Record<SpeedDialSide, string> = {
  top: tw`group-data-[side=top]/speed-dial:justify-end`,
  bottom: tw`group-data-[side=bottom]/speed-dial:justify-end`,
  left: tw`group-data-[side=left]/speed-dial:flex-row-reverse group-data-[side=left]/speed-dial:justify-start`,
  right: tw`group-data-[side=right]/speed-dial:justify-start`,
};

const speedDialTriggerTw = tw`size-11 rounded-full`;
const speedDialActionTw = tw`size-11 shrink-0 rounded-full bg-accent shadow-md`;
const speedDialLabelTw = tw`pointer-events-none rounded-md bg-popover px-1.5 py-0.5 text-sm whitespace-nowrap text-popover-foreground shadow-md`;

/** Hilfs-Wrapper je Item: setzt --speed-dial-index und trägt kein eigenes Layout (display: contents) */
const speedDialStaggerTw = tw`contents`;

export function speedDialVariants(args: Pick<SpeedDialArgs, "side" | "class"> = {}): string {
  return cn(speedDialTw, speedDialSideTw[args.side ?? DEFAULT_SIDE], args.class);
}

export function speedDialContentVariants(args: Pick<SpeedDialContentArgs, "class"> = {}): string {
  return cn(speedDialContentTw, Object.values(speedDialContentSideTw), args.class);
}

export function speedDialItemVariants(args: Pick<SpeedDialItemArgs, "class"> = {}): string {
  return cn(speedDialItemTw, Object.values(speedDialItemSideTw), args.class);
}

export function speedDialLabelVariants(args: Pick<SpeedDialLabelArgs, "class"> = {}): string {
  return cn(speedDialLabelTw, args.class);
}

/**
 * Speed Dial: Container mit Trigger und Content. Hält den Zustand (Signale) und schließt bei
 * Klick außerhalb, Escape und Tab aus dem Speed Dial heraus.
 * Nutzer-Attribute werden zuerst übernommen und von den Standard-Attributen überschrieben.
 */
export function SpeedDial(args: SpeedDialArgs = {}): string {
  const id = args.id || generateSpeedDialId();
  const side = args.side ?? DEFAULT_SIDE;
  const open = args.defaultOpen ?? false;
  const disabled = args.disabled ?? false;

  const signals = speedDialSignals(id, {
    open,
    _lastOpen: open,
    disabled,
    activationMode: args.activationMode ?? DEFAULT_ACTIVATION_MODE,
    delay: finiteOr(args.delay, DEFAULT_DELAY_MS),
  });

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial"),
    id,
    class: speedDialVariants({ side, class: args.class }),
    ...buildRootDataAttributes(side, open, disabled),
    "data-signals": signals.dataSignals,
    "data-attr": buildRootBindings(id),
    "data-on:click__outside": buildOutsideClickHandler(id),
    "data-on:keydown__window": buildKeydownHandler(id),
  };

  if (args.onOpenChange) attrs["data-effect"] = buildOpenChangeEffect(id, args.onOpenChange);

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Trigger: runder Icon-Button, der das Speed Dial umschaltet (Klick) beziehungsweise im Hover-Modus öffnet */
export function SpeedDialTrigger(args: SpeedDialTriggerArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial-trigger"),
    id: speedDialTriggerId(args.speedDialId),
    type: "button",
    "aria-controls": speedDialContentId(args.speedDialId),
    "aria-expanded": "false",
    "aria-haspopup": "menu",
    "data-speed-dial-node": true,
    // Ist der Trigger selbst deaktiviert, steht disabled fest im Markup und wird nicht gebunden
    "data-attr": buildTriggerBindings(args.speedDialId, !args.disabled),
    "data-on:click": buildTriggerClickHandler(args.speedDialId),
    "data-on:mouseenter": buildTriggerEnterHandler(args.speedDialId),
    "data-on:mouseleave": buildTriggerLeaveHandler(args.speedDialId),
  };

  if (args.disabled) attrs.disabled = true;

  return Button({
    variant: args.variant,
    size: args.size ?? "icon",
    class: cn(speedDialTriggerTw, args.class),
    attributes: attrs,
    children: args.children,
  });
}

/**
 * Content: Container der Items, absolut zum Root positioniert.
 * Die Items sollten als Liste übergeben werden: jedes Item wird in einen Wrapper mit
 * `--speed-dial-index` gesetzt, daraus berechnet das CSS die gestaffelte Animation.
 */
export function SpeedDialContent(args: SpeedDialContentArgs): string {
  const items = args.children === undefined ? [] : Array.isArray(args.children) ? args.children : [args.children];
  const userStyle = typeof args.attributes?.style === "string" ? args.attributes.style : undefined;

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial-content"),
    id: speedDialContentId(args.speedDialId),
    role: "menu",
    class: speedDialContentVariants({ class: args.class }),
    style: buildContentStyle({
      gap: finiteOr(args.gap, DEFAULT_GAP_PX),
      offset: finiteOr(args.offset, DEFAULT_OFFSET_PX),
      count: items.length,
      extra: userStyle,
    }),
    "data-attr": buildContentBindings(args.speedDialId),
    "data-on:mouseenter": buildContentEnterHandler(args.speedDialId),
    "data-on:mouseleave": buildContentLeaveHandler(args.speedDialId),
  };

  const wrapped = items
    .map(
      (item, index) =>
        `<div data-slot="speed-dial-stagger" role="none" class="${speedDialStaggerTw}" style="${buildStaggerStyle(index)}">${item}</div>`
    )
    .join("");

  return `<div${renderAttributes(attrs)}>${wrapped}</div>`;
}

/** Item: Zeile (oder Spalte) aus Label und Aktion */
export function SpeedDialItem(args: SpeedDialItemArgs = {}): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial-item"),
    role: "none",
    class: speedDialItemVariants({ class: args.class }),
  };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Aktion: runder Icon-Button im Menü; führt `onClick` aus und schließt das Speed Dial */
export function SpeedDialAction(args: SpeedDialActionArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial-action"),
    type: "button",
    role: "menuitem",
    "data-speed-dial-node": true,
  };

  // Ohne onClick und mit closeOnSelect: false gibt es nichts auszuführen, dann entfällt der Handler
  const clickHandler = buildActionClickHandler(args.speedDialId, args.onClick, args.closeOnSelect ?? true);
  if (clickHandler) attrs["data-on:click"] = clickHandler;

  if (args.labelId) attrs["aria-labelledby"] = args.labelId;
  if (args.disabled) attrs.disabled = true;

  return Button({
    variant: args.variant ?? "outline",
    size: args.size ?? "icon",
    class: cn(speedDialActionTw, args.class),
    attributes: attrs,
    children: args.children,
  });
}

/** Label: beschreibt eine Aktion (über `id` und `labelId` der Aktion verknüpft) */
export function SpeedDialLabel(args: SpeedDialLabelArgs = {}): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "speed-dial-label"),
    class: speedDialLabelVariants({ class: args.class }),
  };

  if (args.id) attrs.id = args.id;

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}
