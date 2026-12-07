import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/** Anzeigeformat der Restzeit */
export type CountdownFormat = "ss" | "mm:ss" | "hh:mm:ss";

/**
 * Signal-State eines Countdowns (liegt unter `$<id>` mit "-" zu "_").
 * Die Timer-ID des Intervalls liegt bewusst nicht in den Signalen, sondern am Element (`el._countdownTimer`),
 * damit sie nicht bei jedem Request an das Backend mitgeschickt wird.
 */
export interface CountdownSignals {
  /** Verbleibende Sekunden */
  remaining: number;
  /** Ende-Zeitpunkt in ms (Date.now()-Basis), damit die Zeit auch bei gedrosselten Tabs nicht driftet */
  endsAt: number;
  /** Ob der Countdown laufen soll (wird vom Vorgänger oder initial gesetzt) */
  active: boolean;
  /** Ob das Intervall gestartet wurde (bleibt nach Ablauf true, damit der Countdown nicht erneut startet) */
  running: boolean;
  /** Ob der Countdown abgelaufen ist */
  done: boolean;
  /** Ob die Schrift gerade in der Warnfarbe dargestellt wird */
  warn: boolean;
}

export interface CountdownArgs {
  /**
   * Pflicht: eigene ID je Countdown. Sie wird als `id` des Elements und als Signal-Name (`$<id>`) genutzt,
   * muss also innerhalb der Seite eindeutig sein, auch wenn mehrere Countdowns in einer Komponente liegen.
   */
  id: string;
  /** Gesamtdauer in Sekunden */
  duration: number;
  /** Ob der Countdown sofort läuft (Standard: true). Wartende Countdowns starten erst, wenn ihr Vorgänger fertig ist */
  active?: boolean;
  /** ID des Countdowns, der nach Ablauf dieses Countdowns aktiv wird */
  nextId?: string;
  /** Anzeigeformat (Standard: "hh:mm:ss" ab einer Stunde, sonst "mm:ss") */
  format?: CountdownFormat;
  /**
   * Restzeit in Sekunden, ab der gewarnt wird. Ab dort ist die Schrift jede `warnEvery`-te Sekunde rot
   * (gezählt ab `warnAt`, bei warnAt 10 und warnEvery 2 also bei 10, 8, 6, 4, 2).
   * Ohne Wert gibt es keine Warnung.
   */
  warnAt?: number;
  /** Jede x-te Sekunde wird die Schrift rot (Standard: 1, also jede Sekunde) */
  warnEvery?: number;
  /** Dauer der Rotfärbung in Millisekunden, danach gilt wieder die Default-Farbe (Standard: 500) */
  warnDuration?: number;
  /** Tailwind-Klasse der Warnfarbe (Standard: "text-destructive!"; das Ausrufezeichen setzt sich gegen eigene Textfarben durch) */
  warnClass?: string;
  /** Zusätzliche CSS-Klassen (Größe, Gewicht, Standardfarbe ...) */
  class?: string;
  /** Zusätzliche HTML-Attribute (werden von den Standard-Attributen überschrieben) */
  attributes?: HtmlAttributes;
}

/** Eintrag für `chainCountdowns`: ID, Aktivierung und Nachfolger werden dort gesetzt */
export type CountdownChainItem = Omit<CountdownArgs, "id" | "active" | "nextId">;
