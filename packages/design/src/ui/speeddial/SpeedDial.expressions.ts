import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import { createSignals } from "../../utils/SignalManager";
import type { SpeedDialActivationMode, SpeedDialSide, SpeedDialSignals } from "./SpeedDial.types";

/**
 * Datastar-Expressions und Attribut-Bausteine des Speed Dials.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Hinweis zu Datastar: Ausdrücke werden an `;` und Zeilenumbrüchen in Statements getrennt.
 * Deshalb stehen innerhalb von Klammern und Pfeilfunktionen nur Ausdrücke (Komma-Operator),
 * keine Statements mit `;`.
 */

export const DEFAULT_SIDE: SpeedDialSide = "top";
export const DEFAULT_ACTIVATION_MODE: SpeedDialActivationMode = "click";
export const DEFAULT_DELAY_MS = 250;
export const DEFAULT_GAP_PX = 8;
export const DEFAULT_OFFSET_PX = 8;
/** Verzögerung zwischen den Items der gestaffelten Animation */
export const ITEM_DELAY_MS = 50;
export const ANIMATION_DURATION_MS = 200;
/** Verzögerung bis zum Schließen, nachdem die Maus Trigger oder Content verlassen hat (Hover-Modus) */
export const HOVER_CLOSE_DELAY_MS = 100;

/** Initialer Signal-State eines Speed Dials */
export const speedDialInitialSignals: SpeedDialSignals = {
  open: false,
  _lastOpen: false,
  disabled: false,
  activationMode: DEFAULT_ACTIVATION_MODE,
  delay: DEFAULT_DELAY_MS,
  openTimeout: "",
  closeTimeout: "",
};

/**
 * Signal-Manager eines Speed Dials (Signal-Name = ID mit "-" zu "_").
 * Nur der Root rendert die Initialwerte, die Teilkomponenten nutzen den Manager für die Referenzen.
 */
export const speedDialSignals = (speedDialId: string, initial: Partial<SpeedDialSignals> = {}) =>
  createSignals<SpeedDialSignals>(speedDialId, { ...speedDialInitialSignals, ...initial });

/** DOM-ID des Triggers (aus der ID des Roots abgeleitet) */
export const speedDialTriggerId = (speedDialId: string): string => `${speedDialId}-trigger`;

/** DOM-ID des Contents (aus der ID des Roots abgeleitet) */
export const speedDialContentId = (speedDialId: string): string => `${speedDialId}-content`;

/** Zufalls-ID: speed_dial_<8 Hex-Zeichen> */
export function generateSpeedDialId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `speed_dial_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/** Orientierung der Aktionen: oben/unten vertikal, links/rechts horizontal */
export function getOrientation(side: SpeedDialSide): "vertical" | "horizontal" {
  return side === "top" || side === "bottom" ? "vertical" : "horizontal";
}

/** Zahl übernehmen, wenn sie endlich ist, sonst den Standardwert */
export function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const byId = (id: string): string => `document.getElementById(${JSON.stringify(id)})`;

/** Standard-Attribute des Roots (ohne data-slot): Seite, Orientierung, Zustand, Deaktiviert */
export function buildRootDataAttributes(side: SpeedDialSide, open: boolean, disabled: boolean): HtmlAttributes {
  const attrs: HtmlAttributes = {
    "data-side": side,
    "data-orientation": getOrientation(side),
    "data-state": open ? "open" : "closed",
  };
  if (disabled) attrs["data-disabled"] = true;
  return attrs;
}

/** data-attr-Bindung des Roots: data-state und data-disabled folgen den Signalen */
export function buildRootBindings(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  return `{'data-state': ${s.signal("open")} ? 'open' : 'closed', 'data-disabled': ${s.signal("disabled")}}`;
}

/** data-attr-Bindung des Triggers: data-state, aria-expanded und (optional) disabled */
export function buildTriggerBindings(speedDialId: string, bindDisabled: boolean): string {
  const s = speedDialSignals(speedDialId);
  const open = s.signal("open");
  const entries = [`'data-state': ${open} ? 'open' : 'closed'`, `'aria-expanded': ${open} ? 'true' : 'false'`];
  if (bindDisabled) entries.push(`'disabled': ${s.signal("disabled")}`);
  return `{${entries.join(", ")}}`;
}

/** data-attr-Bindung des Contents: data-state und aria-orientation (aus data-orientation des Roots) */
export function buildContentBindings(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  return `{'data-state': ${s.signal("open")} ? 'open' : 'closed', 'aria-orientation': ${byId(speedDialId)}?.dataset.orientation}`;
}

/** Inline-Style des Contents: Abstände und Größen der gestaffelten Animation als CSS-Variablen */
export function buildContentStyle(options: { gap: number; offset: number; count: number; extra?: string }): string {
  const base = [
    `--speed-dial-gap: ${options.gap}px`,
    `--speed-dial-offset: ${options.offset}px`,
    `--speed-dial-count: ${options.count}`,
    `--speed-dial-item-delay: ${ITEM_DELAY_MS}ms`,
    `--speed-dial-animation-duration: ${ANIMATION_DURATION_MS}ms`,
  ].join("; ");

  // Eigener Style des Nutzers steht hinten und gewinnt (wie in der Vorlage)
  return options.extra ? `${base}; ${options.extra}` : base;
}

/** Position eines Items in der Staffelung (CSS-Variable, erbt an das Item) */
export function buildStaggerStyle(index: number): string {
  return `--speed-dial-index: ${index}`;
}

/** Klick auf den Trigger: Hover-Timer löschen und open umschalten (nicht bei deaktiviertem Speed Dial) */
export function buildTriggerClickHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  const actions = [
    `clearTimeout(${s.signal("openTimeout")})`,
    `clearTimeout(${s.signal("closeTimeout")})`,
    s.toggle("open"),
  ];
  return `${s.signal("disabled")} ? void 0 : (${actions.join(", ")})`;
}

const hoverCondition = (speedDialId: string): string => {
  const s = speedDialSignals(speedDialId);
  return `${s.signal("activationMode")} === 'hover' && !${s.signal("disabled")}`;
};

/** Hover auf dem Trigger (Hover-Modus): nach `delay` Millisekunden öffnen */
export function buildTriggerEnterHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  const open = `setTimeout(() => (${s.set("open", "true")}), ${s.signal("delay")})`;
  const actions = [`clearTimeout(${s.signal("closeTimeout")})`, s.set("openTimeout", open)];
  return `${hoverCondition(speedDialId)} ? (${actions.join(", ")}) : void 0`;
}

/** Maus verlässt den Trigger (Hover-Modus): nach kurzer Verzögerung schließen */
export function buildTriggerLeaveHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  const close = `setTimeout(() => (${s.set("open", "false")}), ${HOVER_CLOSE_DELAY_MS})`;
  const actions = [`clearTimeout(${s.signal("openTimeout")})`, s.set("closeTimeout", close)];
  return `${hoverCondition(speedDialId)} ? (${actions.join(", ")}) : void 0`;
}

/** Maus betritt den Content (Hover-Modus): geplantes Schließen abbrechen */
export function buildContentEnterHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  return `${s.signal("activationMode")} === 'hover' ? clearTimeout(${s.signal("closeTimeout")}) : void 0`;
}

/** Maus verlässt den Content (Hover-Modus): nach kurzer Verzögerung schließen */
export function buildContentLeaveHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  const close = `setTimeout(() => (${s.set("open", "false")}), ${HOVER_CLOSE_DELAY_MS})`;
  const actions = [`clearTimeout(${s.signal("closeTimeout")})`, s.set("closeTimeout", close)];
  return `${s.signal("activationMode")} === 'hover' ? (${actions.join(", ")}) : void 0`;
}

/** Klick außerhalb des Roots: schließen */
export function buildOutsideClickHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  return s.conditionalAction(s.signal("open"), "open", "false");
}

/**
 * Tastatur (am Fenster, solange geöffnet):
 * - Escape schließt und setzt den Fokus auf den Trigger
 * - Tab vom letzten Element (Shift+Tab vom ersten) schließt; der Fokus wandert normal weiter
 * Fokussierbar sind Trigger und nicht deaktivierte Aktionen (data-speed-dial-node) in DOM-Reihenfolge.
 */
export function buildKeydownHandler(speedDialId: string): string {
  const s = speedDialSignals(speedDialId);
  const close = s.set("open", "false");
  const nodes = `[...${byId(speedDialId)}.querySelectorAll('[data-speed-dial-node]:not(:disabled)')]`;
  const atEdge = `(nodes => nodes.length > 0 && document.activeElement === nodes[evt.shiftKey ? 0 : nodes.length - 1])(${nodes})`;
  const onTab = `${atEdge} ? (${close}) : void 0`;
  const onEscape = `(${close}, ${byId(speedDialTriggerId(speedDialId))}?.focus())`;

  return `${s.signal("open")} ? (evt.key === 'Escape' ? ${onEscape} : evt.key === 'Tab' ? (${onTab}) : void 0) : void 0`;
}

/**
 * Klick auf eine Aktion: eigene Expression ausführen, danach schließen und den Fokus auf den Trigger setzen
 * (sonst bliebe der Fokus auf einem Element, das gleich unsichtbar wird).
 */
export function buildActionClickHandler(speedDialId: string, onClick?: string, closeOnSelect = true): string {
  const s = speedDialSignals(speedDialId);
  const statements: string[] = [];

  if (onClick) statements.push(onClick);
  if (closeOnSelect) {
    statements.push(s.set("open", "false"));
    statements.push(`${byId(speedDialTriggerId(speedDialId))}?.focus()`);
  }

  return statements.join("; ");
}

/** data-effect: führt `handler` einmal je Änderung von open aus (Vergleich mit dem lokalen Signal _lastOpen) */
export function buildOpenChangeEffect(speedDialId: string, handler: string): string {
  const s = speedDialSignals(speedDialId);
  const open = s.signal("open");
  const last = s.signal("_lastOpen");
  return `${open} !== ${last} ? (${last} = ${open}, (${handler})) : void 0`;
}
