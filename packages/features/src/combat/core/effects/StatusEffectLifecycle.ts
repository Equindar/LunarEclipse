import { DomainError } from "../errors/DomainError";
import { EffectTick, PendingEffect, StatusEffect, StatusEffectDefinition } from "./StatusEffect.types";

export interface Window { from: number; to: number } // (from, to]

/** Moment-Regel: strikt, gleichzeitige Aktionen sehen einander nicht */
export const isActiveAt = (e: StatusEffect, t: number) => e.appliedAt < t && t < e.expiresAt;

/** Ticks bei appliedAt + k * T, jeder Tick ist ein Ereignis mit eigenem Zeitstempel */
export function tickTimes(e: StatusEffect, def: StatusEffectDefinition, w: Window): number[] {
  const T = def.tickEveryMs;
  if (!T) return [];
  const kMax = Math.floor((e.expiresAt - e.appliedAt) / T);
  const kMin = Math.max(1, Math.floor((w.from - e.appliedAt) / T) + 1);
  const kLast = Math.min(kMax, Math.floor((w.to - e.appliedAt) / T));
  const out: number[] = [];
  for (let k = kMin; k <= kLast; k++) out.push(e.appliedAt + k * T);
  return out;
}

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0); // kein localeCompare

export function commitEffects(
  current: readonly StatusEffect[],
  pending: readonly PendingEffect[],
  defs: ReadonlyMap<string, StatusEffectDefinition>,
  w: Window,
): { effects: StatusEffect[]; ticks: EffectTick[] } {
  const live = [...current];

  // deterministische Reihenfolge: Zeit, dann Quelle
  const ordered = [...pending].sort((a, b) => a.at - b.at || byId(a.source, b.source));
  for (const p of ordered) {
    const def = defs.get(p.definitionId);
    if (!def) throw new DomainError(`Unbekannter Effekt '${p.definitionId}'`);

    const alive = live.filter((e) => e.definitionId === def.id && e.expiresAt > p.at);
    const expiresAt = p.at + def.durationMs;
    const fresh: StatusEffect = {
      definitionId: def.id, source: p.source, appliedAt: p.at, expiresAt, appliedInRound: p.round,
    };

    const canAddStack = def.stacking === 'stack' && alive.length < (def.maxStacks ?? Infinity);
    if (alive.length === 0 || canAddStack) { live.push(fresh); continue; }
    if (def.stacking === 'ignore') continue;

    // refresh, oder 'stack' am Limit: Instanz mit frühestem Ablauf verlängern
    const target = alive.reduce((a, b) => (b.expiresAt < a.expiresAt ? b : a));
    live[live.indexOf(target)] = { ...target, expiresAt: Math.max(target.expiresAt, expiresAt) };
  }

  // Ticks erst nach dem Einfügen: auch Effekte aus dieser Runde ticken noch im selben Fenster
  const ticks = live
    .flatMap((e) =>
      tickTimes(e, defs.get(e.definitionId)!, w).map((at) => ({ definitionId: e.definitionId, source: e.source, at })),
    )
    .sort((a, b) => a.at - b.at || byId(a.source, b.source));

  return { effects: live.filter((e) => e.expiresAt > w.to), ticks };
}
