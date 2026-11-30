import type { MatchPerformance, Player } from "@/types";

export interface BattingCareer {
  matches: number;
  innings: number;
  runs: number;
  notOuts: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  highestScore: number;
  average: number | null;
  strikeRate: number | null;
  boundaryPercent: number | null;
  thirties: number;
  fifties: number;
  hundreds: number;
  ducks: number;
}

export interface BowlingCareer {
  matches: number;
  innings: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  average: number | null;
  strikeRate: number | null;
  economy: number | null;
  bestWickets: number;
  threeWickets: number;
  fiveWickets: number;
}

export interface FieldingCareer {
  matches: number;
  catches: number;
  runOuts: number;
  stumpings: number;
}

export interface CareerStats {
  matches: number;
  batting: BattingCareer;
  bowling: BowlingCareer;
  fielding: FieldingCareer;
  recentForm: { id: string; label: string; runs: number; wickets: number }[];
}

const round = (value: number, places = 2) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export function calculateCareerStats(
  player: Player,
  performances: MatchPerformance[],
): CareerStats {
  const own = performances.filter((p) => p.playerId === player.id);
  const battingInnings = own.filter((p) => p.batting && p.batting.balls > 0);
  const bowlingInnings = own.filter((p) => p.bowling && p.bowling.balls > 0);

  const runs = battingInnings.reduce((sum, p) => sum + (p.batting?.runs ?? 0), 0);
  const notOuts = battingInnings.filter((p) => p.batting?.notOut).length;
  const ballsFaced = battingInnings.reduce((sum, p) => sum + (p.batting?.balls ?? 0), 0);
  const fours = battingInnings.reduce((sum, p) => sum + (p.batting?.fours ?? 0), 0);
  const sixes = battingInnings.reduce((sum, p) => sum + (p.batting?.sixes ?? 0), 0);
  const dismissedInnings = battingInnings.length - notOuts;

  const ballsBowled = bowlingInnings.reduce((sum, p) => sum + (p.bowling?.balls ?? 0), 0);
  const runsConceded = bowlingInnings.reduce((sum, p) => sum + (p.bowling?.runsConceded ?? 0), 0);
  const wickets = bowlingInnings.reduce((sum, p) => sum + (p.bowling?.wickets ?? 0), 0);

  const batting: BattingCareer = {
    matches: own.length,
    innings: battingInnings.length,
    runs,
    notOuts,
    ballsFaced,
    fours,
    sixes,
    highestScore: battingInnings.reduce((max, p) => Math.max(max, p.batting?.runs ?? 0), 0),
    average: dismissedInnings > 0 ? round(runs / dismissedInnings) : null,
    strikeRate: ballsFaced > 0 ? round((runs / ballsFaced) * 100) : null,
    boundaryPercent: ballsFaced > 0 ? round(((fours * 4 + sixes * 6) / runs) * 100) : null,
    thirties: battingInnings.filter((p) => (p.batting?.runs ?? 0) >= 30 && (p.batting?.runs ?? 0) < 50).length,
    fifties: battingInnings.filter((p) => (p.batting?.runs ?? 0) >= 50 && (p.batting?.runs ?? 0) < 100).length,
    hundreds: battingInnings.filter((p) => (p.batting?.runs ?? 0) >= 100).length,
    ducks: battingInnings.filter((p) => p.batting?.runs === 0 && !p.batting?.notOut).length,
  };
  if (batting.boundaryPercent !== null && !Number.isFinite(batting.boundaryPercent)) {
    batting.boundaryPercent = null;
  }

  const bowling: BowlingCareer = {
    matches: own.length,
    innings: bowlingInnings.length,
    ballsBowled,
    runsConceded,
    wickets,
    average: wickets > 0 ? round(runsConceded / wickets) : null,
    strikeRate: wickets > 0 ? round(ballsBowled / wickets) : null,
    economy: ballsBowled > 0 ? round(runsConceded / (ballsBowled / 6)) : null,
    bestWickets: bowlingInnings.reduce((max, p) => Math.max(max, p.bowling?.wickets ?? 0), 0),
    threeWickets: bowlingInnings.filter((p) => (p.bowling?.wickets ?? 0) >= 3 && (p.bowling?.wickets ?? 0) < 5).length,
    fiveWickets: bowlingInnings.filter((p) => (p.bowling?.wickets ?? 0) >= 5).length,
  };

  const fielding: FieldingCareer = {
    matches: own.length,
    catches: own.reduce((sum, p) => sum + (p.fielding?.catches ?? 0), 0),
    runOuts: own.reduce((sum, p) => sum + (p.fielding?.runOuts ?? 0), 0),
    stumpings: own.reduce((sum, p) => sum + (p.fielding?.stumpings ?? 0), 0),
  };

  const recentForm = [...own]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      label: p.matchTitle,
      runs: p.batting?.runs ?? 0,
      wickets: p.bowling?.wickets ?? 0,
    }));

  return { matches: own.length, batting, bowling, fielding, recentForm };
}
