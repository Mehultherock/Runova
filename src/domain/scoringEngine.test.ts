import test from "node:test";
import assert from "node:assert/strict";
import { eligibleBowlers, replayMatchEvents } from "./scoringEngine.ts";
import { allocateOvers, flipFairCoin } from "./matchRules.ts";
import type { DismissalType, MatchConfig, MatchEvent, SquadPlayer } from "../types";

const squad = (prefix: string): SquadPlayer[] =>
  [1, 2, 3, 4, 5].map((i) => ({ name: `${prefix}${i}`, playerId: `${prefix.toLowerCase()}${i}` }));

const config: MatchConfig = {
  title: "Test Match", format: "T20", date: "2026-01-01", time: "18:00", venue: "Ground", region: "City",
  overs: 2, ballType: "Tennis-ball", powerplayOvers: 1, maxOversPerBowler: 2,
  tossWinner: "A", tossDecision: "bat",
  teamA: { name: "Alpha", players: squad("A") },
  teamB: { name: "Beta", players: squad("B") },
};

const delivery = (
  seq: number, runs: number,
  extras: Partial<{ wides: number; noBalls: number; byes: number; legByes: number; penalty: number }> = {},
  wicket?: { type: DismissalType; batterName: string; fielder?: string; newBatter?: string },
): MatchEvent => ({
  kind: "DELIVERY", id: `d${seq}`, seq, innings: 1, at: "2026-01-01T00:00:00Z", runs,
  extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, ...extras },
  wicket,
}) as MatchEvent;

test("ordinary runs rotate strike and count legal balls", () => {
  const state = replayMatchEvents(config, [delivery(1, 1), delivery(2, 2)]);
  const inn = state.innings[0];
  assert.equal(inn.runs, 3);
  assert.equal(inn.legalBalls, 2);
  assert.equal(inn.striker, "A2"); // A1 faced 1 (odd, rotate), A2 faced 2 (even, stays)
  assert.equal(inn.batters[0].runs, 1);
  assert.equal(inn.batters[0].balls, 1);
});

test("wides and no-balls are illegal deliveries and no-balls trigger a free hit", () => {
  const state = replayMatchEvents(config, [delivery(1, 0, { wides: 1 }), delivery(2, 0, { noBalls: 1 })]);
  const inn = state.innings[0];
  assert.equal(inn.runs, 2);
  assert.equal(inn.legalBalls, 0);
  assert.equal(inn.extras.wides, 1);
  assert.equal(inn.extras.noBalls, 1);
  assert.equal(state.freeHit, true);
});

test("wicket records fall of wickets and caps wicket count", () => {
  const wicket = { type: "bowled" as const, batterName: "A1" };
  const state = replayMatchEvents(config, [delivery(1, 0, {}, wicket)]);
  const inn = state.innings[0];
  assert.equal(inn.wickets, 1);
  assert.equal(inn.fallOfWickets.length, 1);
  assert.equal(inn.fallOfWickets[0].batter, "A1");
  assert.equal(inn.batters[0].out, true);
  assert.equal(inn.bowlers[0].wickets, 1);
});

test("undo appends a reversal and removes the delivery from projections", () => {
  const events: MatchEvent[] = [
    delivery(1, 4),
    { kind: "UNDO", id: "u1", seq: 2, targetSeq: 1, at: "2026-01-01T00:00:01Z" },
  ];
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].runs, 0);
  assert.equal(state.innings[0].legalBalls, 0);
  assert.equal(events.length, 2); // original event retained in audit history
});

test("correction replaces a delivery payload without deleting history", () => {
  const events: MatchEvent[] = [
    delivery(1, 4),
    { kind: "CORRECTION", id: "c1", seq: 2, targetSeq: 1, at: "2026-01-01T00:00:01Z",
      payload: { runs: 6, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 } } },
  ];
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].runs, 6);
  assert.equal(state.innings[0].batters[0].runs, 6);
});

test("first-innings end sets the target and switches active innings", () => {
  const events: MatchEvent[] = [
    delivery(1, 6),
    { kind: "INNINGS_END", id: "e1", seq: 2, innings: 1, at: "2026-01-01T00:00:01Z" },
  ];
  const state = replayMatchEvents(config, events);
  assert.equal(state.target, 7);
  assert.equal(state.activeInnings, 2);
});

test("dynamic over allocation balances by squad depth", () => {
  assert.equal(allocateOvers(12, 8).maxOversPerBowler, 3);
  assert.equal(allocateOvers(16, 8).maxOversPerBowler, 4);
  assert.equal(allocateOvers(20, 8).powerplayOvers, 6);
  assert.equal(allocateOvers(20, 3).maxOversPerBowler, 3);
});

test("chasing the target ends the match immediately", () => {
  const events: MatchEvent[] = [
    delivery(1, 6), delivery(2, 4),
    { kind: "INNINGS_END", id: "e1", seq: 3, innings: 1, at: "2026-01-01T00:00:01Z" },
    { ...delivery(4, 6), innings: 2 } as MatchEvent,
    { ...delivery(5, 5), innings: 2 } as MatchEvent,
  ];
  const state = replayMatchEvents(config, events);
  assert.equal(state.target, 11);
  assert.equal(state.result, "Beta won by 4 wickets");
  assert.equal(state.innings[1].complete, true);
});

test("all out in the second innings ends the match without a chase", () => {
  const events: MatchEvent[] = [
    delivery(1, 4), delivery(2, 4),
    { kind: "INNINGS_END", id: "e1", seq: 3, innings: 1, at: "2026-01-01T00:00:01Z" },
  ];
  for (let i = 0; i < 5; i++) {
    events.push({
      kind: "DELIVERY", id: `w${i}`, seq: 4 + i, innings: 2, at: "2026-01-01T00:00:02Z",
      runs: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
      wicket: { type: "bowled", batterName: `B${i + 1}` },
    });
  }
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[1].wickets, 4);
  assert.equal(state.result, "Alpha won by 8 runs");
  assert.equal(state.innings[1].complete, true);
});

test("wicket uses the explicitly chosen incoming batter", () => {
  const events: MatchEvent[] = [{
    kind: "DELIVERY", id: "d1", seq: 1, innings: 1, at: "2026-01-01T00:00:00Z", runs: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
    wicket: { type: "bowled", batterName: "A1", newBatter: "A4" },
  }];
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].batters[0].out, true);
  assert.equal(state.innings[0].striker, "A4");
});

test("all out ends the innings without changing the score", () => {
  const events: MatchEvent[] = [];
  for (let i = 0; i < 5; i++) {
    events.push({
      kind: "DELIVERY", id: `w${i}`, seq: i + 1, innings: 1, at: "2026-01-01T00:00:00Z", runs: 0,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
      wicket: { type: "bowled", batterName: `A${i + 1}` },
    });
  }
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].runs, 0);
  assert.equal(state.innings[0].wickets, 4);
  assert.equal(state.innings[0].complete, true);
  assert.equal(state.activeInnings, 2);
});

test("11 players: the innings ends at 10 wickets, not 11", () => {
  const eleven = (prefix: string): SquadPlayer[] =>
    Array.from({ length: 11 }, (_, i) => ({ name: `${prefix}${i + 1}`, playerId: `${prefix.toLowerCase()}${i + 1}` }));
  const elevenConfig: MatchConfig = { ...config, teamA: { name: "Alpha", players: eleven("A") }, teamB: { name: "Beta", players: eleven("B") } };
  const events: MatchEvent[] = [];
  for (let i = 0; i < 10; i++) {
    events.push(delivery(i + 1, 0, {}, { type: "bowled", batterName: `A${i + 1}` }));
  }
  const state = replayMatchEvents(elevenConfig, events);
  assert.equal(state.innings[0].wickets, 10);
  assert.equal(state.innings[0].complete, true, "innings must end after 10 wickets");
  assert.equal(state.activeInnings, 2);
});

test("byes and leg-byes are not charged to the bowler", () => {
  const events: MatchEvent[] = [
    { kind: "BOWLER_CHANGE", id: "bc", seq: 1, innings: 1, bowler: "B1", at: "2026-01-01T00:00:00Z" } as MatchEvent,
    delivery(2, 0, { byes: 2, legByes: 1 }),
  ];
  const state = replayMatchEvents(config, events);
  const inn = state.innings[0];
  const bowler = inn.bowlers.find((b) => b.name === "B1");
  assert.equal(inn.runs, 3);
  assert.equal(inn.extras.byes, 2);
  assert.equal(inn.extras.legByes, 1);
  assert.equal(bowler?.runs, 0, "byes and leg-byes must not count as bowler runs");
  assert.equal(bowler?.overRuns, 0);
});

test("a substitute added mid-match can bat and bowl", () => {
  const state = replayMatchEvents(config, [
    { kind: "SUBSTITUTE", id: "s1", seq: 1, innings: 1, name: "Sub One", forPlayer: "A1", at: "2026-01-01T00:00:00Z" } as MatchEvent,
  ]);
  assert.ok(state.innings[0].batters.some((b) => b.name === "Sub One" && b.substitute));
  assert.ok(state.innings[0].bowlers.some((b) => b.name === "Sub One"));
});

test("innings 2 has a bowler pool before its opening lineup is recorded", () => {
  const state = replayMatchEvents(config, [
    { kind: "INNINGS_END", id: "ie", seq: 1, innings: 1, at: "2026-01-01T00:00:00Z" },
  ]);
  assert.ok(state.innings[1].bowlers.length > 0, "second innings bowlers must be available");
  assert.ok(eligibleBowlers(state, config, true).length > 0);
});

test("retired hurt does not count as a wicket and can resume", () => {
  const events: MatchEvent[] = [
    delivery(1, 0, {}, { type: "retired hurt", batterName: "A1", newBatter: "A3" }),
    { kind: "BATTER_RESUME", id: "r1", seq: 2, innings: 1, batter: "A1", at: "2026-01-01T00:00:00Z" } as MatchEvent,
  ];
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].wickets, 0);
  assert.equal(state.innings[0].striker, "A1");
  assert.equal(state.innings[0].batters.find((b) => b.name === "A1")?.retiredHurt, false);
});

test("custom wide and no-ball runs are applied", () => {
  const house: MatchConfig = { ...config, wideRuns: 2, noBallRuns: 2 };
  const state = replayMatchEvents(house, [delivery(1, 0, { wides: 1 }), delivery(2, 0, { noBalls: 1 })]);
  assert.equal(state.innings[0].runs, 4);
  assert.equal(state.innings[0].legalBalls, 0);
});

test("Last Man Standing ends at all batters out; Super Over flag marks a tie", () => {
  const eleven = (prefix: string): SquadPlayer[] =>
    Array.from({ length: 11 }, (_, i) => ({ name: `${prefix}${i + 1}`, playerId: `${prefix.toLowerCase()}${i + 1}` }));
  const house: MatchConfig = { ...config, teamA: { name: "Alpha", players: eleven("A") }, teamB: { name: "Beta", players: eleven("B") }, lastManStanding: true, superOver: true };
  const events: MatchEvent[] = [];
  for (let i = 0; i < 11; i++) events.push(delivery(i + 1, 0, {}, { type: "bowled", batterName: `A${i + 1}` }));
  const state = replayMatchEvents(house, events);
  assert.equal(state.innings[0].wickets, 11);
  assert.equal(state.innings[0].complete, true);

  const oneOver: MatchConfig = { ...house, overs: 1 };
  const tieEvents: MatchEvent[] = [{ kind: "INNINGS_END", id: "ie", seq: 12, innings: 1, at: "2026-01-01T00:00:01Z" }];
  for (let i = 0; i < 6; i++) tieEvents.push({ ...delivery(13 + i, 0), innings: 2 } as MatchEvent);
  const tie = replayMatchEvents(oneOver, tieEvents);
  assert.equal(tie.superOverRequired, true);
  assert.equal(tie.result, "Match tied — Super Over required");
});

test("bowler changes are explicit, and the first bowler is selectable at innings start", () => {
  const events: MatchEvent[] = [];
  for (let i = 0; i < 6; i++) events.push(delivery(i + 1, 0));
  const state = replayMatchEvents(config, events);
  assert.equal(state.innings[0].bowler, "B1", "engine must not silently rotate the bowler");
  assert.ok(eligibleBowlers(state, config, true).includes("B1"), "current bowler selectable when explicitly allowed");
  assert.equal(eligibleBowlers(state, config).includes("B1"), false, "previous bowler excluded at over change");
});

test("a bowler cannot be selected for two consecutive overs", () => {
  const events: MatchEvent[] = [];
  for (let i = 0; i < 6; i++) events.push(delivery(i + 1, 0));
  events.push({
    kind: "BOWLER_CHANGE", id: "bc1", seq: 7, innings: 1, bowler: "B1",
    at: "2026-01-01T00:00:00Z",
  } as MatchEvent);
  const state = replayMatchEvents(config, events);
  const options = eligibleBowlers(state, config);
  assert.ok(options.includes("B1") === false, "previous bowler must be excluded");
  assert.ok(options.includes("B2"), "another eligible bowler must be available");
});

test("fair coin is balanced over many flips", () => {
  let heads = 0;
  for (let i = 0; i < 2000; i++) if (flipFairCoin() === "Heads") heads += 1;
  assert.ok(heads > 800 && heads < 1200, `unbalanced coin: ${heads} heads / 2000`);
});
