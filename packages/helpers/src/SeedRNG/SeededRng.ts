// infrastructure/SeededRng.ts
import { Rng } from "../../../features/src/combat";

/** String -> 32-Bit-Startwert (xmur3) */
function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/** Schneller, gut verteilter 32-Bit-Generator (mulberry32) */
function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeed(): string {
  return crypto.randomUUID();
}

export class SeededRng implements Rng {
  private readonly gen: () => number;

  constructor(public readonly seed: string) {
    this.gen = mulberry32(xmur3(seed)());
  }

  next(): number {
    return this.gen();
  }

  /** Abgeleitet vom Seed, nicht vom aktuellen Zustand: unabhängig von der Verbrauchsreihenfolge */
  fork(namespace: string): Rng {
    return new SeededRng(`${this.seed}:${namespace}`);
  }
}
