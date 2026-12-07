import { type ComboDefinition, comboMatcherSource } from "@lunareclipse/features/combat";
import { type CombatActionData, calcCombatActionEnergy, formatCombatActionEnergy } from "../../ui/combataction";
import type { ComboboxSignals } from "../../ui/combobox";
import { createSignals } from "../../utils/SignalManager";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";

/**
 * Datastar-Expressions des Planers.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Der Planer hält keinen eigenen Signal-State. Die Waffe liegt im Signal der Combobox, alles andere
 * (Muster, Wahrscheinlichkeiten, Energie, Summe) ist die DOM-Struktur. Die Logik läuft einmalig in einer
 * `data-init`-Expression und legt `el.__combatPlannerApi` an. Ein MutationObserver ruft `update()` nach jeder
 * Änderung im DOM auf (Einfügen, Entfernen und Umsortieren von Aktionen, neue Muster).
 *
 * Kombinationen: `update()` ruft zuerst `regroup()` auf. Das erkennt Kombinationen je Muster (Matcher aus
 * `@lunareclipse/combat`) und verschiebt die vorhandenen SortableItems in die Platzhalter einer CombatActionGroup
 * aus den `combat-planner-combo-template`-Vorlagen. Beim Greifen eines Eintrags oder einer Quelle werden alle Gruppen
 * aufgelöst, damit Sortable und DragCopy wie bisher auf einer flachen Struktur arbeiten. Während eines Zugs
 * wird nicht gruppiert, nach dem Ablegen holt `update()` es nach.
 *
 * Hinweise für die Expression (wie im Sortable):
 * - Datastar ersetzt jedes `$name` im Code, deshalb steht darin kein `$` ausser bei Signalen.
 * - Kein `-` direkt hinter einem Signal ohne Leerzeichen.
 * - Keine `//`-Kommentare, der Code wird in eine Zeile gelegt.
 */

/** Platzhalter in der Muster-Vorlage, wird je neuem Muster durch eine eindeutige Kennung ersetzt */
export const COMBAT_PLANNER_UID_PLACEHOLDER = "patternuid";

/** Erlaubte Zeichen für `id` und `weapon.value` (fliessen in IDs und Signal-Namen ein) */
export const COMBAT_PLANNER_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const COMBAT_PLANNER_ROOT = "[data-combat-planner]";

/** Teil einer Kombination, den der Browser für das Matching braucht; `weapons` sind die Waffen, unter denen sie gilt */
export type CombatPlannerClientCombo = Pick<ComboDefinition, "id" | "steps" | "locked"> & {
  weapons: readonly string[];
};

/** Combobox-ID der Waffenauswahl */
export const combatPlannerWeaponId = (id: string): string => `${id}-weapon`;

/** Signal-Ausdruck des Combobox-Werts (z. B. `$kampf_weapon.value`) */
export function combatPlannerWeaponSignal(id: string): string {
  return createSignals<ComboboxSignals>(combatPlannerWeaponId(id), {
    open: false,
    value: "",
    label: "",
    values: [],
  }).signal("value");
}

/** Netto-Energie und nötige Startenergie eines Musters (tiefster Punkt der Abfolge) */
export function summarizeCombatPattern(actions: CombatActionData[]): { net: number; minStart: number } {
  let run = 0;
  let low = 0;

  for (const action of actions) {
    run += calcCombatActionEnergy(action).net;
    if (run < low) low = run;
  }

  return { net: run, minStart: 0 - low };
}

/** Text unter einem Muster, identisch zu dem, den `update()` im Browser setzt */
export function formatCombatPatternEnergy(actions: CombatActionData[]): string {
  if (actions.length === 0) return "Keine Aktionen";
  const { net, minStart } = summarizeCombatPattern(actions);
  return `Netto ${formatCombatActionEnergy(net)}, Startenergie mind. ${minStart}`;
}

/** Summenzeile, identisch zu der, die `update()` im Browser setzt */
export function formatCombatPlannerTotal(total: number): string {
  const note = total === 100 ? "" : total > 100 ? " (zu hoch)" : " (zu niedrig)";
  return `Summe: ${total} %${note}`;
}

const js = (...parts: string[]): string => parts.join(" ");

/** Logik des Planers als `data-init`-Expression. Legt `el.__combatPlannerApi` an. */
export function buildCombatPlannerInit(
  initialWeapon: string,
  combos: readonly CombatPlannerClientCombo[] = [],
): string {
  return js(
    "el.__combatPlannerApi = (() => {",
    "const root = el;",
    `const PH = ${JSON.stringify(COMBAT_PLANNER_UID_PLACEHOLDER)};`,
    `let weapon = ${JSON.stringify(initialWeapon)};`,
    `const COMBOS = ${JSON.stringify(combos)};`,
    `const matchCombos = ${comboMatcherSource};`,
    "const OBS = { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dragging'] };",
    "let observer = null;",
    "let holding = false;",
    "let broken = false;",
    "let timer = 0;",
    "let stamps = [];",
    "let seen = '';",
    "let seq = 0;",
    "let last = '';",

    // Hilfsfunktionen
    "const q = (s, c) => Array.from((c || root).querySelectorAll(s));",
    "const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };",
    "const uid = () => { seq += 1; return 'n' + seq.toString(36) + Math.random().toString(36).slice(2, 5); };",
    "const patterns = () => q('[data-pattern]');",
    "const items = (p) => q('[data-slot=\"sortable-item\"]', p).filter((i) => !i.hasAttribute('data-preview'));",
    "const codeOf = (i) => (i.getAttribute('data-value') || '').split('#')[0];",
    "const sign = (v) => (v > 0 ? '+' + v : v < 0 ? '\u2212' + Math.abs(v) : '0');",
    "const setText = (n, t) => { if (n && n.textContent !== t) { n.textContent = t; } };",
    "const setAttr = (n, k, v) => { if (n && n.getAttribute(k) !== v) { n.setAttribute(k, v); } };",

    // Diagnose: kurze Beschreibung der zuletzt beobachteten fremden Änderungen
    "const describe = (n) => (n && n.getAttribute ? (n.getAttribute('data-slot') || n.tagName.toLowerCase()) : '#');",
    "const summarize = (rs) => rs.slice(0, 6).map((r) => r.type + ' ' + describe(r.target) + ' +' + r.addedNodes.length + ' -' + r.removedNodes.length + (r.attributeName ? ' ' + r.attributeName : '')).join(' | ');",

    // Eigene Umbauten ohne Observer, damit sie sich nicht selbst auslösen
    "const mutate = (fn) => { if (observer) { observer.disconnect(); } try { fn(); } finally { if (observer) { observer.observe(root, OBS); } } };",

    // Gruppen: Vorlage je Kombination, Ruhezustand, Auflösen und Bilden
    "const comboTpl = (id) => q('template[data-slot=combat-planner-combo-template]').filter((t) => t.getAttribute('data-combo') === id)[0];",
    "const busy = () => holding || !!root.querySelector('[data-dragging], [data-preview]');",
    "const unwrap = (scope) => { q('[data-combo-group]', scope).forEach((w) => { q('[data-slot=sortable-item]', w).forEach((it) => { w.parentNode.insertBefore(it, w); }); w.remove(); }); };",

    // Schutzschalter: Gruppierung abschalten, Gruppen auflösen, Diagnose am Root hinterlegen
    "const trip = () => { broken = true; mutate(() => unwrap()); root.setAttribute('data-combo-error', seen || 'regroup loop'); };",

    "const regroup = () => {",
    "if (COMBOS.length === 0 || broken || busy()) { return; }",
    "patterns().forEach((p) => {",
    "if (broken) { return; }",
    "const own = items(p);",
    "const vals = own.map((i) => i.getAttribute('data-value'));",
    "const found = matchCombos(own.map(codeOf), COMBOS.filter((c) => c.weapons.indexOf(weapon) >= 0));",
    "const want = found.map((m) => m.id + ':' + vals.slice(m.start, m.end).join('|')).join(',');",
    "const have = q('[data-combo-group]', p).map((w) => w.getAttribute('data-combo-group') + ':' + q('[data-slot=sortable-item]', w).map((i) => i.getAttribute('data-value')).join('|')).join(',');",
    "if (want === have) { return; }",
    "const now = Date.now();",
    "stamps = stamps.filter((s) => now - s < 1000);",
    "stamps.push(now);",
    "if (stamps.length > 8) { trip(); return; }",
    "mutate(() => {",
    "unwrap(p);",
    "found.forEach((m) => {",
    "const tpl = comboTpl(m.id);",
    "if (!tpl) { return; }",
    "const t = document.createElement('template');",
    "t.innerHTML = tpl.innerHTML.split(PH).join(uid()).trim();",
    "const node = t.content.firstElementChild;",
    "const slots = q('[data-slot=combo-slot]', node);",
    "own[m.start].parentNode.insertBefore(node, own[m.start]);",
    "own.slice(m.start, m.end).forEach((it, k) => { if (slots[k]) { slots[k].replaceWith(it); } });",
    "});",
    "});",
    "});",
    "};",

    // Gruppieren nie synchron im Observer oder Effect, sondern einmal gebündelt per Timer
    "const schedule = () => { if (timer || COMBOS.length === 0 || broken) { return; } timer = setTimeout(() => { timer = 0; regroup(); }, 0); };",

    // Aktueller Wert (Waffe, Muster mit Wahrscheinlichkeit und Aktionen)
    "const read = () => ({ weapon: weapon, patterns: patterns().map((p) => { const i = p.querySelector('input[data-chance]'); return { chance: num(i ? i.value : 0), actions: items(p).map(codeOf) }; }) });",

    // Anzeige aktualisieren: Gruppen planen, Namen, Energie je Muster, Summe, Tastatur-Ziel und Änderungs-Event
    "const update = () => {",
    "schedule();",
    "const list = patterns();",
    "let total = 0;",
    "list.forEach((p, index) => {",
    "setText(p.querySelector('[data-slot=\"combat-planner-pattern-name\"]'), 'Muster ' + (index + 1));",
    "const i = p.querySelector('input[data-chance]');",
    "total += num(i ? i.value : 0);",
    "let run = 0;",
    "let low = 0;",
    "const own = items(p);",
    "own.forEach((it) => { const a = it.querySelector('[data-slot=\"combat-action\"]'); run += a ? num(a.getAttribute('data-net')) : 0; if (run < low) { low = run; } });",
    "setText(p.querySelector('[data-slot=\"combat-planner-energy\"]'), own.length === 0 ? 'Keine Aktionen' : 'Netto ' + sign(run) + ', Startenergie mind. ' + (0 - low));",
    "});",
    "const valid = total === 100;",
    "const totalEl = q('[data-slot=\"combat-planner-total\"]')[0];",
    "setText(totalEl, 'Summe: ' + total + ' %' + (valid ? '' : total > 100 ? ' (zu hoch)' : ' (zu niedrig)'));",
    "setAttr(totalEl, 'data-valid', String(valid));",
    "const bar = q('[data-slot=\"combat-planner-bar\"]')[0];",
    "if (bar) { setAttr(bar, 'data-valid', String(valid)); const w = Math.min(total, 100) + '%'; if (bar.style.width !== w) { bar.style.width = w; } }",
    "const empty = q('[data-slot=\"combat-planner-empty\"]')[0];",
    "if (empty && empty.hidden !== list.length > 0) { empty.hidden = list.length > 0; }",
    "const first = list[0] ? list[0].querySelector('[data-slot=\"drag-copy-target\"]') : null;",
    "q('[data-slot=\"drag-copy-source\"]').forEach((s) => { if (first) { setAttr(s, 'data-default-target', first.getAttribute('data-target')); } else { s.removeAttribute('data-default-target'); } });",
    "const now = JSON.stringify(read());",
    "if (now !== last) { last = now; root.dispatchEvent(new CustomEvent('combat-planner-change', { detail: read() })); }",
    "};",

    // Neues Muster aus der Vorlage, mit den noch fehlenden Prozent
    "const addPattern = () => {",
    "const tpl = root.querySelector('template[data-slot=\"combat-planner-pattern-template\"]');",
    "const holder = root.querySelector('[data-slot=\"combat-planner-patterns\"]');",
    "if (!tpl || !holder) { return; }",
    "let total = 0;",
    "q('input[data-chance]').forEach((i) => { total += num(i.value); });",
    "const t = document.createElement('template');",
    "t.innerHTML = tpl.innerHTML.split(PH).join(uid()).trim();",
    "const node = t.content.firstElementChild;",
    "const input = node.querySelector('input[data-chance]');",
    "if (input) { input.value = String(Math.max(0, 100 - total)); }",
    "holder.appendChild(node);",
    "update();",
    "};",

    // Prozent gleichmässig auf alle Muster verteilen (Rest auf die ersten)
    "const normalize = () => {",
    "const l = q('input[data-chance]');",
    "const n = l.length;",
    "if (n === 0) { return; }",
    "const base = Math.floor(100 / n);",
    "const rest = 100 - base * n;",
    "l.forEach((i, k) => { i.value = String(base + (k < rest ? 1 : 0)); });",
    "update();",
    "};",

    // Waffenwechsel: Aktionen entfernen, die der neue Pool nicht enthält
    "const weaponChanged = (w) => {",
    "if (!w) { return; }",
    "weapon = w;",
    "const pool = q('[data-slot=\"combat-planner-pool\"]').filter((p) => p.getAttribute('data-weapon') === w)[0];",
    "if (!pool) { update(); return; }",
    "const ok = {};",
    "q('[data-slot=\"drag-copy-source\"]', pool).forEach((s) => { if (!s.hasAttribute('data-disabled')) { ok[s.getAttribute('data-value')] = true; } });",
    "let removed = 0;",
    "patterns().forEach((p) => { items(p).forEach((it) => { if (!ok[codeOf(it)]) { it.remove(); removed += 1; } }); });",
    "setText(q('[data-slot=\"combat-planner-note\"]')[0], removed > 0 ? removed + ' Aktion(en) entfernt, da sie zur neuen Waffe nicht passen.' : '');",
    "update();",
    "};",

    // Vor jeder Interaktion mit Einträgen oder Quellen die Gruppen auflösen: Sortable und DragCopy sehen dann die flache Struktur wie bisher
    "const onGrab = (e) => { const t = e.target; if (t && t.closest && t.closest('[data-slot=sortable-item], [data-slot=drag-copy-source]')) { mutate(() => unwrap()); return true; } return false; };",
    "root.addEventListener('pointerdown', (e) => { if (onGrab(e)) { holding = true; } }, true);",
    "root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { onGrab(e); } }, true);",
    "const release = () => { if (holding) { holding = false; setTimeout(update, 0); } };",
    "window.addEventListener('pointerup', release, true);",
    "window.addEventListener('pointercancel', release, true);",

    "last = JSON.stringify(read());",
    "observer = new MutationObserver((records) => { seen = summarize(records); update(); });",
    "observer.observe(root, OBS);",
    "update();",
    "return { update: update, addPattern: addPattern, normalize: normalize, weaponChanged: weaponChanged, getValue: read };",
    "})();"
  );
}

/** Reaktion auf einen Waffenwechsel: liest das Combobox-Signal zuerst, damit Datastar es verfolgt */
export function buildCombatPlannerWeaponEffect(weaponSignal: string): string {
  return `const w = ${weaponSignal}; el.__combatPlannerApi?.weaponChanged(w)`;
}

/** Sichtbarkeit des Pools einer Waffe (data-show) */
export function buildCombatPlannerPoolShow(weaponSignal: string, weapon: string): string {
  return `${weaponSignal} === ${JSON.stringify(weapon)}`;
}

/** Aufruf einer Methode der Planer-API aus einem Button */
export function buildCombatPlannerCall(method: "addPattern" | "normalize"): string {
  return `el.closest('${COMBAT_PLANNER_ROOT}')?.__combatPlannerApi?.${method}()`;
}

/** Entfernt das Muster, in dem der Button steht (der MutationObserver aktualisiert die Anzeige) */
export const COMBAT_PLANNER_REMOVE_PATTERN = "el.closest('[data-pattern]')?.remove()";

/** Entfernt die Aktion, in der der Button steht */
export const COMBAT_PLANNER_REMOVE_ACTION = "el.closest('[data-slot=sortable-item]')?.remove()";

/** Standard-Attribute der Card (Root des Planers) */
export function buildCombatPlannerAttributes(args: {
  id: string;
  weapon: string;
  weaponSignal: string;
  combos?: readonly CombatPlannerClientCombo[];
  onChange?: string;
}): HtmlAttributes {
  const attrs: HtmlAttributes = {
    id: args.id,
    "data-combat-planner": true,
    "data-weapon": args.weapon,
    "data-init": buildCombatPlannerInit(args.weapon, args.combos),
    "data-effect": buildCombatPlannerWeaponEffect(args.weaponSignal),
    "data-on:input": "el.__combatPlannerApi?.update()",
  };
  if (args.onChange) attrs["data-on:combat-planner-change"] = args.onChange;
  return attrs;
}
