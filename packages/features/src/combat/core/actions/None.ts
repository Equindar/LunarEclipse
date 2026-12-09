import type { ActionContext } from '../contexts/ActionContext.types';
import { ActionType } from '../types/ActionType';
import { BaseAction } from './Base';

/** Fallback, wenn die Energie nicht reicht: bewusst wirkungslos (kein Fehler, kein Stacktrace). */
export class NoneAction extends BaseAction {
  /** Basiswerte */
  energyCost = 0;
  energyGain = 1;

  constructor() {
    super(ActionType.NONE);
  }

  resolveAsEngage(ctx: ActionContext): void {
    ctx.ctxRound.addPlannedEnergyGain(ctx.actor.id, this.energyGain);
    ctx.ctxCombat.logger.debug(() => `${ctx.actor.id}: keine Wirkung (NoneAction)`);
  }
  resolveAsReaction(ctx: ActionContext): void {
    ctx.ctxRound.addPlannedEnergyGain(ctx.actor.id, this.energyGain);
    this.resolveAsEngage(ctx);
  }
  resolveAsMoment(ctx: ActionContext): void {
    ctx.ctxRound.addPlannedEnergyGain(ctx.actor.id, this.energyGain);
    this.resolveAsEngage(ctx);
  }
}
