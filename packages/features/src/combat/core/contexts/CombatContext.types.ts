import { Fighter, FighterId } from '../entities/Fighter';
import { CombatLog } from '../ports/CombatLog';
import { Rng } from '../ports/Rng';
import { Rule } from '../rules/Rule';
import { RuleRegistry } from '../rules/RuleRegistry';
import { DamageByFighter } from '../value-objects/Damage';
import { RoundContext } from './RoundContext.types';

type EnvironmentData = {
  temperature: number;
  brightness: number;
  visibility: number;
  humidity: number;
};

export interface CombatContext {
  readonly identifier: string;
  readonly fighters: Map<FighterId, Fighter>;
  readonly environment?: EnvironmentData;
  readonly rng: Rng;
  readonly logger: CombatLog;
  ruleRegistry: RuleRegistry;
  randomSeed?: string;
  currentRound: number;
  time: {
    start: Date;
    elapsed: number;
    end?: Date;
  };

  createRound(): RoundContext;
  registerRule(rule: Rule): void;
  // snapshot(): CombatSnapshot
  // restoreSnapshot():

  // Ergebnisfelder, die Regeln füllen:
  damageCaused?: DamageByFighter;
  damageDealt?: DamageByFighter;
  damageReceived?: DamageByFighter;
  damageTaken?: DamageByFighter;

  log?: string[];
}
