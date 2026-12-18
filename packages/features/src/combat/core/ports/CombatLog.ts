export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Fertiger Text oder Lazy-Callback. Der Callback läuft nur, wenn das Level aktiv ist. */
export type LogMessage = string | (() => string);

export interface CombatLog {
  /**
   * Billige Abfrage, ob eine Meldung dieses Levels irgendwo ankäme.
   * Wer vor dem Loggen Strings oder Schleifen aufbaut, fragt zuerst hier.
   */
  isEnabled(level: LogLevel): boolean;

  debug(message: LogMessage): void;
  info(message: LogMessage): void;
  warn(message: LogMessage): void;
  error(message: LogMessage): void;
}
