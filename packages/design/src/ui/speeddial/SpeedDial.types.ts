import type { Children } from "../../types/Children";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { Button } from "../button";

/** Seite des Triggers, auf der sich die Aktionen öffnen */
export type SpeedDialSide = "top" | "right" | "bottom" | "left";

/** Wie das Speed Dial geöffnet wird: per Klick oder per Hover über dem Trigger */
export type SpeedDialActivationMode = "click" | "hover";

/** Args des Design-System-Buttons (Quelle für Variante und Größe von Trigger und Aktion) */
type ButtonArgs = NonNullable<Parameters<typeof Button>[0]>;

/** Variante des Buttons (stammt aus den Args des Design-System-Buttons) */
export type SpeedDialButtonVariant = ButtonArgs["variant"];

/** Größe des Buttons (stammt aus den Args des Design-System-Buttons) */
export type SpeedDialButtonSize = ButtonArgs["size"];

/** Signal-State eines Speed Dials (Timeout-IDs werden als string abgelegt) */
export interface SpeedDialSignals {
  /** Ob die Aktionen sichtbar sind */
  open: boolean;
  /** Zuletzt gemeldeter Wert von open (lokales Signal für onOpenChange) */
  _lastOpen: boolean;
  /** Ob das Speed Dial deaktiviert ist */
  disabled: boolean;
  /** Öffnen per Klick oder per Hover */
  activationMode: SpeedDialActivationMode;
  /** Verzögerung in Millisekunden bis zum Öffnen im Hover-Modus */
  delay: number;
  /** Timeout-ID zum verzögerten Öffnen (Hover-Modus) */
  openTimeout: string;
  /** Timeout-ID zum verzögerten Schließen (Hover-Modus) */
  closeTimeout: string;
}

export interface SpeedDialArgs {
  /** ID des Speed Dials. Die Teilkomponenten verweisen darauf (speedDialId). Ohne Angabe wird eine Zufalls-ID erzeugt */
  id?: string;
  /** Zusätzliche CSS-Klassen, z. B. "fixed right-4 bottom-4" (Positionierung gehört an das Root, nicht an den Trigger) */
  class?: string;
  /** Initialer Zustand (entspricht open/defaultOpen der Vorlage; zur Laufzeit steuert das Signal `$<id>.open`) */
  defaultOpen?: boolean;
  /**
   * Datastar-Expression, die bei jeder Änderung von `open` läuft (nicht beim Initialwert).
   * Muss ein einzelner Ausdruck sein (mehrere Teile mit Komma-Operator verbinden, kein `;`)
   */
  onOpenChange?: string;
  /** Seite, auf der sich die Aktionen öffnen (Standard: "top") */
  side?: SpeedDialSide;
  /** Öffnen per Klick oder Hover (Standard: "click") */
  activationMode?: SpeedDialActivationMode;
  /** Verzögerung in Millisekunden bis zum Öffnen im Hover-Modus (Standard: 250) */
  delay?: number;
  /** Deaktiviert das Speed Dial */
  disabled?: boolean;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
  /** Trigger und Content */
  children?: Children;
}

export interface SpeedDialTriggerArgs {
  /** Pflicht: ID des Speed Dials, das gesteuert wird */
  speedDialId: string;
  class?: string;
  /** Button-Variante (Standard des Buttons) */
  variant?: SpeedDialButtonVariant;
  /** Button-Größe (Standard: "icon") */
  size?: SpeedDialButtonSize;
  /** Deaktiviert nur diesen Trigger (zusätzlich zu `disabled` am Root) */
  disabled?: boolean;
  attributes?: HtmlAttributes;
  /** Inhalt des Triggers, meist ein Icon */
  children?: Children;
}

export interface SpeedDialContentArgs {
  /** Pflicht: ID des Speed Dials, zu dem der Content gehört */
  speedDialId: string;
  class?: string;
  /** Abstand zum Trigger in Pixeln (Standard: 8) */
  offset?: number;
  /** Abstand zwischen den Aktionen in Pixeln (Standard: 8) */
  gap?: number;
  attributes?: HtmlAttributes;
  /**
   * Die Items. Als Liste übergeben (ein Eintrag pro SpeedDialItem), sonst lässt sich die
   * gestaffelte Animation nicht berechnen (ein einzelner String zählt als ein Item).
   */
  children?: Children;
}

export interface SpeedDialItemArgs {
  class?: string;
  attributes?: HtmlAttributes;
  /** Label und Aktion */
  children?: Children;
}

export interface SpeedDialActionArgs {
  /** Pflicht: ID des Speed Dials, zu dem die Aktion gehört */
  speedDialId: string;
  /** ID des zugehörigen SpeedDialLabel (setzt aria-labelledby). Ohne Label stattdessen `aria-label` über `attributes` setzen */
  labelId?: string;
  class?: string;
  /** Button-Variante (Standard: "outline") */
  variant?: SpeedDialButtonVariant;
  /** Button-Größe (Standard: "icon") */
  size?: SpeedDialButtonSize;
  disabled?: boolean;
  /** Datastar-Expression bei Auswahl (entspricht onClick/onSelect der Vorlage), läuft vor dem Schließen */
  onClick?: string;
  /** Schließt das Speed Dial nach der Auswahl (Standard: true; ersetzt `preventDefault()` im onSelect der Vorlage) */
  closeOnSelect?: boolean;
  attributes?: HtmlAttributes;
  /** Inhalt der Aktion, meist ein Icon */
  children?: Children;
}

export interface SpeedDialLabelArgs {
  /** ID des Labels; muss mit `labelId` der zugehörigen Aktion übereinstimmen */
  id?: string;
  class?: string;
  attributes?: HtmlAttributes;
  /** Text des Labels */
  children?: Children;
}
