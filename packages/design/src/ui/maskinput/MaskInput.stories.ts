import type { Meta, StoryObj } from "@storybook/html-vite";

import { renderAttributes } from "../../utils/renderHtmlAttributes";
import { Button } from "../button";
import { MaskInput } from "./MaskInput";
import { registerMaskInput, registerMaskPattern } from "./MaskInput.client";
import type { MaskInputArgs, MaskPattern, MaskPatternKey, ValidationMode } from "./MaskInput.types";

// Die Maskierung beim Tippen übernimmt die Client-Runtime (im Storybook einmalig registrieren)
if (typeof document !== "undefined") registerMaskInput();

const maskKeys: MaskPatternKey[] = [
  "phone",
  "ssn",
  "date",
  "time",
  "creditCard",
  "creditCardExpiry",
  "zipCode",
  "zipCodeExtended",
  "currency",
  "percentage",
  "licensePlate",
  "ipv4",
  "macAddress",
  "isbn",
  "ein",
];

const validationModes: ValidationMode[] = ["onChange", "onBlur", "onSubmit", "onTouched", "all"];

/** Beispielmuster aus den Docs: Kennzeichen-ähnlich, Großbuchstaben und Ziffern */
const customPattern: MaskPattern = {
  pattern: "###-###-####",
  transform: (value) => value.replace(/[^A-Z0-9]/gi, "").toUpperCase(),
  validate: (value) => value.length === 10,
};
registerMaskPattern(customPattern);

/** Ziffernfeld ohne Validierung (z. B. für den CVC-Code) */
const digitsPattern = (length: number): MaskPattern => ({ pattern: "#".repeat(length) });

const labelClass = "text-sm leading-none font-medium";
const descriptionClass = "text-sm text-muted-foreground";

/** Beschriftetes Feld (statt Label-Komponente, damit die Stories ohne weitere Imports laufen) */
const field = (id: string, label: string, description: string, control: string): string =>
  `<div class="flex w-full max-w-sm flex-col gap-2"><label for="${id}" class="${labelClass}">${label}</label>${control}<p class="${descriptionClass}">${description}</p></div>`;

const column = (...items: string[]): string => `<div class="flex w-full max-w-sm flex-col gap-6">${items.join("")}</div>`;

const meta: Meta<MaskInputArgs> = {
  title: "UI-Library/MaskInput",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Eingabefeld, das die Eingabe nach einem Muster formatiert (Telefon, Datum, Kreditkarte, Währung und mehr). Port von Dice UI (Base). Der Startwert wird serverseitig maskiert, die Maskierung beim Tippen übernimmt `registerMaskInput()` (MaskInput.client.ts). Events und `onValueChange`/`onValidate` als Datastar-Expressions funktionieren nur mit geladenem Datastar.",
      },
    },
  },
  argTypes: {
    mask: { control: "select", options: [undefined, ...maskKeys] },
    maskPlaceholder: { control: "text" },
    placeholder: { control: "text" },
    value: { control: "text" },
    currency: { control: "text" },
    locale: { control: "text" },
    validationMode: { control: "select", options: validationModes },
    withoutMask: { control: "boolean" },
    invalid: { control: "boolean" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    min: { control: "number" },
    max: { control: "number" },
    class: { control: "text" },
  },
  args: {
    id: "mask-input-playground",
    mask: "phone",
    placeholder: "Telefonnummer eingeben",
    maskPlaceholder: "(___) ___-____",
  },
  render: (args) => MaskInput(args),
};

export default meta;
type Story = StoryObj<MaskInputArgs>;

export const Playground: Story = {};

/** Vorschau wie auf der Docs-Seite: Datum, Währung, Kreditkarte und Prozent */
export const Preview: Story = {
  render: () =>
    column(
      field(
        "mask-input-preview-date",
        "Geburtsdatum",
        "Gib dein Geburtsdatum ein",
        MaskInput({ id: "mask-input-preview-date", mask: "date", placeholder: "MM/DD/YYYY" }),
      ),
      field(
        "mask-input-preview-currency",
        "Währung",
        "Gib einen Betrag ein",
        MaskInput({ id: "mask-input-preview-currency", mask: "currency", placeholder: "$0.00" }),
      ),
      field(
        "mask-input-preview-currency-de",
        "Währung (Deutsch)",
        "Gib einen Betrag ein",
        MaskInput({
          id: "mask-input-preview-currency-de",
          mask: "currency",
          currency: "EUR",
          locale: "de-DE",
          placeholder: "0,00 €",
        }),
      ),
      field(
        "mask-input-preview-card",
        "Kreditkarte",
        "Gib deine Kartennummer ein",
        MaskInput({ id: "mask-input-preview-card", mask: "creditCard", placeholder: "1234 5678 9012 3456" }),
      ),
      field(
        "mask-input-preview-percentage",
        "Prozent",
        "Gib einen Prozentwert ein",
        MaskInput({ id: "mask-input-preview-percentage", mask: "percentage", placeholder: "0%" }),
      ),
    ),
};

/** Der Formathinweis (`maskPlaceholder`) erscheint nur bei Fokus, ohne Fokus gilt `placeholder` */
export const MaskPlaceholder: Story = {
  render: () =>
    column(
      field(
        "mask-input-placeholder-with",
        "Mit Formathinweis",
        "Bei Fokus erscheint (___) ___-____",
        MaskInput({
          id: "mask-input-placeholder-with",
          mask: "phone",
          placeholder: "Telefonnummer eingeben",
          maskPlaceholder: "(___) ___-____",
        }),
      ),
      field(
        "mask-input-placeholder-without",
        "Ohne Formathinweis",
        "Nur der normale Platzhalter",
        MaskInput({ id: "mask-input-placeholder-without", mask: "phone", placeholder: "Telefonnummer eingeben" }),
      ),
    ),
};

/**
 * Eigenes Muster mit `transform` und `validate`. Die Funktionen werden im Browser per
 * `registerMaskPattern()` bekannt gemacht (der Schlüssel ist der Mustertext).
 */
export const CustomPattern: Story = {
  render: () =>
    field(
      "mask-input-custom",
      "Eigenes Muster",
      "Buchstaben und Ziffern, immer in Großbuchstaben",
      MaskInput({
        id: "mask-input-custom",
        mask: customPattern,
        placeholder: "Code eingeben",
        maskPlaceholder: "ABC-123-4567",
      }),
    ),
};

/**
 * Validierungsmodi. Das Ergebnis kommt als Event `mask-input-validate` und wird hier mit einem
 * Datastar-Signal angezeigt (nur mit geladenem Datastar sichtbar).
 */
export const ValidationModes: Story = {
  render: () => {
    const rows = (["onChange", "onBlur", "onTouched", "all"] as const).map((mode) => {
      const signal = `maskInputValidation${mode.charAt(0).toUpperCase()}${mode.slice(1)}`;
      const id = `mask-input-validation-${mode}`;
      const status = `<p class="${descriptionClass}" data-text="$${signal} === null ? 'Noch nicht geprüft' : ($${signal} ? 'Gültig' : 'Ungültig')">Noch nicht geprüft</p>`;

      return `<div class="flex flex-col gap-2"${renderAttributes({ "data-signals": `{"${signal}": null}` })}><label for="${id}" class="${labelClass}">validationMode: ${mode}</label>${MaskInput(
        {
          id,
          mask: "phone",
          placeholder: "Telefonnummer eingeben",
          validationMode: mode,
          onValidate: `$${signal} = evt.detail.valid`,
        },
      )}${status}</div>`;
    });

    return column(...rows);
  },
};

/** Zahlungsdaten: Kartennummer, Ablaufdatum und CVC */
export const CardInformation: Story = {
  render: () =>
    `<div class="flex w-full max-w-sm flex-col gap-4"><div class="flex flex-col gap-2"><label for="mask-input-card-number" class="${labelClass}">Kartennummer</label>${MaskInput(
      { id: "mask-input-card-number", mask: "creditCard", placeholder: "1234 5678 9012 3456" },
    )}</div><div class="flex gap-4"><div class="flex flex-1 flex-col gap-2"><label for="mask-input-card-expiry" class="${labelClass}">Gültig bis</label>${MaskInput(
      { id: "mask-input-card-expiry", mask: "creditCardExpiry", placeholder: "MM/JJ", maskPlaceholder: "MM/JJ" },
    )}</div><div class="flex flex-1 flex-col gap-2"><label for="mask-input-card-cvc" class="${labelClass}">CVC</label>${MaskInput(
      { id: "mask-input-card-cvc", mask: digitsPattern(3), placeholder: "123", attributes: { autocomplete: "cc-csc" } },
    )}</div></div></div>`,
};

/** Maskierte Felder in einem Formular; gesendet wird der maskierte Wert */
export const WithForm: Story = {
  render: () =>
    `<form class="flex w-full max-w-sm flex-col gap-4"${renderAttributes({ onsubmit: "return false;" })}>${[
      field(
        "mask-input-form-phone",
        "Telefon",
        "US-Format",
        MaskInput({ id: "mask-input-form-phone", name: "phone", mask: "phone", required: true, placeholder: "(555) 123-4567" }),
      ),
      field(
        "mask-input-form-birth",
        "Geburtsdatum",
        "MM/DD/YYYY",
        MaskInput({ id: "mask-input-form-birth", name: "birth", mask: "date", required: true, placeholder: "MM/DD/YYYY" }),
      ),
      field(
        "mask-input-form-amount",
        "Betrag",
        "In Euro",
        MaskInput({
          id: "mask-input-form-amount",
          name: "amount",
          mask: "currency",
          currency: "EUR",
          locale: "de-DE",
          placeholder: "0,00 €",
        }),
      ),
      Button({ children: "Absenden", attributes: { type: "submit" } }),
    ].join("")}</form>`,
};

/** Alle eingebauten Masken mit Beispielwert */
export const BuiltInPatterns: Story = {
  render: () => {
    const samples: Record<MaskPatternKey, string> = {
      phone: "5551234567",
      ssn: "123456789",
      date: "12252023",
      time: "1430",
      creditCard: "1234567890123456",
      creditCardExpiry: "1225",
      zipCode: "12345",
      zipCodeExtended: "123456789",
      currency: "1234.56",
      percentage: "12.34",
      licensePlate: "ABC123",
      ipv4: "192.168.1.1",
      macAddress: "001B44113AB7",
      isbn: "9780123456789",
      ein: "123456789",
    };

    return `<div class="grid w-full max-w-2xl gap-4 sm:grid-cols-2">${maskKeys
      .map((key) =>
        field(`mask-input-pattern-${key}`, key, "Beispielwert", MaskInput({ id: `mask-input-pattern-${key}`, mask: key, value: samples[key] })),
      )
      .join("")}</div>`;
  },
};

/** Währungsmaske über `Intl.NumberFormat` mit verschiedenen Währungen und Locales */
export const CurrencyFormatting: Story = {
  render: () => {
    const rows: { id: string; label: string; currency?: string; locale?: string; value: string }[] = [
      { id: "usd", label: "USD (en-US, Standard)", value: "1234.5" },
      { id: "eur", label: "EUR (de-DE)", currency: "EUR", locale: "de-DE", value: "1234.5" },
      { id: "jpy", label: "JPY (ja-JP)", currency: "JPY", locale: "ja-JP", value: "1234" },
      { id: "gbp", label: "GBP (en-GB)", currency: "GBP", locale: "en-GB", value: "1234.5" },
    ];

    return column(
      ...rows.map((row) =>
        field(
          `mask-input-currency-${row.id}`,
          row.label,
          "Tippe oder füge einen Betrag ein",
          MaskInput({
            id: `mask-input-currency-${row.id}`,
            mask: "currency",
            currency: row.currency,
            locale: row.locale,
            value: row.value,
          }),
        ),
      ),
    );
  },
};

/** Zustände: deaktiviert, schreibgeschützt, ungültig und ohne Maske */
export const States: Story = {
  render: () =>
    column(
      field(
        "mask-input-state-disabled",
        "Deaktiviert",
        "disabled",
        MaskInput({ id: "mask-input-state-disabled", mask: "phone", value: "5551234567", disabled: true }),
      ),
      field(
        "mask-input-state-readonly",
        "Schreibgeschützt",
        "readOnly",
        MaskInput({ id: "mask-input-state-readonly", mask: "phone", value: "5551234567", readOnly: true }),
      ),
      field(
        "mask-input-state-invalid",
        "Ungültig",
        "invalid setzt aria-invalid",
        MaskInput({ id: "mask-input-state-invalid", mask: "phone", value: "555", invalid: true }),
      ),
      field(
        "mask-input-state-without",
        "Ohne Maske",
        "withoutMask lässt den Wert unverändert",
        MaskInput({ id: "mask-input-state-without", mask: "phone", withoutMask: true, placeholder: "Freie Eingabe" }),
      ),
    ),
};
