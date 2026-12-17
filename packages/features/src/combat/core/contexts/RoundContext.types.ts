import { FighterId } from "../entities/Fighter";
import { RoundFighterState } from "../entities/RoundFighterState.types";
import { TempoGroup } from "../value-objects/TempoGroup";
import { ActionContext } from "./ActionContext.types";

export interface RoundContext {
  readonly roundNumber: number;
  fighters: Map<FighterId, RoundFighterState>;
  log: string[];

  plannedDamage: Map<FighterId, number>;
  plannedBlock: Map<FighterId, number>;
  plannedEnergyGain: Map<FighterId, number>;
  extraDamageById: Map<FighterId, number>;
  energyGainAddById: Map<FighterId, number>;
  damageMultipliersById: Map<FighterId, number>;

  build(): void;
  createActionContext(actorId: FighterId, patternIndex?: number): ActionContext;
  calculateTempoGroups(): TempoGroup[];
  commit(): void;

  addPlannedDamage(targetId: FighterId, amount: number): void;
  addPlannedBlock(fighterId: FighterId, amount: number): void;
  addPlannedEnergyGain(fighterId: FighterId, amount: number) : void;
}
