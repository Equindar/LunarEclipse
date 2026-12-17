import type RuleContext from '../contexts/RuleContext.types';
import type { RulePhase } from './RulePhase';



export interface Rule {
  /** Name der Regel */
  name: string;
  /** Phase, in der die Regel angewendet wird */
  phase: RulePhase;
  /** Reihenfolge in der Logik */
  priority?: number; // größer → früher
  /** Flag zum Stoppen der weiteren Regelüberprüfungen */
  stopPropagation?: boolean;

  /** Auslöse-Kriterien der Regel */
  matches(ctx: RuleContext): boolean;
  /** Wirkung der Regel
   * - modifiziert CombatContext (ctx)
   */
  apply(ctx: RuleContext): void;
}
