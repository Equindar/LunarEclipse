import { describe, expect, it } from "vitest";
import { SeededRng } from "./SeededRng";

describe('SeededRng', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    const a = new SeededRng('abc');
    const b = new SeededRng('abc');
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it('liefert Werte in [0, 1)', () => {
    const rng = new SeededRng('x');
    for (let i = 0; i < 10_000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('fork ist unabhängig von der Verbrauchsreihenfolge', () => {
    const a = new SeededRng('abc');
    const b = new SeededRng('abc');
    a.next(); a.next();                       // a verbraucht, b nicht
    expect(a.fork('patterns').next()).toBe(b.fork('patterns').next());
  });
});
