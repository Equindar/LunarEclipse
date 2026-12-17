import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Optionen für die Transformation (Unmasking) eines Werts */
export interface TransformOptions {
  /** ISO-4217-Währungscode (Standard: "USD") */
  currency?: string;
  /** BCP-47-Locale (Standard: "en-US") */
  locale?: string;
}

/** Optionen für die Validierung eines unmaskierten Werts */
export interface ValidateOptions {
  min?: number;
  max?: number;
}

/**
 * Eigenes Maskenmuster. `#` steht für ein Zeichen des Nutzers, alle anderen Zeichen sind feste Bestandteile.
 *
 * Funktionen lassen sich nicht in HTML serialisieren: Der Server nutzt `transform` für den Startwert,
 * im Browser müssen sie per `registerMaskPattern()` (MaskInput.client.ts) bekannt gemacht werden.
 * Ohne Registrierung gilt im Browser: nur Ziffern, keine Validierung.
 */
export interface MaskPattern {
  pattern: string;
  transform?: (value: string, opts?: TransformOptions) => string;
  validate?: (value: string, opts?: ValidateOptions) => boolean;
}

/** Vordefinierte Masken */
export type MaskPatternKey =
  | "phone"
  | "ssn"
  | "date"
  | "time"
  | "creditCard"
  | "creditCardExpiry"
  | "zipCode"
  | "zipCodeExtended"
  | "currency"
  | "percentage"
  | "licensePlate"
  | "ipv4"
  | "macAddress"
  | "isbn"
  | "ein";

/** Zeitpunkt der Validierung (angelehnt an react-hook-form) */
export type ValidationMode = "onChange" | "onBlur" | "onSubmit" | "onTouched" | "all";

/** Wert des HTML-Attributs `inputmode` */
export type MaskInputMode = "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";

/** Detail des Events `mask-input-change` (Datastar: `evt.detail.masked`, `evt.detail.unmasked`) */
export interface MaskInputChangeDetail {
  masked: string;
  unmasked: string;
}

/** Detail des Events `mask-input-validate` (Datastar: `evt.detail.valid`, `evt.detail.unmasked`) */
export interface MaskInputValidateDetail {
  valid: boolean;
  unmasked: string;
}

export interface MaskInputArgs {
  /** ID des Eingabefelds */
  id?: string;
  /** Name des Eingabefelds (für Formulare) */
  name?: string;
  class?: string;
  /**
   * Startwert (ersetzt `value` und `defaultValue` der Quelle: im DOM gibt es keinen kontrollierten Zustand).
   * Wird serverseitig maskiert, bevor er als `value` ausgegeben wird.
   */
  value?: string;
  /** Wie `value`; `value` hat Vorrang */
  defaultValue?: string;
  /** Vordefinierte Maske oder eigenes Muster */
  mask?: MaskPatternKey | MaskPattern;
  /** Hinweis auf das Format, wird nur bei Fokus als Platzhalter gezeigt */
  maskPlaceholder?: string;
  /** Platzhalter ohne Fokus (mit Fokus gilt `maskPlaceholder`, falls gesetzt) */
  placeholder?: string;
  /** ISO-4217-Währungscode für die Maske "currency" (Standard: "USD") */
  currency?: string;
  /** BCP-47-Locale für die Maske "currency" (Standard: "en-US") */
  locale?: string;
  /** Zeitpunkt der Validierung (Standard: "onChange") */
  validationMode?: ValidationMode;
  /** Maske deaktivieren (Platzhalter und Events bleiben, der Wert wird nicht formatiert) */
  withoutMask?: boolean;
  /** Setzt `aria-invalid` und `data-invalid` */
  invalid?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  /** Wird aus der Maske abgeleitet, wenn nicht gesetzt */
  inputMode?: MaskInputMode;
  /** Untergrenze für die Validierung (z. B. bei "percentage") */
  min?: number | string;
  /** Obergrenze für die Validierung (z. B. bei "percentage") */
  max?: number | string;
  /** Wird bei Masken mit festem Muster aus der Musterlänge abgeleitet */
  maxLength?: number;
  /**
   * Datastar-Expression, die bei jeder Wertänderung läuft (Ersatz für `onValueChange`).
   * Verfügbar: `evt.detail.masked` und `evt.detail.unmasked`.
   */
  onValueChange?: string;
  /**
   * Datastar-Expression nach jeder Validierung (Ersatz für `onValidate`).
   * Verfügbar: `evt.detail.valid` und `evt.detail.unmasked`.
   */
  onValidate?: string;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
}
