# Domain-Specific TSDoc Patterns

Use these guidelines when documenting Zod schemas or custom Error classes. Focus on hidden transformations, validation rules, and error recovery strategies.

## 1. Zod Schemas

### Rules
- **Summarize `.refine()` & `.transform()` at the Top:** Complex chains often hide side effects or cross-field validations at the bottom. Document data mutations (e.g., string-to-number parsing, trimming) and cross-field rules in the top-level TSDoc block.
- **Clarify Semantic Formats:** Explain expected formats or domain constraints on fields where `z.string()` or `z.number()` is ambiguous (e.g., ISO timestamps, currency codes, prefixed IDs). Omit comments on obvious fields.

### Example
```ts
/**
 * Validates incoming webhook payloads from the payment provider.
 * Transforms `amountInCents` from a numeric string into a validated integer.
 *
 * @throws {ZodError} If `signature` is missing or `timestamp` is older than 5 minutes.
 */
export const PaymentWebhookSchema = z.object({
  /** Stripe event ID (e.g., "evt_12345") */
  eventId: z.string().startsWith("evt_"),
  /** Raw string from payload, automatically parsed to integer cents */
  amountInCents: z.string().transform((val) => parseInt(val, 10)),
  timestamp: z.number(),
}).refine((data) => Date.now() - data.timestamp < 300_000, {
  message: "Webhook payload expired",
});
```

---

## 2. Custom Error Classes

### Rules
- **Specify Trigger Conditions & Status Mapping:** Clearly state *when* the error should be thrown and how the global error handler maps it (e.g., HTTP status codes or CLI exit codes) so callers reuse the right error class.
- **Document Recovery Strategy:** Explicitly state whether the caller can safely retry the operation, should fall back, or must abort immediately.

### Example
```ts
/**
 * Thrown when an optimistic locking conflict occurs during database updates.
 * Maps to HTTP 409 Conflict in the API layer.
 *
 * **Recovery:** Safe to retry after re-fetching the latest entity state.
 *
 * @example
 * throw new VersionConflictError("Order", orderId, expectedVersion);
 */
export class VersionConflictError extends Error {
  constructor(
    public readonly entity: string,
    public readonly id: string,
    public readonly expectedVersion: number
  ) {
    super(`${entity} (${id}) was modified concurrently. Expected version ${expectedVersion}.`);
    this.name = "VersionConflictError";
  }
}
```
