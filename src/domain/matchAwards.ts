import type { MatchConfig } from "@/types";
import type { MatchState } from "@/domain/scoringEngine";
import { matchHighlights } from "@/domain/insights";
import { hasHatTrick } from "@/domain/badges";
import type { Match } from "@/types";

export interface MatchAward { name: string; title: string; detail: string; score: number }

export function matchAwards(state: MatchState, config: MatchConfig, matches: Match[] = []): {
  playerOfMatch: MatchAward | null;
  fighter: MatchAward | null;
  starHeroes: MatchAward[];
  ranking: MatchAward[];
  unlockedBadges: { name: string; badge: string }[];
} {
  const rows = new Map<string, { name: string; runs: number; balls: number; wickets: number; conceded: number; fours: number; sixes: number }>();
  const add = (name: string) => {
    if (!rows.has(name)) rows.set(name, { name, runs: 0, balls: 0, wickets: 0, conceded: 0, fours: 0, sixes: 0 });
    return rows.get(name)!;
  };
  state.innings.forEach((inn) => {
    inn.batters.forEach((b) => {
      if (!b.balls && !b.runs) return;
      const r = add(b.name); r.runs += b.runs; r.balls += b.balls; r.fours += b.fours; r.sixes += b.sixes;
    });
    inn.bowlers.forEach((b) => {
      if (!b.balls) return;
      const r = add(b.name); r.wickets += b.wickets; r.conceded += b.runs;
    });
  });
  const ranked = [...rows.values()].map((r) => ({
    ...r,
    score: Math.max(0, r.runs + r.fours * 2 + r.sixes * 3 + r.wickets * 22 - r.conceded * 0.5),
    impact: r.runs / Math.max(1, r.balls) * 100 + r.wickets * 12,
  })).sort((a, b) => b.score - a.score);

  const pom = ranked[0];
  const fighter = [...ranked].sort((a, b) => b.impact - a.impact)[0];
  const heroes = ranked.slice(0, 3).map((r) => ({
    name: r.name, title: "Star Hero", detail: `${r.runs} runs · ${r.wickets} wickets`, score: r.score,
  }));

  const unlockedBadges: { name: string; badge: string }[] = [];
  ranked.forEach((r) => {
    if (r.runs >= 50) unlockedBadges.push({ name: r.name, badge: "Half-Century Club" });
    if (r.runs >= 100) unlockedBadges.push({ name: r.name, badge: "Ton King" });
    if (r.wickets >= 5) unlockedBadges.push({ name: r.name, badge: "Five-Alarm Fire" });
  });
  if (matches.length && pom) {
    const player = matches.flatMap((m) => [m.config.teamA.players, m.config.teamB.players]).flat().find((p) => p.name === pom.name);
    if (player?.playerId) {
      // Hat-trick is checked against the player's recorded matches when available.
      const others = matches.filter((m) => m.config.title === config.title);
      if (others.length && hasHatTrick(pom.name, others)) unlockedBadges.push({ name: pom.name, badge: "Hat-Trick Hero" });
    }
  }
  void matchHighlights;
  return {
    playerOfMatch: pom ? { name: pom.name, title: "Player of the Match", detail: `${pom.runs} runs · ${pom.wickets} wickets`, score: pom.score } : null,
    fighter: fighter ? { name: fighter.name, title: "Fighter of the Match", detail: `Impact ${fighter.impact.toFixed(1)} · ${fighter.runs} runs · ${fighter.wickets} wickets`, score: fighter.score } : null,
    starHeroes: heroes,
    ranking: ranked.map((r) => ({ name: r.name, title: "MVP", detail: `${r.runs} runs · ${r.wickets} wickets · ${r.fours} fours · ${r.sixes} sixes`, score: r.score })),
    unlockedBadges,
  };
}
