import type { Children } from "../../types/Children";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Wodurch der Bearbeitungsmodus ausgelöst wird */
export type EditableTriggerMode = "click" | "dblclick" | "focus";

/** Ausrichtung der Toolbar */
export type EditableOrientation = "horizontal" | "vertical";

/** Schreibrichtung (wird als dir-Attribut am Root gesetzt und vererbt) */
export type EditableDirection = "ltr" | "rtl";

/**
 * Signal-State eines Editables.
 * Signale mit führendem Unterstrich bleiben lokal und werden von Datastar nicht an das Backend gesendet.
 */
export interface EditableSignals {
  /** Aktueller Wert (auch der Wert, der per Formular gesendet wird) */
  value: string;
  /** Ob gerade bearbeitet wird */
  editing: boolean;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
  invalid: boolean;
  autosize: boolean;
  triggerMode: EditableTriggerMode;
  placeholder: string;
  /** 0 = keine Begrenzung */
  maxLength: number;
  /** Wert beim Eintritt in den Bearbeitungsmodus (für Abbrechen) */
  _previousValue: string;
  /** Letzter Wert, für den onValueChange ausgeführt wurde */
  _lastValue: string;
  /** Letzter Editing-Zustand, für den onEditingChange ausgeführt wurde */
  _lastEditing: boolean;
}

/** Werte, aus denen der Root seinen initialen Signal-State bildet */
export type EditableInitialArgs = Pick<
  EditableArgs,
  | "defaultValue"
  | "defaultEditing"
  | "placeholder"
  | "triggerMode"
  | "autosize"
  | "disabled"
  | "readOnly"
  | "required"
  | "invalid"
  | "maxLength"
>;

export interface EditableArgs {
  /** Pflicht: ID des Roots. Sie verknüpft alle Teile (Signale, aria-controls, Label und Input) */
  id: string;
  class?: string;
  /** Startwert */
  defaultValue?: string;
  /** Startet im Bearbeitungsmodus (Standard: false) */
  defaultEditing?: boolean;
  /** Name für das Formular (rendert ein verstecktes Input mit dem aktuellen Wert) */
  name?: string;
  /** Platzhalter, wenn der Wert leer ist */
  placeholder?: string;
  /** Auslöser für den Bearbeitungsmodus (Standard: "click") */
  triggerMode?: EditableTriggerMode;
  /** Input passt seine Breite an den Inhalt an (Standard: false) */
  autosize?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** Maximale Länge des Inputs */
  maxLength?: number;
  /** Schreibrichtung, vererbt sich auf alle Teile */
  dir?: EditableDirection;
  /**
   * Datastar-Expression, die ausgeführt wird, wenn sich `$<id>.value` ändert
   * (auch bei Änderungen von außen, z. B. durch einen Server-Patch).
   */
  onValueChange?: string;
  /** Datastar-Expression, die ausgeführt wird, wenn sich `$<id>.editing` ändert */
  onEditingChange?: string;
  /** Datastar-Expression beim Start des Bearbeitens */
  onEdit?: string;
  /** Datastar-Expression nach dem Abbrechen */
  onCancel?: string;
  /** Datastar-Expression nach dem Bestätigen, nur wenn sich der Wert geändert hat (neuer Wert: `$<id>.value`) */
  onSubmit?: string;
  attributes?: HtmlAttributes;
  /** Teile des Editables (Label, Area, Trigger, Toolbar ...) */
  children?: Children;
}

/** Gemeinsame Basis aller Teilkomponenten */
interface EditablePartArgs {
  /** Pflicht: ID des Roots (`EditableArgs.id`) */
  editableId: string;
  class?: string;
  attributes?: HtmlAttributes;
}

export interface EditableLabelArgs extends EditablePartArgs {
  children?: Children;
}

export interface EditableAreaArgs extends EditablePartArgs {
  /** Preview und Input */
  children?: Children;
}

export interface EditablePreviewArgs extends EditablePartArgs {
  /** Optional: Startwert für das Server-Rendering (verhindert Flackern vor dem Laden von Datastar) */
  defaultValue?: string;
  /** Optional: Platzhalter für das Server-Rendering */
  placeholder?: string;
  /**
   * Datastar-Expression bei Enter auf der Vorschau (`evt` ist das KeyboardEvent).
   * `evt.preventDefault()` verhindert den Wechsel in den Bearbeitungsmodus.
   */
  onEnterKeyDown?: string;
}

export interface EditableInputArgs extends EditablePartArgs {
  /** Optional: Startwert für das Server-Rendering */
  defaultValue?: string;
  /** Optional: Platzhalter für das Server-Rendering */
  placeholder?: string;
  /**
   * Datastar-Expression bei Escape (`evt` ist das KeyboardEvent).
   * `evt.preventDefault()` verhindert das Abbrechen.
   */
  onEscapeKeyDown?: string;
}

export interface EditableTriggerArgs extends EditablePartArgs {
  /** Zeigt den Trigger auch im Bearbeitungsmodus und bei readOnly (Standard: false) */
  forceMount?: boolean;
  children?: Children;
}

export interface EditableToolbarArgs extends EditablePartArgs {
  /** Standard: "horizontal" */
  orientation?: EditableOrientation;
  children?: Children;
}

export interface EditableSubmitArgs extends EditablePartArgs {
  children?: Children;
}

export interface EditableCancelArgs extends EditablePartArgs {
  children?: Children;
}
