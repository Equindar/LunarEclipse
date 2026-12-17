/** Browser-Fassung von findComboMatches als JS-Ausdruck für Datastar-Expressions. Parität: ComboMatching.browser.test.ts */
export const comboMatcherSource: string = [
  "(codes, combos) => {",
  "const sorted = combos.filter((c) => c.steps.length > 0).sort((a, b) => b.steps.length - a.steps.length || Number(!!a.locked) - Number(!!b.locked) || (b.priority || 0) - (a.priority || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));",
  "const out = [];",
  "let i = 0;",
  "while (i < codes.length) {",
  "const hit = sorted.find((c) => c.steps.every((s, k) => i + k < codes.length && codes[i + k] === s));",
  "if (hit) { out.push({ id: hit.id, start: i, end: i + hit.steps.length }); i += hit.steps.length; } else { i += 1; }",
  "}",
  "return out;",
  "}",
].join(" ");
