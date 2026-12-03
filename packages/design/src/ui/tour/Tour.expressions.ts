import { createSignals } from "../../utils/SignalManager";
import type { TourSignals } from "./Tour.types";

/**
 * Datastar-Expressions der Tour.
 * Interne Datei: wird bewusst nicht über index.ts exportiert.
 *
 * Hinweis zu Datastar (v1.0.x): `data-effect` und `data-on:*` erlauben beliebiges JavaScript mit
 * mehreren Statements. `data-attr`, `data-text` und `data-show` erlauben nur einen Ausdruck.
 * Signal-Referenzen ($id.prop) werden von Datastar auch innerhalb von Funktionen ersetzt,
 * ein Minus direkt hinter einem Signal-Namen (`$id.total-1`) würde aber als Teil des Namens gelesen.
 * Deshalb steht um jedes Minus ein Leerzeichen.
 */

export const DEFAULT_ALIGN_OFFSET = 0;
export const DEFAULT_SIDE_OFFSET = 16;
export const DEFAULT_SPOTLIGHT_PADDING = 4;
export const DEFAULT_ARROW_WIDTH = 10;
export const DEFAULT_ARROW_HEIGHT = 5;

/** Signal-Manager einer Tour (Signal-Name = ID mit "-" zu "_") */
export const tourSignals = (id: string, open = false, value = 0) =>
  createSignals<TourSignals>(id, { open, value, total: 0, tick: 0 });

/** Zufalls-ID für Touren ohne eigene ID: tour_<8 hex> */
export function createTourId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `tour_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Entfernt Zeileneinrückungen und verbindet die Zeilen. Der Code darf keine Zeilenkommentare enthalten */
const compact = (code: string): string =>
  code
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ");

/** Aktionen für Buttons und externe Steuerung */
export function buildStartExpression(id: string, step?: number): string {
  const s = tourSignals(id);
  return step === undefined ? s.set("open", "true") : `${s.set("value", String(step))}, ${s.set("open", "true")}`;
}

export function buildCloseExpression(id: string): string {
  return tourSignals(id).set("open", "false");
}

export function buildPrevExpression(id: string): string {
  const s = tourSignals(id);
  const value = s.signal("value");
  return s.conditionalAction(`${value} > 0`, "value", `${value} - 1`);
}

export function buildNextExpression(id: string): string {
  const s = tourSignals(id);
  return s.set("value", `${s.signal("value")} + 1`);
}

/** Bedingung: aktueller Schritt ist der letzte */
export function buildIsLastExpression(id: string): string {
  const s = tourSignals(id);
  return `${s.signal("value")} >= ${s.signal("total")} - 1`;
}

/** Bedingung: aktueller Schritt ist der erste */
export function buildIsFirstExpression(id: string): string {
  return `${tourSignals(id).signal("value")} === 0`;
}

/** Text des Weiter-Buttons: "Next" oder im letzten Schritt "Finish" */
export function buildNextTextExpression(id: string, nextText: string, finishText: string): string {
  return `${buildIsLastExpression(id)} ? ${JSON.stringify(finishText)} : ${JSON.stringify(nextText)}`;
}

/** Text des Zählers aus einer Vorlage mit den Platzhaltern {current} und {total} */
export function buildStepCounterExpression(id: string, format: string): string {
  const s = tourSignals(id);
  const parts = format.split(/(\{current\}|\{total\})/).filter((part) => part !== "");
  if (parts.length === 0) return '""';

  return parts
    .map((part) => {
      if (part === "{current}") return `(${s.signal("value")} + 1)`;
      if (part === "{total}") return s.signal("total");
      return JSON.stringify(part);
    })
    .join(" + ");
}

/**
 * Haupt-Effect am Root. Läuft beim Laden und bei jeder Änderung von open, value und tick.
 * Er ersetzt Store, Floating UI, Spotlight-Maske, Fokus-Falle, Scroll-Lock und Auto-Scroll der Vorlage:
 * - ermittelt die Schritte aus dem DOM (Reihenfolge im Markup) und schreibt `total`
 * - feuert die Events tour-step-enter/-leave, tour-value-change, tour-complete, tour-open-change, tour-skip
 * - zeigt/versteckt Spotlight, Ring und aktuellen Schritt über die Popover API (Top-Layer, kein Portal nötig)
 * - berechnet Maske, Ring und Position des Panels (side/align/offset, Flip, Shift, Pfeil, hideWhenDetached)
 */
export function buildEffectHandler(id: string): string {
  const s = tourSignals(id);
  const open = s.signal("open");
  const value = s.signal("value");
  const total = s.signal("total");
  const tick = s.signal("tick");

  return compact(`
    const root = el;
    const O = JSON.parse(root.dataset.tourOptions || '{}');
    const st = root._tour || (root._tour = { prev: null, locked: false, focused: null, prevFocus: null, step: null, target: null });
    const open = ${open};
    const value = ${value};
    void ${tick};
    const steps = Array.from(root.querySelectorAll('[data-slot="tour-step"]'));
    const total = steps.length;
    ${total} = total;
    const wasOpen = !!(st.prev && st.prev.open);
    if (open && !wasOpen && total > 0 && value >= total) { ${value} = 0; return; }
    const fire = (t, name, detail) => { t.dispatchEvent(new CustomEvent(name, { detail: detail })); };
    if (st.prev && st.prev.value !== value) {
      const left = steps[st.prev.value];
      const entered = steps[value];
      if (left) fire(left, 'tour-step-leave', {});
      if (entered) fire(entered, 'tour-step-enter', {});
      if (value >= total) fire(root, 'tour-complete', {});
      fire(root, 'tour-value-change', { value: value });
      if (value >= total && open) { st.prev = { open: open, value: value }; ${open} = false; return; }
    }
    if (st.prev && st.prev.open !== open) {
      fire(root, 'tour-open-change', { open: open });
      if (!open && st.prev.value < total - 1) fire(root, 'tour-skip', {});
    }
    const cur = open ? steps[value] : undefined;
    let targetEl = null;
    if (cur) { try { targetEl = document.querySelector(cur.dataset.tourTarget || ''); } catch (e) { targetEl = null; } }
    if (open && targetEl && st.prev && st.prev.value !== value && O.autoScroll !== false) {
      const so = Object.assign({ top: 100, bottom: 100, left: 0, right: 0 }, O.scrollOffset);
      const tr = targetEl.getBoundingClientRect();
      const inView = tr.top >= so.top && tr.bottom <= window.innerHeight - so.bottom && tr.left >= so.left && tr.right <= window.innerWidth - so.right;
      if (!inView) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: Math.max(0, tr.top + window.scrollY - so.top), behavior: O.scrollBehavior || (reduced ? 'auto' : 'smooth') });
      }
    }
    const lock = open && O.modal !== false;
    if (lock && !st.locked) {
      st.locked = true;
      st.overflow = document.body.style.overflow;
      st.paddingRight = document.body.style.paddingRight;
      const sw = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = 'hidden';
      if (sw > 0) document.body.style.paddingRight = sw + 'px';
    } else if (!lock && st.locked) {
      st.locked = false;
      document.body.style.overflow = st.overflow;
      document.body.style.paddingRight = st.paddingRight;
    }
    if (open && !wasOpen) st.prevFocus = document.activeElement;
    const pop = (e, on) => {
      const isOn = e.matches(':popover-open');
      if (on && !isOn) { e.showPopover(); return true; }
      if (!on && isOn) e.hidePopover();
      return false;
    };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let rect = null;
    if (targetEl) {
      const pad = O.spotlightPadding ?? ${DEFAULT_SPOTLIGHT_PADDING};
      const b = targetEl.getBoundingClientRect();
      const x = Math.max(0, b.left - pad);
      const y = Math.max(0, b.top - pad);
      rect = { x: x, y: y, w: Math.min(vw - x, b.width + pad * 2), h: Math.min(vh - y, b.height + pad * 2) };
    }
    let bump = false;
    Array.from(root.querySelectorAll('[data-slot="tour-spotlight"]')).forEach((e) => {
      if (pop(e, open || e.hasAttribute('data-force-mount'))) bump = true;
      e.dataset.state = open ? 'open' : 'closed';
      e.style.clipPath = rect ? 'polygon(0% 0%, 0% 100%, ' + rect.x + 'px 100%, ' + rect.x + 'px ' + rect.y + 'px, ' + (rect.x + rect.w) + 'px ' + rect.y + 'px, ' + (rect.x + rect.w) + 'px ' + (rect.y + rect.h) + 'px, ' + rect.x + 'px ' + (rect.y + rect.h) + 'px, ' + rect.x + 'px 100%, 100% 100%, 100% 0%)' : 'none';
    });
    Array.from(root.querySelectorAll('[data-slot="tour-spotlight-ring"]')).forEach((e) => {
      if (pop(e, (open || e.hasAttribute('data-force-mount')) && !!rect)) bump = true;
      e.dataset.state = open ? 'open' : 'closed';
      if (rect) { e.style.left = rect.x + 'px'; e.style.top = rect.y + 'px'; e.style.width = rect.w + 'px'; e.style.height = rect.h + 'px'; }
    });
    steps.forEach((e) => { if (e !== cur) pop(e, false); });
    const OPP = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    const place = (stepEl, tgt) => {
      const S = JSON.parse(stepEl.dataset.tourOptions || '{}');
      const fw = stepEl.offsetWidth;
      const fh = stepEl.offsetHeight;
      const arrowEl = stepEl.querySelector('[data-slot="tour-arrow"]');
      if (!tgt) {
        stepEl.style.left = Math.round((vw - fw) / 2) + 'px';
        stepEl.style.top = Math.round((vh - fh) / 2) + 'px';
        if (arrowEl) arrowEl.style.visibility = 'hidden';
        return;
      }
      const rtl = getComputedStyle(root).direction === 'rtl';
      const cw = document.documentElement.clientWidth;
      const ch = document.documentElement.clientHeight;
      const r = tgt.getBoundingClientRect();
      const so = S.sideOffset ?? O.sideOffset ?? ${DEFAULT_SIDE_OFFSET};
      const ao = S.alignOffset ?? O.alignOffset ?? ${DEFAULT_ALIGN_OFFSET};
      const cp = S.collisionPadding ?? 0;
      const pad = typeof cp === 'number' ? { top: cp, right: cp, bottom: cp, left: cp } : { top: cp.top ?? 0, right: cp.right ?? 0, bottom: cp.bottom ?? 0, left: cp.left ?? 0 };
      const coords = (sd, al) => {
        let x;
        let y;
        if (sd === 'top' || sd === 'bottom') {
          if (al === 'start') x = rtl ? r.right - fw : r.left;
          else if (al === 'end') x = rtl ? r.left : r.right - fw;
          else x = r.left + r.width / 2 - fw / 2;
          y = sd === 'top' ? r.top - fh : r.bottom;
          x += ao * (al === 'end' ? -1 : 1) * (rtl ? -1 : 1);
          y += sd === 'top' ? -so : so;
        } else {
          if (al === 'start') y = r.top;
          else if (al === 'end') y = r.bottom - fh;
          else y = r.top + r.height / 2 - fh / 2;
          x = sd === 'left' ? r.left - fw : r.right;
          y += ao * (al === 'end' ? -1 : 1);
          x += sd === 'left' ? -so : so;
        }
        return { x: x, y: y };
      };
      const over = (sd, c) => {
        if (sd === 'top') return pad.top - c.y;
        if (sd === 'bottom') return c.y + fh - (ch - pad.bottom);
        if (sd === 'left') return pad.left - c.x;
        return c.x + fw - (cw - pad.right);
      };
      let side = S.side || 'bottom';
      const align = S.align || 'center';
      let c = coords(side, align);
      const avoid = S.avoidCollisions !== false;
      if (avoid) {
        const opp = OPP[side];
        const c2 = coords(opp, align);
        if (over(side, c) > 0 && over(opp, c2) < over(side, c)) { side = opp; c = c2; }
      }
      const vert = side === 'top' || side === 'bottom';
      if (avoid) {
        const lo = vert ? pad.left : pad.top;
        const hi = vert ? cw - pad.right - fw : ch - pad.bottom - fh;
        let v = vert ? c.x : c.y;
        v = Math.max(lo, Math.min(v, hi));
        if (S.sticky !== 'always') {
          const rs = vert ? r.left : r.top;
          const rl = vert ? r.width : r.height;
          const fl = vert ? fw : fh;
          v = Math.max(rs - fl, Math.min(v, rs + rl));
        }
        if (vert) c.x = v; else c.y = v;
      }
      if (arrowEl) {
        const aLen = vert ? arrowEl.offsetWidth : arrowEl.offsetHeight;
        const client = vert ? stepEl.clientWidth : stepEl.clientHeight;
        const refPos = vert ? r.left : r.top;
        const refLen = vert ? r.width : r.height;
        const coord = vert ? c.x : c.y;
        const fLen = vert ? fw : fh;
        const centerToRef = ((refLen + refPos - coord - fLen) - (coord - refPos)) / 2;
        const ap = Math.min(S.arrowPadding || 0, client / 2 - aLen / 2 - 1);
        const center = client / 2 - aLen / 2 + centerToRef;
        const off = Math.max(ap, Math.min(center, client - aLen - ap));
        ['top', 'right', 'bottom', 'left'].forEach((k) => { arrowEl.style[k] = ''; });
        if (vert) arrowEl.style.left = off + 'px'; else arrowEl.style.top = off + 'px';
        arrowEl.style[OPP[side]] = '0';
        arrowEl.style.transformOrigin = { top: '', right: '0 0', bottom: 'center 0', left: '100% 0' }[side];
        arrowEl.style.transform = { top: 'translateY(100%)', right: 'translateY(50%) rotate(90deg) translateX(-50%)', bottom: 'rotate(180deg)', left: 'translateY(50%) rotate(-90deg) translateX(50%)' }[side];
        arrowEl.style.visibility = Math.abs(center - off) > 0.5 ? 'hidden' : '';
      }
      const hidden = !!S.hideWhenDetached && (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw);
      stepEl.style.visibility = hidden ? 'hidden' : '';
      stepEl.style.pointerEvents = hidden ? 'none' : '';
      stepEl.style.left = Math.round(c.x) + 'px';
      stepEl.style.top = Math.round(c.y) + 'px';
      stepEl.dataset.side = side;
      stepEl.dataset.align = align;
    };
    if (cur) {
      if (!targetEl && !cur.hasAttribute('data-force-mount')) pop(cur, false);
      else {
        if (bump && cur.matches(':popover-open')) cur.hidePopover();
        pop(cur, true);
        place(cur, targetEl);
      }
    }
    st.step = cur && cur.matches(':popover-open') ? cur : null;
    st.target = targetEl;
    if (st.step && st.focused !== st.step) {
      st.focused = st.step;
      const list = Array.from(st.step.querySelectorAll('*')).filter((n) => n.tabIndex >= 0 && !n.disabled && !n.hidden && n.type !== 'hidden');
      (list[0] || st.step).focus({ preventScroll: true });
      requestAnimationFrame(() => { ${tick} = ${tick} + 1; });
    }
    if (!st.step) st.focused = null;
    if (!open && wasOpen) {
      const pf = st.prevFocus;
      st.prevFocus = null;
      setTimeout(() => { if (pf && document.body.contains(pf)) pf.focus({ preventScroll: true }); }, 0);
    }
    st.prev = { open: open, value: value };
  `);
}

/** Escape schließt die Tour (außer ein anderes Element hat das Event bereits abgefangen) */
export function buildEscapeHandler(id: string): string {
  const s = tourSignals(id);
  return compact(`
    const O = JSON.parse(el.dataset.tourOptions || '{}');
    if (${s.signal("open")} && evt.key === 'Escape' && !evt.defaultPrevented && O.closeOnEscape !== false) { ${s.set("open", "false")}; }
  `);
}

/** Klick außerhalb von Panel und Ziel schließt die Tour (wenn dismissible) */
export function buildPointerDownOutsideHandler(id: string): string {
  const s = tourSignals(id);
  return compact(`
    const O = JSON.parse(el.dataset.tourOptions || '{}');
    const st = el._tour;
    if (!${s.signal("open")} || !st || !st.step) return;
    const t = evt.target;
    if (st.step.contains(t) || (st.target && st.target.contains(t))) return;
    if (O.dismissible !== false) { ${s.set("open", "false")}; }
  `);
}

/**
 * Fokus-Falle und Dismiss bei Fokus außerhalb: Fokus im Panel wird gemerkt, Fokus im Ziel holt ihn ins Panel zurück,
 * Fokus woanders schließt die Tour (wenn dismissible), sonst wird er ebenfalls zurückgeholt.
 */
export function buildFocusInHandler(id: string): string {
  const s = tourSignals(id);
  return compact(`
    const O = JSON.parse(el.dataset.tourOptions || '{}');
    const st = el._tour;
    if (!${s.signal("open")} || !st || !st.step) return;
    const t = evt.target;
    if (st.step.contains(t)) { st.lastFocus = t; return; }
    const inTarget = !!(st.target && st.target.contains(t));
    if (!inTarget && O.dismissible !== false) { ${s.set("open", "false")}; return; }
    const back = st.lastFocus && st.step.contains(st.lastFocus) ? st.lastFocus : Array.from(st.step.querySelectorAll('*')).filter((n) => n.tabIndex >= 0 && !n.disabled && !n.hidden && n.type !== 'hidden')[0] || st.step;
    back.focus({ preventScroll: true });
  `);
}

/** Resize: Position neu berechnen */
export function buildResizeHandler(id: string): string {
  const s = tourSignals(id);
  return compact(`
    if (${s.signal("open")}) { ${s.set("tick", `${s.signal("tick")} + 1`)}; }
  `);
}

/** Scroll (auch in verschachtelten Containern): einmal pro Frame neu berechnen */
export function buildScrollHandler(id: string): string {
  const s = tourSignals(id);
  return compact(`
    if (!${s.signal("open")} || el._tourRaf) return;
    el._tourRaf = requestAnimationFrame(() => { el._tourRaf = 0; ${s.set("tick", `${s.signal("tick")} + 1`)}; });
  `);
}

/** Tab-Falle am Panel: Tab und Shift+Tab bleiben innerhalb des Schritts */
export const STEP_KEYDOWN_HANDLER = compact(`
  if (evt.key !== 'Tab' || evt.altKey || evt.ctrlKey || evt.metaKey) return;
  const items = Array.from(el.querySelectorAll('*')).filter((n) => n.tabIndex >= 0 && !n.disabled && !n.hidden && n.type !== 'hidden');
  const first = items[0];
  const last = items[items.length - 1];
  if (!first) { if (document.activeElement === el) evt.preventDefault(); return; }
  if (!evt.shiftKey && document.activeElement === last) { evt.preventDefault(); first.focus({ preventScroll: true }); }
  else if (evt.shiftKey && document.activeElement === first) { evt.preventDefault(); last.focus({ preventScroll: true }); }
`);
