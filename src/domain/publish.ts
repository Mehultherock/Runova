import { replayMatchEvents } from "@/domain/scoringEngine";
import { store } from "@/data/store";
import type { Match, MatchPerformance, MatchResult, RunovaData } from "@/types";

/** Publishes a completed match's verified figures into player performance records. */
export function publishMatchToPassports(match: Match, data: RunovaData): number {
  const snapshot = store.getSnapshot() ?? data;
  const state = replayMatchEvents(match.config, match.events);
  const cfg = match.config;
  const result: MatchResult = state.result?.includes("tied") ? "Tied"
    : state.result?.includes(cfg.teamA.name) ? "Won" : "Lost";
  const resolve = (name: string, playerId?: string): string | null => {
    const found = snapshot.players.find((p) => p.id === playerId || p.name === name);
    if (found) return found.id;
    const created = store.addPlayer({
      name: name.replace(/\s*\(unregistered\)\s*/i, "").trim() || name,
      role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None",
      unclaimed: /\(unregistered\)/i.test(name),
    });
    return created.id;
  };
  const records: Omit<MatchPerformance, "id">[] = [];
  [0, 1].forEach((index) => {
    const inn = state.innings[index];
    const teamName = index === 0 ? cfg.teamA.name : cfg.teamB.name;
    const opponent = index === 0 ? cfg.teamB.name : cfg.teamA.name;
    inn.batters.forEach((b) => {
      if (!b.balls && !b.runs) return;
      const playerId = resolve(b.name, b.playerId);
      if (!playerId) return;
      records.push({
        playerId, matchTitle: cfg.title, date: cfg.date, format: cfg.format,
        team: teamName, opponent, result: result === "Tied" ? "Tied" : "No result",
        batting: { runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, notOut: !b.out },
      });
    });
    inn.bowlers.forEach((b) => {
      if (!b.balls) return;
      const playerId = resolve(b.name, b.playerId);
      if (!playerId) return;
      records.push({
        playerId, matchTitle: cfg.title, date: cfg.date, format: cfg.format,
        team: opponent, opponent: teamName, result: "No result",
        bowling: { balls: b.balls, runsConceded: b.runs, wickets: b.wickets },
      });
    });
  });
  const existing = new Set(
    snapshot.performances.filter((p) => p.matchTitle === cfg.title).map((p) => `${p.playerId}|${p.batting ? "bat" : "bowl"}`),
  );
  let added = 0;
  records.forEach((r) => {
    const key = `${r.playerId}|${r.batting ? "bat" : "bowl"}`;
    if (existing.has(key)) return;
    store.addPerformance(r); existing.add(key); added += 1;
  });
  return added;
}
