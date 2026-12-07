// ports/Rng.ts
export interface Rng {
  /** Gleichverteilt in [0, 1) */
  next(): number;
  /** Unabhängiger Teilstrom, z. B. 'patterns', 'crits' */
  fork(namespace: string): Rng;
}
