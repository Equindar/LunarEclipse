import { z } from "zod";

export const sendMessageSchema = z.object({
  user: z
    .string()
    .trim()
    .max(32)
    .optional()
    .transform((v) => v || "Gast"),
  message: z.string().trim().min(1).max(500),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
