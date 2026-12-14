import type { MatchPerformance } from "@/types";

export interface H2H {
  meetings: number;
  aRuns: number;
  bRuns: number;
  aWickets: number;
  bWickets: number;
  aBest: number;
  bBest: number;
}

const key = (p: MatchPerformance) => `${p.matchTitle}|${p.date}`;

/** Head-to-head figures derived only from performances recorded in real matches. */
export function headToHead(a: MatchPerformance[], b: MatchPerformance[]): H2H {
  const aBy = new Map(a.map((p) => [key(p), p]));
  const bBy = new Map(b.map((p) => [key(p), p]));
  const shared = [...aBy.keys()].filter((k) => bBy.has(k));
  const out: H2H = { meetings: shared.length, aRuns: 0, bRuns: 0, aWickets: 0, bWickets: 0, aBest: 0, bBest: 0 };
  for (const k of shared) {
    const x = aBy.get(k)!, y = bBy.get(k)!;
    out.aRuns += x.batting?.runs ?? 0;
    out.bRuns += y.batting?.runs ?? 0;
    out.aWickets += x.bowling?.wickets ?? 0;
    out.bWickets += y.bowling?.wickets ?? 0;
    out.aBest = Math.max(out.aBest, x.batting?.runs ?? 0);
    out.bBest = Math.max(out.bBest, y.batting?.runs ?? 0);
  }
  return out;
}
