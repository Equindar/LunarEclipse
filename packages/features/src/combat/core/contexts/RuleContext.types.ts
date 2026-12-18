import { ActionContext } from "./ActionContext.types";
import { CombatContext } from "./CombatContext.types";
import { RoundContext } from "./RoundContext.types";

/** RuleContext
 *
 */
export default interface RuleContext {
  /** CombatContext (readonly Reference)
   *
   * wird benötigt für Regeln auf Umwelt
   */
  combatContext: CombatContext;
  /** RoundContext
   * wird benötigt, um Werte im Context anzupassen
   */
  roundContext?: RoundContext;
  /** ActionContext (optional)
   * wird für Regeln mit Phase preAction/postAction benötigt
   * * Beispiel: CriticalStrike
   */
  actionContext?: ActionContext;
}
