import RuleContext from "../contexts/RuleContext.types";
import { RuleExecutionError } from "../errors/RuleExecutionError";
import { CombatLog } from "../ports/CombatLog";
import { Rule } from "./Rule";
import { RulePhase } from "./RulePhase";


const NO_RULES: readonly Rule[] = [];

export class RuleRegistry {
  private rulesByPhase: Map<RulePhase, Rule[]> = new Map();

  constructor(private readonly logger: CombatLog) {}

  register(rule: Rule) {
    const arr = this.rulesByPhase.get(rule.phase) ?? [];
    arr.push(rule);
    arr.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    this.rulesByPhase.set(rule.phase, arr);
  }

  unregister(ruleId: string) {
    for (const [phase, arr] of this.rulesByPhase.entries()) {
      this.rulesByPhase.set(
        phase,
        arr.filter((r) => r.name !== ruleId),
      );
    }
  }

  applyPhase(phase: RulePhase, ctx: RuleContext) {
    // wird pro Aktion mehrfach aufgerufen: kein neues Array, wenn die Phase keine Regeln hat
    const rules = this.rulesByPhase.get(phase) ?? NO_RULES;
    for (const r of rules) {
      try {
        if (!r.matches(ctx)) continue;
        r.apply(ctx);
      } catch (error) {
        // Fail fast: ein Regelfehler kann den Zustand halb mutiert haben. Geloggt wird an der Application-Grenze.
        throw new RuleExecutionError(r.name, phase, error);
      }
      this.logger.debug(() => `Rule:${r.name} angewendet in ${phase}`);
      if (r.stopPropagation) break;
    }
  }
}
