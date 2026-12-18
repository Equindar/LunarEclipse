import type { CombatLog } from '@lunareclipse/features/combat';

/** Verwirft alles. `isEnabled` ist immer false, dadurch entsteht auf dem Logging-Pfad keine Arbeit. */
export class NullCombatLog implements CombatLog {
  isEnabled(): boolean {
    return false;
  }
  debug(): void {}
  info(): void {}
  warn(): void {}
  error(): void {}
}
