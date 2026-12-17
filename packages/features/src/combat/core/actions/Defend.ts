import { ActionContext } from '../contexts/ActionContext.types';
import { ActionType } from '../types/ActionType';
import { BaseAction } from './Base';

export class DefendAction extends BaseAction {
  constructor() {
    super(ActionType.DEFEND);
  }

  resolveAsEngage(ctx: ActionContext): void {
    const actor = ctx.actor.id;
    const state = ctx.ctxRound.fighters.get(actor)!;

    const nextDefenseBonus = state.nextDefenseBonus ?? 0;
    const block =
      this.baseBlock + ctx.actor.action.investedImpact + nextDefenseBonus;
    ctx.ctxRound.addPlannedBlock(actor, block);
    ctx.ctxCombat.logger.debug(
      () =>
        `${actor} blockt: erhält ${this.baseBlock} + ${ctx.actor.action.investedImpact} + ${nextDefenseBonus} Schild.`,
    );
    state.resetDefenseBuff();
  }

  resolveAsReaction(ctx: ActionContext): void {
    const actor = ctx.actor.id;
    const state = ctx.ctxRound.fighters.get(actor)!;

    const nextDefenseBonus = state.nextDefenseBonus ?? 0;
    const block = 1 + ctx.actor.action.investedImpact + nextDefenseBonus;
    ctx.ctxRound.addPlannedBlock(actor, block);
    ctx.ctxCombat.logger.debug(
      () =>
        `${actor} blockt (verspätet): erhält ${1} + ${ctx.actor.action.investedImpact} + ${nextDefenseBonus} Schild.`,
    );
    state.resetDefenseBuff();
  }

  resolveAsMoment(ctx: ActionContext): void {
    this.resolveAsEngage(ctx);
  }

  // // --- DefendAction reagiert auf Attack von other.ActionType.ATTACK
  // // Attack vs Attack: Ziel erleidet Schaden (+ Impact)
  // // --- Attack trifft auf Defend
  // // Defender erleidet anteilig Schaden (+ Impact)
  // resolveAttack(params: resolveProps): void {
  //   const { self, target, other, tempoSelf, tempoOther, impactSelf, impactOther } = params;
  //   const damage = other.baseDamage + impactOther;
  //   const block = this.baseBlock + impactSelf + self.nextDefenseBonus;
  //   if (tempoSelf >= tempoOther) {
  //     const netDamage = Math.max(0, damage - block);
  //     self.takeDamage(netDamage);
  //     logger.debug(`${self.name} verteidigt sich (Block: ${this.baseBlock} + ${impactSelf} + ${self.nextDefenseBonus}): erleidet ${netDamage} Schaden.`);
  //   }
  //   else {
  //     const netDamage = Math.max(0, damage - 1 + impactSelf + self.nextDefenseBonus);
  //     self.takeDamage(netDamage);
  //     logger.debug(`${self.name} verteidigt sich (Block: ${1} + ${impactSelf} + ${self.nextDefenseBonus}): erleidet ${netDamage} Schaden. (zu spät)`);
  //   }
  //   self.resetDefenseBuff();
  // }

  // resolveDefend(params: resolveProps): void {
  //   const { self: self, impactSelf: impactSelf } = params;
  //   logger.debug(`${self.name} verteidigt sich (Block: ${this.baseBlock} + ${impactSelf} + ${self.nextDefenseBonus})`);
  // }
}
