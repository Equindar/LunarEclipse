import { formatDuration } from "../../utils/time";
import { CombatLog, LogMessage } from "../ports/CombatLog";

/** Nur die Felder, die der Logger wirklich liest: IRoundContext/IActionContext passen strukturell. */
type RoundRef = { readonly roundNumber: number };
type ActionRef = {
  readonly actor: { readonly id: string; readonly action: { readonly action: { readonly type: string } } };
  readonly scheduledTime?: number;
  readonly ctxRound: RoundRef;
};

const text = (m: LogMessage): string => (typeof m === 'function' ? m() : m);

export class CombatLogger implements CombatLog {
  /**
   * @param sink      eigentliche Ausgabe (Winston, Recording, ...)
   * @param elapsedMs Kampfzeit; als Funktion, damit kein Zirkelbezug zum CombatContext entsteht
   */
  constructor(
    private readonly sink: CombatLog,
    private readonly elapsedMs: () => number,
  ) {}

  // --- Port CombatLog: jede Meldung bekommt die Kampfzeit als Präfix
  debug(m: LogMessage): void { this.sink.debug(this.timed(m)); }
  info(m: LogMessage): void  { this.sink.info(this.timed(m)); }
  warn(m: LogMessage): void  { this.sink.warn(this.timed(m)); }
  error(m: LogMessage): void { this.sink.error(this.timed(m)); }

  // --- Fachliche Kanäle (bisher: combat, round, action, rule)

  /** bisher Kanal 'combat' */
  log(msg: LogMessage): void {
    this.info(msg);
  }

  /** bisher Kanal 'rule' */
  rule(msg: LogMessage, ruleId?: string): void {
    const tag = ruleId ? `[rule:${ruleId}]` : '[rule]';
    this.debug(() => `${tag} ${text(msg)}`);
  }

  /** bisher logRound, Kanal 'combat' */
  logRound(round: RoundRef | undefined, msg: LogMessage): void {
    const prefix = this.prefix(this.elapsedMs(), round);
    this.sink.info(() => `${prefix} ${text(msg)}`);
  }

  /** bisher logAction; Standard 'debug' entspricht dem alten Kanal 'action' */
  logAction(ac: ActionRef | undefined, msg: LogMessage, level: 'info' | 'debug' = 'debug'): void {
    if (!ac) return this.log(msg);
    const line = this.actionLine(ac, msg);
    this.sink[level](line);
  }

  /** bisher actionRule, Kanal 'rule' */
  actionRule(ac: ActionRef | undefined, msg: LogMessage, ruleId?: string): void {
    const tag = ruleId ? `[rule:${ruleId}]` : '[rule]';
    if (!ac) return this.debug(() => `${tag} ${text(msg)}`);
    this.sink.debug(this.actionLine(ac, () => `${tag} ${text(msg)}`));
  }

  // --- intern

  private prefix(ms: number, round?: RoundRef): string {
    const r = round ? ` [R${round.roundNumber}]` : '';
    return `[${formatDuration(ms)}]${r}`;
  }

  private timed(m: LogMessage): LogMessage {
    const ms = this.elapsedMs();
    return () => `[${formatDuration(ms)}] ${text(m)}`;
  }

  private actionLine(ac: ActionRef, msg: LogMessage): LogMessage {
    const ms = ac.scheduledTime ?? this.elapsedMs();
    const prefix = this.prefix(ms, ac.ctxRound);
    const { id, action } = ac.actor;
    return () => `${prefix} [${id}] ${action.action.type} - ${text(msg)}`;
  }
}
