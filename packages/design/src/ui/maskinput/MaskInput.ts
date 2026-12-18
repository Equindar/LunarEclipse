import { cn } from "../../utils/cn";
import { renderAttributes, type HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { tw } from "../../utils/tw";
import { withSlot } from "../../utils/withSlot";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, getDisplayValue, getInputMode, getMaxLength, resolveMaskPattern } from "./MaskInput.engine";
import {
    buildMaskConfigAttributes,
    buildMaskEventAttributes,
    buildMaskStateAttributes,
    MASK_INPUT_SLOT,
} from "./MaskInput.expressions";
import type { MaskInputArgs } from "./MaskInput.types";

export {
    applyCurrencyMask,
    applyMask,
    applyPercentageMask,
    fromUnmaskedIndex,
    getUnmaskedValue,
    MASK_PATTERNS,
    toUnmaskedIndex
} from "./MaskInput.engine";

/**
 * Klassen des Eingabefelds (Dice UI mask-input, Base-Variante). Die Quelle enthält konkrete Klassen,
 * sie sind unverändert übernommen (shadcn-Input im Stil "nova").
 */
const maskInputTw = tw`flex h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:ring-destructive/40`;

export function maskInputVariants(args: Pick<MaskInputArgs, "class"> = {}): string {
  return cn(maskInputTw, args.class);
}

/**
 * Eingabefeld mit Maske (Telefon, Datum, Kreditkarte, Währung ...).
 * Der Startwert wird serverseitig maskiert. Die Maskierung beim Tippen übernimmt `registerMaskInput()`
 * (MaskInput.client.ts), das im Client-Einstiegspunkt einmal aufgerufen werden muss.
 * Nutzer-Attribute werden zuerst übernommen und von den Standard-Attributen überschrieben.
 */
export function MaskInput(args: MaskInputArgs = {}): string {
  const maskPattern = resolveMaskPattern(args.mask);
  const withoutMask = args.withoutMask ?? false;
  const disabled = args.disabled ?? false;
  const invalid = args.invalid ?? false;
  const readOnly = args.readOnly ?? false;
  const required = args.required ?? false;

  const value = getDisplayValue({
    value: args.value ?? args.defaultValue ?? "",
    mask: args.mask,
    withoutMask,
    currency: args.currency ?? DEFAULT_CURRENCY,
    locale: args.locale ?? DEFAULT_LOCALE,
  });

  const attrs: HtmlAttributes = {
    ...args.attributes,
    ...buildMaskConfigAttributes({
      mask: args.mask,
      currency: args.currency,
      locale: args.locale,
      validationMode: args.validationMode,
      withoutMask,
      maskPlaceholder: args.maskPlaceholder,
    }),
    ...buildMaskStateAttributes({ disabled, invalid, readOnly, required }),
    ...buildMaskEventAttributes({ onValueChange: args.onValueChange, onValidate: args.onValidate }),
    "data-slot": withSlot(args.attributes, MASK_INPUT_SLOT)["data-slot"],
    class: maskInputVariants({ class: args.class }),
  };

  if (args.id) attrs.id = args.id;
  if (args.name) attrs.name = args.name;
  if (value !== "") attrs.value = value;
  if (args.placeholder !== undefined) attrs.placeholder = args.placeholder;
  if (invalid) attrs["aria-invalid"] = "true";
  if (disabled) attrs.disabled = true;
  if (readOnly) attrs.readonly = true;
  if (required) attrs.required = true;
  if (args.min !== undefined) attrs.min = args.min;
  if (args.max !== undefined) attrs.max = args.max;

  const maxLength = getMaxLength(maskPattern, args.maxLength);
  if (maxLength !== undefined) attrs.maxlength = maxLength;

  const inputMode = getInputMode(args.mask, args.inputMode);
  if (inputMode) attrs.inputmode = inputMode;

  return `<input${renderAttributes(attrs)}>`;
}
