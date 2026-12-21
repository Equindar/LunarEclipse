---
name: writing-tsdocs
description: Writes and updates AI-optimized TSDoc comments for TypeScript functions, classes, interfaces, and types. Invoke automatically whenever creating new public APIs, complex utilities, or modifying existing documented TypeScript code.
---

# AI-Optimized TSDoc Guidelines

Write TSDoc comments specifically to maximize context for AI agents and developers, focusing on intent, constraints, and edge cases rather than obvious types.

## Core Rules
- **No Redundancy:** NEVER restate what is already obvious from the function name or TypeScript types (e.g., avoid `/** Gets the user ID */` on `getUserId(): string`). Omit TSDoc completely for trivial getters, setters, or self-explanatory internal helpers.
- **Document the "Why" & Hidden Rules:** Focus on business logic, side effects (e.g., database writes, network calls, cache invalidation), and invariants (e.g., "Requires a normalized UTC date string").
- **Explicit Error & Edge-Case Handling:** Always document what happens on invalid inputs, empty states, or failures using `@throws` or concise bullet points.
- **Include `@example` for Non-Trivial APIs:** Add a brief, copy-pasteable `@example` block for public functions, complex utilities, or functions with non-obvious parameter combinations.
- **Flag Legacy Code:** Always use `@deprecated` with a clear pointer to the replacement function when refactoring or replacing old APIs.
- **Sync with Code:** When modifying a function's behavior, always update its TSDoc block in the same step.
- **Keep it Scannable:** Use concise sentences and bullet points. Avoid prose paragraphs.

## Style Reference

```ts
/**
 * Calculates the prorated refund amount based on remaining billing days.
 * Triggers an async audit log entry on calculation.
 *
 * @param subscription - Must be an active or recently canceled subscription.
 * @returns Refund amount in cents (always >= 0).
 * @throws {InvalidStateError} If the subscription is still in its free trial.
 *
 * @example
 * const refund = calculateProratedRefund(userSub);
 */
```

## References
- **Zod Schemas & Error Classes:** Read `references/patterns.md` before documenting `z.object` definitions, validation schemas, or custom `Error` subclasses.

