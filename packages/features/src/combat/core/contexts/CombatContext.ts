import { Fighter } from "../entities/Fighter";
import type { CombatLog } from "../ports/CombatLog";
import type { Rng } from "../ports/Rng";
import type { Rule } from "../rules/Rule";
import { RuleRegistry } from "../rules/RuleRegistry";
import type { DamageByFighter } from "../value-objects/Damage";
import type { CombatContext } from "./CombatContext.types";
import { RoundContextImpl } from "./RoundContext";
import type { RoundContext } from "./RoundContext.types";



export class CombatContextImpl implements CombatContext {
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
  createRound(): RoundContext {
    return new RoundContextImpl(this.currentRound, this, this.ruleRegistry);
  }
  registerRule(rule: Rule): void {
    throw new Error('Method not implemented.');
  }
}
