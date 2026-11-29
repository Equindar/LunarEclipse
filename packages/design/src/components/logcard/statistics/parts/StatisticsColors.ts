
import type { ChartConfig } from "../../../../ui/chart";
import type { CombatLog } from "../domain/combatLog.types";
import type { StatisticsSelection, StatisticsSeries } from "../domain/combatStatistics";

/**
 * Farben der Reihen: Teams und Arten nutzen die Chart-Farben des Themes (--chart-1 bis --chart-5),
 * Teilnehmer bekommen je Team eine Farbfamilie in unterschiedlicher Helligkeit (für light und dark getrennt).
 * Interne Datei: wird nicht über index.ts exportiert.
 */

const CHART_COLOR_COUNT = 5;
/** Farbton je Team (Index des Teams), danach wiederholt */
const TEAM_HUES = [215, 15, 150, 285, 45];
const LIGHT_RANGE: [number, number] = [34, 62];
const DARK_RANGE: [number, number] = [56, 80];

const themeColor = (slot: number): string => `var(--chart-${(slot % CHART_COLOR_COUNT) + 1})`;

const hsl = (hue: number, lightness: number): string => `hsl(${hue} 70% ${Math.round(lightness)}%)`;

/** Position von index in [0, count) auf der Skala von start bis end (bei einem Eintrag die Mitte) */
const along = ([start, end]: [number, number], index: number, count: number): number =>
  count > 1 ? start + ((end - start) * index) / (count - 1) : (start + end) / 2;

/** Chart-Konfiguration (Label und Farbe je Reihe) für die berechneten Reihen */
export function buildStatisticsConfig(
  series: StatisticsSeries[],
  log: CombatLog,
  selection: StatisticsSelection
): ChartConfig {
  const teamIndex = new Map(log.teams.map((team, index) => [team.id, index]));
  const config: ChartConfig = {};

  for (const entry of series) {
    const team = teamIndex.get(entry.teamId) ?? 0;

    if (selection.group === "team") {
      // Je Team eine Farbe; bei der Aufteilung nach Art bekommt jede Art ihre eigene
      const slot = entry.school ? team * 2 + (entry.school === "magical" ? 1 : 0) : team;
      config[entry.key] = { label: entry.label, color: themeColor(slot) };
      continue;
    }

    const members = log.participants.filter((participant) => participant.teamId === entry.teamId);
    const position = Math.max(
      members.findIndex((member) => member.id === entry.participantId),
      0
    );
    const hue = TEAM_HUES[team % TEAM_HUES.length]!;
    config[entry.key] = {
      label: entry.label,
      theme: {
        light: hsl(hue, along(LIGHT_RANGE, position, members.length)),
        dark: hsl(hue, along(DARK_RANGE, position, members.length)),
      },
    };
  }

  return config;
}
