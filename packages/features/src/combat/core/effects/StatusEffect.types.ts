import { FighterId } from "../entities/Fighter";

// core/status-effects/StatusEffect.types.ts
export interface StatusEffectDefinition {
  readonly id: string;                 // 'blood-rage'
  readonly durationMs: number;         // seconds(30)
  readonly tickEveryMs?: number;       // z. B. Blutung: seconds(1)
  readonly stacking: 'refresh' | 'stack' | 'ignore';
  readonly maxStacks?: number;
  // Modifier und Tick-Effekte: Schritt 3
}

export interface StatusEffect {
  readonly definitionId: string;
  readonly source: FighterId;
  readonly appliedAt: number;        // = scheduledAt der auslösenden Aktion
  readonly expiresAt: number;        // exklusiv
  readonly appliedInRound: number;   // Nachvollziehbarkeit
}
export interface PendingEffect {
  readonly definitionId: string;
  readonly source: FighterId;
  readonly at: number;
  readonly round: number;
}
export interface EffectTick { definitionId: string; source: FighterId; at: number }
