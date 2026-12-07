import { CombatLog } from '../application/ports/CombatLog';
import { Rng } from '../application/ports/Rng';
import { ICombatContext } from '../core/interfaces/CombatContext';
import { DamageByFighter } from '../core/interfaces/Damage';
import { IRoundContext } from '../core/interfaces/RoundContext';
import { Rule } from '../core/interfaces/Rule';
import { Fighter } from '../Fighter';

import { RuleRegistry } from '../RuleRegistry';
import { RoundContext } from './RoundContext';

export class CombatContext implements ICombatContext {
  readonly randomSeed?: string | undefined;
  public currentRound: number;
  readonly environment?:
    | { temperature: number; brightness: number; visibility: number; humidity: number }
    | undefined;
  time: { start: Date; elapsed: number; end?: Date };
  ruleRegistry: RuleRegistry;
  fighters: Map<string, Fighter> = new Map();

  damageCaused?: DamageByFighter | undefined;
  damageDealt?: DamageByFighter | undefined;
  damageReceived?: DamageByFighter | undefined;
  damageTaken?: DamageByFighter | undefined;
  log?: string[] | undefined;

constructor(
  public readonly identifier: string,
  startTime: Date,
  registry: RuleRegistry,
  services: { rng: Rng; logger: CombatLog; seed: string },
) {
  this.ruleRegistry = registry;
  this.rng = services.rng;
  this.logger = services.logger;
  this.randomSeed = services.seed;
    this.currentRound = 0;
    this.time = {
      start: startTime,
      elapsed: 0,
    };
  }
    rng: Rng;
    logger: CombatLog;
  createRound(): IRoundContext {
    return new RoundContext(this.currentRound, this, this.ruleRegistry);
  }
  registerRule(rule: Rule): void {
    throw new Error('Method not implemented.');
  }
}
