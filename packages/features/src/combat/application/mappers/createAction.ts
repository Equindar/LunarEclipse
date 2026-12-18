import { AttackAction } from '../../core/actions/Attack.js';
import { BaseAction } from '../../core/actions/Base.js';
import { DefendAction } from '../../core/actions/Defend.js';
import { NoneAction } from '../../core/actions/None.js';
import { UtilityAction } from '../../core/actions/Utility.js';
import { UtilityAttackAction } from '../../core/actions/UtilityAttack.js';
import { UtilityDefendAction } from '../../core/actions/UtilityDefend.js';
import { ActionType } from '../../core/types/ActionType.js';

const factories: Record<ActionType, () => BaseAction> = {
  [ActionType.NONE]: () => new NoneAction(),
  [ActionType.ATTACK]: () => new AttackAction(),
  [ActionType.DEFEND]: () => new DefendAction(),
  [ActionType.UTILITY]: () => new UtilityAction(),
  [ActionType.UTILITY_ATTACK]: () => new UtilityAttackAction(),
  [ActionType.UTILITY_DEFEND]: () => new UtilityDefendAction(),
};

export function createAction(type: ActionType): BaseAction {
  return factories[type]();
}
