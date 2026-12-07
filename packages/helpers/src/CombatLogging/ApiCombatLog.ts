// infrastructure/ApiCombatLog.ts

import { CombatLog, LogMessage } from "../../../features/src/combat";


type Level = 'debug' | 'info' | 'warn' | 'error';

export class ApiCombatLog implements CombatLog {
  constructor(private readonly logger: typeof apiLogger = apiLogger) {}

  private emit(level: Level, message: LogMessage): void {
    // Annahme: apiLogger ist winston-kompatibel (isLevelEnabled)
    if (!this.logger.isLevelEnabled(level)) return;
    this.logger[level](typeof message === 'function' ? message() : message);
  }

  debug(m: LogMessage) { this.emit('debug', m); }
  info(m: LogMessage)  { this.emit('info', m); }
  warn(m: LogMessage)  { this.emit('warn', m); }
  error(m: LogMessage) { this.emit('error', m); }
}
