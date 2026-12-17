import { buildConditional } from "../../utils/buildConditional";
import { newExpression } from "../../utils/DatastarExpression";
import { createSignals } from "../../utils/SignalManager";
import type { EditableInitialArgs, EditableSignals, EditableTriggerMode } from "./Editable.types";

/**
 * Datastar-Expressions des Editables.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Die Teile lösen nur semantische DOM-Events aus (editable-edit, editable-cancel, editable-submit),
 * die zum Root hochblubbern. Der Root enthält die gesamte Logik und die Callbacks des Nutzers.
 */

export const EDITABLE_EVENTS = {
  edit: "editable-edit",
  cancel: "editable-cancel",
  submit: "editable-submit",
} as const;

type EditableEventName = (typeof EDITABLE_EVENTS)[keyof typeof EDITABLE_EVENTS];

export const DEFAULT_TRIGGER_MODE: EditableTriggerMode = "click";

/** Initialer Signal-State */
export const editableInitialSignals: EditableSignals = {
  value: "",
  editing: false,
  disabled: false,
  readOnly: false,
  required: false,
  invalid: false,
  autosize: false,
  triggerMode: DEFAULT_TRIGGER_MODE,
  placeholder: "",
  maxLength: 0,
  _previousValue: "",
  _lastValue: "",
  _lastEditing: false,
};

/** Signal-Manager eines Editables (Signal-Name = ID mit "-" zu "_") */
export const editableSignals = (editableId: string, initial: EditableSignals = editableInitialSignals) =>
  createSignals<EditableSignals>(editableId, initial);

/** Initialer Signal-State aus den Root-Args */
export function buildInitialSignals(args: EditableInitialArgs): EditableSignals {
  const value = args.defaultValue ?? "";
  const editing = args.defaultEditing ?? false;

  return {
    value,
    editing,
    disabled: args.disabled ?? false,
    readOnly: args.readOnly ?? false,
    required: args.required ?? false,
    invalid: args.invalid ?? false,
    autosize: args.autosize ?? false,
    triggerMode: args.triggerMode ?? DEFAULT_TRIGGER_MODE,
    placeholder: args.placeholder ?? "",
    maxLength: args.maxLength ?? 0,
    _previousValue: value,
    _lastValue: value,
    _lastEditing: editing,
  };
}

/** Führt einen Nutzer-Ausdruck aus (mehrere Statements erlaubt, auch innerhalb eines Ternary-Zweigs) */
export function runUserExpression(expression: string): string {
  return `(() => { ${expression}; })()`;
}

/** Löst ein bubbelndes Event aus, das der Root verarbeitet (`el` ist das Element mit dem Handler) */
function dispatchEditableEvent(name: EditableEventName): string {
  return `el.dispatchEvent(new CustomEvent('${name}', { bubbles: true }))`;
}

export const dispatchEdit = (): string => dispatchEditableEvent(EDITABLE_EVENTS.edit);
export const dispatchCancel = (): string => dispatchEditableEvent(EDITABLE_EVENTS.cancel);
export const dispatchSubmit = (): string => dispatchEditableEvent(EDITABLE_EVENTS.submit);

/** Bedingung: weder disabled noch readOnly */
function interactiveCondition(editableId: string): string {
  const s = editableSignals(editableId);
  return `!${s.signal("disabled")} && !${s.signal("readOnly")}`;
}

/* ---------- Root: Zustandsänderungen ---------- */

/** Bearbeiten starten: Wert für Abbrechen merken, editing setzen, onEdit ausführen */
export function buildEditHandler(editableId: string, onEdit?: string): string {
  const s = editableSignals(editableId);

  const actions = [
    // Der Wert für Abbrechen wird nur beim Eintritt gemerkt, nicht bei wiederholtem Auslösen
    buildConditional(`!${s.signal("editing")}`, `(${s.set("_previousValue", s.signal("value"))})`, "null"),
    s.set("editing", "true"),
  ];
  if (onEdit) actions.push(runUserExpression(onEdit));

  return s.conditionalMultiAction(interactiveCondition(editableId), ...actions);
}

/** Abbrechen: vorherigen Wert wiederherstellen, editing beenden, onCancel ausführen */
export function buildCancelHandler(editableId: string, onCancel?: string): string {
  const s = editableSignals(editableId);

  const actions = [s.set("value", s.signal("_previousValue")), s.set("editing", "false")];
  if (onCancel) actions.push(runUserExpression(onCancel));

  return s.conditionalMultiAction(interactiveCondition(editableId), ...actions);
}

/** Bestätigen: editing beenden, onSubmit nur bei geänderten Wert ausführen */
export function buildSubmitHandler(editableId: string, onSubmit?: string): string {
  const s = editableSignals(editableId);

  const actions = [s.set("editing", "false")];
  if (onSubmit) {
    actions.push(
      buildConditional(
        `${s.signal("value")} !== ${s.signal("_previousValue")}`,
        runUserExpression(onSubmit),
        "null"
      )
    );
  }

  return s.conditionalMultiAction(interactiveCondition(editableId), ...actions);
}

/** data-effect des Roots für onValueChange und onEditingChange (leer, wenn keine Callbacks gesetzt sind) */
export function buildChangeEffect(editableId: string, onValueChange?: string, onEditingChange?: string): string {
  const s = editableSignals(editableId);
  const expression = newExpression();

  if (onValueChange) {
    expression.conditional(
      `${s.signal("_lastValue")} !== ${s.signal("value")}`,
      `(${s.set("_lastValue", s.signal("value"))}, ${runUserExpression(onValueChange)})`
    );
  }

  if (onEditingChange) {
    expression.conditional(
      `${s.signal("_lastEditing")} !== ${s.signal("editing")}`,
      `(${s.set("_lastEditing", s.signal("editing"))}, ${runUserExpression(onEditingChange)})`
    );
  }

  return expression.build();
}

/** data-attr des Roots: Zustände als Attribute, auf die Teile per group-data-[...]/editable reagieren */
export function buildRootAttrBinding(editableId: string): string {
  const s = editableSignals(editableId);
  return `{'data-editing': ${s.signal("editing")}, 'data-disabled': ${s.signal("disabled")}, 'data-readonly': ${s.signal("readOnly")}}`;
}

/** data-attr des versteckten Formular-Inputs */
export function buildHiddenInputBinding(editableId: string): string {
  const s = editableSignals(editableId);
  return `{value: ${s.signal("value")}, disabled: ${s.signal("disabled")}}`;
}

/* ---------- Sichtbarkeit ---------- */

/** Vorschau und Trigger: sichtbar, solange nicht bearbeitet wird und nicht readOnly */
export function buildShowWhenIdle(editableId: string): string {
  const s = editableSignals(editableId);
  return `!${s.signal("editing")} && !${s.signal("readOnly")}`;
}

/** Input, Submit und Cancel: sichtbar beim Bearbeiten und bei readOnly (wie im Original) */
export function buildShowWhenEditing(editableId: string): string {
  const s = editableSignals(editableId);
  return `${s.signal("editing")} || ${s.signal("readOnly")}`;
}

/** Inline-Style gegen Flackern vor dem Laden von Datastar (Nutzer-Style bleibt erhalten) */
export function buildHiddenStyle(userStyle?: string | number | boolean): string {
  return typeof userStyle === "string" && userStyle ? `display: none; ${userStyle}` : "display: none;";
}

/* ---------- Teile: Trigger-Handler ---------- */

/** Löst den Bearbeitungsmodus aus, wenn der triggerMode zum Event passt */
export function buildTriggerModeHandler(editableId: string, mode: EditableTriggerMode): string {
  const s = editableSignals(editableId);
  return buildConditional(s.equals("triggerMode", mode), dispatchEdit(), "null");
}

/** Enter auf der Vorschau: optional onEnterKeyDown, dann Bearbeiten starten */
export function buildPreviewKeydownHandler(onEnterKeyDown?: string): string {
  const action = onEnterKeyDown
    ? `(${runUserExpression(onEnterKeyDown)}, evt.defaultPrevented ? null : ${dispatchEdit()})`
    : dispatchEdit();

  return buildConditional("evt.key === 'Enter'", action, "null");
}

/** Vorschau: Attribute, die vom Zustand abhängen */
export function buildPreviewAttrBinding(editableId: string): string {
  const s = editableSignals(editableId);
  const locked = `${s.signal("disabled")} || ${s.signal("readOnly")}`;

  return `{tabindex: (${locked}) ? null : 0, 'data-disabled': ${s.signal("disabled")}, 'data-readonly': ${s.signal("readOnly")}, 'data-empty': !${s.signal("value")}}`;
}

/** Vorschau: angezeigter Text */
export function buildPreviewText(editableId: string): string {
  const s = editableSignals(editableId);
  return `${s.signal("value")} || ${s.signal("placeholder")}`;
}

/** Trigger: aria-disabled */
export function buildTriggerAttrBinding(editableId: string): string {
  const s = editableSignals(editableId);
  return `{'aria-disabled': ${s.signal("disabled")} || ${s.signal("readOnly")}}`;
}

/* ---------- Input ---------- */

/** Breite an den Inhalt anpassen (nur bei autosize); `el` ist das Input */
export function buildAutosizeExpression(editableId: string): string {
  const s = editableSignals(editableId);
  return buildConditional(
    s.signal("autosize"),
    `(el.style.width = '0', el.style.width = (el.scrollWidth + 4) + 'px')`,
    "null"
  );
}

/** Beim Eintritt in den Bearbeitungsmodus: fokussieren und Text markieren (wie im Original nach einem Frame) */
export function buildFocusEffect(editableId: string): string {
  const s = editableSignals(editableId);

  return buildConditional(
    `${s.signal("editing")} && ${interactiveCondition(editableId)}`,
    `requestAnimationFrame(() => { el.focus(); el.select(); ${buildAutosizeExpression(editableId)}; })`,
    "null"
  );
}

/** data-attr des Inputs: Attribute aus dem Root-Zustand */
export function buildInputAttrBinding(editableId: string): string {
  const s = editableSignals(editableId);

  return [
    "{",
    `disabled: ${s.signal("disabled")}, `,
    `readonly: ${s.signal("readOnly")}, `,
    `required: ${s.signal("required")}, `,
    `'aria-required': ${s.signal("required")}, `,
    `'aria-invalid': ${s.signal("invalid")}, `,
    `maxlength: ${s.signal("maxLength")} > 0 ? ${s.signal("maxLength")} : null, `,
    `placeholder: ${s.signal("placeholder")}`,
    "}",
  ].join("");
}

/** Selektor der Aktionen (Trigger, Cancel) dieses Editables, bei denen der Fokuswechsel nicht bestätigt */
function actionSelector(editableId: string): string {
  return JSON.stringify(`[data-editable-action="${editableId}"]`);
}

/** Blur: bestätigen, außer der Fokus wandert zu Trigger oder Cancel desselben Editables */
export function buildBlurHandler(editableId: string): string {
  const s = editableSignals(editableId);

  const toAction = `evt.relatedTarget instanceof HTMLElement && evt.relatedTarget.closest(${actionSelector(editableId)})`;
  const condition = `${s.signal("editing")} && ${interactiveCondition(editableId)} && !(${toAction})`;

  return buildConditional(condition, dispatchSubmit(), "null");
}

/** Tastatur im Input: Escape bricht ab (optional onEscapeKeyDown), Enter bestätigt */
export function buildInputKeydownHandler(editableId: string, onEscapeKeyDown?: string): string {
  const escapeAction = onEscapeKeyDown
    ? `(${runUserExpression(onEscapeKeyDown)}, evt.defaultPrevented ? null : ${dispatchCancel()})`
    : dispatchCancel();

  const keys = `evt.key === 'Escape' ? ${escapeAction} : evt.key === 'Enter' ? ${dispatchSubmit()} : null`;

  return buildConditional(interactiveCondition(editableId), `(${keys})`, "null");
}

/** Attribut für data-bind: Pfad des Signals ohne "$" */
export function buildValueBindPath(editableId: string): string {
  return `${editableSignals(editableId).id}.value`;
}

/** Marker-Attribut für Trigger und Cancel (siehe buildBlurHandler) */
export function buildActionMarker(editableId: string): Record<string, string> {
  return { "data-editable-action": editableId };
}
