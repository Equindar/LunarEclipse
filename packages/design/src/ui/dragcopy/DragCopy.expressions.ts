import { createSignals } from "../../utils/SignalManager";
import type { HtmlAttributes } from "../../utils/renderHtmlAttributes";
import type { DragCopyArgs, DragCopyOrientation, DragCopySignals } from "./DragCopy.types";

/**
 * Datastar-Expressions der DragCopy.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Aufbau wie beim Sortable: Die Drag-Logik läuft einmalig pro Root in einer `data-init`-Expression
 * (Pointer Events, Tastatur, Live-Region), die `data-on:*`-Attribute rufen nur Methoden von
 * `el.__dragCopyApi` auf. Beim Ziehen hängt eine Kopie der Quelle am Zeiger, im Ziel erscheint
 * als Vorschau bereits der echte neue Eintrag (halbtransparent). Beim Ablegen wird er übernommen.
 *
 * Hinweise für die Expression (wie im Sortable):
 * - Datastar ersetzt jedes `$name` im Code, deshalb steht darin kein `$` ausser bei Signalen.
 * - Kein `-` direkt hinter einem Signal ohne Leerzeichen.
 * - Keine `//`-Kommentare, der Code wird in eine Zeile gelegt.
 */

export const DEFAULT_DRAG_COPY_ORIENTATION: DragCopyOrientation = "mixed";

/**
 * Platzhalter in Vorlagen (`template` der Quelle). Er besteht nur aus Kleinbuchstaben, damit er auch
 * in IDs und Signal-Namen gültig bleibt (z. B. `combat-action-dragcopyuid`).
 */
export const DRAG_COPY_UID_PLACEHOLDER = "dragcopyuid";

/** Pixel Bewegung, bevor ein Mauszug beginnt, sowie Verzögerung und Toleranz für Touch (wie im Sortable) */
const MOUSE_DISTANCE_PX = 4;
const TOUCH_DELAY_MS = 250;
const TOUCH_TOLERANCE_PX = 5;

const ROOT = '[data-slot="drag-copy"]';
const SOURCE = '[data-slot="drag-copy-source"]';
const TARGET = '[data-slot="drag-copy-target"]';
const TEMPLATE = 'template[data-slot="drag-copy-template"]';
const ITEM = '[data-slot="sortable-item"]';

/** Initialer Signal-State */
export const dragCopyInitialSignals: DragCopySignals = {
  activeId: "",
  announcement: "",
};

/** Signal-Manager einer DragCopy-Instanz (Signal-Name = ID mit "-" zu "_") */
export const dragCopySignals = (id: string) => createSignals<DragCopySignals>(id, { ...dragCopyInitialSignals });

const js = (...parts: string[]): string => parts.join(" ");

/** Drag-Logik als `data-init`-Expression. Legt `el.__dragCopyApi` an. */
export function buildDragCopyInit(id: string): string {
  const s = dragCopySignals(id);

  return js(
    "el.__dragCopyApi = (() => {",
    "const root = el;",
    `const PH = ${JSON.stringify(DRAG_COPY_UID_PLACEHOLDER)};`,
    "let active = null;",
    "let pending = null;",
    "let seq = 0;",

    // Hilfsfunktionen
    `const own = (n) => !!n && n.closest('${ROOT}') === root;`,
    `const sourceOf = (n) => { const x = n && n.closest ? n.closest('${SOURCE}') : null; return own(x) ? x : null; };`,
    `const targets = () => Array.from(root.querySelectorAll('${TARGET}')).filter(own);`,
    `const items = (t) => Array.from(t.children).filter((c) => c.matches('${ITEM}') && !c.hasAttribute('data-preview'));`,
    `const say = (t) => { ${s.set("announcement", "t")}; };`,
    "const emit = (name, detail) => { root.dispatchEvent(new CustomEvent(name, { detail: detail })); };",
    "const uid = () => { seq += 1; return 'c' + seq.toString(36) + Math.random().toString(36).slice(2, 6); };",

    // Neuen Eintrag aus der Vorlage der Quelle bauen (jede Kopie bekommt eine eigene Kennung)
    "const build = (source) => {",
    `const tpl = source.querySelector('${TEMPLATE}');`,
    "if (!tpl) { return null; }",
    "const t = document.createElement('template');",
    "t.innerHTML = tpl.innerHTML.split(PH).join(uid()).trim();",
    "return t.content.firstElementChild;",
    "};",

    // Kopie am Zeiger: nur Optik, ohne Datastar-Attribute, IDs, Popover und Anchor-Namen
    "const ghostOf = (source, r) => {",
    "const g = source.cloneNode(true);",
    "Array.from(g.querySelectorAll('template, [popover]')).forEach((c) => { c.remove(); });",
    "[g].concat(Array.from(g.querySelectorAll('*'))).forEach((c) => {",
    "Array.from(c.attributes).forEach((a) => { const n = a.name; if ((n.indexOf('data-') === 0 && n !== 'data-slot') || n === 'id' || n === 'tabindex' || n === 'role') { c.removeAttribute(n); } });",
    "if (c.style) { c.style.removeProperty('anchor-name'); }",
    "});",
    "g.setAttribute('aria-hidden', 'true');",
    "g.style.cssText = 'position:fixed;left:0;top:0;margin:0;pointer-events:none;z-index:2147483000;opacity:0.9;box-shadow:0 6px 16px rgba(0,0,0,0.25);width:' + r.width + 'px;';",
    "return g;",
    "};",

    // Ziel unter dem Zeiger (bei Verschachtelung das kleinste)
    "const overTarget = (x, y) => {",
    "let best = null;",
    "let area = Infinity;",
    "targets().forEach((t) => {",
    "const r = t.getBoundingClientRect();",
    "if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { const a = r.width * r.height; if (a < area) { best = t; area = a; } }",
    "});",
    "return best;",
    "};",

    // Einfügeposition: erster Eintrag, vor dem der Zeiger liegt (Mittellinien-Regel verhindert Flackern)
    "const refFor = (t, x, y) => {",
    "const o = t.getAttribute('data-orientation') || 'mixed';",
    "const list = items(t);",
    "for (let i = 0; i < list.length; i += 1) {",
    "const r = list[i].getBoundingClientRect();",
    "let before = false;",
    "if (o === 'horizontal') { before = x < r.left + r.width / 2; }",
    "else if (o === 'vertical') { before = y < r.top + r.height / 2; }",
    "else { before = y < r.top || (y <= r.bottom && x < r.left + r.width / 2); }",
    "if (before) { return list[i]; }",
    "}",
    "return null;",
    "};",

    // Vorschau im Ziel zeigen oder entfernen
    "const showPreview = (t, x, y) => {",
    "if (!active.preview) {",
    "const fresh = build(active.source);",
    "if (!fresh) { return; }",
    "fresh.setAttribute('data-preview', '');",
    "fresh.setAttribute('aria-hidden', 'true');",
    "fresh.setAttribute('inert', '');",
    "fresh.style.opacity = '0.5';",
    "fresh.style.pointerEvents = 'none';",
    "active.preview = fresh;",
    "}",
    "const pv = active.preview;",
    "const ref = refFor(t, x, y);",
    "if (pv.parentElement !== t || pv.nextElementSibling !== ref) { t.insertBefore(pv, ref); }",
    "active.target = t;",
    "};",
    "const hidePreview = () => {",
    "if (active.preview && active.preview.parentElement) { active.preview.remove(); }",
    "active.target = null;",
    "};",

    "const follow = (x, y) => { active.ghost.style.transform = 'translate(' + (x - active.offX) + 'px, ' + (y - active.offY) + 'px)'; };",

    // Zeiger-Drag starten
    "const start = (p, x, y) => {",
    "clearTimeout(p.timer);",
    "pending = null;",
    "const source = p.source;",
    "const r = source.getBoundingClientRect();",
    "const ghost = ghostOf(source, r);",
    "document.body.appendChild(ghost);",
    "active = { source: source, id: p.id, ghost: ghost, offX: x - r.left, offY: y - r.top, preview: null, target: null };",
    "source.setAttribute('data-dragging', '');",
    "const v = source.getAttribute('data-value');",
    `${s.set("activeId", "v")};`,
    "say('Grabbed \"' + v + '\". Move it over a target and release to add a copy.');",
    "emit('drag-copy-start', { value: v });",
    "try { source.setPointerCapture(p.id); } catch (e) { }",
    "follow(x, y);",
    "};",

    // Ablegen oder Abbrechen
    "const finish = (cancelled) => {",
    "const st = active;",
    "if (!st) { return; }",
    "active = null;",
    "st.ghost.remove();",
    "st.source.removeAttribute('data-dragging');",
    "try { st.source.releasePointerCapture(st.id); } catch (e) { }",
    "const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };",
    "root.addEventListener('click', swallow, true);",
    "setTimeout(() => { root.removeEventListener('click', swallow, true); }, 0);",
    `${s.set("activeId", "''")};`,
    "const v = st.source.getAttribute('data-value');",
    "const pv = st.preview;",
    "if (cancelled || !pv || !pv.parentElement) {",
    "if (pv) { pv.remove(); }",
    "say('Nothing added for \"' + v + '\".');",
    "emit('drag-copy-cancel', { value: v });",
    "return;",
    "}",
    "pv.removeAttribute('data-preview');",
    "pv.removeAttribute('aria-hidden');",
    "pv.removeAttribute('inert');",
    "pv.style.opacity = '';",
    "pv.style.pointerEvents = '';",
    "const target = st.target;",
    "const index = items(target).indexOf(pv);",
    "const name = target.getAttribute('data-target');",
    "say('Added \"' + v + '\" to \"' + name + '\" at position ' + (index + 1) + ' of ' + items(target).length + '.');",
    "emit('drag-copy-drop', { value: v, itemValue: pv.getAttribute('data-value'), target: name, index: index });",
    "};",

    // Tastatur: Enter oder Leertaste fügt die Quelle am Ende des Standard-Ziels ein
    "const addByKeyboard = (source) => {",
    "const name = source.getAttribute('data-default-target');",
    "if (!name) { return; }",
    "const target = targets().filter((t) => t.getAttribute('data-target') === name)[0];",
    "const item = target ? build(source) : null;",
    "if (!item) { return; }",
    "target.appendChild(item);",
    "const v = source.getAttribute('data-value');",
    "const index = items(target).indexOf(item);",
    "say('Added \"' + v + '\" to \"' + name + '\" at position ' + (index + 1) + ' of ' + items(target).length + '.');",
    "emit('drag-copy-drop', { value: v, itemValue: item.getAttribute('data-value'), target: name, index: index });",
    "};",

    // Öffentliche Methoden für die data-on-Attribute
    "const pointerDown = (evt) => {",
    "if (active || pending) { return; }",
    "if (evt.pointerType === 'mouse' && evt.button !== 0) { return; }",
    "const source = sourceOf(evt.target);",
    "if (!source || source.hasAttribute('data-disabled')) { return; }",
    "const p = { source: source, id: evt.pointerId, x: evt.clientX, y: evt.clientY, touch: evt.pointerType === 'touch', timer: 0 };",
    "pending = p;",
    `if (p.touch) { p.timer = setTimeout(() => { if (pending === p) { start(p, p.x, p.y); } }, ${TOUCH_DELAY_MS}); }`,
    "};",

    "const pointerMove = (evt) => {",
    "if (pending && pending.id === evt.pointerId) {",
    "const moved = Math.hypot(evt.clientX - pending.x, evt.clientY - pending.y);",
    `if (pending.touch) { if (moved > ${TOUCH_TOLERANCE_PX}) { clearTimeout(pending.timer); pending = null; } }`,
    `else if (moved >= ${MOUSE_DISTANCE_PX}) { start(pending, evt.clientX, evt.clientY); }`,
    "return;",
    "}",
    "if (!active || active.id !== evt.pointerId) { return; }",
    "follow(evt.clientX, evt.clientY);",
    "const t = overTarget(evt.clientX, evt.clientY);",
    "if (t) { showPreview(t, evt.clientX, evt.clientY); } else { hidePreview(); }",
    "};",

    "const pointerEnd = (evt, cancelled) => {",
    "if (pending && pending.id === evt.pointerId) { clearTimeout(pending.timer); pending = null; }",
    "if (active && active.id === evt.pointerId) { finish(cancelled); }",
    "};",

    "const keyDown = (evt) => {",
    "if (active) { if (evt.key === 'Escape') { evt.preventDefault(); finish(true); } return; }",
    "if (evt.key !== 'Enter' && evt.key !== ' ') { return; }",
    "const t = evt.target;",
    "const source = sourceOf(t);",
    "if (!source || source !== t || source.hasAttribute('data-disabled')) { return; }",
    "evt.preventDefault();",
    "addByKeyboard(source);",
    "};",

    "return { pointerDown: pointerDown, pointerMove: pointerMove, pointerEnd: pointerEnd, keyDown: keyDown };",
    "})();"
  );
}

/** Event-Handler des Roots: rufen die Methoden aus `data-init` auf (`?.`, falls Datastar noch nicht initialisiert hat) */
export function buildDragCopyEventAttributes(): HtmlAttributes {
  return {
    "data-on:pointerdown": "el.__dragCopyApi?.pointerDown(evt)",
    "data-on:pointermove__window": "el.__dragCopyApi?.pointerMove(evt)",
    "data-on:pointerup__window": "el.__dragCopyApi?.pointerEnd(evt, false)",
    "data-on:pointercancel__window": "el.__dragCopyApi?.pointerEnd(evt, true)",
    "data-on:keydown__window": "el.__dragCopyApi?.keyDown(evt)",
  };
}

/** Callbacks aus den Args als `data-on:drag-copy-*`-Attribute (nur gesetzte) */
export function buildDragCopyCallbackAttributes(
  args: Pick<DragCopyArgs, "onDrop" | "onDragStart" | "onDragCancel">
): HtmlAttributes {
  const attrs: HtmlAttributes = {};
  if (args.onDragStart) attrs["data-on:drag-copy-start"] = args.onDragStart;
  if (args.onDrop) attrs["data-on:drag-copy-drop"] = args.onDrop;
  if (args.onDragCancel) attrs["data-on:drag-copy-cancel"] = args.onDragCancel;
  return attrs;
}

/** Attribute einer Quelle: Wert, Standard-Ziel und Zustand */
export function buildDragCopySourceAttributes(args: {
  value: string;
  defaultTarget?: string;
  disabled: boolean;
}): HtmlAttributes {
  const attrs: HtmlAttributes = {
    "data-slot": "drag-copy-source",
    "data-value": args.value,
    "aria-roledescription": "draggable",
  };

  if (args.defaultTarget) attrs["data-default-target"] = args.defaultTarget;
  if (args.disabled) {
    attrs["data-disabled"] = true;
    attrs["aria-disabled"] = "true";
  } else if (args.defaultTarget) {
    // Mit Standard-Ziel per Tastatur bedienbar
    attrs.role = "button";
    attrs.tabindex = 0;
  }

  return attrs;
}

/** Attribute eines Ziels: Name und Richtung */
export function buildDragCopyTargetAttributes(target: string, orientation: DragCopyOrientation): HtmlAttributes {
  return {
    "data-slot": "drag-copy-target",
    "data-target": target,
    "data-orientation": orientation,
  };
}

/** Hilfstext: Wie die Tastatur-Alternative funktioniert (für aria-describedby, falls gewünscht) */
export const DRAG_COPY_KEYBOARD_HINT = "Press enter or space to add a copy to the default target.";
