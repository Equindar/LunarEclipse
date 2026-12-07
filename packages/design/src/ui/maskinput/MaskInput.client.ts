import {
    applyMask,
    countChar,
    countSlashes,
    CURRENCY_PERCENTAGE_SYMBOLS,
    DEFAULT_CURRENCY,
    DEFAULT_LOCALE,
    fromUnmaskedIndex,
    getAltDecimalSeparator,
    getCachedCurrencySymbols,
    getCurrencyCaretPosition,
    getCurrencyContentBounds,
    getPatternCaretPosition,
    getTokenCount,
    getUnmaskedValue,
    isCurrencyAtEnd,
    isCurrencyMask,
    isMaskPatternKey,
    isSlashDateMask,
    MASK_PATTERNS,
    normalizeCurrencyPaste,
    normalizeSlashDateInput,
    REGEX_CACHE,
    stripCurrencySymbol,
    toUnmaskedIndex,
    unmaskCurrencyValue,
} from "./MaskInput.engine";
import {
    DEFAULT_VALIDATION_MODE,
    MASK_INPUT_CHANGE_EVENT,
    MASK_INPUT_MARKER,
    MASK_INPUT_VALIDATE_EVENT,
} from "./MaskInput.expressions";
import type {
    MaskInputChangeDetail,
    MaskInputValidateDetail,
    MaskPattern,
    MaskPatternKey,
    TransformOptions,
    ValidationMode,
} from "./MaskInput.types";

/**
 * Browser-Runtime von MaskInput (Port der Event-Handler aus Dice UI mask-input).
 *
 * Statt React-State und Props arbeitet sie mit delegierten Listenern am Dokument. Die Konfiguration
 * liest sie aus den data-Attributen des Eingabefelds, der Zustand liegt in einer WeakMap. Der Wert
 * steht im DOM (`el.value`); Änderungen, die ohne natives Input-Event passieren (Tasten, Einfügen),
 * meldet sie mit einem echten `input`-Event, damit data-bind und Formulare davon erfahren.
 *
 * Aufruf: einmal im Client-Einstiegspunkt, nach dem Laden von Datastar.
 */

const customPatterns = new Map<string, MaskPattern>();
const registered = new WeakMap<Document, () => void>();
const states = new WeakMap<HTMLInputElement, InputState>();

interface InputState {
  /** IME-Komposition läuft */
  composing: boolean;
  /** Feld wurde mindestens einmal verlassen (für validationMode "onTouched") */
  touched: boolean;
  /** Wert vor der aktuellen Änderung (Ersatz für `displayValue` der Quelle) */
  lastValue: string;
  /** Platzhalter, der beim Blur wiederhergestellt wird (null: Attribut entfernen) */
  idlePlaceholder: string | null;
  placeholderSwapped: boolean;
  /** Schutz vor Rekursion beim Senden des eigenen input-Events */
  emitting: boolean;
}

interface Context {
  el: HTMLInputElement;
  state: InputState;
  mask: MaskPatternKey | MaskPattern | undefined;
  maskPattern: MaskPattern | undefined;
  transformOpts: TransformOptions;
  validationMode: ValidationMode;
  withoutMask: boolean;
  tokenCount: number | undefined;
}

/**
 * Macht ein eigenes Muster samt `transform` und `validate` im Browser bekannt.
 * Der Schlüssel ist `pattern.pattern`, passend zu `data-mask-pattern` des Eingabefelds.
 */
export function registerMaskPattern(maskPattern: MaskPattern): void {
  customPatterns.set(maskPattern.pattern, maskPattern);
}

function getState(el: HTMLInputElement): InputState {
  let state = states.get(el);
  if (!state) {
    state = {
      composing: false,
      touched: false,
      lastValue: el.value,
      idlePlaceholder: null,
      placeholderSwapped: false,
      emitting: false,
    };
    states.set(el, state);
  }
  return state;
}

function getMaskInput(event: Event): HTMLInputElement | null {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return null;
  return target.hasAttribute(MASK_INPUT_MARKER) ? target : null;
}

function isValidationMode(value: string | undefined): value is ValidationMode {
  return (
    value === "onChange" ||
    value === "onBlur" ||
    value === "onSubmit" ||
    value === "onTouched" ||
    value === "all"
  );
}

function createContext(el: HTMLInputElement): Context {
  const maskName = el.dataset.mask;
  let mask: MaskPatternKey | MaskPattern | undefined;

  if (maskName === "custom") {
    const pattern = el.dataset.maskPattern ?? "";
    mask = customPatterns.get(pattern) ?? { pattern };
  } else if (maskName && isMaskPatternKey(maskName)) {
    mask = maskName;
  }

  const maskPattern = typeof mask === "string" ? MASK_PATTERNS[mask] : mask;
  const validationMode = el.dataset.validationMode;

  return {
    el,
    state: getState(el),
    mask,
    maskPattern,
    transformOpts: {
      currency: el.dataset.currency ?? DEFAULT_CURRENCY,
      locale: el.dataset.locale ?? DEFAULT_LOCALE,
    },
    validationMode: isValidationMode(validationMode) ? validationMode : DEFAULT_VALIDATION_MODE,
    withoutMask: el.hasAttribute("data-without-mask"),
    tokenCount: getTokenCount(maskPattern),
  };
}

function toNumber(value: string): number | undefined {
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function emitChange(el: HTMLInputElement, masked: string, unmasked: string): void {
  el.dispatchEvent(
    new CustomEvent<MaskInputChangeDetail>(MASK_INPUT_CHANGE_EVENT, { bubbles: true, detail: { masked, unmasked } }),
  );
}

function emitValidate(el: HTMLInputElement, valid: boolean, unmasked: string): void {
  el.dispatchEvent(
    new CustomEvent<MaskInputValidateDetail>(MASK_INPUT_VALIDATE_EVENT, { bubbles: true, detail: { valid, unmasked } }),
  );
}

/** Meldet eine programmatische Änderung als natives input-Event (Ersatz für onSyntheticChange) */
function emitInput(ctx: Context): void {
  ctx.state.emitting = true;
  try {
    ctx.el.dispatchEvent(new Event("input", { bubbles: true }));
  } finally {
    ctx.state.emitting = false;
  }
}

function shouldValidate(ctx: Context, trigger: "change" | "blur"): boolean {
  if (!ctx.maskPattern?.validate) return false;

  switch (ctx.validationMode) {
    case "onChange":
      return trigger === "change";
    case "onBlur":
      return trigger === "blur";
    case "onSubmit":
      return false;
    case "onTouched":
      return ctx.state.touched ? trigger === "change" : trigger === "blur";
    case "all":
      return true;
    default:
      return trigger === "change";
  }
}

function validateValue(ctx: Context, unmaskedValue: string): void {
  if (!ctx.maskPattern?.validate) return;
  const isValid = ctx.maskPattern.validate(unmaskedValue, {
    min: toNumber(ctx.el.min),
    max: toNumber(ctx.el.max),
  });
  emitValidate(ctx.el, isValid, unmaskedValue);
}

/** Wert gesetzt und gemeldet: Zustand merken, Change-Event senden, danach natives input-Event */
function commitProgrammatic(ctx: Context, masked: string, unmasked: string): void {
  ctx.state.lastValue = masked;
  emitChange(ctx.el, masked, unmasked);
  emitInput(ctx);
}

/** Port von onValueChange (Eingabe über das native input-Event) */
function handleInput(event: Event): void {
  const el = getMaskInput(event);
  if (!el) return;

  const ctx = createContext(el);
  const { state, mask, maskPattern, transformOpts } = ctx;
  if (state.emitting) return;

  const inputValue = el.value;
  let unmaskedValue = inputValue;

  if (state.composing) {
    state.lastValue = inputValue;
    return;
  }

  if (ctx.withoutMask || !maskPattern) {
    if (shouldValidate(ctx, "change")) emitValidate(el, true, inputValue);
    emitChange(el, inputValue, inputValue);
    state.lastValue = inputValue;
    return;
  }

  const previousValue = state.lastValue;
  let hasTrailingSlash = false;
  let caretSourceValue = inputValue;
  const insertedText = "data" in event && typeof event.data === "string" ? event.data : undefined;
  const cursorPosition = el.selectionStart ?? inputValue.length;

  if (isSlashDateMask(mask)) {
    const isSlashInserted =
      Boolean(insertedText?.includes("/")) || countSlashes(inputValue) > countSlashes(previousValue);
    const isAtEnd = cursorPosition === inputValue.length;
    const normalized = normalizeSlashDateInput({
      value: inputValue,
      mask,
      padSingleDigit: isSlashInserted && isAtEnd,
    });
    unmaskedValue = normalized.unmasked;
    hasTrailingSlash = normalized.hasTrailingSlash;
  } else if (maskPattern === MASK_PATTERNS.currency && previousValue) {
    const { currency: currencySymbol, decimal: decimalSeparator } = getCachedCurrencySymbols(transformOpts);
    const altDecimal = getAltDecimalSeparator(decimalSeparator);

    if (
      altDecimal &&
      !stripCurrencySymbol(inputValue, currencySymbol).includes(decimalSeparator) &&
      cursorPosition > 0 &&
      inputValue[cursorPosition - 1] === altDecimal
    ) {
      const isAltDecimalInserted =
        insertedText === altDecimal || countChar(inputValue, altDecimal) > countChar(previousValue, altDecimal);

      if (isAltDecimalInserted) {
        const afterAltDigits = inputValue.slice(cursorPosition).replace(REGEX_CACHE.nonDigits, "");
        if (afterAltDigits.length <= 2) {
          caretSourceValue =
            inputValue.slice(0, cursorPosition - 1) + decimalSeparator + inputValue.slice(cursorPosition);
        }
      }
    }

    unmaskedValue = unmaskCurrencyValue(caretSourceValue, transformOpts, false);
  } else {
    unmaskedValue = getUnmaskedValue({ value: inputValue, transform: maskPattern.transform, ...transformOpts });
  }

  const masked = applyMask({ value: unmaskedValue, pattern: maskPattern.pattern, ...transformOpts, mask });
  const newValue = hasTrailingSlash ? `${masked}/` : masked;

  if (newValue !== inputValue) {
    const oldCursorPosition = el.selectionStart ?? 0;

    el.value = newValue;

    const currentUnmasked = getUnmaskedValue({ value: newValue, transform: maskPattern.transform, ...transformOpts });
    const previousUnmasked = getUnmaskedValue({
      value: previousValue,
      transform: maskPattern.transform,
      ...transformOpts,
    });

    let newCursorPosition: number;

    if (CURRENCY_PERCENTAGE_SYMBOLS.test(maskPattern.pattern)) {
      newCursorPosition = getCurrencyCaretPosition({
        newValue,
        mask,
        transformOpts,
        oldCursorPosition,
        oldValue: caretSourceValue,
        previousUnmasked,
      });
    } else {
      newCursorPosition = getPatternCaretPosition({
        newValue,
        maskPattern,
        currentUnmasked,
        oldCursorPosition,
        oldValue: inputValue,
        previousUnmasked,
      });

      if (hasTrailingSlash && oldCursorPosition >= inputValue.length) {
        newCursorPosition = newValue.length;
      }
    }

    if (isCurrencyMask({ mask, pattern: maskPattern.pattern })) {
      const { start, end } = getCurrencyContentBounds(newValue, transformOpts);
      newCursorPosition = Math.max(start, Math.min(end, newCursorPosition));
    } else if (maskPattern.pattern.includes("%")) {
      newCursorPosition = Math.min(newValue.length - 1, newCursorPosition);
    }

    newCursorPosition = Math.min(newCursorPosition, newValue.length);

    el.setSelectionRange(newCursorPosition, newCursorPosition);
  }

  state.lastValue = newValue;

  if (shouldValidate(ctx, "change")) validateValue(ctx, unmaskedValue);
  emitChange(el, newValue, unmaskedValue);
}

function handleFocusIn(event: Event): void {
  const el = getMaskInput(event);
  if (!el || event.defaultPrevented) return;

  const ctx = createContext(el);
  ctx.state.lastValue = el.value;

  const maskPlaceholder = el.dataset.maskPlaceholder;
  if (!ctx.withoutMask && maskPlaceholder && !ctx.state.placeholderSwapped) {
    ctx.state.idlePlaceholder = el.getAttribute("placeholder");
    ctx.state.placeholderSwapped = true;
    el.setAttribute("placeholder", maskPlaceholder);
  }
}

function handleFocusOut(event: Event): void {
  const el = getMaskInput(event);
  if (!el || event.defaultPrevented) return;

  const ctx = createContext(el);
  const { state, maskPattern, transformOpts } = ctx;

  if (state.placeholderSwapped) {
    state.placeholderSwapped = false;
    if (state.idlePlaceholder === null) {
      el.removeAttribute("placeholder");
    } else {
      el.setAttribute("placeholder", state.idlePlaceholder);
    }
  }

  // Entscheidung vor dem Setzen von touched: der erste Blur validiert bei "onTouched"
  const validateOnBlur = shouldValidate(ctx, "blur");
  state.touched = true;

  if (validateOnBlur) {
    const currentValue = el.value;
    const unmaskedValue = maskPattern
      ? getUnmaskedValue({ value: currentValue, transform: maskPattern.transform, ...transformOpts })
      : currentValue;
    validateValue(ctx, unmaskedValue);
  }
}

function handleCompositionStart(event: Event): void {
  const el = getMaskInput(event);
  if (!el || event.defaultPrevented) return;
  getState(el).composing = true;
}

function handleCompositionEnd(event: Event): void {
  const el = getMaskInput(event);
  if (!el || event.defaultPrevented) return;

  const ctx = createContext(el);
  const { state, mask, maskPattern, transformOpts } = ctx;
  state.composing = false;

  const inputValue = el.value;

  if (!maskPattern || ctx.withoutMask) {
    if (shouldValidate(ctx, "change")) emitValidate(el, true, inputValue);
    emitChange(el, inputValue, inputValue);
    state.lastValue = inputValue;
    return;
  }

  let unmasked: string;
  let hasTrailingSlash = false;

  if (isSlashDateMask(mask)) {
    const isAtEnd = (el.selectionStart ?? inputValue.length) === inputValue.length;
    const data = "data" in event && typeof event.data === "string" ? event.data : "";
    const normalized = normalizeSlashDateInput({
      value: inputValue,
      mask,
      padSingleDigit: isAtEnd && data.includes("/"),
    });
    unmasked = normalized.unmasked;
    hasTrailingSlash = normalized.hasTrailingSlash;
  } else {
    unmasked = getUnmaskedValue({ value: inputValue, transform: maskPattern.transform, ...transformOpts });
  }

  const maskedValue = applyMask({ value: unmasked, pattern: maskPattern.pattern, ...transformOpts, mask });
  const masked = hasTrailingSlash ? `${maskedValue}/` : maskedValue;

  if (masked !== inputValue) el.value = masked;

  if (shouldValidate(ctx, "change")) validateValue(ctx, unmasked);
  state.lastValue = masked;
  emitChange(el, masked, unmasked);
  emitInput(ctx);
}

function handlePaste(event: Event): void {
  const el = getMaskInput(event);
  if (!el || event.defaultPrevented) return;

  const ctx = createContext(el);
  const { mask, maskPattern, transformOpts } = ctx;

  if (ctx.withoutMask || !maskPattern) return;
  if (mask === "ipv4") return;
  if (el.readOnly || el.disabled) return;

  const pastedData = (event as ClipboardEvent).clipboardData?.getData("text");
  if (!pastedData) return;

  event.preventDefault();

  const currentValue = el.value;
  const selectionStart = el.selectionStart ?? 0;
  const selectionEnd = el.selectionEnd ?? 0;

  const beforeSelection = currentValue.slice(0, selectionStart);
  const afterSelection = currentValue.slice(selectionEnd);
  const newInputValue = beforeSelection + pastedData + afterSelection;

  let unmasked: string;
  let hasTrailingSlash = false;

  if (isSlashDateMask(mask)) {
    const normalized = normalizeSlashDateInput({
      value: newInputValue,
      mask,
      padSingleDigit: afterSelection === "" && pastedData.includes("/"),
    });
    unmasked = normalized.unmasked;
    hasTrailingSlash = normalized.hasTrailingSlash;
  } else if (maskPattern === MASK_PATTERNS.currency) {
    const currencyInput = normalizeCurrencyPaste({ pastedData, beforeSelection, afterSelection, transformOpts });
    unmasked = unmaskCurrencyValue(currencyInput, transformOpts, false);
  } else {
    unmasked = getUnmaskedValue({ value: newInputValue, transform: maskPattern.transform, ...transformOpts });
  }

  const masked = applyMask({ value: unmasked, pattern: maskPattern.pattern, ...transformOpts, mask });
  const newMaskedValue = hasTrailingSlash ? `${masked}/` : masked;

  el.value = newMaskedValue;

  if (isCurrencyMask({ mask, pattern: maskPattern.pattern })) {
    const currencyAtEnd = isCurrencyAtEnd(transformOpts);
    const trailingIndex = currencyAtEnd ? newMaskedValue.search(/\s*[^\d\s]+$/) : -1;
    const caret = trailingIndex >= 0 ? trailingIndex : newMaskedValue.length;
    el.setSelectionRange(caret, caret);
  } else if (maskPattern.pattern.includes("%")) {
    const caret = Math.max(0, newMaskedValue.length - 1);
    el.setSelectionRange(caret, caret);
  } else {
    let newCursorPosition = newMaskedValue.length;
    if (!hasTrailingSlash) {
      let position = 0;
      let count = 0;

      for (let i = 0; i < maskPattern.pattern.length && i < newMaskedValue.length; i++) {
        if (maskPattern.pattern[i] === "#") {
          count++;
          if (count <= unmasked.length) {
            position = i + 1;
          }
        }
      }
      newCursorPosition = position;
    }

    el.setSelectionRange(newCursorPosition, newCursorPosition);
  }

  if (shouldValidate(ctx, "change")) validateValue(ctx, unmasked);
  commitProgrammatic(ctx, newMaskedValue, unmasked);
}

/** Port von onOverwrite: ein Zeichen überschreibt das Zeichen am Cursor, wenn die feste Maske voll ist */
function overwrite(ctx: Context, char: string): boolean {
  const { el, state, mask, maskPattern, tokenCount, transformOpts } = ctx;

  if (ctx.withoutMask || !maskPattern || !tokenCount || mask === "ipv4") return false;
  if (el.readOnly || el.disabled || state.composing || char.length !== 1) return false;

  const caret = el.selectionStart ?? 0;
  if (caret !== el.selectionEnd) return false;

  const currentUnmasked = getUnmaskedValue({ value: el.value, transform: maskPattern.transform, ...transformOpts });
  const unmaskedIndex = toUnmaskedIndex({ masked: el.value, pattern: maskPattern.pattern, caret });
  if (currentUnmasked.length < tokenCount || unmaskedIndex >= tokenCount) return false;

  const nextUnmasked = getUnmaskedValue({
    value: currentUnmasked.slice(0, unmaskedIndex) + char + currentUnmasked.slice(unmaskedIndex + 1),
    transform: maskPattern.transform,
    ...transformOpts,
  });
  if (nextUnmasked.length < tokenCount) return false;

  const nextMasked = applyMask({ value: nextUnmasked, pattern: maskPattern.pattern, ...transformOpts, mask });
  const nextCaret = fromUnmaskedIndex({
    masked: nextMasked,
    pattern: maskPattern.pattern,
    unmaskedIndex: unmaskedIndex + 1,
  });

  el.value = nextMasked;
  el.setSelectionRange(nextCaret, nextCaret);

  if (shouldValidate(ctx, "change")) validateValue(ctx, nextUnmasked);
  commitProgrammatic(ctx, nextMasked, nextUnmasked);
  return true;
}

function handleBeforeInput(event: Event): void {
  const el = getMaskInput(event);
  if (!el) return;

  const ctx = createContext(el);
  ctx.state.lastValue = el.value;
  if (event.defaultPrevented) return;

  const data = "data" in event && typeof event.data === "string" ? event.data : undefined;
  if (data === undefined) return;

  if (overwrite(ctx, data)) event.preventDefault();
}

/** Backspace und Delete bei Währungsmasken: Cursor überspringt Gruppentrenner und bleibt im Zahlenbereich */
function handleCurrencyDeletion(ctx: Context, event: KeyboardEvent, direction: "backward" | "forward"): void {
  const { el, state, transformOpts } = ctx;
  const cursorPosition = el.selectionStart ?? 0;
  const selectionEnd = el.selectionEnd ?? 0;
  const currentValue = el.value;

  if (
    el.readOnly ||
    el.disabled ||
    state.composing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    cursorPosition !== selectionEnd ||
    !currentValue
  ) {
    return;
  }

  const { group: groupSeparator } = getCachedCurrencySymbols(transformOpts);
  const { start: contentStart, end: contentEnd } = getCurrencyContentBounds(currentValue, transformOpts);

  if (direction === "backward") {
    let nextPos = cursorPosition > contentEnd ? contentEnd : cursorPosition;
    while (nextPos > contentStart && currentValue[nextPos - 1] === groupSeparator) {
      nextPos--;
    }

    if (nextPos <= contentStart) {
      event.preventDefault();
      return;
    }

    if (nextPos !== cursorPosition) el.setSelectionRange(nextPos, nextPos);
    return;
  }

  let nextPos = cursorPosition < contentStart ? contentStart : cursorPosition;
  while (nextPos < contentEnd && currentValue[nextPos] === groupSeparator) {
    nextPos++;
  }

  if (nextPos >= contentEnd) {
    event.preventDefault();
    return;
  }

  if (nextPos !== cursorPosition) el.setSelectionRange(nextPos, nextPos);
}

function handleBackspace(ctx: Context, event: KeyboardEvent): void {
  const { el, state, mask, maskPattern, transformOpts } = ctx;
  if (!maskPattern) return;

  if (isCurrencyMask({ mask, pattern: maskPattern.pattern })) {
    handleCurrencyDeletion(ctx, event, "backward");
    return;
  }

  if (mask === "percentage" || maskPattern.pattern.includes("%")) return;
  if (el.readOnly || el.disabled || state.composing) return;

  const cursorPosition = el.selectionStart ?? 0;
  if (cursorPosition !== (el.selectionEnd ?? 0)) return;
  if (cursorPosition <= 0) return;

  const currentValue = el.value;
  const charBeforeCursor = currentValue[cursorPosition - 1];
  if (!charBeforeCursor) return;

  event.preventDefault();

  if (isSlashDateMask(mask) && charBeforeCursor === "/" && cursorPosition === currentValue.length) {
    const nextMasked = currentValue.slice(0, -1);
    const currentUnmasked = getUnmaskedValue({ value: nextMasked, transform: maskPattern.transform, ...transformOpts });
    el.value = nextMasked;
    el.setSelectionRange(cursorPosition - 1, cursorPosition - 1);

    commitProgrammatic(ctx, nextMasked, currentUnmasked);
    return;
  }

  const unmaskedIndex = toUnmaskedIndex({ masked: currentValue, pattern: maskPattern.pattern, caret: cursorPosition });

  if (unmaskedIndex > 0) {
    const currentUnmasked = getUnmaskedValue({ value: currentValue, transform: maskPattern.transform, ...transformOpts });
    const nextUnmasked = currentUnmasked.slice(0, unmaskedIndex - 1) + currentUnmasked.slice(unmaskedIndex);
    const nextMasked = applyMask({ value: nextUnmasked, pattern: maskPattern.pattern, ...transformOpts, mask });

    el.value = nextMasked;
    const nextCaret = fromUnmaskedIndex({
      masked: nextMasked,
      pattern: maskPattern.pattern,
      unmaskedIndex: unmaskedIndex - 1,
    });
    el.setSelectionRange(nextCaret, nextCaret);

    commitProgrammatic(ctx, nextMasked, nextUnmasked);
  }
}

function handleDelete(ctx: Context, event: KeyboardEvent): void {
  const { el, state, mask, maskPattern, transformOpts } = ctx;
  if (!maskPattern) return;

  if (isCurrencyMask({ mask, pattern: maskPattern.pattern })) {
    handleCurrencyDeletion(ctx, event, "forward");
    return;
  }

  if (mask === "percentage" || maskPattern.pattern.includes("%")) return;
  if (el.readOnly || el.disabled || state.composing) return;

  const cursorPosition = el.selectionStart ?? 0;
  if (cursorPosition !== (el.selectionEnd ?? 0)) return;

  const currentValue = el.value;
  if (cursorPosition >= currentValue.length) return;

  const charAtCursor = currentValue[cursorPosition];
  if (!charAtCursor) return;

  event.preventDefault();

  const unmaskedIndex = toUnmaskedIndex({ masked: currentValue, pattern: maskPattern.pattern, caret: cursorPosition });
  const currentUnmasked = getUnmaskedValue({ value: currentValue, transform: maskPattern.transform, ...transformOpts });

  if (unmaskedIndex < currentUnmasked.length) {
    const nextUnmasked = currentUnmasked.slice(0, unmaskedIndex) + currentUnmasked.slice(unmaskedIndex + 1);
    const nextMasked = applyMask({ value: nextUnmasked, pattern: maskPattern.pattern, ...transformOpts, mask });

    el.value = nextMasked;
    const nextCaret = fromUnmaskedIndex({ masked: nextMasked, pattern: maskPattern.pattern, unmaskedIndex });
    el.setSelectionRange(nextCaret, nextCaret);

    commitProgrammatic(ctx, nextMasked, nextUnmasked);
  } else if (isSlashDateMask(mask) && charAtCursor === "/" && cursorPosition === currentValue.length - 1) {
    const nextMasked = currentValue.slice(0, -1);
    el.value = nextMasked;
    el.setSelectionRange(cursorPosition, cursorPosition);

    commitProgrammatic(ctx, nextMasked, currentUnmasked);
  }
}

function handleKeyDown(event: Event): void {
  const el = getMaskInput(event);
  if (!el || !(event instanceof KeyboardEvent)) return;

  const ctx = createContext(el);
  ctx.state.lastValue = el.value;
  if (event.defaultPrevented) return;

  if (ctx.withoutMask || !ctx.maskPattern) return;
  if (ctx.mask === "ipv4") return;

  if (event.key.length === 1 && !(event.ctrlKey || event.metaKey || event.altKey)) {
    if (overwrite(ctx, event.key)) event.preventDefault();
    return;
  }

  if (event.key === "Backspace") {
    handleBackspace(ctx, event);
    if (event.defaultPrevented) return;
  }

  if (event.key === "Delete") {
    handleDelete(ctx, event);
  }
}

/**
 * Registriert die Listener am Dokument (einmal pro Dokument, weitere Aufrufe liefern dieselbe Aufräumfunktion).
 * `input` läuft in der Capture-Phase, damit data-bind und eigene Listener schon den maskierten Wert sehen.
 * Alle anderen Events laufen in der Bubble-Phase, damit Listener am Feld mit preventDefault() die Maske umgehen können.
 */
export function registerMaskInput(root: Document = document): () => void {
  const existing = registered.get(root);
  if (existing) return existing;

  const listeners: [string, (event: Event) => void, boolean][] = [
    ["input", handleInput, true],
    ["beforeinput", handleBeforeInput, false],
    ["keydown", handleKeyDown, false],
    ["paste", handlePaste, false],
    ["focusin", handleFocusIn, false],
    ["focusout", handleFocusOut, false],
    ["compositionstart", handleCompositionStart, false],
    ["compositionend", handleCompositionEnd, false],
  ];

  for (const [type, handler, capture] of listeners) {
    root.addEventListener(type, handler, capture);
  }

  const dispose = (): void => {
    for (const [type, handler, capture] of listeners) {
      root.removeEventListener(type, handler, capture);
    }
    registered.delete(root);
  };

  registered.set(root, dispose);
  return dispose;
}
