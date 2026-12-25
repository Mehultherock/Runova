import type { MatchConfig } from "@/types";
import type { MatchState } from "@/domain/scoringEngine";

/** Final result of a tied match after its linked Super Over finishes. */
export function superOverFinalResult(parent: MatchConfig, superState: MatchState): string {
  const firstTeam = superState.firstBatting === "A" ? parent.teamA.name : parent.teamB.name;
  const secondTeam = firstTeam === parent.teamA.name ? parent.teamB.name : parent.teamA.name;
  const a = superState.innings[0].runs;
  const b = superState.innings[1].runs;
  if (a === b) return `Match tied after Super Over (${a} each)`;
  return `${a > b ? firstTeam : secondTeam} won after Super Over`;
}
