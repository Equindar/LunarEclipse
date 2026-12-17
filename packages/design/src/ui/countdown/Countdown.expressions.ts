import { newDataClass } from "../../utils/DataClass";
import { createSignals, type SignalManager } from "../../utils/SignalManager";
import { tw } from "../../utils/tw";
import type { CountdownArgs, CountdownFormat, CountdownSignals } from "./Countdown.types";

/**
 * Datastar-Expressions des Countdowns.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Alle Handler sind reine Ausdrücke (Komma-Operator, Ternary, Arrow-Funktion ohne Block), damit sie
 * nicht von Semikolons innerhalb von Funktionskörpern abhängen, an denen Datastar Statements trennen könnte.
 */

export const DEFAULT_WARN_CLASS = tw`text-destructive!`;
export const DEFAULT_WARN_EVERY = 1;
export const DEFAULT_WARN_DURATION_MS = 500;

/** Takt der Prüfung in ms. Die Anzeige springt nur, wenn sich die ganze Sekunde ändert */
export const TICK_INTERVAL_MS = 250;

/** Klasse für wartende und abgelaufene Countdowns */
export const COUNTDOWN_INACTIVE_CLASS = tw`opacity-50`;

/** Eigenschaft am Element, in der die ID des Intervalls liegt */
const TIMER_PROP = "el._countdownTimer";

/** Aufgelöste Warn-Konfiguration */
export interface ResolvedWarn {
  at: number;
  every: number;
  durationMs: number;
  className: string;
}

/** Initialer Signal-State */
export const countdownInitialSignals = (duration: number, active: boolean): CountdownSignals => ({
  remaining: duration,
  endsAt: 0,
  active,
  running: false,
  done: false,
  warn: false,
});

/** Signal-Manager eines Countdowns (Signal-Name = ID mit "-" zu "_") */
export const countdownSignals = (id: string, duration = 0, active = true): SignalManager<CountdownSignals> =>
  createSignals<CountdownSignals>(id, countdownInitialSignals(duration, active));

/** Dauer auf ganze, nicht negative Sekunden bringen */
export function normalizeSeconds(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** Warn-Konfiguration aus den Args ableiten (undefined, wenn keine Warnung gewünscht ist) */
export function resolveWarn(args: Pick<CountdownArgs, "warnAt" | "warnEvery" | "warnDuration" | "warnClass">): ResolvedWarn | undefined {
  const at = normalizeSeconds(args.warnAt ?? 0);
  if (at <= 0) return undefined;

  return {
    at,
    every: Math.max(1, normalizeSeconds(args.warnEvery ?? DEFAULT_WARN_EVERY)),
    durationMs: Math.max(1, normalizeSeconds(args.warnDuration ?? DEFAULT_WARN_DURATION_MS)),
    className: args.warnClass || DEFAULT_WARN_CLASS,
  };
}

/** Standardformat nach Dauer: ab einer Stunde mit Stunden */
export function defaultFormat(duration: number): CountdownFormat {
  return duration >= 3600 ? "hh:mm:ss" : "mm:ss";
}

const pad2 = (value: number): string => String(value).padStart(2, "0");

/** Restzeit formatieren (serverseitig, für den initialen Text) */
export function formatSeconds(total: number, format: CountdownFormat): string {
  if (format === "ss") return String(total);
  if (format === "mm:ss") return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  return `${pad2(Math.floor(total / 3600))}:${pad2(Math.floor((total % 3600) / 60))}:${pad2(total % 60)}`;
}

/** Ob bei dieser Restzeit gewarnt wird (muss mit buildWarnCondition übereinstimmen) */
export function isWarnSecond(remaining: number, warn: ResolvedWarn): boolean {
  return remaining > 0 && remaining <= warn.at && (warn.at - remaining) % warn.every === 0;
}

/** Dasselbe als JS-Bedingung für `remainingExpr` im Browser */
function buildWarnCondition(remainingExpr: string, warn: ResolvedWarn): string {
  return `${remainingExpr} > 0 && ${remainingExpr} <= ${warn.at} && (${warn.at} - ${remainingExpr}) % ${warn.every} === 0`;
}

/** Warnfarbe setzen und nach warn.durationMs wieder zurücknehmen */
function buildWarnFlash(s: SignalManager<CountdownSignals>, warn: ResolvedWarn): string {
  return `${s.set("warn", "true")}, setTimeout(() => (${s.set("warn", "false")}), ${warn.durationMs})`;
}

/** Anzeige-Ausdruck für data-text */
export function buildTextExpression(s: SignalManager<CountdownSignals>, format: CountdownFormat): string {
  const remaining = s.signal("remaining");
  const pad = (value: string): string => `String(${value}).padStart(2, '0')`;

  if (format === "ss") return `String(${remaining})`;
  if (format === "mm:ss") return `${pad(`Math.floor(${remaining} / 60)`)} + ':' + ${pad(`${remaining} % 60`)}`;

  return [
    pad(`Math.floor(${remaining} / 3600)`),
    pad(`Math.floor(${remaining} % 3600 / 60)`),
    pad(`${remaining} % 60`),
  ].join(" + ':' + ");
}

/** Klassen-Objekt für data-class: wartend oder abgelaufen gedimmt, Warnfarbe nur während des Laufs */
export function buildClassExpression(s: SignalManager<CountdownSignals>, warn: ResolvedWarn | undefined): string {
  const classes = newDataClass().add(COUNTDOWN_INACTIVE_CLASS, `!${s.signal("active")}`);
  if (warn) classes.add(warn.className, s.signal("warn"));
  return classes.build();
}

/** Zustand für data-attr:data-state */
export function buildStateExpression(s: SignalManager<CountdownSignals>): string {
  return `${s.signal("done")} ? 'done' : ${s.signal("active")} ? 'active' : 'pending'`;
}

/**
 * Abschluss: Intervall stoppen, Zustand setzen, Nachfolger aktivieren.
 * Reihenfolge ist wichtig: Datastar führt den Start-Effect bei jedem Schreibzugriff sofort aus.
 * `done` und `active` werden deshalb zuerst gesetzt, und `running` bleibt true, damit der Effect
 * den abgelaufenen Countdown nicht erneut startet.
 */
function buildFinishActions(s: SignalManager<CountdownSignals>, nextId?: string): string[] {
  return [
    `clearInterval(${TIMER_PROP})`,
    s.set("done", "true"),
    s.set("active", "false"),
    s.set("warn", "false"),
    ...(nextId ? [countdownSignals(nextId).set("active", "true")] : []),
  ];
}

/**
 * Tick-Funktion für setInterval. Die Restzeit kommt als Default-Parameter aus endsAt, die Anzeige
 * und die Zustände ändern sich nur, wenn sich die ganze Sekunde geändert hat.
 */
function buildTick(s: SignalManager<CountdownSignals>, warn: ResolvedWarn | undefined, nextId?: string): string {
  const changes = [
    s.set("remaining", "r"),
    ...(warn ? [`${buildWarnCondition("r", warn)} ? (${buildWarnFlash(s, warn)}) : void 0`] : []),
    `r === 0 ? (${buildFinishActions(s, nextId).join(", ")}) : void 0`,
  ];

  const remaining = `Math.max(0, Math.ceil((${s.signal("endsAt")} - Date.now()) / 1000))`;

  return `(r = ${remaining}) => r !== ${s.signal("remaining")} ? (${changes.join(", ")}) : void 0`;
}

/**
 * Start-Expression für data-effect. Sie liest nur `active`, `running` und `done`, läuft also nur bei einer
 * Änderung dieser Signale erneut und startet das Intervall genau einmal (ein abgelaufener Countdown startet nie neu).
 */
export function buildStartExpression(
  id: string,
  duration: number,
  warn: ResolvedWarn | undefined,
  nextId?: string
): string {
  const s = countdownSignals(id);
  const guard = `${s.signal("active")} && !${s.signal("running")} && !${s.signal("done")}`;

  // Dauer 0: sofort abschließen und den Nachfolger aktivieren
  if (duration === 0) return `${guard} ? (${buildFinishActions(s, nextId).join(", ")}) : void 0`;

  const actions = [
    // ein evtl. verwaistes Intervall (z. B. nach erneutem Rendern) vor dem Neustart stoppen
    `clearInterval(${TIMER_PROP})`,
    s.set("running", "true"),
    s.set("remaining", String(duration)),
    s.set("endsAt", `Date.now() + ${duration * 1000}`),
    ...(warn && isWarnSecond(duration, warn) ? [buildWarnFlash(s, warn)] : []),
    `${TIMER_PROP} = setInterval(${buildTick(s, warn, nextId)}, ${TICK_INTERVAL_MS})`,
  ];

  return `${guard} ? (${actions.join(", ")}) : void 0`;
}
