import { RulePhase } from "../rules/RulePhase";
import { DomainError } from "./DomainError";

export class RuleExecutionError extends DomainError {
  constructor(
    public readonly ruleName: string,
    public readonly phase: RulePhase,
    cause: unknown,
  ) {
    super(`Rule '${ruleName}' ist in Phase '${phase}' fehlgeschlagen`, { cause });
  }
}
