import { formatDuration } from '../../../shared/time/formatDuration';
import type { CombatLog, LogLevel, LogMessage } from '../ports/CombatLog';

/** Nur die Felder, die der Logger liest: IRoundContext und IActionContext passen strukturell. */
type RoundRef = { readonly roundNumber: number };
type ActionRef = {
  readonly actor: {
    readonly id: string;
    readonly action: { readonly action: { readonly type: string } };
  };
  readonly scheduledTime?: number;
  readonly ctxRound: RoundRef;
};

const text = (m: LogMessage): string => (typeof m === 'function' ? m() : m);
const ruleTag = (ruleId?: string): string => (ruleId ? `[rule:${ruleId}]` : '[rule]');

/**
 * Decorator um einen CombatLog-Sink: ergänzt Kampfzeit, Runde und Akteur als Präfix.
 *
 * Performance-Regel: Jede Methode fragt zuerst `sink.isEnabled(level)`.
 * Ist das Level aus, passiert nichts weiter: kein Zeitformat, kein String, kein Callback.
 */
export class CombatLogger implements CombatLog {
  /**
   * @param sink      eigentliche Ausgabe (Winston, Recording, Null, ...), einmal pro Prozess erzeugt
   * @param elapsedMs Kampfzeit; als Funktion, damit kein Zirkelbezug zum CombatContext entsteht
   */
  constructor(
    private readonly sink: CombatLog,
    private readonly elapsedMs: () => number,
  ) {}

  isEnabled(level: LogLevel): boolean {
    return this.sink.isEnabled(level);
  }

  // --- Port CombatLog: Kampfzeit als Präfix
  debug(m: LogMessage): void {
    if (this.sink.isEnabled('debug')) this.sink.debug(this.timed(m));
  }
  info(m: LogMessage): void {
    if (this.sink.isEnabled('info')) this.sink.info(this.timed(m));
  }
  warn(m: LogMessage): void {
    if (this.sink.isEnabled('warn')) this.sink.warn(this.timed(m));
  }
  error(m: LogMessage): void {
    if (this.sink.isEnabled('error')) this.sink.error(this.timed(m));
  }

  // --- Fachliche Kanäle (bisher: combat, round, action, rule)

  /** bisher Kanal 'combat' */
  log(msg: LogMessage): void {
    this.info(msg);
  }

  /** bisher Kanal 'rule' */
  rule(msg: LogMessage, ruleId?: string): void {
    if (!this.sink.isEnabled('debug')) return;
    this.sink.debug(this.timed(`${ruleTag(ruleId)} ${text(msg)}`));
  }

  /** bisher logRound, Kanal 'combat' */
  logRound(round: RoundRef | undefined, msg: LogMessage): void {
    if (!this.sink.isEnabled('info')) return;
    this.sink.info(`${this.prefix(this.elapsedMs(), round)} ${text(msg)}`);
  }

  /** bisher logAction; Standard 'debug' entspricht dem alten Kanal 'action' */
  logAction(ac: ActionRef | undefined, msg: LogMessage, level: 'info' | 'debug' = 'debug'): void {
    if (!this.sink.isEnabled(level)) return;
    this.sink[level](ac ? this.actionLine(ac, msg) : this.timed(msg));
  }

  /** bisher actionRule, Kanal 'rule' */
  actionRule(ac: ActionRef | undefined, msg: LogMessage, ruleId?: string): void {
    if (!this.sink.isEnabled('debug')) return;
    const tagged = `${ruleTag(ruleId)} ${text(msg)}`;
    this.sink.debug(ac ? this.actionLine(ac, tagged) : this.timed(tagged));
  }

  // --- intern: laufen erst, nachdem der Level-Check bestanden ist

  private prefix(ms: number, round?: RoundRef): string {
    const r = round ? ` [R${round.roundNumber}]` : '';
    return `[${formatDuration(ms)}]${r}`;
  }

  private timed(m: LogMessage): string {
    return `[${formatDuration(this.elapsedMs())}] ${text(m)}`;
  }

  private actionLine(ac: ActionRef, msg: LogMessage): string {
    const ms = ac.scheduledTime ?? this.elapsedMs();
    return `${this.prefix(ms, ac.ctxRound)} [${ac.actor.id}] ${ac.actor.action.action.type} - ${text(msg)}`;
  }
}
