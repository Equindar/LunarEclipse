// ports/CombatLog.ts
export type LogMessage = string | (() => string);

export interface CombatLog {
  debug(message: LogMessage): void;
  info(message: LogMessage): void;
  warn(message: LogMessage): void;
  error(message: LogMessage): void;
}
