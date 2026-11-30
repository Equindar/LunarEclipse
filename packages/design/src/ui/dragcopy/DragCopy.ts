import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderChildren } from "../../utils/renderChildren";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import {
    buildDragCopyCallbackAttributes,
    buildDragCopyEventAttributes,
    buildDragCopyInit,
    buildDragCopySourceAttributes,
    buildDragCopyTargetAttributes,
    DEFAULT_DRAG_COPY_ORIENTATION,
    dragCopySignals,
} from "./DragCopy.expressions";
import type { DragCopyArgs, DragCopySourceArgs, DragCopyTargetArgs } from "./DragCopy.types";

/*
 * DragCopy ist eine Eigenentwicklung (keine Vorlage aus shadcn/ui oder Dice UI). Sie ergänzt das Sortable
 * um das, was dort fehlt: Einträge aus einer Quelle in ein oder mehrere Ziele kopieren. Das Umsortieren
 * innerhalb eines Ziels übernimmt weiterhin das Sortable.
 */

export { DRAG_COPY_UID_PLACEHOLDER } from "./DragCopy.expressions";

/** Klassen der Quelle. Der Zustand "wird gezogen" kommt zur Laufzeit als `data-dragging` */
const dragCopySourceTw = tw`inline-flex w-fit cursor-grab touch-none rounded-md outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-dragging:cursor-grabbing data-dragging:opacity-60 data-disabled:cursor-not-allowed`;

export function dragCopySourceVariants(args: Pick<DragCopySourceArgs, "class"> = {}): string {
  return cn(dragCopySourceTw, args.class);
}

/** Zufällige ID: drag_copy_ plus 8 Hex-Zeichen */
function randomDragCopyId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `drag_copy_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Wurzel: umschließt Quellen und Ziele. Erzeugt ein Element mit `display: contents`, die Signale
 * (`activeId`, `announcement`), die Drag-Logik und eine Live-Region für Screenreader.
 * Funktioniert nur mit geladenem Datastar.
 */
export function DragCopy(args: DragCopyArgs = {}): string {
  const id = args.id || randomDragCopyId();
  const signals = dragCopySignals(id);

  const attrs: HtmlAttributes = {
    ...args.attributes,
    id,
    "data-slot": "drag-copy",
    "data-signals": signals.dataSignals,
    "data-init": buildDragCopyInit(id),
    ...buildDragCopyEventAttributes(),
    ...buildDragCopyCallbackAttributes(args),
    class: cn("contents", args.class),
  };

  const liveRegion = `<div data-slot="drag-copy-live-region" role="status" aria-live="assertive" aria-atomic="true" class="sr-only" data-text="${escapeHtml(signals.signal("announcement"))}"></div>`;

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}${liveRegion}</div>`;
}

/**
 * Quelle: der sichtbare Inhalt bleibt stehen, beim Ziehen entsteht eine Kopie aus der Vorlage (`template`).
 * Mit `defaultTarget` ist die Quelle per Enter oder Leertaste bedienbar.
 */
export function DragCopySource(args: DragCopySourceArgs): string {
  if (args.value === "") throw new Error("`DragCopySource` value cannot be an empty string");

  const disabled = !!args.disabled;

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildDragCopySourceAttributes({ value: args.value, defaultTarget: args.defaultTarget, disabled }),
    class: dragCopySourceVariants({ class: args.class }),
  };

  const template = `<template data-slot="drag-copy-template">${args.template}</template>`;

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}${template}</div>`;
}

/** Ziel: Container der Einträge. Bei einem Sortable steht er an der Stelle von SortableContent. */
export function DragCopyTarget(args: DragCopyTargetArgs): string {
  if (args.target === "") throw new Error("`DragCopyTarget` target cannot be an empty string");

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildDragCopyTargetAttributes(args.target, args.orientation ?? DEFAULT_DRAG_COPY_ORIENTATION),
  };
  if (args.class) attrs.class = args.class;

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}
