import { escapeHtml } from "../../../utils/escapeHtml";
import { formatDuration } from "../core/logCardTime";
import type { LogCardSectionInput, LogEntryTone } from "../LogCard.types";
import type { CombatEvent, CombatLog, CombatParticipant, DamageSchool } from "./domain/combatLog.types";

/**
 * Beispieldaten für Storybook und Dev-Server: zwei Kämpfe als CombatLog.
 * Interne Datei: wird nicht über index.ts exportiert.
 */

/** Gemeinsamer Startzeitpunkt der Beispielkämpfe (UTC) */
export const combatStartedAt = "2026-11-24T20:15:00Z";

/**
 * Ronan gegen den Werwolf: dieselben Ereignisse wie im Kampfbericht der LogCard-Stories
 * (Ronan 100 LP, Werwolf 120 LP). Die Fackel (03:27) zählt als magischer Schaden.
 */
export const combat1v1Log: CombatLog = {
  version: 1,
  startedAt: combatStartedAt,
  durationSeconds: 330,
  teams: [
    { id: "heroes", name: "Helden" },
    { id: "wolves", name: "Werwölfe" },
  ],
  participants: [
    { id: "ronan", name: "Ronan", teamId: "heroes" },
    { id: "werewolf", name: "Werwolf", teamId: "wolves" },
  ],
  events: [
    { t: 64, type: "damage", source: "ronan", target: "werewolf", school: "physical", amount: 14, effective: 14 },
    { t: 72, type: "damage", source: "werewolf", target: "ronan", school: "physical", amount: 9, effective: 9 },
    { t: 138, type: "damage", source: "ronan", target: "werewolf", school: "physical", amount: 18, effective: 18 },
    { t: 150, type: "damage", source: "werewolf", target: "ronan", school: "physical", amount: 22, effective: 22 },
    { t: 187, type: "heal", source: "werewolf", target: "werewolf", amount: 10, effective: 10 },
    { t: 207, type: "damage", source: "ronan", target: "werewolf", school: "magical", amount: 12, effective: 12 },
    { t: 252, type: "damage", source: "ronan", target: "werewolf", school: "physical", amount: 40, effective: 40, crit: true },
    { t: 273, type: "damage", source: "werewolf", target: "ronan", school: "physical", amount: 17, effective: 17 },
    { t: 314, type: "damage", source: "ronan", target: "werewolf", school: "physical", amount: 46, effective: 46 },
  ],
  rewards: { experience: { ronan: 450 }, gold: { ronan: 120 } },
};

/* ------------------------------------------------------------------ */
/* 5 gegen 5                                                           */
/* ------------------------------------------------------------------ */

type Role = "fighter" | "healer" | "shaman";

interface Fighter extends CombatParticipant {
  role: Role;
  maxHp: number;
  school: DamageSchool;
  damage: [number, number];
  /** Sekunden zwischen zwei Aktionen */
  interval: number;
  critChance: number;
  heal?: [number, number];
}

const FIGHTERS: Fighter[] = [
  { id: "ronan", name: "Ronan", teamId: "heroes", role: "fighter", maxHp: 1190, school: "physical", damage: [30, 52], interval: 8, critChance: 0.15 },
  { id: "garrick", name: "Garrick", teamId: "heroes", role: "fighter", maxHp: 1720, school: "physical", damage: [18, 30], interval: 10, critChance: 0.05 },
  { id: "lysa", name: "Lysa", teamId: "heroes", role: "fighter", maxHp: 860, school: "physical", damage: [22, 40], interval: 6, critChance: 0.2 },
  { id: "torben", name: "Torben", teamId: "heroes", role: "fighter", maxHp: 790, school: "magical", damage: [58, 92], interval: 12, critChance: 0.1 },
  { id: "mira", name: "Mira", teamId: "heroes", role: "healer", maxHp: 820, school: "magical", damage: [0, 0], interval: 12, critChance: 0, heal: [90, 156] },
  { id: "fenrir", name: "Fenrir", teamId: "wolves", role: "fighter", maxHp: 1580, school: "physical", damage: [28, 44], interval: 8, critChance: 0.12 },
  { id: "skoll", name: "Skoll", teamId: "wolves", role: "fighter", maxHp: 1090, school: "physical", damage: [20, 34], interval: 6, critChance: 0.15 },
  { id: "hati", name: "Hati", teamId: "wolves", role: "fighter", maxHp: 1090, school: "physical", damage: [20, 34], interval: 6, critChance: 0.15 },
  { id: "ylva", name: "Ylva", teamId: "wolves", role: "shaman", maxHp: 860, school: "magical", damage: [34, 62], interval: 12, critChance: 0.1, heal: [84, 138] },
  { id: "greyback", name: "Greyback", teamId: "wolves", role: "fighter", maxHp: 1290, school: "physical", damage: [24, 38], interval: 8, critChance: 0.1 },
];

/** Deterministischer Zufall (mulberry32), damit die Beispiele bei jedem Start gleich sind */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_SECONDS = 600;

/**
 * Ein simulierter Kampf 5 gegen 5: Helden gegen ein Werwolfrudel mit Heilerin bzw. Schamanin.
 * Es gibt Schaden beider Arten, kritische Treffer, Overkill und Overheal, daher unterscheiden sich amount und effective.
 * Der Kampf endet, wenn ein Team besiegt ist; danach werden Erfahrung und Gold verteilt.
 */
export function createCombat5v5(seed = 11): CombatLog {
  const random = createRandom(seed);
  const randomInt = (min: number, max: number): number => Math.floor(min + random() * (max - min + 1));

  const hp = new Map(FIGHTERS.map((fighter) => [fighter.id, fighter.maxHp]));
  const nextAt = new Map(FIGHTERS.map((fighter) => [fighter.id, 1 + Math.floor(random() * fighter.interval)]));
  const alive = (fighter: Fighter): boolean => (hp.get(fighter.id) ?? 0) > 0;
  const events: CombatEvent[] = [];

  let lastSecond = 0;
  for (let t = 1; t <= MAX_SECONDS; t++) {
    for (const fighter of FIGHTERS) {
      if (!alive(fighter) || (nextAt.get(fighter.id) ?? 0) > t) continue;
      nextAt.set(fighter.id, t + fighter.interval + randomInt(-1, 1));

      const allies = FIGHTERS.filter((other) => other.teamId === fighter.teamId && alive(other));
      const enemies = FIGHTERS.filter((other) => other.teamId !== fighter.teamId && alive(other));
      if (enemies.length === 0) break;

      // Heilung zuerst, wenn jemand deutlich verletzt ist (Heilerin: nur wenn jemand unter 80 %, Schamanin unter 60 %)
      if (fighter.heal) {
        const threshold = fighter.role === "healer" ? 0.8 : 0.6;
        const wounded = allies
          .filter((ally) => (hp.get(ally.id) ?? 0) / ally.maxHp < threshold)
          .sort((a, b) => (hp.get(a.id) ?? 0) / a.maxHp - (hp.get(b.id) ?? 0) / b.maxHp)[0];
        if (wounded) {
          const amount = randomInt(fighter.heal[0], fighter.heal[1]);
          const missing = wounded.maxHp - (hp.get(wounded.id) ?? 0);
          const effective = Math.min(amount, missing);
          hp.set(wounded.id, (hp.get(wounded.id) ?? 0) + effective);
          events.push({ t, type: "heal", source: fighter.id, target: wounded.id, amount, effective });
          lastSecond = t;
          continue;
        }
        if (fighter.role === "healer") continue;
      }

      // Ziel: mit 40 % der schwächste Gegner, sonst zufällig
      const weakest = [...enemies].sort((a, b) => (hp.get(a.id) ?? 0) - (hp.get(b.id) ?? 0))[0];
      const target = random() < 0.4 ? weakest! : enemies[randomInt(0, enemies.length - 1)]!;
      const crit = random() < fighter.critChance;
      const base = randomInt(fighter.damage[0], fighter.damage[1]);
      const amount = crit ? Math.round(base * 1.8) : base;
      const effective = Math.min(amount, hp.get(target.id) ?? 0);
      hp.set(target.id, (hp.get(target.id) ?? 0) - effective);
      events.push({
        t,
        type: "damage",
        source: fighter.id,
        target: target.id,
        school: fighter.school,
        amount,
        effective,
        ...(crit ? { crit: true } : {}),
      });
      lastSecond = t;
    }

    const teamsAlive = new Set(FIGHTERS.filter(alive).map((fighter) => fighter.teamId));
    if (teamsAlive.size < 2) break;
  }

  const log: CombatLog = {
    version: 1,
    startedAt: combatStartedAt,
    durationSeconds: lastSecond,
    teams: [
      { id: "heroes", name: "Helden" },
      { id: "wolves", name: "Werwolfrudel" },
    ],
    participants: FIGHTERS.map(({ id, name, teamId }) => ({ id, name, teamId })),
    events,
  };
  return { ...log, rewards: distributeRewards(log, FIGHTERS.filter(alive)[0]?.teamId) };
}

/**
 * Verteilt nach Kampfende Erfahrung und Gold auf die Teilnehmer des Siegerteams, im Verhältnis zu ihrem Beitrag
 * (angewendeter Schaden plus Heilung). Der Rest der Rundung geht an den Teilnehmer mit dem größten Beitrag.
 */
function distributeRewards(log: CombatLog, winnerTeamId: string | undefined, experiencePool = 3000, goldPool = 840) {
  const winners = log.participants.filter((participant) => participant.teamId === winnerTeamId);
  const contribution = new Map(winners.map((participant) => [participant.id, 0]));
  for (const event of log.events) {
    if (contribution.has(event.source)) contribution.set(event.source, (contribution.get(event.source) ?? 0) + event.effective);
  }
  const total = [...contribution.values()].reduce((sum, value) => sum + value, 0);

  const share = (pool: number): Record<string, number> => {
    const result: Record<string, number> = {};
    let assigned = 0;
    for (const [id, value] of contribution) {
      result[id] = total > 0 ? Math.floor((pool * value) / total) : 0;
      assigned += result[id];
    }
    const best = [...contribution.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (best && result[best] !== undefined) result[best] += pool - assigned;
    return result;
  };

  return { experience: share(experiencePool), gold: share(goldPool) };
}

/* ------------------------------------------------------------------ */
/* Log-Zeilen aus den Ereignissen                                      */
/* ------------------------------------------------------------------ */

const SCHOOL_TEXT: Record<DamageSchool, string> = { physical: "physischen", magical: "magischen" };

/** Log-Zeilen zu den Ereignissen, eine Section je Minute (so entsteht der Bericht passend zu den Statistiken) */
export function sectionsFromCombatLog(log: CombatLog): LogCardSectionInput[] {
  const names = new Map(log.participants.map((participant) => [participant.id, participant.name]));
  const teamOf = new Map(log.participants.map((participant) => [participant.id, participant.teamId]));
  const heroTeam = log.teams[0]?.id;

  const sections = new Map<number, LogCardSectionInput>();
  for (const event of log.events) {
    const minute = Math.floor(event.t / 60);
    const section = sections.get(minute) ?? { title: `Minute ${minute + 1}`, entries: [] };
    sections.set(minute, section);

    const source = names.get(event.source) ?? event.source;
    const target = names.get(event.target) ?? event.target;
    let message: string;
    let tone: LogEntryTone;
    if (event.type === "damage") {
      message = `${source} trifft ${target} mit ${SCHOOL_TEXT[event.school]} Schaden für ${event.effective}${event.crit ? " (kritisch)" : ""}.`;
      tone = teamOf.get(event.target) === heroTeam ? "danger" : "success";
    } else {
      message =
        event.source === event.target
          ? `${source} heilt sich um ${event.effective}.`
          : `${source} heilt ${target} um ${event.effective}.`;
      tone = "default";
    }
    section.entries = [...(section.entries ?? []), { time: formatDuration(event.t), message, tone }];
  }
  return [...sections.entries()].sort((a, b) => a[0] - b[0]).map(([, section]) => section);
}

export const combat5v5Log: CombatLog = createCombat5v5();

/**
 * Stand eines Kampfes nach seconds Sekunden, so wie ein Server ihn während des Kampfes ausliefern würde:
 * nur die bisherigen Ereignisse, die Dauer wächst mit der Zeit, Belohnungen gibt es erst am Ende.
 */
export function combatLogUpTo(log: CombatLog, seconds: number): CombatLog {
  const finished = seconds >= log.durationSeconds;
  const { rewards, ...rest } = log;
  return {
    ...rest,
    durationSeconds: finished ? log.durationSeconds : Math.max(0, Math.floor(seconds)),
    events: log.events.filter((event) => event.t <= seconds),
    ...(finished && rewards ? { rewards } : {}),
  };
}

/** Inhalt des Tabs "Ergebnis": Erfahrung und Gold je Teilnehmer nach Kampfende (fertiges HTML) */
export function resultHtmlFromRewards(log: CombatLog): string {
  if (!log.rewards) return "";
  const rewards = log.rewards;
  const rows = log.participants
    .filter((participant) => participant.id in rewards.experience || participant.id in rewards.gold)
    .map(
      (participant) =>
        `<tr><td class="py-1 pr-4">${escapeHtml(participant.name)}</td><td class="py-1 pr-4 text-right tabular-nums">${(rewards.experience[participant.id] ?? 0).toLocaleString("de-DE")}</td><td class="py-1 text-right tabular-nums">${(rewards.gold[participant.id] ?? 0).toLocaleString("de-DE")}</td></tr>`
    )
    .join("");
  return `<table class="w-full px-6 text-sm"><thead><tr class="text-muted-foreground text-left"><th class="pb-1 pr-4 font-medium">Teilnehmer</th><th class="pb-1 pr-4 text-right font-medium">Erfahrung</th><th class="pb-1 text-right font-medium">Gold</th></tr></thead><tbody>${rows}</tbody></table>`;
}
