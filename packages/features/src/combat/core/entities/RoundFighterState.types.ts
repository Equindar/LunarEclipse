import { ActionType } from '../types/ActionType';
import { ActionPattern } from '../value-objects/ActionPattern';
import { FighterId } from './Fighter';

export interface RoundFighterState {
  id: FighterId;
  health: number;
  energy: number;
  nextAttackBonus?: number;
  nextDefenseBonus?: number;
  actions: ActionPattern;
  actionIndex: number;

  applyBuff(action: ActionType): void;
  resetAttackBuff(): void;
  resetDefenseBuff(): void;
  takeDamage(amount: number): void;
  gainEnergy(amount: number): void;
  gainHealth(amount: number): void;
}
