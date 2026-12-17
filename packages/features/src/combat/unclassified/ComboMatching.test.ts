import { describe, expect, it } from "vitest";
import { segmentPattern, type ComboDefinition } from "../index";

const label = (codes: string[], combos: ComboDefinition[]) =>
  segmentPattern(codes, combos).map((s) => (s.type === "group" ? `group:${s.combo.id}` : codes[s.index]));

describe("segmentPattern", () => {
  const nAA: ComboDefinition = { id: "naa", steps: ["N", "A", "A"] };
  const aNA: ComboDefinition = { id: "ana", steps: ["A", "N", "A"] };

  it("bildet keine überlappenden Gruppen", () => {
    expect(label(["V", "N", "A", "A", "N", "A"], [nAA, aNA])).toEqual(["V", "group:naa", "N", "A"]);
  });

  it("vergleicht exakt: A:t3 ist nicht A", () => {
    expect(label(["N", "A:t3", "A"], [nAA])).toEqual(["N", "A:t3", "A"]);
  });

  it("sucht von links: der frühere Treffer gewinnt", () => {
    const aN: ComboDefinition = { id: "an", steps: ["A", "N"] };
    expect(label(["A", "N", "A", "A"], [aN, nAA])).toEqual(["group:an", "A", "A"]);
  });
});
