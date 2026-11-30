import type { MatchPerformance, Player } from "@/types";

export interface StyleTag { playerId: string; label: string; sample: number; method: string }

type Vector = { id: string; sr: number; boundary: number; dot: number; economy: number; wicketsPerOver: number; runsPerInnings: number };

function vectorFor(player: Player, rows: MatchPerformance[]): Vector {
  const own = rows.filter((p) => p.playerId === player.id);
  const bat = own.filter((p) => p.batting && p.batting.balls > 0);
  const runs = bat.reduce((s, p) => s + p.batting!.runs, 0);
  const balls = bat.reduce((s, p) => s + p.batting!.balls, 0);
  const fours = bat.reduce((s, p) => s + p.batting!.fours, 0);
  const sixes = bat.reduce((s, p) => s + p.batting!.sixes, 0);
  const bowl = own.filter((p) => p.bowling && p.bowling.balls > 0);
  const overs = bowl.reduce((s, p) => s + p.bowling!.balls, 0) / 6;
  const wickets = bowl.reduce((s, p) => s + p.bowling!.wickets, 0);
  const conceded = bowl.reduce((s, p) => s + p.bowling!.runsConceded, 0);
  return {
    id: player.id,
    sr: balls ? (runs / balls) * 100 : 0,
    boundary: runs ? ((fours * 4 + sixes * 6) / runs) * 100 : 0,
    dot: balls ? Math.max(0, (balls - (fours + sixes + runs)) / balls) * 100 : 0,
    economy: overs ? conceded / overs : 0,
    wicketsPerOver: overs ? wickets / overs : 0,
    runsPerInnings: bat.length ? runs / bat.length : 0,
  };
}

const BATTER_LABELS = ["Accumulator", "Classicist", "Steady Batter", "Hard Hitter", "Destroyer"];
const BOWLER_LABELS = ["Aspirant", "Economist", "Wildcard", "Spearhead"];

/** Deterministic k-means (k=4) over real per-player feature vectors. Insufficient samples return null. */
export function styleTags(players: Player[], performances: MatchPerformance[]): StyleTag[] {
  const innings = performances.filter((p) => p.batting).length;
  if (players.length < 4 || innings < 8) return [];
  const vectors = players.map((p) => vectorFor(p, performances));
  const sorted = [...vectors].sort((a, b) => a.sr - b.sr);
  const step = Math.max(1, Math.floor(sorted.length / 4));
  let centroids = [0, 1, 2, 3].map((i) => {
    const v = sorted[Math.min(sorted.length - 1, i * step + Math.floor(step / 2))];
    return [v.sr, v.boundary, v.dot, v.economy, v.wicketsPerOver, v.runsPerInnings];
  });
  const dist = (v: number[], c: number[]) => v.reduce((s, x, i) => s + (x - c[i]) ** 2, 0);
  let assignment: number[] = vectors.map(() => 0);
  for (let iter = 0; iter < 12; iter++) {
    assignment = vectors.map((v) => {
      const arr = [v.sr, v.boundary, v.dot, v.economy, v.wicketsPerOver, v.runsPerInnings];
      let best = 0, bestD = Infinity;
      centroids.forEach((c, i) => { const d = dist(arr, c); if (d < bestD) { bestD = d; best = i; } });
      return best;
    });
    centroids = centroids.map((_, k) => {
      const members = vectors.filter((_, i) => assignment[i] === k);
      if (!members.length) return centroids[k];
      return [0, 1, 2, 3, 4, 5].map((dim) =>
        members.reduce((s, m) => s + [m.sr, m.boundary, m.dot, m.economy, m.wicketsPerOver, m.runsPerInnings][dim], 0) / members.length,
      );
    });
  }
  return vectors.map((v, i) => {
    const c = centroids[assignment[i]];
    const batting = c[0] >= 135 || c[1] >= 45 ? BATTER_LABELS[4] : c[0] >= 110 ? BATTER_LABELS[3] : c[5] >= 25 ? BATTER_LABELS[1] : BATTER_LABELS[0];
    const bowling = c[4] >= 1.1 ? BOWLER_LABELS[3] : c[3] <= 6.5 ? BOWLER_LABELS[1] : BOWLER_LABELS[2];
    return {
      playerId: v.id,
      label: `${batting} · ${bowling}`,
      sample: performances.filter((p) => p.playerId === v.id).length,
      method: "k-means (k=4) on verified innings",
    };
  });
}
