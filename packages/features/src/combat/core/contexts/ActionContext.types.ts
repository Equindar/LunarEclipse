import { FighterId } from "../entities/Fighter";
import { RoundFighterState } from "../entities/RoundFighterState.types";
import { RuleRegistry } from "../rules/RuleRegistry";
import { ActionPhase } from "../types/ActionPhase";
import { FighterAction } from "../value-objects/FighterAction";
import { CombatContext } from "./CombatContext.types";
import { RoundContext } from "./RoundContext.types";

export interface ActionContext {
  readonly ctxCombat: CombatContext;
  // Actor
  actor: {
    id: FighterId;
    state: RoundFighterState;
    action: FighterAction;
  };

  // Target(s)
  // ausgehend
  selectedTargets?: [
    {
      id: FighterId;
      state: RoundFighterState;
      action: FighterAction;
      primary?: boolean;
    },
  ];
  // eingehend
  targettedBy?: [
    {
      id: FighterId;
      state: RoundFighterState;
      action: FighterAction;
      primary?: boolean;
    },
  ];

  scheduledTime?: number;

  // fighter: Map<FighterId, FighterAction>
  phase?: ActionPhase;
  ctxRound: RoundContext;

  log?: string[];
  cancelled: boolean;

  execute(perspective: ActionPhase, registry?: RuleRegistry): void;
  commit(): void;
}
