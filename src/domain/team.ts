import { replayMatchEvents } from "@/domain/scoringEngine";
import type { ID, MatchPerformance, Match, Player, Team, TeamRole } from "@/types";

/** Team permission checks shared by the workspace and the live scorer. */
export function rolesForPlayer(team: Team, playerId?: string, phone?: string, players: Player[] = []): TeamRole[] {
  if (!playerId && !phone) return [];
  const member = team.members.find((m) => m.playerId === playerId || (phone && players.find((p) => p.id === m.playerId)?.phone === phone));
  return member?.roles ?? [];
}

export function canScoreTeam(roles: TeamRole[]): boolean {
  return roles.some((r) => ["Owner", "Admin", "Scorer", "Captain"].includes(r));
}

export function canManageTeam(roles: TeamRole[]): boolean {
  return roles.some((r) => ["Owner", "Admin", "Manager", "Captain"].includes(r));
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 3).map((w) => w[0]?.toUpperCase() ?? "").join("");
}

/** Builds an SVG logo from initials and jersey colours. No external asset required. */
export function generateLogo(name: string, primary = "#0B1220", secondary = "#C7F000"): string {
  const text = initials(name).slice(0, 3);
  const safe = (s: string) => s.replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="${safe(primary)}"/><rect x="8" y="8" width="112" height="112" rx="22" fill="none" stroke="${safe(secondary)}" stroke-width="3"/><text x="64" y="82" font-family="Arial,sans-serif" font-size="${text.length > 2 ? 42 : 56}" font-weight="800" text-anchor="middle" fill="${safe(secondary)}">${safe(text)}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function similarTeamNames(name: string, city: string, teams: Team[], excludeId?: string): Team[] {
  const target = name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "");
  const targetCity = city.trim().toLowerCase();
  const words = target.split(/\s+/).filter((w) => w.length > 3);
  return teams.filter((t) => t.id !== excludeId && (
    t.name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "") === target ||
    (targetCity && t.city.trim().toLowerCase() === targetCity && words.some((w) => t.name.toLowerCase().includes(w)))
  ));
}

export interface TeamInsights {
  matches: number;
  won: number;
  lost: number;
  tied: number;
  winPercent: number;
  streak: string;
  topScorer: { name: string; runs: number } | null;
  topWicketTaker: { name: string; wickets: number } | null;
  bowlerShortage: boolean;
  keeperShortage: boolean;
  openerShortage: boolean;
  reliability: number;
}

export function teamInsights(
  team: Team, players: Player[], performances: MatchPerformance[], matches: Match[],
): TeamInsights {
  const teamMatches = matches.filter((m) =>
    m.status === "completed" && (m.config.teamA.teamId === team.id || m.config.teamB.teamId === team.id));
  let won = 0, lost = 0, tied = 0;
  const outcomes: string[] = [];
  teamMatches.forEach((m) => {
    const state = replayMatchEvents(m.config, m.events);
    const firstTeam = state.firstBatting === "A" ? m.config.teamA.name : m.config.teamB.name;
    const ownRuns = firstTeam === m.config.teamA.name ? state.innings[0].runs : state.innings[1].runs;
    const oppRuns = firstTeam === m.config.teamA.name ? state.innings[1].runs : state.innings[0].runs;
    if (ownRuns === oppRuns) { tied += 1; outcomes.push("T"); }
    else if (ownRuns > oppRuns) { won += 1; outcomes.push("W"); }
    else { lost += 1; outcomes.push("L"); }
  });
  const recent = outcomes.slice(-5).reverse();
  let streakCount = 0;
  for (const r of recent) { if (r === recent[0]) streakCount += 1; else break; }

  const roster = team.playerIds.map((id) => players.find((p) => p.id === id)).filter(Boolean) as Player[];
  const playerNames = new Set(roster.map((p) => p.name));
  const relevant = performances.filter((p) => playerNames.has(players.find((pl) => pl.id === p.playerId)?.name ?? ""));
  const runsBy = new Map<string, number>();
  const wicketsBy = new Map<string, number>();
  relevant.forEach((p) => {
    const name = players.find((pl) => pl.id === p.playerId)?.name ?? "Unknown";
    if (p.batting) runsBy.set(name, (runsBy.get(name) ?? 0) + p.batting.runs);
    if (p.bowling) wicketsBy.set(name, (wicketsBy.get(name) ?? 0) + p.bowling.wickets);
  });
  const top = (map: Map<string, number>) => {
    const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
    return entries.length ? { name: entries[0][0], value: entries[0][1] } : null;
  };
  const topRuns = top(runsBy), topWickets = top(wicketsBy);

  const bowlers = roster.filter((p) => p.role === "Bowler" || p.role === "All-rounder").length;
  const keepers = roster.filter((p) => p.role === "Wicketkeeper").length;
  const openers = team.members.filter((m) => m.preferredPosition === "Opener").length;
  const reliability = team.members.length
    ? Math.round(team.members.reduce((sum, m) => sum + (m.total ? (m.present / m.total) * 100 : 0), 0) / team.members.length)
    : 0;

  return {
    matches: teamMatches.length, won, lost, tied,
    winPercent: teamMatches.length ? Math.round((won / teamMatches.length) * 100) : 0,
    streak: recent.length ? `${recent[0] === "W" ? "Won" : recent[0] === "L" ? "Lost" : "Tied"} ${streakCount} in a row` : "No completed matches",
    topScorer: topRuns ? { name: topRuns.name, runs: topRuns.value } : null,
    topWicketTaker: topWickets ? { name: topWickets.name, wickets: topWickets.value } : null,
    bowlerShortage: bowlers < 5, keeperShortage: keepers < 1, openerShortage: openers < 2,
    reliability,
  };
}

export function teamH2H(team: Team, opponent: Team, performances: MatchPerformance[]): { meetings: number; runsFor: number; runsAgainst: number } {
  const names = new Set([team.name, opponent.name]);
  const relevant = performances.filter((p) => names.has(p.team));
  return {
    meetings: new Set(relevant.map((p) => p.matchTitle)).size,
    runsFor: relevant.filter((p) => p.team === team.name).reduce((s, p) => s + (p.batting?.runs ?? 0), 0),
    runsAgainst: relevant.filter((p) => p.team === opponent.name).reduce((s, p) => s + (p.batting?.runs ?? 0), 0),
  };
}

export function icsForTeam(team: Team, matches: Match[]): string {
  const events = matches
    .filter((m) => m.config.teamA.teamId === team.id || m.config.teamB.teamId === team.id)
    .map((m) => {
      const start = `${m.config.date.replace(/-/g, "")}T${m.config.time.replace(":", "")}00`;
      return ["BEGIN:VEVENT", `UID:${m.id}@runova`, `DTSTART:${start}`, `SUMMARY:${m.config.title}`, `LOCATION:${m.config.venue}`, "END:VEVENT"].join("\r\n");
    });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RUNOVA//Team Calendar//EN", ...events, "END:VCALENDAR"].join("\r\n");
}

export function downloadFile(name: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

export const qaToken = (id: ID) => id.slice(0, 6).toUpperCase();
