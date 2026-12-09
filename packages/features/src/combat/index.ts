// --- Exports
// Application: Ports

// Application: Errors
export * from "./application/errors/ApplicationError";

// Application: Mappers
export * from "./application/mappers/createAction";

// Application: UseCases
export * from "./application/usecases/RunCombat.usecase";
export * from "./core/ports/CombatLog";
export * from "./core/ports/Rng";

// Domain/Core: Errors
export * from "./core/errors/DomainError";

// Domain/Core: Engines
export * from "./core/engine/CombatEngine";
export * from "./core/engine/CombatLogger";

// Domain/Core: Entities
export * from "./core/entities/Fighter";
export * from "./core/entities/RoundFighterState";
export type * from "./core/entities/RoundFighterState.types";

// Domain/Core: Contexts
export * from "./core/contexts/CombatContext";
export * from "./core/contexts/CombatContext.types";
export * from "./core/contexts/RoundContext";
export type * from "./core/contexts/RoundContext.types";

// Domain/Core: Rules
export * from "./core/rules/Rule";
export * from "./core/rules/RuleRegistry";

// Domain/Core: Types
export * from "./core/types/ActionType";

// Unclassified
export * from "./unclassified/ComboMatching";
export * from "./unclassified/ComboMatching.browser";
export type * from "./unclassified/ComboMatching.types";
