import test from "node:test";
import assert from "node:assert/strict";
import { calculateCareerStats } from "./stats.ts";
import type { MatchPerformance, Player } from "../types";

const player: Player = {
  id: "p1",
  name: "Test Player",
  signUpNo: "RNV-1001",
  role: "All-rounder",
  battingStyle: "Right-hand bat",
  bowlingStyle: "Right-arm fast",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const performance = (overrides: Partial<MatchPerformance>): MatchPerformance => ({
  id: Math.random().toString(36).slice(2),
  playerId: "p1",
  matchTitle: "Match",
  date: "2026-01-01",
  format: "T20",
  team: "A",
  opponent: "B",
  result: "Won",
  ...overrides,
});

test("empty history produces null averages and zero gauges", () => {
  const stats = calculateCareerStats(player, []);
  assert.equal(stats.matches, 0);
  assert.equal(stats.batting.average, null);
  assert.equal(stats.batting.strikeRate, null);
  assert.equal(stats.bowling.strikeRate, null);
});

test("batting average excludes not-out innings from dismissals", () => {
  const stats = calculateCareerStats(player, [
    performance({ batting: { runs: 78, balls: 45, fours: 6, sixes: 4, notOut: true } }),
    performance({ batting: { runs: 22, balls: 20, fours: 2, sixes: 0, notOut: false } }),
  ]);
  assert.equal(stats.batting.innings, 2);
  assert.equal(stats.batting.runs, 100);
  assert.equal(stats.batting.notOuts, 1);
  assert.equal(stats.batting.average, 100); // 100 runs / 1 dismissal
  assert.equal(stats.batting.strikeRate, 153.85);
  assert.equal(stats.batting.highestScore, 78);
});

test("not-out-only career leaves average undefined", () => {
  const stats = calculateCareerStats(player, [
    performance({ batting: { runs: 78, balls: 45, fours: 6, sixes: 4, notOut: true } }),
  ]);
  assert.equal(stats.batting.average, null);
  assert.equal(stats.batting.runs, 78);
});

test("bowling strike rate is balls per wicket and economy uses six-ball overs", () => {
  const stats = calculateCareerStats(player, [
    performance({ bowling: { balls: 24, runsConceded: 18, wickets: 3 } }),
    performance({ bowling: { balls: 18, runsConceded: 12, wickets: 1 } }),
  ]);
  assert.equal(stats.bowling.ballsBowled, 42);
  assert.equal(stats.bowling.wickets, 4);
  assert.equal(stats.bowling.average, 7.5);
  assert.equal(stats.bowling.strikeRate, 10.5);
  assert.equal(stats.bowling.economy, 4.29);
});

test("performances for other players are excluded", () => {
  const stats = calculateCareerStats(player, [
    performance({ playerId: "someone-else", batting: { runs: 200, balls: 100, fours: 0, sixes: 0, notOut: false } }),
  ]);
  assert.equal(stats.batting.runs, 0);
  assert.equal(stats.matches, 0);
});
