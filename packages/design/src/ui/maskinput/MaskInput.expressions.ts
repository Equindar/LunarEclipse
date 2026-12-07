import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { MaskPattern, MaskPatternKey, ValidationMode } from "./MaskInput.types";

/**
 * Attribut-Bausteine und Event-Namen von MaskInput.
 * Die Maskenlogik läuft nicht als Datastar-Expression, sondern in MaskInput.client.ts (delegierte Listener).
 * Datastar dient nur zum Abonnieren der Events (onValueChange, onValidate) und zum Binden (data-bind).
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 */

export const MASK_INPUT_SLOT = "mask-input";
export const DEFAULT_VALIDATION_MODE: ValidationMode = "onChange";

/** Event nach jeder Wertänderung (detail: MaskInputChangeDetail) */
export const MASK_INPUT_CHANGE_EVENT = "mask-input-change";
/** Event nach jeder Validierung (detail: MaskInputValidateDetail) */
export const MASK_INPUT_VALIDATE_EVENT = "mask-input-validate";

/** Marker, über den die Client-Runtime ihre Eingabefelder findet */
export const MASK_INPUT_MARKER = "data-mask-input";

/** Konfiguration der Client-Runtime als data-Attribute (nur gesetzte Werte) */
export function buildMaskConfigAttributes(opts: {
  mask: MaskPatternKey | MaskPattern | undefined;
  currency?: string;
  locale?: string;
  validationMode?: ValidationMode;
  withoutMask?: boolean;
  maskPlaceholder?: string;
}): HtmlAttributes {
  const attrs: HtmlAttributes = { [MASK_INPUT_MARKER]: true };

  if (typeof opts.mask === "string") {
    attrs["data-mask"] = opts.mask;
  } else if (opts.mask) {
    attrs["data-mask"] = "custom";
    attrs["data-mask-pattern"] = opts.mask.pattern;
  }

  if (opts.currency) attrs["data-currency"] = opts.currency;
  if (opts.locale) attrs["data-locale"] = opts.locale;
  if (opts.validationMode && opts.validationMode !== DEFAULT_VALIDATION_MODE) {
    attrs["data-validation-mode"] = opts.validationMode;
  }
  if (opts.withoutMask) attrs["data-without-mask"] = true;
  if (opts.maskPlaceholder) attrs["data-mask-placeholder"] = opts.maskPlaceholder;

  return attrs;
}

/** Zustandsattribute (data-disabled usw.), wie sie Base UI über `state` setzt; nur bei true */
export function buildMaskStateAttributes(state: {
  disabled: boolean;
  invalid: boolean;
  readOnly: boolean;
  required: boolean;
}): HtmlAttributes {
  const attrs: HtmlAttributes = {};
  if (state.disabled) attrs["data-disabled"] = true;
  if (state.invalid) attrs["data-invalid"] = true;
  if (state.readOnly) attrs["data-readonly"] = true;
  if (state.required) attrs["data-required"] = true;
  return attrs;
}

/** Datastar-Abonnements der Events; die Expressions kommen unverändert aus den Args */
export function buildMaskEventAttributes(handlers: {
  onValueChange?: string;
  onValidate?: string;
}): HtmlAttributes {
  const attrs: HtmlAttributes = {};
  if (handlers.onValueChange) attrs[`data-on:${MASK_INPUT_CHANGE_EVENT}`] = handlers.onValueChange;
  if (handlers.onValidate) attrs[`data-on:${MASK_INPUT_VALIDATE_EVENT}`] = handlers.onValidate;
  return attrs;
}
