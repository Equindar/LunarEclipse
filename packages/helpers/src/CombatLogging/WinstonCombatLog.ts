import type { CombatLog, LogLevel, LogMessage } from '@lunareclipse/features/combat';
import type { Logger } from '@lunareclipse/logging';


type WinstonLike = Pick<Logger, 'silent' | 'isLevelEnabled' | 'debug' | 'info' | 'warn' | 'error'>;

/**
 * Adapter: macht einen winston-Logger aus @lunareclipse/logging zum Port CombatLog.
 *
 * Der Adapter besitzt den Logger nicht. Erzeugen (einmal pro Prozess) und Schließen
 * (closeLogger) übernimmt der Composition Root.
 */
export class WinstonCombatLog implements CombatLog {
  constructor(private readonly logger: WinstonLike) {}

  isEnabled(level: LogLevel): boolean {
    // isLevelEnabled berücksichtigt die Level aller Transports
    return !this.logger.silent && this.logger.isLevelEnabled(level);
  }

  private emit(level: LogLevel, m: LogMessage): void {
    if (!this.isEnabled(level)) return;
    this.logger[level](typeof m === 'function' ? m() : m);
  }

  debug(m: LogMessage): void { this.emit('debug', m); }
  info(m: LogMessage): void { this.emit('info', m); }
  warn(m: LogMessage): void { this.emit('warn', m); }
  error(m: LogMessage): void { this.emit('error', m); }
}
