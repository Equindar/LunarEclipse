import RuleContext from "../contexts/RuleContext.types";
import { RuleExecutionError } from "../errors/RuleExecutionError";
import { Rule } from "./Rule";
import { RulePhase } from "./RulePhase";

export class RuleRegistry {
  private rulesByPhase: Map<RulePhase, Rule[]> = new Map();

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
  for (const r of this.rulesByPhase.get(phase) ?? []) {
    try {
      if (!r.matches(ctx)) continue;
      r.apply(ctx);
    } catch (error) {
      throw new RuleExecutionError(r.name, phase, error);
    }
    if (r.stopPropagation) break;
  }
}
}
