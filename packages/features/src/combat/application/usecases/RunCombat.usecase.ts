import { CombatContextImpl } from "../../core/contexts/CombatContext";
import { CombatEngine } from "../../core/engine/CombatEngine";
import { CombatLogger } from "../../core/engine/CombatLogger";
import { Fighter } from "../../core/entities/Fighter";
import type { CombatLog } from "../../core/ports/CombatLog";
import type { Rng } from "../../core/ports/Rng";
import { RuleRegistry } from "../../core/rules/RuleRegistry";
import type { ActionType } from "../../core/types/ActionType";
import { createAction } from "../mappers/createAction";

export interface FighterInput {
  name: string;
  health: number;
  energy: number;
  actions: {
    name: string;
    probability: number; // -1 = Wildcard
    pattern: { type: ActionType; investedTempo: number; investedImpact: number }[];
  }[];
}

export interface RunCombatInput {
  seed: string;
  fighters: FighterInput[];
  maxRounds: number;
}

export interface RunCombatDeps {
  sink: CombatLog;
  createRng: (seed: string) => Rng;
}

export interface RunCombatResult {
  seed: string;
  rounds: number;
  finished: boolean;
  winner: string | null;
  fighters: { name: string; health: number; energy: number }[];
}

export function runCombat(input: RunCombatInput, deps: RunCombatDeps): RunCombatResult {
  let ctx: CombatContextImpl;
  const combatLogger = new CombatLogger(deps.sink, () => ctx.time.elapsed);

  ctx = new CombatContextImpl('combat', new Date(), new RuleRegistry(combatLogger), {
    rng: deps.createRng(input.seed),
    logger: combatLogger,
    seed: input.seed,
  });

  for (const f of input.fighters) {
    ctx.fighters.set(
      f.name,
      new Fighter(
        f.name,
        { maximal: f.health, actual: f.health },
        { maximal: f.energy, actual: f.energy },
        { nextAttack: 0, nextDefense: 0 },
        f.actions.map((a) => ({
          name: a.name,
          probability: a.probability,
          pattern: a.pattern.map((p) => ({
            action: createAction(p.type as ActionType),
            investedTempo: p.investedTempo,
            investedImpact: p.investedImpact,
          })),
        })),
      ),
    );
  }

  const engine = new CombatEngine(ctx, combatLogger);
  engine.initCombat();

  let rounds = 0;
  // maxRounds ist Pflicht: isCombatOver() ist nur bei genau einem Überlebenden true,
  // bei 0 Überlebenden (beide KO in derselben Runde) oder Patt läuft die Schleife sonst endlos.
  while (rounds < input.maxRounds && !engine.isCombatOver()) {
    engine.resolveCombatRound();
    rounds++;
  }

  const alive = [...ctx.fighters.values()].filter((f) => f.health.actual > 0);

  return {
    seed: input.seed,
    rounds,
    finished: alive.length <= 1,
    winner: alive.length === 1 ? alive[0].name : null,
    fighters: [...ctx.fighters.values()].map((f) => ({
      name: f.name,
      health: f.health.actual,
      energy: f.energy.actual,
    })),
  };
}
