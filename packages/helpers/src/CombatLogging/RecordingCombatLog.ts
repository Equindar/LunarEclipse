// infrastructure/RecordingCombatLog.ts  (für Tests)
import { CombatLog, LogMessage } from "../../../features/src/combat";

export class RecordingCombatLog implements CombatLog {
  readonly entries: { level: string; message: string }[] = [];

  private add(level: string, m: LogMessage) {
    this.entries.push({ level, message: typeof m === 'function' ? m() : m });
  }
  debug(m: LogMessage) { this.add('debug', m); }
  info(m: LogMessage)  { this.add('info', m); }
  warn(m: LogMessage)  { this.add('warn', m); }
  error(m: LogMessage) { this.add('error', m); }
}
