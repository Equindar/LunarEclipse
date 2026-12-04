import { describe, expect, it } from "vitest";
import { comboMatcherSource, findComboMatches, type ComboDefinition } from "../index";

type Matcher = (codes: string[], combos: ComboDefinition[]) => { id: string; start: number; end: number }[];
const browserMatcher = new Function(`return (${comboMatcherSource});`)() as Matcher;

const nAA: ComboDefinition = { id: "naa", steps: ["N", "A", "A"] };
const aNA: ComboDefinition = { id: "ana", steps: ["A", "N", "A"] };
const aN: ComboDefinition = { id: "an", steps: ["A", "N"] };
const locked: ComboDefinition = { id: "lock", steps: ["N", "A", "A"], locked: true };

const cases: { name: string; codes: string[]; combos: ComboDefinition[] }[] = [
  { name: "Überlappung", codes: ["V", "N", "A", "A", "N", "A"], combos: [nAA, aNA] },
  { name: "exakt", codes: ["N", "A:t3", "A"], combos: [nAA] },
  { name: "von links", codes: ["A", "N", "A", "A"], combos: [aN, nAA] },
  { name: "erlernt vor gesperrt", codes: ["N", "A", "A"], combos: [locked, nAA] },
  { name: "leer", codes: [], combos: [nAA] },
];

describe("Browser-Matcher", () => {
  it.each(cases)("entspricht findComboMatches: $name", ({ codes, combos }) => {
    const expected = findComboMatches(codes, combos).map((m) => ({ id: m.combo.id, start: m.start, end: m.end }));
    expect(browserMatcher(codes, combos)).toEqual(expected);
  });

  it("enthält nichts, was Datastar oder die Ein-Zeilen-Expression stört", () => {
    expect(comboMatcherSource).not.toMatch(/\/\/|\$/);
  });
});
