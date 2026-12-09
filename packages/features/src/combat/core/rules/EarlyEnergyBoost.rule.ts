import { Rule } from "./Rule";

export const EarlyEnergyBoostRule: Rule = {
  name: 'early-energy-boost',
  phase: 'preCombatRound',
  priority: 11,
  matches: (ctx) => {
    if (ctx.roundContext) return ctx.roundContext.roundNumber <= 2;
    return false;
  },
  apply: (ctx) => {
    const log = ctx.combatContext.logger;
    log.debug(
      () => `"${EarlyEnergyBoostRule.name}"-Rule angewendet. Energie-Regeneration erhöht: +2.`,
    );
    ctx.roundContext!.fighters.forEach((character) => {
      log.debug(() => `${character.id} hat 2 Energie erhalten.`);
      character.energy += 2;
    });
  },
};
