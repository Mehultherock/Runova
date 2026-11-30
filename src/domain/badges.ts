import { replayMatchEvents } from "@/domain/scoringEngine";
import type { CareerStats } from "@/domain/stats";
import type { Match } from "@/types";

export interface Badge { id: string; label: string; description: string; unlocked: boolean }

const CREDITED = ["bowled", "caught", "caught behind", "caught & bowled", "lbw", "stumped", "hit wicket"];

/** Hat-trick: three consecutive credited wickets by the same bowler in one innings. */
export function hasHatTrick(playerName: string, matches: Match[]): boolean {
  return matches.some((m) => {
    const state = replayMatchEvents(m.config, m.events);
    return state.innings.some((inn) => {
      let bowler = "", streak = 0;
      for (const ball of inn.allBalls) {
        if (!ball.wicket || !CREDITED.includes(ball.wicket)) { bowler = ""; streak = 0; continue; }
        if (ball.bowler === bowler) streak += 1;
        else { bowler = ball.bowler ?? ""; streak = 1; }
        if (streak >= 3 && bowler === playerName) return true;
      }
      return false;
    });
  });
}

export function badgesFor(stats: CareerStats, hatTrick = false): Badge[] {
  const defs: Omit<Badge, "unlocked">[] = [
    { id: "first-match", label: "First Blood", description: "Played your first recorded match" },
    { id: "first-fifty", label: "Half-Century Club", description: "Scored 50 runs in an innings" },
    { id: "century", label: "Ton King", description: "Scored 100 runs in an innings" },
    { id: "five-wicket", label: "Five-Alarm Fire", description: "Took 5 wickets in a match" },
    { id: "three-wicket", label: "Triple Threat", description: "Took 3 wickets in a match" },
    { id: "boundary-hunter", label: "Boundary Beast", description: "20 fours or sixes in career" },
    { id: "steady-hand", label: "Rock Solid", description: "Batting average of 30 or more" },
    { id: "strike-master", label: "Lightning Bat", description: "Batting strike rate of 130 or more" },
    { id: "bowling-ace", label: "Death Bowler", description: "Bowling strike rate under 20" },
    { id: "milestone-500", label: "Half a Thousand", description: "500 career runs" },
    { id: "seasoned", label: "Campaign Veteran", description: "25 recorded matches" },
    { id: "thousand-runs", label: "Run Machine", description: "1,000 career runs" },
    { id: "hundred-matches", label: "Centurion of Caps", description: "100 recorded matches" },
    { id: "hat-trick", label: "Hat-Trick Hero", description: "Three consecutive wickets in one innings" },
  ];
  const checks: Record<string, boolean> = {
    "first-match": stats.matches >= 1,
    "first-fifty": stats.batting.highestScore >= 50,
    century: stats.batting.highestScore >= 100,
    "five-wicket": stats.bowling.bestWickets >= 5,
    "three-wicket": stats.bowling.bestWickets >= 3,
    "boundary-hunter": stats.batting.fours + stats.batting.sixes >= 20,
    "steady-hand": (stats.batting.average ?? 0) >= 30,
    "strike-master": (stats.batting.strikeRate ?? 0) >= 130,
    "bowling-ace": stats.bowling.strikeRate !== null && stats.bowling.strikeRate < 20,
    "milestone-500": stats.batting.runs >= 500,
    seasoned: stats.matches >= 25,
    "thousand-runs": stats.batting.runs >= 1000,
    "hundred-matches": stats.matches >= 100,
    "hat-trick": hatTrick,
  };
  return defs.map((d) => ({ ...d, unlocked: !!checks[d.id] }));
}
