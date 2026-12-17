import { cn } from "../../utils/cn";
import { escapeHtml } from "../../utils/escapeHtml";
import { renderChildren } from "../../utils/renderChildren";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { withSlot } from "../../utils/withSlot";
import {
    buildActionMarker,
    buildAutosizeExpression,
    buildBlurHandler,
    buildCancelHandler,
    buildChangeEffect,
    buildEditHandler,
    buildFocusEffect,
    buildHiddenInputBinding,
    buildHiddenStyle,
    buildInitialSignals,
    buildInputAttrBinding,
    buildInputKeydownHandler,
    buildPreviewAttrBinding,
    buildPreviewKeydownHandler,
    buildPreviewText,
    buildRootAttrBinding,
    buildShowWhenEditing,
    buildShowWhenIdle,
    buildSubmitHandler,
    buildTriggerAttrBinding,
    buildTriggerModeHandler,
    buildValueBindPath,
    dispatchCancel,
    dispatchSubmit,
    EDITABLE_EVENTS,
    editableSignals,
} from "./Editable.expressions";
import type {
    EditableAreaArgs,
    EditableArgs,
    EditableCancelArgs,
    EditableInputArgs,
    EditableLabelArgs,
    EditablePreviewArgs,
    EditableSubmitArgs,
    EditableToolbarArgs,
    EditableTriggerArgs,
} from "./Editable.types";

/**
 * Basis-Klassen (Dice UI, Base-Variante, aus der hochgeladenen editable.tsx).
 * Die Quelle verwendet keine cn-*-Platzhalter, die Klassen sind konkret.
 * Abweichung: Die data-Selektoren der Teile (data-disabled, data-readonly, data-required) zielen hier
 * auf das Root (group/editable), weil es in HTML-Strings keinen React-Context zwischen den Teilen gibt.
 */
const editableTw = tw`group/editable flex min-w-0 flex-col gap-1.5`;

const editableLabelTw = tw`text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70 group-data-[required]/editable:after:ml-0.5 group-data-[required]/editable:after:text-destructive group-data-[required]/editable:after:content-['*']`;

const editableAreaTw = tw`relative inline-block min-w-0 group-data-[disabled]/editable:cursor-not-allowed group-data-[disabled]/editable:opacity-50`;

const editablePreviewTw = tw`cursor-text truncate rounded-md border border-transparent py-1 text-base focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden data-empty:text-muted-foreground group-data-[readonly]/editable:cursor-default md:text-sm group-data-[disabled]/editable:cursor-not-allowed group-data-[disabled]/editable:opacity-50`;

const editableInputTw = tw`flex rounded-lg border border-input bg-transparent py-1 text-base transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm w-full group-data-[autosize]/editable:w-auto`;

const editableToolbarTw = tw`flex items-center gap-1.5`;

/**
 * Root: hält den Zustand (Signale), verarbeitet die Events der Teile und rendert bei `name`
 * ein verstecktes Input mit dem aktuellen Wert für Formulare.
 */
export function Editable(args: EditableArgs): string {
  const signals = editableSignals(args.id, buildInitialSignals(args));

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable"),
    id: args.id,
    class: cn(editableTw, args.class),
    "data-signals": signals.dataSignals,
    "data-attr": buildRootAttrBinding(args.id),
    [`data-on:${EDITABLE_EVENTS.edit}`]: buildEditHandler(args.id, args.onEdit),
    [`data-on:${EDITABLE_EVENTS.cancel}`]: buildCancelHandler(args.id, args.onCancel),
    [`data-on:${EDITABLE_EVENTS.submit}`]: buildSubmitHandler(args.id, args.onSubmit),
  };

  // Zustände auch ohne Datastar im Server-HTML (data-attr hält sie danach aktuell)
  if (args.defaultEditing) attrs["data-editing"] = true;
  if (args.disabled) attrs["data-disabled"] = true;
  if (args.readOnly) attrs["data-readonly"] = true;
  if (args.required) attrs["data-required"] = true;
  if (args.invalid) attrs["data-invalid"] = true;
  if (args.autosize) attrs["data-autosize"] = true;
  if (args.dir) attrs.dir = args.dir;

  const changeEffect = buildChangeEffect(args.id, args.onValueChange, args.onEditingChange);
  if (changeEffect) attrs["data-effect"] = changeEffect;

  const hiddenInput = args.name
    ? `<input${renderAttributes({
        type: "hidden",
        name: args.name,
        value: args.defaultValue ?? "",
        disabled: args.disabled,
        "data-attr": buildHiddenInputBinding(args.id),
      })}>`
    : "";

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}${hiddenInput}</div>`;
}

/** Label: verweist per `for` auf das Input des Editables */
export function EditableLabel(args: EditableLabelArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-label"),
    id: `${args.editableId}-label`,
    for: `${args.editableId}-input`,
    class: cn(editableLabelTw, args.class),
  };

  return `<label${renderAttributes(attrs)}>${renderChildren(args.children)}</label>`;
}

/** Container für Vorschau und Input */
export function EditableArea(args: EditableAreaArgs): string {
  const s = editableSignals(args.editableId);

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-area"),
    role: "group",
    class: cn(editableAreaTw, args.class),
    "data-attr": `{'data-editing': ${s.signal("editing")}}`,
  };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Vorschau: zeigt den Wert (oder den Platzhalter) und startet je nach triggerMode den Bearbeitungsmodus */
export function EditablePreview(args: EditablePreviewArgs): string {
  const text = args.defaultValue || args.placeholder || "";

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-preview"),
    role: "button",
    tabindex: "0",
    class: cn(editablePreviewTw, args.class),
    "data-attr": buildPreviewAttrBinding(args.editableId),
    "data-text": buildPreviewText(args.editableId),
    "data-show": buildShowWhenIdle(args.editableId),
    "data-on:click": buildTriggerModeHandler(args.editableId, "click"),
    "data-on:dblclick": buildTriggerModeHandler(args.editableId, "dblclick"),
    "data-on:focus": buildTriggerModeHandler(args.editableId, "focus"),
    "data-on:keydown": buildPreviewKeydownHandler(args.onEnterKeyDown),
  };

  if (!args.defaultValue) attrs["data-empty"] = true;

  return `<div${renderAttributes(attrs)}>${escapeHtml(text)}</div>`;
}

/**
 * Input zum Bearbeiten. Der Wert ist per data-bind an `$<id>.value` gebunden.
 * Enter bestätigt, Escape bricht ab, Fokusverlust bestätigt (außer der Fokus wandert zu Trigger oder Cancel).
 */
export function EditableInput(args: EditableInputArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-input"),
    id: `${args.editableId}-input`,
    "aria-labelledby": `${args.editableId}-label`,
    class: cn(editableInputTw, args.class),
    "data-bind": buildValueBindPath(args.editableId),
    "data-attr": buildInputAttrBinding(args.editableId),
    "data-effect": buildFocusEffect(args.editableId),
    "data-show": buildShowWhenEditing(args.editableId),
    "data-on:blur": buildBlurHandler(args.editableId),
    "data-on:input": buildAutosizeExpression(args.editableId),
    "data-on:keydown": buildInputKeydownHandler(args.editableId, args.onEscapeKeyDown),
    style: buildHiddenStyle(args.attributes?.style),
  };

  if (attrs.type === undefined) attrs.type = "text";
  if (args.defaultValue !== undefined) attrs.value = args.defaultValue;
  if (args.placeholder) attrs.placeholder = args.placeholder;

  return `<input${renderAttributes(attrs)}>`;
}

/** Button, der den Bearbeitungsmodus startet (sichtbar, solange nicht bearbeitet wird) */
export function EditableTrigger(args: EditableTriggerArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-trigger"),
    ...buildActionMarker(args.editableId),
    type: "button",
    "aria-controls": args.editableId,
    "data-attr": buildTriggerAttrBinding(args.editableId),
    "data-on:click": buildTriggerModeHandler(args.editableId, "click"),
    "data-on:dblclick": buildTriggerModeHandler(args.editableId, "dblclick"),
  };

  if (args.class) attrs.class = args.class;
  if (!args.forceMount) attrs["data-show"] = buildShowWhenIdle(args.editableId);

  return `<button${renderAttributes(attrs)}>${renderChildren(args.children)}</button>`;
}

/** Container für die Aktionen (Submit, Cancel) */
export function EditableToolbar(args: EditableToolbarArgs): string {
  const orientation = args.orientation ?? "horizontal";

  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-toolbar"),
    role: "toolbar",
    "aria-controls": args.editableId,
    "aria-orientation": orientation,
    class: cn(editableToolbarTw, orientation === "vertical" && "flex-col", args.class),
  };

  return `<div${renderAttributes(attrs)}>${renderChildren(args.children)}</div>`;
}

/** Button, der den Wert bestätigt (sichtbar beim Bearbeiten) */
export function EditableSubmit(args: EditableSubmitArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-submit"),
    type: "button",
    "aria-controls": args.editableId,
    "data-show": buildShowWhenEditing(args.editableId),
    "data-on:click": dispatchSubmit(),
    style: buildHiddenStyle(args.attributes?.style),
  };

  if (args.class) attrs.class = args.class;

  return `<button${renderAttributes(attrs)}>${renderChildren(args.children)}</button>`;
}

/** Button, der das Bearbeiten abbricht und den vorherigen Wert wiederherstellt (sichtbar beim Bearbeiten) */
export function EditableCancel(args: EditableCancelArgs): string {
  const attrs: HtmlAttributes = {
    ...withSlot(args.attributes, "editable-cancel"),
    ...buildActionMarker(args.editableId),
    type: "button",
    "aria-controls": args.editableId,
    "data-show": buildShowWhenEditing(args.editableId),
    "data-on:click": dispatchCancel(),
    style: buildHiddenStyle(args.attributes?.style),
  };

  if (args.class) attrs.class = args.class;

  return `<button${renderAttributes(attrs)}>${renderChildren(args.children)}</button>`;
}
