import type { Children } from "../../types/Children";
import type { AnchorAlign, AnchorSide } from "../../utils/getAnchorPosition";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { Button } from "../button";

/** Seite des Schritt-Panels relativ zum Ziel-Element */
export type TourSide = AnchorSide;

/** Ausrichtung des Schritt-Panels relativ zum Ziel-Element */
export type TourAlign = AnchorAlign;

export type TourDirection = "ltr" | "rtl";

/** "partial": Das Panel darf beim Verschieben nie ganz vom Ziel wegrutschen. "always": immer im Viewport halten */
export type TourSticky = "partial" | "always";

/** Mindestabstand des Ziels zum Viewport-Rand, bevor automatisch gescrollt wird (Pixel) */
export interface TourScrollOffset {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

/** Abstand zum Viewport-Rand für die Kollisionserkennung: eine Zahl für alle Seiten oder je Seite */
export type TourCollisionPadding = number | Partial<Record<TourSide, number>>;

/**
 * Signal-State einer Tour. Die Signale sind zugleich die öffentliche Steuerung:
 * `$<id>.open` und `$<id>.value` können von außen gelesen und gesetzt werden
 * (die ID wird dabei mit "-" zu "_" geschrieben).
 */
export interface TourSignals {
  /** Ob die Tour läuft */
  open: boolean;
  /** Index des aktuellen Schritts (0-basiert). Gleich der Schrittzahl bedeutet: abgeschlossen */
  value: number;
  /** Anzahl der Schritte, wird vom Root aus dem DOM ermittelt */
  total: number;
  /** Zähler, der eine Neuberechnung der Position auslöst (Scroll, Resize). Nur intern */
  tick: number;
}

/** Args-Auszug des Buttons, den die Navigations-Teile verwenden */
type ButtonArgs = NonNullable<Parameters<typeof Button>[0]>;
export type TourButtonArgs = Pick<ButtonArgs, "variant" | "size" | "class" | "attributes" | "children">;

export interface TourArgs {
  /** Optional: ID der Tour. Ohne Angabe wird eine Zufalls-ID (tour_<8 hex>) erzeugt */
  id?: string;
  class?: string;
  /** Ob die Tour initial läuft (Standard: false). Danach steuert das Signal `$<id>.open` */
  open?: boolean;
  /** Index des Start-Schritts (Standard: 0). Danach steuert das Signal `$<id>.value` */
  value?: number;
  /** Schreibrichtung (Standard: erbt vom Dokument) */
  dir?: TourDirection;
  /** Abstand entlang der Ausrichtung in Pixeln (Standard: 0) */
  alignOffset?: number;
  /** Abstand zwischen Ziel und Panel in Pixeln (Standard: 16) */
  sideOffset?: number;
  /** Abstand der Spotlight-Aussparung um das Ziel in Pixeln (Standard: 4) */
  spotlightPadding?: number;
  /** Zum Ziel scrollen, wenn der Schritt wechselt (Standard: true) */
  autoScroll?: boolean;
  /** Scroll-Verhalten (Standard: "smooth", bei prefers-reduced-motion "auto") */
  scrollBehavior?: ScrollBehavior;
  scrollOffset?: TourScrollOffset;
  /** Tour schließen bei Klick oder Fokus außerhalb von Panel und Ziel (Standard: true) */
  dismissible?: boolean;
  /** Seite scrollen sperren, solange die Tour läuft (Standard: true) */
  modal?: boolean;
  /** Tour mit Escape schließen (Standard: true). Ersetzt onEscapeKeyDown der Vorlage */
  closeOnEscape?: boolean;
  /** Datastar-Expression bei Wechsel von open (Event `tour-open-change`, `evt.detail.open`) */
  onOpenChange?: string;
  /** Datastar-Expression bei Wechsel des Schritts (Event `tour-value-change`, `evt.detail.value`) */
  onValueChange?: string;
  /** Datastar-Expression, wenn der letzte Schritt abgeschlossen wurde (Event `tour-complete`) */
  onComplete?: string;
  /** Datastar-Expression, wenn die Tour vor dem letzten Schritt beendet wurde (Event `tour-skip`) */
  onSkip?: string;
  attributes?: HtmlAttributes;
  /** Seiteninhalt mit den Zielen sowie Spotlight, Ring und Schritte */
  children?: Children;
}

export interface TourSpotlightArgs {
  class?: string;
  /** Auch bei geschlossener Tour anzeigen */
  forceMount?: boolean;
  attributes?: HtmlAttributes;
}

export interface TourSpotlightRingArgs {
  class?: string;
  /** Auch bei geschlossener Tour anzeigen */
  forceMount?: boolean;
  attributes?: HtmlAttributes;
}

export interface TourStepArgs {
  /** Pflicht: CSS-Selektor des Ziel-Elements (z. B. "#analytics"). Element- und Ref-Ziele der Vorlage gibt es hier nicht */
  target: string;
  class?: string;
  side?: TourSide;
  /** Standard: sideOffset des Roots */
  sideOffset?: number;
  align?: TourAlign;
  /** Standard: alignOffset des Roots */
  alignOffset?: number;
  collisionPadding?: TourCollisionPadding;
  /** Mindestabstand des Pfeils zu den Panel-Ecken in Pixeln */
  arrowPadding?: number;
  sticky?: TourSticky;
  /** Panel ausblenden, wenn das Ziel aus dem Viewport gescrollt ist */
  hideWhenDetached?: boolean;
  /** Flip und Shift aktivieren (Standard: true) */
  avoidCollisions?: boolean;
  /** Von der Vorlage übernommen, dort aber ohne Funktion (Schritte werden nicht übersprungen) */
  required?: boolean;
  /** Panel auch zeigen, wenn das Ziel fehlt (dann zentriert im Viewport) */
  forceMount?: boolean;
  /** Datastar-Expression beim Betreten des Schritts (Event `tour-step-enter`) */
  onStepEnter?: string;
  /** Datastar-Expression beim Verlassen des Schritts (Event `tour-step-leave`) */
  onStepLeave?: string;
  /** Standard-Footer für Schritte ohne eigenen TourFooter. Ersetzt `stepFooter` des Roots */
  footer?: string;
  attributes?: HtmlAttributes;
  children?: Children;
}

export interface TourArrowArgs {
  /** Breite in Pixeln (Standard: 10) */
  width?: number;
  /** Höhe in Pixeln (Standard: 5) */
  height?: number;
  class?: string;
  /** Attribute des svg-Elements (wie in der Vorlage) */
  attributes?: HtmlAttributes;
  /** Eigene Pfeil-Form (svg-Inhalt), ersetzt das Dreieck. Entspricht asChild der Vorlage */
  children?: Children;
}

/** Args der reinen Layout-Teile (Header, Title, Description, Footer) */
export interface TourPartArgs {
  class?: string;
  attributes?: HtmlAttributes;
  children?: Children;
}

export interface TourCloseArgs {
  /** Pflicht: ID der Tour */
  id: string;
  class?: string;
  /** aria-label (Standard: "Close tour") */
  label?: string;
  attributes?: HtmlAttributes;
  /** Standard: Schließen-Icon */
  children?: Children;
}

export interface TourPrevArgs extends TourButtonArgs {
  /** Pflicht: ID der Tour */
  id: string;
  /** aria-label (Standard: "Previous step") */
  label?: string;
}

export interface TourNextArgs extends TourButtonArgs {
  /** Pflicht: ID der Tour */
  id: string;
  /** aria-label (Standard: "Next step") */
  label?: string;
  /** Text bis zum vorletzten Schritt (Standard: "Next") */
  nextText?: string;
  /** Text im letzten Schritt (Standard: "Finish") */
  finishText?: string;
}

export interface TourSkipArgs extends TourButtonArgs {
  /** Pflicht: ID der Tour */
  id: string;
  /** aria-label (Standard: "Skip tour") */
  label?: string;
}

export interface TourStepCounterArgs {
  /** Pflicht: ID der Tour */
  id: string;
  class?: string;
  /** Vorlage mit den Platzhaltern {current} und {total} (Standard: "{current} / {total}") */
  format?: string;
  attributes?: HtmlAttributes;
  /** Fester Inhalt statt des Zählers */
  children?: Children;
}
