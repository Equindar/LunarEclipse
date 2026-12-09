import { ActionType } from '../types/ActionType';
import { Rule } from './Rule';

export const CriticalStrikeRule: Rule = {
  name: 'critical-strike',
  phase: 'postAction',
  priority: 10,
  matches: (ctx) => {
    if (!ctx.actionContext) return false;
    return (
      ctx.actionContext.actor.action.investedTempo >= 5 &&
      ctx.actionContext.actor.action.action.type === ActionType.ATTACK
    );
  },
  apply: (ctx) => {
    ctx.combatContext.logger.debug(
      () =>
        `"${CriticalStrikeRule.name}"-Rule angewendet. Angreifer erzielt Kritischen Treffer.`,
    );
  },
};
