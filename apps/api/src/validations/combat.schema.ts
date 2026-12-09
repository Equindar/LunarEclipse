import { ActionType } from "@lunareclipse/features/combat";
import { z } from "zod";

const actionStep = z.object({
  type: z.nativeEnum(ActionType),
  investedTempo: z.number().int().min(0).default(0),
  investedImpact: z.number().int().min(0).default(0),
});

export const fighterSchema = z.object({
  name: z.string().min(1),
  health: z.number().int().positive().default(100),
  energy: z.number().int().nonnegative().default(50),
  actions: z
    .array(
      z.object({
        name: z.string().min(1),
        probability: z.number().min(-1),
        pattern: z.array(actionStep).min(1),
      }),
    )
    .min(1),
});

export const startCombatSchema = z.object({
  seed: z.string().min(1).optional(),
  maxRounds: z.number().int().min(1).max(1000).default(100),
  fighters: z
    .array(fighterSchema)
    .min(2)
    .refine((fs) => new Set(fs.map((f) => f.name)).size === fs.length, {
      message: 'Kämpfernamen müssen eindeutig sein',
    }),
});
