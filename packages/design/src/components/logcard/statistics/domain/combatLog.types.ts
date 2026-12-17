/**
 * Datenmodell eines Kampfes, wie er als JSON gespeichert wird.
 * Quelle der Wahrheit sind die Ereignisse; Zeitreihen und Summen werden daraus berechnet (siehe combatStatistics.ts).
 * Reine Typen ohne HTML und ohne Abhängigkeit zum Rest der UI, damit sich der Ordner domain später unverändert
 * in ein eigenes Paket verschieben lässt.
 */

/** Art des Schadens */
export type DamageSchool = "physical" | "magical";

export interface CombatTeam {
  /** Eindeutige ID (empfohlen: Kleinbuchstaben, Ziffern, "-" und "_", sie landet in CSS-Variablen und DOM-IDs) */
  id: string;
  name: string;
}

export interface CombatParticipant {
  /** Eindeutige ID (empfohlen: Kleinbuchstaben, Ziffern, "-" und "_") */
  id: string;
  name: string;
  /** ID des Teams, zu dem der Teilnehmer gehört */
  teamId: string;
}

interface CombatEventBase {
  /** Sekunden seit dem Start des Kampfes (wie die Deltas der Log-Zeilen) */
  t: number;
  /** ID des Teilnehmers, von dem das Ereignis ausgeht */
  source: string;
  /** ID des Teilnehmers, den das Ereignis trifft (bei Selbstheilung gleich source) */
  target: string;
  /** Rohwert, wie gewürfelt bzw. berechnet */
  amount: number;
  /** Tatsächlich angewendeter Wert: ohne Overkill (Schaden über die verbleibenden Lebenspunkte hinaus) bzw. Overheal */
  effective: number;
}

export interface DamageEvent extends CombatEventBase {
  type: "damage";
  school: DamageSchool;
  /** Kritischer Treffer (nur zur Information, amount enthält ihn bereits) */
  crit?: boolean;
}

export interface HealEvent extends CombatEventBase {
  type: "heal";
}

export type CombatEvent = DamageEvent | HealEvent;

/** Verteilung nach Kampfende: Summe je Teilnehmer, erst mit dem Ende des Kampfes vorhanden */
export interface CombatRewards {
  /** Erfahrung je Teilnehmer-ID */
  experience: Record<string, number>;
  /** Goldwert je Teilnehmer-ID */
  gold: Record<string, number>;
}

export interface CombatLog {
  version: 1;
  /** Startzeitpunkt in UTC als ISO-8601-String, z. B. "2026-11-24T20:15:00Z" */
  startedAt: string;
  /** Dauer in Sekunden (bei laufendem Kampf der bisherige Stand) */
  durationSeconds: number;
  teams: CombatTeam[];
  participants: CombatParticipant[];
  /** Ereignisse in zeitlicher Reihenfolge */
  events: CombatEvent[];
  /** Fehlt, solange der Kampf läuft */
  rewards?: CombatRewards;
}
