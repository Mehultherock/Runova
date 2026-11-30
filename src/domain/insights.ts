import type { MatchConfig } from "@/types";
import type { MatchState } from "@/domain/scoringEngine";

export interface MvpResult { name: string; score: number; label: string; reason: string }

/** Transparent impact score — documented formula, no invented data. */
export function matchMvp(state: MatchState, config: MatchConfig): MvpResult | null {
  const candidates = new Map<string, { runs: number; balls: number; fours: number; sixes: number; wickets: number; runsConceded: number; ballsBowled: number; notOut: boolean }>();
  const get = (name: string) => {
    if (!candidates.has(name)) candidates.set(name, { runs: 0, balls: 0, fours: 0, sixes: 0, wickets: 0, runsConceded: 0, ballsBowled: 0, notOut: false });
    return candidates.get(name)!;
  };
  state.innings.forEach((inn) => {
    inn.batters.forEach((b) => {
      if (!b.balls && !b.runs) return;
      const row = get(b.name);
      row.runs += b.runs; row.balls += b.balls; row.fours += b.fours; row.sixes += b.sixes; row.notOut = !b.out;
    });
    inn.bowlers.forEach((b) => {
      if (!b.balls) return;
      const row = get(b.name);
      row.wickets += b.wickets; row.runsConceded += b.runs; row.ballsBowled += b.balls;
    });
  });
  const teamName = (name: string) => [config.teamA, config.teamB].find((t) => t.players.some((p) => p.name === name))?.name ?? "Team";
  const scored = [...candidates.entries()].map(([name, p]) => {
    const batting = p.runs * 1 + p.fours * 2 + p.sixes * 3 + (p.notOut ? 5 : 0);
    const bowling = p.wickets * 22 - p.runsConceded * 0.5;
    const score = Math.max(0, batting + bowling);
    const label = p.wickets > 0 ? `${p.wickets}/${p.runsConceded} · ${p.runs} runs` : `${p.runs} (${p.balls})`;
    return { name, team: teamName(name), score, label, reason: `Batting contribution ${batting.toFixed(1)} + bowling contribution ${bowling.toFixed(1)}` };
  }).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  return { name: scored[0].name, score: scored[0].score, label: scored[0].label, reason: scored[0].reason };
}

export function matchHighlights(state: MatchState, config: MatchConfig): string[] {
  const out: string[] = [];
  state.innings.forEach((inn, i) => {
    const team = i === 0 ? config.teamA.name : config.teamB.name;
    inn.batters.forEach((b) => {
      if (b.runs >= 50) out.push(`${b.name} scored ${b.runs} off ${b.balls} for ${team}`);
      else if (b.runs >= 30) out.push(`${b.name} made a useful ${b.runs} off ${b.balls}`);
    });
    inn.bowlers.forEach((b) => {
      if (b.wickets >= 5) out.push(`${b.name} took ${b.wickets} wickets for ${b.runs} runs`);
      else if (b.wickets >= 3) out.push(`${b.name} claimed ${b.wickets}/${b.runs}`);
    });
    inn.fallOfWickets.forEach((f) => out.push(`Wicket: ${f.batter} at ${f.runs}/${f.over}`));
    const bigOver = inn.allBalls.filter((b) => b.legal).reduce<{ runs: number; index: number }[]>((acc, b, i) => {
      if (i % 6 === 0) acc.push({ runs: 0, index: i / 6 + 1 });
      acc[acc.length - 1].runs += b.runs;
      return acc;
    }, []).sort((a, b) => b.runs - a.runs)[0];
    if (bigOver && bigOver.runs >= 12) out.push(`Over ${bigOver.index} yielded ${bigOver.runs} runs`);
  });
  return out.slice(0, 14);
}

export function deterministicMatchSummary(state: MatchState, config: MatchConfig): string {
  const inn = state.innings;
  const first = config.teamA.name, second = config.teamB.name;
  const topBat = [...inn[0].batters, ...inn[1].batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowl = [...inn[0].bowlers, ...inn[1].bowlers].sort((a, b) => b.wickets - a.wickets)[0];
  const parts = [
    `${config.title}: ${first} ${inn[0].runs}/${inn[0].wickets} from ${Math.floor(inn[0].legalBalls / 6)}.${inn[0].legalBalls % 6} overs`,
    `${second} ${inn[1].runs}/${inn[1].wickets} from ${Math.floor(inn[1].legalBalls / 6)}.${inn[1].legalBalls % 6} overs`,
    state.result ? `Result: ${state.result}.` : "Match in progress.",
  ];
  if (topBat && topBat.runs > 0) parts.push(`${topBat.name} top-scored with ${topBat.runs} off ${topBat.balls}.`);
  if (topBowl && topBowl.wickets > 0) parts.push(`${topBowl.name} was the leading bowler with ${topBowl.wickets}/${topBowl.runs}.`);
  const dots = inn[0].dots + inn[1].dots;
  const boundaries = inn[0].boundaries + inn[1].boundaries;
  if (dots || boundaries) parts.push(`The match had ${boundaries} boundaries and ${dots} dot balls.`);
  return parts.join(" ");
}
