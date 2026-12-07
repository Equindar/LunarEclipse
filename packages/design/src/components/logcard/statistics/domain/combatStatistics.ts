import type { CombatEvent, CombatLog, DamageSchool } from "./combatLog.types";

/**
 * Berechnung der Statistiken aus den Ereignissen eines Kampfes: reine Funktionen ohne HTML.
 * Zeit ist immer in Sekunden seit dem Start, Werte sind kumuliert (Summe bis zu diesem Zeitpunkt).
 */

export const STATISTICS_METRICS = ["damageDealt", "damageTaken", "healingDone", "healingReceived"] as const;
/** damageDealt: erteilter Schaden, damageTaken: erlittener Schaden, healingDone: gewirkte Heilung, healingReceived: erhaltene Heilung */
export type StatisticsMetric = (typeof STATISTICS_METRICS)[number];

export const STATISTICS_GROUPS = ["team", "participant"] as const;
/** Gruppierung der Reihen: je Team oder je Teilnehmer */
export type StatisticsGroup = (typeof STATISTICS_GROUPS)[number];

export const STATISTICS_SPLITS = ["total", "school"] as const;
/** total: eine Reihe je Gruppe, school: je Gruppe eine Reihe pro Schadensart */
export type StatisticsSplit = (typeof STATISTICS_SPLITS)[number];

/** effective: tatsächlich angewendeter Wert (Standard), raw: Rohwert mit Overkill und Overheal */
export type StatisticsBasis = "effective" | "raw";

export const DAMAGE_SCHOOLS: readonly DamageSchool[] = ["physical", "magical"];

export interface StatisticsSelection {
  metric: StatisticsMetric;
  group: StatisticsGroup;
  split: StatisticsSplit;
}

export const DEFAULT_STATISTICS_SELECTION: StatisticsSelection = {
  metric: "damageDealt",
  group: "team",
  split: "total",
};

export const DEFAULT_STATISTICS_STEP_SECONDS = 10;

/** Schadensarten gibt es nur bei Schaden */
export function isDamageMetric(metric: StatisticsMetric): boolean {
  return metric === "damageDealt" || metric === "damageTaken";
}

/**
 * Die Aufteilung nach Art gibt es nur für Schaden und nur je Team:
 * je Teilnehmer wären es bei 5 gegen 5 bis zu 20 Linien und damit unlesbar.
 */
export function isSplitAvailable(selection: Pick<StatisticsSelection, "metric" | "group">): boolean {
  return isDamageMetric(selection.metric) && selection.group === "team";
}

const pick = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * Macht aus einer unvollständigen oder nicht vertrauenswürdigen Eingabe (z. B. den Signalen aus einer Anfrage)
 * eine gültige Auswahl: unbekannte Werte fallen auf den Standard zurück, split nur wo es ihn gibt.
 */
export function normalizeSelection(input: unknown): StatisticsSelection {
  const record = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const metric = pick(STATISTICS_METRICS, record.metric, DEFAULT_STATISTICS_SELECTION.metric);
  const group = pick(STATISTICS_GROUPS, record.group, DEFAULT_STATISTICS_SELECTION.group);
  const split = isSplitAvailable({ metric, group })
    ? pick(STATISTICS_SPLITS, record.split, DEFAULT_STATISTICS_SELECTION.split)
    : "total";
  return { metric, group, split };
}

/**
 * Prüft den Kampf auf Konsistenz und wirft einen RangeError mit der ersten gefundenen Abweichung:
 * Version, eindeutige IDs, Verweise der Teilnehmer und Ereignisse, gültige Zeiten und Werte.
 */
export function assertValidCombatLog(log: CombatLog): void {
  if (log.version !== 1) throw new RangeError(`CombatLog: Version ${String(log.version)} wird nicht unterstützt.`);

  const teamIds = new Set<string>();
  for (const team of log.teams) {
    if (teamIds.has(team.id)) throw new RangeError(`CombatLog: Team-ID "${team.id}" kommt doppelt vor.`);
    teamIds.add(team.id);
  }

  const participantIds = new Set<string>();
  for (const participant of log.participants) {
    if (participantIds.has(participant.id)) {
      throw new RangeError(`CombatLog: Teilnehmer-ID "${participant.id}" kommt doppelt vor.`);
    }
    if (!teamIds.has(participant.teamId)) {
      throw new RangeError(`CombatLog: Teilnehmer "${participant.id}" verweist auf das unbekannte Team "${participant.teamId}".`);
    }
    participantIds.add(participant.id);
  }

  log.events.forEach((event, index) => {
    const where = `Ereignis ${index}`;
    if (!participantIds.has(event.source)) throw new RangeError(`CombatLog: ${where} hat die unbekannte Quelle "${event.source}".`);
    if (!participantIds.has(event.target)) throw new RangeError(`CombatLog: ${where} hat das unbekannte Ziel "${event.target}".`);
    if (!Number.isFinite(event.t) || event.t < 0) throw new RangeError(`CombatLog: ${where} hat die ungültige Zeit ${String(event.t)}.`);
    if (!Number.isFinite(event.amount) || event.amount < 0) throw new RangeError(`CombatLog: ${where} hat den ungültigen Wert amount.`);
    if (!Number.isFinite(event.effective) || event.effective < 0 || event.effective > event.amount) {
      throw new RangeError(`CombatLog: ${where} hat einen ungültigen Wert effective (erlaubt: 0 bis amount).`);
    }
  });
}

export interface StatisticsSeries {
  /** Schlüssel der Reihe: nur Buchstaben, Ziffern, "_" und "-" (taugt für CSS-Variablen und DOM-IDs) */
  key: string;
  label: string;
  /** Team der Reihe (bei Teilnehmer-Reihen das Team des Teilnehmers) */
  teamId: string;
  /** Teilnehmer der Reihe (nur bei group "participant") */
  participantId?: string;
  /** Schadensart (nur bei split "school") */
  school?: DamageSchool;
  /** Kumulierte Werte, einer je Zeitpunkt in TimeSeries.times */
  values: number[];
}

export interface TimeSeries {
  /** Zeitpunkte in Sekunden seit dem Start: 0, step, 2·step, ... bis einschließlich dem aufgerundeten Ende */
  times: number[];
  series: StatisticsSeries[];
}

export interface TimeSeriesOptions {
  /** Abstand der Zeitpunkte in Sekunden (Standard: 10) */
  step?: number;
  /** Rohwert oder angewendeter Wert (Standard: "effective") */
  basis?: StatisticsBasis;
  /** Nur Ereignisse bis zu dieser Zeit in Sekunden berücksichtigen (Standard: durationSeconds des Kampfes) */
  upTo?: number;
}

const SCHOOL_LABELS: Record<DamageSchool, string> = { physical: "physisch", magical: "magisch" };

/** Schlüssel einer Reihe aus Gruppen-ID und optionaler Schadensart */
function seriesKey(groupId: string, school?: DamageSchool): string {
  return `${groupId}${school ? `__${school}` : ""}`.replace(/[^A-Za-z0-9_-]/g, "_");
}

const isMetricEvent = (event: CombatEvent, metric: StatisticsMetric): boolean =>
  isDamageMetric(metric) ? event.type === "damage" : event.type === "heal";

/** Wem das Ereignis zugerechnet wird: erteilt und gewirkt der Quelle, erlitten und erhalten dem Ziel */
const ownerOf = (event: CombatEvent, metric: StatisticsMetric): string =>
  metric === "damageDealt" || metric === "healingDone" ? event.source : event.target;

/**
 * Kumulierte Zeitreihen für eine Auswahl.
 * Der Wert zum Zeitpunkt b ist die Summe aller Ereignisse mit t <= b.
 * Ereignisse nach dem Ende (upTo bzw. durationSeconds) fließen nicht ein.
 */
export function buildTimeSeries(
  log: CombatLog,
  selection: StatisticsSelection,
  options: TimeSeriesOptions = {}
): TimeSeries {
  assertValidCombatLog(log);

  const step = options.step !== undefined && Number.isFinite(options.step) && options.step > 0 ? options.step : DEFAULT_STATISTICS_STEP_SECONDS;
  const basis = options.basis ?? "effective";
  const limit = Math.max(options.upTo ?? log.durationSeconds, 0);
  const bucketCount = Math.ceil(limit / step);
  const times = Array.from({ length: bucketCount + 1 }, (_, index) => index * step);

  const participants = new Map(log.participants.map((participant) => [participant.id, participant]));
  const useSchool = selection.split === "school" && isSplitAvailable(selection);

  const groups =
    selection.group === "team"
      ? log.teams.map((team) => ({ id: team.id, label: team.name, teamId: team.id, participantId: undefined }))
      : log.participants.map((participant) => ({
          id: participant.id,
          label: participant.name,
          teamId: participant.teamId,
          participantId: participant.id as string | undefined,
        }));

  const series: StatisticsSeries[] = groups.flatMap((group) =>
    (useSchool ? DAMAGE_SCHOOLS : [undefined]).map((school) => ({
      key: seriesKey(group.id, school),
      label: school ? `${group.label} ${SCHOOL_LABELS[school]}` : group.label,
      teamId: group.teamId,
      participantId: group.participantId,
      school,
      values: new Array<number>(bucketCount + 1).fill(0),
    }))
  );
  const byKey = new Map(series.map((entry) => [entry.key, entry]));

  for (const event of log.events) {
    if (event.t > limit || !isMetricEvent(event, selection.metric)) continue;

    const owner = participants.get(ownerOf(event, selection.metric));
    if (!owner) continue;
    const groupId = selection.group === "team" ? owner.teamId : owner.id;
    const school = useSchool && event.type === "damage" ? event.school : undefined;
    const target = byKey.get(seriesKey(groupId, school));
    if (!target) continue;

    const bucket = Math.min(Math.ceil(event.t / step), bucketCount);
    target.values[bucket] += basis === "raw" ? event.amount : event.effective;
  }

  for (const entry of series) {
    for (let index = 1; index < entry.values.length; index++) entry.values[index] += entry.values[index - 1];
  }

  return { times, series };
}
