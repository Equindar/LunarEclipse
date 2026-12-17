import type {
    MaskInputMode,
    MaskPattern,
    MaskPatternKey,
    TransformOptions,
} from "./MaskInput.types";

/**
 * Reine Maskenlogik von MaskInput (Port von DiceUI mask-input, Base-Variante).
 * Enthält keinen DOM-Zugriff und läuft deshalb auf dem Server (Startwert) und im Browser (MaskInput.client.ts).
 */

export const PAST_YEARS_LIMIT = 120;
export const FUTURE_YEARS_LIMIT = 10;
export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_LOCALE = "en-US";

export const NUMERIC_MASK_PATTERNS =
  /^(phone|zipCode|zipCodeExtended|ssn|ein|time|date|creditCard|creditCardExpiry)$/;
export const CURRENCY_PERCENTAGE_SYMBOLS = /[€$%]/;

export interface CurrencySymbols {
  currency: string;
  decimal: string;
  group: string;
}

const formattersCache = new Map<string, Intl.NumberFormat>();
const currencyAtEndCache = new Map<string, boolean>();
const currencySymbolsCache = new Map<string, CurrencySymbols>();
const daysInMonthCache = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
] as const;

export const REGEX_CACHE = {
  digitsOnly: /^\d+$/,
  nonDigits: /\D/g,
  nonAlphaNumeric: /[^A-Z0-9]/gi,
  nonNumericDot: /[^0-9.]/g,
  canonicalCurrencyDecimal: /^(?:\d+\.\d{0,2}|\.\d{1,2})$/,
  hashPattern: /#/g,
  currencyAtEnd: /\d\s*[^\d\s]+$/,
  percentageChars: /[^\d.]/g,
  phone: /^\d{10}$/,
  ssn: /^\d{9}$/,
  zipCode: /^\d{5}$/,
  zipCodeExtended: /^\d{9}$/,
  isbn: /^\d{13}$/,
  ein: /^\d{9}$/,
  time: /^\d{4}$/,
  creditCard: /^\d{13,19}$/,
  creditCardExpiry: /^\d{4}$/,
  licensePlate: /^[A-Z0-9]{6}$/,
  macAddress: /^[A-F0-9]{12}$/,
  currencyValidation: /^\d+(\.\d{1,2})?$/,
  ipv4Segment: /^\d{1,3}$/,
} as const;

export function getCachedFormatter(
  locale: string | undefined,
  opts: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const {
    currency,
    minimumFractionDigits = 0,
    maximumFractionDigits = 2,
  } = opts;

  const key = `${locale}|${currency}|${minimumFractionDigits}|${maximumFractionDigits}`;

  if (!formattersCache.has(key)) {
    try {
      formattersCache.set(
        key,
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          ...opts,
        }),
      );
    } catch {
      formattersCache.set(
        key,
        new Intl.NumberFormat(DEFAULT_LOCALE, {
          style: "currency",
          currency: DEFAULT_CURRENCY,
          ...opts,
        }),
      );
    }
  }

  const formatter = formattersCache.get(key);
  if (!formatter) {
    throw new Error(`Failed to create formatter for ${key}`);
  }
  return formatter;
}

export function getCachedCurrencySymbols(opts: TransformOptions): CurrencySymbols {
  const { locale, currency } = opts;

  const key = `${locale}|${currency}`;
  const cached = currencySymbolsCache.get(key);
  if (cached) {
    return cached;
  }

  let currencySymbol = "$";
  let decimalSeparator = ".";
  let groupSeparator = ",";

  try {
    const formatter = getCachedFormatter(locale, {
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    const parts = formatter.formatToParts(1234.5);
    const currencyPart = parts.find((part) => part.type === "currency");
    const decimalPart = parts.find((part) => part.type === "decimal");
    const groupPart = parts.find((part) => part.type === "group");

    if (currencyPart) currencySymbol = currencyPart.value;
    if (decimalPart) decimalSeparator = decimalPart.value;
    if (groupPart) groupSeparator = groupPart.value;
  } catch {
    // Standardwerte beibehalten.
  }

  const symbols: CurrencySymbols = {
    currency: currencySymbol,
    decimal: decimalSeparator,
    group: groupSeparator,
  };
  currencySymbolsCache.set(key, symbols);
  return symbols;
}

export function isCurrencyAtEnd(opts: TransformOptions): boolean {
  const { locale, currency } = opts;

  const key = `${locale}|${currency}`;
  const cached = currencyAtEndCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  try {
    const formatter = getCachedFormatter(locale, {
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    const sample = formatter.format(123);
    const result = REGEX_CACHE.currencyAtEnd.test(sample);
    currencyAtEndCache.set(key, result);
    return result;
  } catch {
    currencyAtEndCache.set(key, false);
    return false;
  }
}

export function isCurrencyMask(opts: {
  mask: MaskPatternKey | MaskPattern | undefined;
  pattern?: string;
}): boolean {
  const { mask, pattern } = opts;

  return (
    mask === "currency" ||
    Boolean(pattern && (pattern.includes("$") || pattern.includes("€")))
  );
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function countChar(value: string, char: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === char) count++;
  }
  return count;
}

export function getAltDecimalSeparator(decimalSeparator: string): string | null {
  if (decimalSeparator === ",") return ".";
  if (decimalSeparator === ".") return ",";
  return null;
}

export function stripCurrencySymbol(value: string, currencySymbol: string): string {
  return currencySymbol && value.includes(currencySymbol)
    ? value.split(currencySymbol).join("")
    : value;
}

export function normalizeCurrencyPaste(opts: {
  pastedData: string;
  beforeSelection: string;
  afterSelection: string;
  transformOpts: TransformOptions;
}): string {
  const { pastedData, beforeSelection, afterSelection, transformOpts } = opts;
  const { currency: currencySymbol, decimal: decimalSeparator } =
    getCachedCurrencySymbols(transformOpts);
  const strippedPaste = stripCurrencySymbol(pastedData, currencySymbol).replace(
    /(?<=[^\d\s.,])[.,]/g,
    "",
  );
  const cleanedPaste = strippedPaste.replace(/[^\d.,]/g, "");

  const lastDot = cleanedPaste.lastIndexOf(".");
  const lastComma = cleanedPaste.lastIndexOf(",");
  const lastSepIndex = Math.max(lastDot, lastComma);

  if (lastSepIndex === -1) {
    return beforeSelection + cleanedPaste + afterSelection;
  }

  const lastSep = cleanedPaste[lastSepIndex] ?? "";
  const beforeLast = cleanedPaste.slice(0, lastSepIndex);
  const afterLast = cleanedPaste.slice(lastSepIndex + 1);
  const hasExistingDecimal =
    stripCurrencySymbol(beforeSelection, currencySymbol).includes(
      decimalSeparator,
    ) ||
    stripCurrencySymbol(afterSelection, currencySymbol).includes(
      decimalSeparator,
    );
  const afterCombinedDigits = (afterLast + afterSelection).replace(
    REGEX_CACHE.nonDigits,
    "",
  );

  if (
    !hasExistingDecimal &&
    countChar(cleanedPaste, lastSep) === 1 &&
    afterLast.length <= 2 &&
    afterCombinedDigits.length <= 2
  ) {
    const integerDigits = beforeLast.replace(REGEX_CACHE.nonDigits, "");
    return (
      beforeSelection +
      `${integerDigits}${decimalSeparator}${afterLast}` +
      afterSelection
    );
  }

  return (
    beforeSelection +
    cleanedPaste.replace(REGEX_CACHE.nonDigits, "") +
    afterSelection
  );
}

export function getCurrencyContentBounds(
  value: string,
  transformOpts: TransformOptions,
): { start: number; end: number } {
  if (!value) return { start: 0, end: 0 };

  const { currency: currencySymbol } = getCachedCurrencySymbols(transformOpts);
  const escapedCurrency = escapeRegExp(currencySymbol);

  let start = 0;
  let end = value.length;

  const trailingMatch = value.match(new RegExp(`\\s*${escapedCurrency}$`));
  if (trailingMatch && trailingMatch.index !== undefined) {
    end = trailingMatch.index;
  }

  const leadingMatch = value.match(new RegExp(`^${escapedCurrency}\\s*`));
  if (leadingMatch) {
    start = Math.min(leadingMatch[0].length, end);
  }

  return { start, end };
}

export function unmaskCurrencyValue(
  value: string,
  opts: TransformOptions = {},
  allowCanonicalDecimal = true,
): string {
  const { currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = opts;
  const { currency: currencySymbol, decimal: decimalSeparator } =
    getCachedCurrencySymbols({ locale, currency });

  const hasCurrencySymbol = Boolean(
    currencySymbol && value.includes(currencySymbol),
  );
  const stripped = hasCurrencySymbol
    ? value.split(currencySymbol).join("")
    : value;

  const decimalIndex = stripped.indexOf(decimalSeparator);
  if (decimalIndex !== -1) {
    const beforeDecimal = stripped
      .slice(0, decimalIndex)
      .replace(REGEX_CACHE.nonDigits, "");
    const afterDecimal = stripped
      .slice(decimalIndex + 1)
      .replace(REGEX_CACHE.nonDigits, "");

    if (afterDecimal === "") {
      return beforeDecimal ? `${beforeDecimal}.` : "";
    }

    return `${beforeDecimal}.${afterDecimal.slice(0, 2)}`;
  }

  if (
    allowCanonicalDecimal &&
    !hasCurrencySymbol &&
    decimalSeparator !== "." &&
    REGEX_CACHE.canonicalCurrencyDecimal.test(value)
  ) {
    return value;
  }

  return stripped.replace(REGEX_CACHE.nonDigits, "");
}

export function isSlashDateMask(
  mask: MaskPatternKey | MaskPattern | undefined,
): mask is "date" | "creditCardExpiry" {
  return mask === "date" || mask === "creditCardExpiry";
}

export function isSlashBoundaryLength(
  length: number,
  mask: "date" | "creditCardExpiry",
): boolean {
  return length === 2 || (mask === "date" && length === 4);
}

export function countSlashes(value: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "/") count++;
  }
  return count;
}

export function normalizeSlashDateInput(opts: {
  value: string;
  mask: "date" | "creditCardExpiry";
  padSingleDigit: boolean;
}): {
  unmasked: string;
  hasTrailingSlash: boolean;
} {
  const { value, mask, padSingleDigit } = opts;
  const segments = value.split("/");
  let unmasked = "";

  for (let i = 0; i < segments.length; i++) {
    const digits = (segments[i] ?? "").replace(REGEX_CACHE.nonDigits, "");
    if (!digits) continue;

    const isFollowedBySlash = i < segments.length - 1;
    const isPadPosition =
      unmasked.length === 0 || (mask === "date" && unmasked.length === 2);

    if (
      padSingleDigit &&
      isFollowedBySlash &&
      isPadPosition &&
      digits.length === 1 &&
      digits !== "0"
    ) {
      unmasked += `0${digits}`;
    } else {
      unmasked += digits;
    }
  }

  const lastSegmentDigits = (segments[segments.length - 1] ?? "").replace(
    REGEX_CACHE.nonDigits,
    "",
  );
  const hasTrailingSlash =
    segments.length > 1 &&
    lastSegmentDigits === "" &&
    isSlashBoundaryLength(unmasked.length, mask);

  return {
    unmasked,
    hasTrailingSlash,
  };
}


export const MASK_PATTERNS: Record<MaskPatternKey, MaskPattern> = {
  phone: {
    pattern: "(###) ###-####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.phone.test(value.replace(REGEX_CACHE.nonDigits, "")),
  },
  ssn: {
    pattern: "###-##-####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.ssn.test(value.replace(REGEX_CACHE.nonDigits, "")),
  },
  date: {
    pattern: "##/##/####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) => {
      const cleaned = value.replace(REGEX_CACHE.nonDigits, "");
      if (cleaned.length !== 8) return false;
      const month = parseInt(cleaned.substring(0, 2), 10);
      const day = parseInt(cleaned.substring(2, 4), 10);
      const year = parseInt(cleaned.substring(4, 8), 10);

      const currentYear = new Date().getFullYear();
      const minYear = currentYear - PAST_YEARS_LIMIT;
      const maxYear = currentYear + FUTURE_YEARS_LIMIT;
      if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        year < minYear ||
        year > maxYear
      )
        return false;

      const maxDays =
        month === 2 &&
        ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)
          ? 29
          : (daysInMonthCache[month - 1] ?? 31);

      return day <= maxDays;
    },
  },
  time: {
    pattern: "##:##",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) => {
      const cleaned = value.replace(REGEX_CACHE.nonDigits, "");
      if (!REGEX_CACHE.time.test(cleaned)) return false;
      const hours = parseInt(cleaned.substring(0, 2), 10);
      const minutes = parseInt(cleaned.substring(2, 4), 10);
      return hours <= 23 && minutes <= 59;
    },
  },
  creditCard: {
    pattern: "#### #### #### ####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) => {
      const cleaned = value.replace(REGEX_CACHE.nonDigits, "");
      if (!REGEX_CACHE.creditCard.test(cleaned)) return false;

      let sum = 0;
      let isEven = false;
      for (let i = cleaned.length - 1; i >= 0; i--) {
        const digitChar = cleaned[i];
        if (!digitChar) continue;
        let digit = parseInt(digitChar, 10);
        if (isEven) {
          digit *= 2;
          if (digit > 9) {
            digit -= 9;
          }
        }
        sum += digit;
        isEven = !isEven;
      }
      return sum % 10 === 0;
    },
  },
  creditCardExpiry: {
    pattern: "##/##",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) => {
      const cleaned = value.replace(REGEX_CACHE.nonDigits, "");
      if (!REGEX_CACHE.creditCardExpiry.test(cleaned)) return false;

      const month = parseInt(cleaned.substring(0, 2), 10);
      const year = parseInt(cleaned.substring(2, 4), 10);

      if (month < 1 || month > 12) return false;

      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      const fullYear = year <= 75 ? 2000 + year : 1900 + year;

      if (
        fullYear < currentYear ||
        (fullYear === currentYear && month < currentMonth)
      ) {
        return false;
      }

      const maxYear = currentYear + 50;
      if (fullYear > maxYear) {
        return false;
      }

      return true;
    },
  },
  zipCode: {
    pattern: "#####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.zipCode.test(value.replace(REGEX_CACHE.nonDigits, "")),
  },
  zipCodeExtended: {
    pattern: "#####-####",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.zipCodeExtended.test(
        value.replace(REGEX_CACHE.nonDigits, ""),
      ),
  },
  currency: {
    pattern: "$###,###.##",
    transform: (value, opts) => unmaskCurrencyValue(value, opts, true),
    validate: (value) => {
      if (!REGEX_CACHE.currencyValidation.test(value)) return false;
      const num = parseFloat(value);
      return !Number.isNaN(num) && num >= 0;
    },
  },
  percentage: {
    pattern: "##.##%",
    transform: (value) => {
      const cleaned = value.replace(REGEX_CACHE.percentageChars, "");
      const parts = cleaned.split(".");
      if (parts.length > 2) {
        return `${parts[0]}.${parts.slice(1).join("")}`;
      }
      if (parts[1] && parts[1].length > 2) {
        return `${parts[0]}.${parts[1].substring(0, 2)}`;
      }
      return cleaned;
    },
    validate: (value, opts = {}) => {
      const num = parseFloat(value);
      const min = opts.min ?? 0;
      const max = opts.max ?? 100;
      return !Number.isNaN(num) && num >= min && num <= max;
    },
  },
  licensePlate: {
    pattern: "###-###",
    transform: (value) =>
      value.replace(REGEX_CACHE.nonAlphaNumeric, "").toUpperCase(),
    validate: (value) => REGEX_CACHE.licensePlate.test(value),
  },
  ipv4: {
    pattern: "###.###.###.###",
    transform: (value) => value.replace(REGEX_CACHE.nonNumericDot, ""),
    validate: (value) => {
      if (value.includes(".")) {
        const segments = value.split(".");
        if (segments.length > 4) return false;

        return segments.every((segment) => {
          if (segment === "") return true;
          if (!REGEX_CACHE.ipv4Segment.test(segment)) return false;
          const num = parseInt(segment, 10);
          return num <= 255;
        });
      } else {
        if (!REGEX_CACHE.digitsOnly.test(value)) return false;
        if (value.length > 12) return false;

        const chunks = [];
        for (let i = 0; i < value.length; i += 3) {
          chunks.push(value.substring(i, i + 3));
        }

        if (chunks.length > 4) return false;

        return chunks.every((chunk) => {
          const num = parseInt(chunk, 10);
          return num >= 0 && num <= 255;
        });
      }
    },
  },
  macAddress: {
    pattern: "##:##:##:##:##:##",
    transform: (value) =>
      value.replace(REGEX_CACHE.nonAlphaNumeric, "").toUpperCase(),
    validate: (value) => REGEX_CACHE.macAddress.test(value),
  },
  isbn: {
    pattern: "###-#-###-#####-#",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.isbn.test(value.replace(REGEX_CACHE.nonDigits, "")),
  },
  ein: {
    pattern: "##-#######",
    transform: (value) => value.replace(REGEX_CACHE.nonDigits, ""),
    validate: (value) =>
      REGEX_CACHE.ein.test(value.replace(REGEX_CACHE.nonDigits, "")),
  },
};

export function applyMask(opts: {
  value: string;
  pattern: string;
  currency?: string;
  locale?: string;
  mask?: MaskPatternKey | MaskPattern;
}): string {
  const { value, pattern, currency, locale, mask } = opts;

  const cleanValue = value;

  if (pattern.includes("$") || pattern.includes("€") || mask === "currency") {
    return applyCurrencyMask({
      value: cleanValue,
      currency: currency ?? DEFAULT_CURRENCY,
      locale: locale ?? DEFAULT_LOCALE,
    });
  }

  if (pattern.includes("%")) {
    return applyPercentageMask(cleanValue);
  }

  if (mask === "ipv4") {
    return cleanValue;
  }

  const maskedChars: string[] = [];
  let valueIndex = 0;

  for (let i = 0; i < pattern.length && valueIndex < cleanValue.length; i++) {
    const patternChar = pattern[i];
    const valueChar = cleanValue[valueIndex];

    if (patternChar === "#" && valueChar) {
      maskedChars.push(valueChar);
      valueIndex++;
    } else if (patternChar) {
      maskedChars.push(patternChar);
    }
  }

  return maskedChars.join("");
}

export function applyCurrencyMask(opts: {
  value: string;
  currency?: string;
  locale?: string;
}): string {
  const { value, currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = opts;

  if (!value) return "";

  const {
    currency: currencySymbol,
    decimal: decimalSeparator,
    group: groupSeparator,
  } = getCachedCurrencySymbols({ locale, currency });

  // Übernommen wie in der Vorlage: Der Regex bildet "\\" + maskierten Trenner. Bei "," entfernt er das Komma,
  // bei "." (z. B. de-DE) trifft er nur "\\" gefolgt von einem Zeichen und lässt Punkte stehen. Das ist wichtig,
  // weil kanonische Werte ("1234.5") den Punkt als Dezimaltrenner enthalten und nicht verändert werden dürfen.
  const normalizedValue = value
    .replace(
      new RegExp(
        `\\${groupSeparator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
        "g",
      ),
      "",
    )
    .replace(decimalSeparator, ".");

  const parts = normalizedValue.split(".");
  const integerPart = parts[0] ?? "";
  const fractionalPart = parts[1] ?? "";

  if (!integerPart && !fractionalPart) return "";

  const intValue = integerPart;
  const fracValue = fractionalPart.slice(0, 2);

  const num = Number(`${intValue}.${fracValue}`);

  if (Number.isNaN(num)) {
    const cleanedDigits = value.replace(/[^\d]/g, "");
    if (!cleanedDigits) return "";
    return `${currencySymbol}${cleanedDigits}`;
  }

  const hasExplicitDecimal =
    value.includes(".") || value.includes(decimalSeparator);

  try {
    const formatter = getCachedFormatter(locale, {
      currency,
      minimumFractionDigits: fracValue ? fracValue.length : 0,
      maximumFractionDigits: 2,
    });
    const result = formatter.format(num);

    if (hasExplicitDecimal && !fracValue) {
      if (result.match(/^[^\d\s]+/)) {
        const finalResult = result.replace(/(\d)$/, `$1${decimalSeparator}`);
        return finalResult;
      } else {
        const finalResult = result.replace(
          /(\d)(\s*)([^\d\s]+)$/,
          `$1${decimalSeparator}$2$3`,
        );
        return finalResult;
      }
    }

    return result;
  } catch {
    const formattedInt = intValue.replace(
      /\B(?=(\d{3})+(?!\d))/g,
      groupSeparator,
    );
    let result = `${currencySymbol}${formattedInt}`;
    if (hasExplicitDecimal) {
      result += `${decimalSeparator}${fracValue}`;
    }

    return result;
  }
}

export function applyPercentageMask(value: string): string {
  if (!value) return "";

  const parts = value.split(".");
  let result = parts[0] ?? "0";

  if (value.includes(".")) {
    result += `.${(parts[1] ?? "").substring(0, 2)}`;
  }

  return `${result}%`;
}

export function getUnmaskedValue(opts: {
  value: string;
  currency?: string;
  locale?: string;
  transform?: (value: string, opts?: TransformOptions) => string;
}): string {
  const { value, transform, currency, locale } = opts;

  return transform
    ? transform(value, { currency, locale })
    : value.replace(REGEX_CACHE.nonDigits, "");
}

export function toUnmaskedIndex(opts: {
  masked: string;
  pattern: string;
  caret: number;
}): number {
  const { masked, pattern, caret } = opts;

  let idx = 0;
  for (let i = 0; i < caret && i < masked.length && i < pattern.length; i++) {
    if (pattern[i] === "#") {
      idx++;
    }
  }

  return idx;
}

export function fromUnmaskedIndex(opts: {
  masked: string;
  pattern: string;
  unmaskedIndex: number;
}): number {
  const { masked, pattern, unmaskedIndex } = opts;

  let seen = 0;
  for (let i = 0; i < masked.length && i < pattern.length; i++) {
    if (pattern[i] === "#") {
      seen++;
      if (seen === unmaskedIndex) {
        return i + 1;
      }
    }
  }

  return masked.length;
}

export function getCurrencyCaretPosition(opts: {
  newValue: string;
  mask: MaskPatternKey | MaskPattern | undefined;
  transformOpts: TransformOptions;
  oldCursorPosition?: number;
  oldValue?: string;
  previousUnmasked?: string;
}): number {
  const {
    newValue,
    mask,
    transformOpts,
    oldCursorPosition,
    oldValue,
    previousUnmasked,
  } = opts;

  if (!newValue) return 0;

  const isCurrency = isCurrencyMask({
    mask,
    pattern: typeof mask === "object" ? mask.pattern : undefined,
  });
  const bounds = isCurrency
    ? getCurrencyContentBounds(newValue, transformOpts)
    : { start: 0, end: newValue.length };
  const { decimal: decimalSeparator } = getCachedCurrencySymbols(transformOpts);

  if (
    oldCursorPosition !== undefined &&
    oldValue &&
    previousUnmasked !== undefined
  ) {
    if (oldCursorPosition < oldValue.length) {
      const beforeCursor = oldValue.substring(0, oldCursorPosition);
      const digitsBeforeCursor = beforeCursor.replace(/\D/g, "").length;
      const endsWithDecimal =
        isCurrency && beforeCursor.endsWith(decimalSeparator);

      if (digitsBeforeCursor === 0) {
        if (endsWithDecimal) {
          const decimalIndex = newValue.indexOf(decimalSeparator);
          if (decimalIndex !== -1) return decimalIndex + 1;
        }
        return bounds.start;
      }

      let digitCount = 0;
      for (let i = 0; i < newValue.length; i++) {
        if (/\d/.test(newValue[i] ?? "")) {
          digitCount++;
          if (digitCount === digitsBeforeCursor) {
            if (endsWithDecimal && newValue[i + 1] === decimalSeparator) {
              return i + 2;
            }
            return i + 1;
          }
        }
      }
    }
  }

  if (isCurrency) {
    return bounds.end;
  }

  return newValue.length;
}

export function getPatternCaretPosition(opts: {
  newValue: string;
  maskPattern: MaskPattern;
  currentUnmasked: string;
  oldCursorPosition?: number;
  oldValue?: string;
  previousUnmasked?: string;
}): number {
  const {
    newValue,
    maskPattern,
    currentUnmasked,
    oldCursorPosition,
    oldValue,
    previousUnmasked,
  } = opts;
  let position = 0;
  let unmaskedCount = 0;

  if (
    oldCursorPosition !== undefined &&
    oldValue &&
    previousUnmasked !== undefined
  ) {
    const oldUnmaskedIndex = toUnmaskedIndex({
      masked: oldValue,
      pattern: maskPattern.pattern,
      caret: oldCursorPosition,
    });

    if (oldCursorPosition < oldValue.length) {
      const targetUnmaskedIndex = Math.min(
        oldUnmaskedIndex,
        currentUnmasked.length,
      );

      for (
        let i = 0;
        i < maskPattern.pattern.length && i < newValue.length;
        i++
      ) {
        if (maskPattern.pattern[i] === "#") {
          unmaskedCount++;
          if (unmaskedCount <= targetUnmaskedIndex) {
            position = i + 1;
          }
        }
      }

      return position;
    }
  }

  for (let i = 0; i < maskPattern.pattern.length && i < newValue.length; i++) {
    if (maskPattern.pattern[i] === "#") {
      unmaskedCount++;
      if (unmaskedCount <= currentUnmasked.length) {
        position = i + 1;
      }
    }
  }

  return position;
}

/** Prüft, ob ein String einer vordefinierten Maske entspricht */
export function isMaskPatternKey(value: string): value is MaskPatternKey {
  return Object.hasOwn(MASK_PATTERNS, value);
}

/** Löst die Maske (Schlüssel oder eigenes Muster) in ein Muster auf */
export function resolveMaskPattern(
  mask: MaskPatternKey | MaskPattern | undefined,
): MaskPattern | undefined {
  return typeof mask === "string" ? MASK_PATTERNS[mask] : mask;
}

/** Anzahl der `#` im Muster; undefined bei Währungs- und Prozentmasken (dort gibt es kein festes Muster) */
export function getTokenCount(
  maskPattern: MaskPattern | undefined,
): number | undefined {
  if (!maskPattern || CURRENCY_PERCENTAGE_SYMBOLS.test(maskPattern.pattern)) {
    return undefined;
  }
  return maskPattern.pattern.match(REGEX_CACHE.hashPattern)?.length ?? 0;
}

/** `maxlength`: bei festem Muster die Musterlänge, sonst der übergebene Wert */
export function getMaxLength(
  maskPattern: MaskPattern | undefined,
  maxLength: number | undefined,
): number | undefined {
  return getTokenCount(maskPattern) ? maskPattern?.pattern.length : maxLength;
}

/** `inputmode`: ausdrücklich gesetzter Wert, sonst aus der Maske abgeleitet */
export function getInputMode(
  mask: MaskPatternKey | MaskPattern | undefined,
  inputMode: MaskInputMode | undefined,
): MaskInputMode | undefined {
  if (inputMode) return inputMode;
  if (!resolveMaskPattern(mask)) return undefined;

  if (mask === "currency" || mask === "percentage" || mask === "ipv4") {
    return "decimal";
  }

  if (typeof mask === "string" && NUMERIC_MASK_PATTERNS.test(mask)) {
    return "numeric";
  }
  return undefined;
}

/**
 * Angezeigter Wert zu einem Startwert (Port von `displayValue` der Quelle).
 * Ein abschließender Schrägstrich bei Datumsmasken bleibt erhalten.
 */
export function getDisplayValue(opts: {
  value: string;
  mask: MaskPatternKey | MaskPattern | undefined;
  withoutMask?: boolean;
  currency?: string;
  locale?: string;
}): string {
  const { value, mask, withoutMask = false } = opts;
  const maskPattern = resolveMaskPattern(mask);
  if (withoutMask || !maskPattern || !value) return value;

  const transformOpts = {
    currency: opts.currency ?? DEFAULT_CURRENCY,
    locale: opts.locale ?? DEFAULT_LOCALE,
  };
  const unmasked = getUnmaskedValue({
    value,
    transform: maskPattern.transform,
    ...transformOpts,
  });
  const masked = applyMask({
    value: unmasked,
    pattern: maskPattern.pattern,
    ...transformOpts,
    mask,
  });

  if (
    isSlashDateMask(mask) &&
    isSlashBoundaryLength(unmasked.length, mask) &&
    value.endsWith("/")
  ) {
    return `${masked}/`;
  }
  return masked;
}
