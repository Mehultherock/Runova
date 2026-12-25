import test from "node:test";
import assert from "node:assert/strict";
import { superOverFinalResult } from "./superOver.ts";
import type { MatchConfig } from "../types";
import type { MatchState } from "./scoringEngine.ts";

const config = {
  teamA: { name: "Alpha" }, teamB: { name: "Beta" },
} as MatchConfig;
const state = (firstBatting: "A" | "B", runs1: number, runs2: number) => ({
  firstBatting, innings: [{ runs: runs1 }, { runs: runs2 }],
}) as MatchState;

test("super over connects both teams to the final result", () => {
  assert.equal(superOverFinalResult(config, state("A", 12, 9)), "Alpha won after Super Over");
  assert.equal(superOverFinalResult(config, state("B", 9, 12)), "Alpha won after Super Over");
  assert.equal(superOverFinalResult(config, state("A", 10, 10)), "Match tied after Super Over (10 each)");
});
