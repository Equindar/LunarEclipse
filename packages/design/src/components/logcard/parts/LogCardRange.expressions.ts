import { logCardSignals } from "../core/logCardSignals";

/**
 * Datastar-Expressions des RangeSliders (Bereich von/bis in Sekunden, mit dem Maximum als Signal).
 * Interne Datei: wird nicht über index.ts exportiert.
 */

/**
 * Handler der unteren Grenze: darf die obere nicht überschreiten.
 * Der Wert wird zusätzlich in den Input zurückgeschrieben, damit der Regler an der Grenze stehen bleibt.
 */
export function buildFromInputHandler(id: string): string {
  const s = logCardSignals(id);
  return [
    s.set("from", `Math.min(Number(el.value), ${s.signal("to")})`),
    `el.value = ${s.signal("from")}`,
  ].join("; ");
}

/**
 * Handler der oberen Grenze: darf die untere nicht unterschreiten.
 * Liegt sie danach am Maximum, bleibt sie dort und wandert mit neuen Einträgen mit (tail).
 */
export function buildToInputHandler(id: string): string {
  const s = logCardSignals(id);
  return [
    s.set("to", `Math.max(Number(el.value), ${s.signal("from")})`),
    `el.value = ${s.signal("to")}`,
    s.set("tail", `${s.signal("to")} === ${s.signal("max")}`),
  ].join("; ");
}

/**
 * Effekt auf einem Slider-Input: hält Maximum, Sperre und Wert des Inputs mit den Signalen synchron.
 * Nötig, weil sich max (neue Einträge) und to (tail) ohne Nutzereingabe ändern und ein Input,
 * der schon bedient wurde, auf geänderte Attribute nicht mehr reagiert.
 * max steht vor value, sonst würde ein größerer Wert noch am alten Maximum abgeschnitten.
 */
export function buildInputEffect(id: string, key: "from" | "to", min: number): string {
  const s = logCardSignals(id);
  return [
    `el.max = ${s.signal("max")}`,
    `el.disabled = ${s.signal("max")} <= ${min}`,
    `el.value = ${s.signal(key)}`,
  ].join("; ");
}

/** Effekt am Root der Card: ist tail gesetzt, folgt die obere Grenze dem Maximum */
export function buildTailEffect(id: string): string {
  const s = logCardSignals(id);
  return `${s.signal("tail")} && (${s.signal("to")} = ${s.signal("max")})`;
}

/** Style des farbigen Streifens zwischen den Reglern (left/right in Prozent) */
export function buildRangeStyleExpression(id: string, min: number): string {
  const s = logCardSignals(id);
  const from = s.signal("from");
  const to = s.signal("to");
  const max = s.signal("max");
  const span = `Math.max(${max} - ${min}, 1)`;
  return `'left: ' + ((${from} - ${min}) / ${span} * 100) + '%; right: ' + ((${max} - ${to}) / ${span} * 100) + '%'`;
}

/**
 * Stapelreihenfolge des unteren Reglers: Liegen beide Regler am rechten Ende,
 * muss der untere oben liegen, sonst lässt er sich nicht mehr greifen.
 */
export function buildFromLayerExpression(id: string, min: number): string {
  const s = logCardSignals(id);
  return `${s.signal("from")} >= (${s.signal("max")} + ${min}) / 2 ? 'z-index: 30' : 'z-index: 10'`;
}

/** JS-Ausdruck für "mm:ss" aus einem Sekundenwert (identisch zu formatDuration) */
const durationExpression = (seconds: string): string =>
  `(String(Math.floor(${seconds} / 60)).padStart(2, '0') + ':' + String(${seconds} % 60).padStart(2, '0'))`;

/** JS-Ausdruck für "HH:MM:SS" in UTC aus einem Sekundenwert (identisch zu formatClock) */
const clockExpression = (startMs: number, seconds: string): string =>
  `new Date(${startMs} + ${seconds} * 1000).toISOString().slice(11, 19)`;

/**
 * Text der Bereichsanzeige, abhängig vom Signal clock:
 * "02:00 bis 04:10" oder, als Uhrzeit, "20:17:00 bis 20:19:10".
 * Ohne startMs gibt es nur Dauern.
 */
export function buildRangeLabelExpression(id: string, startMs?: number): string {
  const s = logCardSignals(id);
  const from = s.signal("from");
  const to = s.signal("to");

  const part = (seconds: string): string =>
    startMs === undefined
      ? durationExpression(seconds)
      : `(${s.signal("clock")} ? ${clockExpression(startMs, seconds)} : ${durationExpression(seconds)})`;

  return `${from} === ${to} ? ${part(from)} : ${part(from)} + ' bis ' + ${part(to)}`;
}
