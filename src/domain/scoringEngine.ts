import type {
  DeliveryPayload, DismissalType, Extras, MatchConfig, MatchEvent, PitchLocation, Shot, SquadPlayer,
} from "@/types";

export interface BatterState {
  name: string;
  playerId?: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  substitute?: boolean;
  retirement?: "hurt" | "out";
  retiredHurt?: boolean;
  dismissal?: string;
  onStrike: boolean;
  order: number;
}

export interface BowlerState {
  name: string;
  playerId?: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
  dots: number;
  overRuns: number;
}

export interface BallRecord {
  seq: number;
  label: string;
  runs: number;
  batterRuns: number;
  extras: Extras;
  legal: boolean;
  dot: boolean;
  wicket?: DismissalType;
  fielder?: string;
  batter?: string;
  bowler?: string;
  shot?: Shot;
  commentary: string;
}

export interface InningsState {
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: Extras;
  batters: BatterState[];
  bowlers: BowlerState[];
  substitutes: string[];
  striker: string;
  nonStriker: string;
  bowler: string;
  allBalls: BallRecord[];
  recentBalls: BallRecord[];
  fallOfWickets: { wicket: number; runs: number; batter: string; over: string }[];
  partnerships: { runs: number; balls: number; batters: string }[];
  currentPartnership: { runs: number; balls: number };
  shots: { type: string; angle: number; depth: string; runs: number; batter: string; pitch?: PitchLocation }[];
  dots: number;
  boundaries: number;
  complete: boolean;
}

export interface MatchState {
  innings: [InningsState, InningsState];
  activeInnings: 1 | 2;
  target: number | null;
  result: string | null;
  freeHit: boolean;
  superOverRequired: boolean;
  firstBatting: "A" | "B";
}

const zeroExtras = (): Extras => ({ wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 });

const oversLabel = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const bowlerCredit = (type: DismissalType) =>
  !["run out", "retired hurt", "retired out", "obstructing the field", "timed out"].includes(type);

function newInnings(batting: MatchTeamView): InningsState {
  const batters: BatterState[] = batting.players
    .filter((p) => !p.substitute)
    .slice(0, 11)
    .map((p, i) => ({
      name: p.name, playerId: p.playerId, runs: 0, balls: 0, fours: 0, sixes: 0,
      out: false, onStrike: i === 0, order: i + 1,
    }));
  const bowlers: BowlerState[] = [];
  return {
    runs: 0, wickets: 0, legalBalls: 0, extras: zeroExtras(),
    batters, bowlers, substitutes: [],
    striker: batters[0]?.name ?? "", nonStriker: batters[1]?.name ?? "", bowler: "",
    allBalls: [], recentBalls: [], fallOfWickets: [], partnerships: [],
    currentPartnership: { runs: 0, balls: 0 }, shots: [], dots: 0, boundaries: 0, complete: false,
  };
}

type MatchTeamView = { players: SquadPlayer[] };

function ensureBowlers(state: InningsState, bowling: MatchTeamView) {
  if (state.bowlers.length > 0) return;
  state.bowlers = bowling.players
    .filter((p) => !p.substitute && !p.wicketkeeper)
    .slice(0, 11)
    .map((p) => ({
      name: p.name, playerId: p.playerId, balls: 0, runs: 0, wickets: 0, maidens: 0,
      wides: 0, noBalls: 0, dots: 0, overRuns: 0,
    }));
  if (state.bowlers.length === 0) {
    state.bowlers = bowling.players.filter((p) => !p.substitute).slice(0, 11).map((p) => ({
      name: p.name, playerId: p.playerId, balls: 0, runs: 0, wickets: 0, maidens: 0,
      wides: 0, noBalls: 0, dots: 0, overRuns: 0,
    }));
  }
  state.bowler = state.bowlers[0]?.name ?? "";
}

function deliveryLabel(runs: number, extras: Extras, wicket?: DismissalType): string {
  if (wicket) return `W${runs > 0 ? ` + ${runs}` : ""}`;
  const bits: string[] = [];
  if (runs) bits.push(`${runs} run${runs === 1 ? "" : "s"}`);
  if (extras.wides) bits.push(`${extras.wides} wide${extras.wides === 1 ? "" : "s"}`);
  if (extras.noBalls) bits.push(`${extras.noBalls} no-ball${extras.noBalls === 1 ? "" : "s"}`);
  if (extras.byes) bits.push(`${extras.byes} bye${extras.byes === 1 ? "" : "s"}`);
  if (extras.legByes) bits.push(`${extras.legByes} leg-bye${extras.legByes === 1 ? "" : "s"}`);
  if (extras.penalty) bits.push(`${extras.penalty} penalty`);
  return bits.length ? bits.join(", ") : "Dot ball";
}

/** An innings ends with one batter left not out: 11 players → 10 wickets. */
export function maxWickets(inn: InningsState, config?: MatchConfig): number {
  // Last Man Standing allows the final batter to bat alone.
  return config?.lastManStanding ? Math.max(1, inn.batters.length) : Math.max(1, inn.batters.length - 1);
}

export function wicketsRemaining(inn: InningsState, config?: MatchConfig): number {
  return Math.max(0, maxWickets(inn, config) - inn.wickets);
}

/** Powerplay status derived from the current over, no extra event required. */
export function powerplayStatus(config: MatchConfig, legalBalls: number): { active: boolean; over: number; total: number } {
  const total = Math.max(0, config.powerplayOvers ?? 0);
  const balls = total * 6;
  return { active: balls > 0 && legalBalls < balls, over: Math.min(total, legalBalls > 0 ? Math.floor(legalBalls / 6) + 1 : 1), total };
}

export function replayMatchEvents(config: MatchConfig, events: MatchEvent[]): MatchState {
  const firstBatting: "A" | "B" = config.tossDecision === "bat"
    ? config.tossWinner
    : config.tossWinner === "A" ? "B" : "A";
  const firstTeam = firstBatting === "A" ? config.teamA : config.teamB;
  const secondTeam = firstBatting === "A" ? config.teamB : config.teamA;

  const state: MatchState = {
    innings: [newInnings(firstTeam), newInnings(secondTeam)],
    activeInnings: 1, target: null, result: null, freeHit: false, superOverRequired: false, firstBatting,
  };

  ensureBowlers(state.innings[0], secondTeam);
  // Both innings need a bowler pool from the start — otherwise the innings-2
  // opening-lineup prompt has no bowlers to choose from.
  ensureBowlers(state.innings[1], firstTeam);
  state.innings[0].bowler = config.openingBowler && state.innings[0].bowlers.some((b) => b.name === config.openingBowler)
    ? config.openingBowler
    : state.innings[0].bowlers[0]?.name ?? "";
  state.innings[1].bowler = state.innings[1].bowlers[0]?.name ?? "";

  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  const closePartnership = (inn: InningsState) => {
    if (inn.currentPartnership.runs || inn.currentPartnership.balls) {
      inn.partnerships.push({ ...inn.currentPartnership, batters: `${inn.striker} / ${inn.nonStriker}` });
      inn.currentPartnership = { runs: 0, balls: 0 };
    }
  };
  const undone = new Set<number>();
  const corrected = new Map<number, DeliveryPayload>();

  // Pass 1 resolves all reversals and corrections before any delivery is replayed.
  // This makes undo/correction independent of where the audit event appears in time.
  for (const event of ordered) {
    if (event.kind === "UNDO") { undone.add(event.targetSeq); continue; }
    if (event.kind === "CORRECTION") {
      undone.delete(event.targetSeq);
      corrected.set(event.targetSeq, event.payload);
    }
  }

  for (const event of ordered) {
    if (event.kind === "UNDO" || event.kind === "CORRECTION") continue;
    if (event.kind === "BOWLER_CHANGE") {
      const inn = state.innings[event.innings - 1];
      const bowling = event.innings === 1 ? secondTeam : firstTeam;
      ensureBowlers(inn, bowling);
      if (inn.bowlers.some((b) => b.name === event.bowler)) inn.bowler = event.bowler;
      continue;
    }
    if (event.kind === "INNINGS_START") {
      const inn = state.innings[event.innings - 1];
      ensureBowlers(inn, event.innings === 1 ? secondTeam : firstTeam);
      const striker = inn.batters.find((b) => b.name === event.striker);
      const nonStriker = inn.batters.find((b) => b.name === event.nonStriker);
      if (striker) { striker.onStrike = true; inn.striker = striker.name; }
      if (nonStriker) { nonStriker.onStrike = false; inn.nonStriker = nonStriker.name; }
      inn.batters.forEach((b) => { b.onStrike = b.name === inn.striker; });
      if (event.bowler && inn.bowlers.some((b) => b.name === event.bowler)) inn.bowler = event.bowler;
      continue;
    }
    if (event.kind === "SUBSTITUTE") {
      const inn = state.innings[event.innings - 1];
      const name = event.name.trim();
      if (name && !inn.batters.some((b) => b.name === name)) {
        inn.substitutes.push(name);
        inn.batters.push({
          name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, onStrike: false, substitute: true,
          order: inn.batters.length + 1,
        });
        ensureBowlers(inn, event.innings === 1 ? secondTeam : firstTeam);
        if (!inn.bowlers.some((b) => b.name === name)) {
          inn.bowlers.push({ name, balls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noBalls: 0, dots: 0, overRuns: 0 });
        }
      }
      continue;
    }
    if (event.kind === "BATTER_RESUME") {
      const inn = state.innings[event.innings - 1];
      const batter = inn.batters.find((b) => b.name === event.batter);
      if (batter && batter.retiredHurt && !batter.out) {
        batter.retiredHurt = false;
        batter.onStrike = true;
        if (inn.striker !== batter.name) { inn.nonStriker = inn.striker; inn.striker = batter.name; }
        inn.batters.forEach((b) => { b.onStrike = b.name === inn.striker; });
      }
      continue;
    }
    if (event.kind === "INNINGS_END") {
      const inn = state.innings[event.innings - 1];
      closePartnership(inn);
      inn.complete = true;
      if (event.innings === 1) { state.target = inn.runs + 1; state.activeInnings = 2; state.freeHit = false; }
      continue;
    }
    if (event.kind === "MATCH_END") {
      closePartnership(state.innings[0]); closePartnership(state.innings[1]);
      state.innings[0].complete = true; state.innings[1].complete = true;
      if (state.target === null) state.target = state.innings[0].runs + 1;
      const a = state.innings[0].runs;
      const b = state.innings[1].runs;
      state.superOverRequired = a === b && !!config.superOver;
      state.result = a === b ? (state.superOverRequired ? "Match tied — Super Over required" : "Match tied") : a > b ? `${firstTeam.name} won by ${a - b} runs` : `${secondTeam.name} won by ${wicketsRemaining(state.innings[1], config)} wickets`;
      continue;
    }
    if (undone.has(event.seq)) continue;
    if (event.kind === "DELIVERY" && (state.result || (state.activeInnings === 2 && event.innings === 1))) continue;

    type Normal = { runs: number; extras: Extras; wicket?: DismissalType; fielder?: string; batterName?: string; newBatter?: string; shot?: Shot; commentary?: string };
    const correctedPayload = corrected.get(event.seq);
    const payload: Normal = correctedPayload ? {
      runs: correctedPayload.runs, extras: correctedPayload.extras,
      wicket: correctedPayload.wicket?.type, fielder: correctedPayload.wicket?.fielder, batterName: correctedPayload.wicket?.batterName,
      newBatter: correctedPayload.wicket?.newBatter, shot: correctedPayload.shot, commentary: correctedPayload.commentary,
    } : {
      runs: event.runs, extras: event.extras, wicket: event.wicket?.type, fielder: event.wicket?.fielder,
      batterName: event.wicket?.batterName, newBatter: event.wicket?.newBatter, shot: event.shot, commentary: event.commentary,
    };
    const inn = state.innings[event.innings - 1];
    const bowling = event.innings === 1 ? secondTeam : firstTeam;
    ensureBowlers(inn, bowling);

    const extras = payload.extras;
    const legal = extras.wides === 0 && extras.noBalls === 0;
    const batterRuns = payload.runs;
    const wideRuns = Math.max(0, config.wideRuns ?? 1);
    const noBallRuns = Math.max(0, config.noBallRuns ?? 1);
    const bowlerExtras = extras.wides * wideRuns + extras.noBalls * noBallRuns;
    const total = batterRuns + bowlerExtras + extras.byes + extras.legByes + extras.penalty;
    inn.runs += total;
    inn.legalBalls += legal ? 1 : 0;
    inn.extras.wides += extras.wides;
    inn.extras.noBalls += extras.noBalls;
    inn.extras.byes += extras.byes;
    inn.extras.legByes += extras.legByes;
    inn.extras.penalty += extras.penalty;

    const striker = inn.batters.find((b) => b.name === inn.striker);
    const bowler = inn.bowlers.find((b) => b.name === inn.bowler);
    if (striker && batterRuns > 0) {
      striker.runs += batterRuns;
      if (legal) striker.balls += 1;
      if (batterRuns === 4) striker.fours += 1;
      if (batterRuns === 6) striker.sixes += 1;
      if (batterRuns === 4 || batterRuns === 6) inn.boundaries += 1;
      inn.currentPartnership.runs += batterRuns;
    } else if (striker && legal && extras.byes === 0 && extras.legByes === 0) {
      striker.balls += 1;
    }
    if (bowler) {
      bowler.balls += legal ? 1 : 0;
      // Byes and leg-byes are extras, not runs charged to the bowler.
      bowler.runs += batterRuns + bowlerExtras;
      bowler.wides += extras.wides;
      bowler.noBalls += extras.noBalls;
      bowler.overRuns += batterRuns + bowlerExtras;
      if (total === 0 && legal) bowler.dots += 1;
    }
    if (legal) inn.currentPartnership.balls += 1;
    if (total === 0 && legal) inn.dots += 1;

    const wicket = payload.wicket;
    if (wicket && state.freeHit && !["run out", "hit wicket", "obstructing the field", "timed out"].includes(wicket)) {
      // Illegal dismissal on a free hit — ignore the wicket but keep the runs.
    } else if (wicket === "retired hurt") {
      // Retired hurt is not a wicket; the batter can be brought back later.
      const hurt = inn.batters.find((b) => b.name === (payload.batterName ?? inn.striker)) ?? striker;
      if (hurt && !hurt.out) {
        hurt.retiredHurt = true;
        hurt.retirement = "hurt";
        const chosen = payload.newBatter ? inn.batters.find((b) => b.name === payload.newBatter && !b.out && !b.retiredHurt) : undefined;
        const next = chosen ?? inn.batters.find((b) => !b.out && !b.retiredHurt && !b.onStrike);
        if (next) { next.onStrike = true; if (hurt.name === inn.striker) inn.striker = next.name; else inn.nonStriker = next.name; }
      }
    } else if (wicket) {
      const outBatter = inn.batters.find((b) => b.name === (payload.batterName ?? inn.striker)) ?? striker;
      if (outBatter && !outBatter.out) {
        outBatter.out = true;
        outBatter.dismissal = wicket;
        if (wicket === "retired out") outBatter.retirement = "out";
        inn.wickets += 1;
        inn.fallOfWickets.push({
          wicket: inn.wickets, runs: inn.runs, batter: outBatter.name, over: oversLabel(inn.legalBalls),
        });
        inn.partnerships.push({ ...inn.currentPartnership, batters: `${inn.striker} / ${inn.nonStriker}` });
        inn.currentPartnership = { runs: 0, balls: 0 };
        if (bowler && bowlerCredit(wicket)) bowler.wickets += 1;
        const chosen = payload.newBatter ? inn.batters.find((b) => b.name === payload.newBatter && !b.out) : undefined;
        const next = chosen ?? inn.batters.find((b) => !b.out && !b.retiredHurt && !b.onStrike);
        if (next && outBatter.name === inn.striker) {
          next.onStrike = true;
          inn.striker = next.name;
        } else if (next) {
          next.onStrike = true;
          inn.nonStriker = next.name;
        }
      }
    }

    const odd = (batterRuns + extras.byes + extras.legByes) % 2 === 1;
    if (odd && inn.wickets < maxWickets(inn, config)) {
      const prevStriker = inn.striker;
      inn.striker = inn.nonStriker;
      inn.nonStriker = prevStriker;
      inn.batters.forEach((b) => { b.onStrike = b.name === inn.striker; });
    }

    if (payload.shot && striker) {
      inn.shots.push({ ...payload.shot, runs: batterRuns, batter: striker.name });
    }

    const record: BallRecord = {
      seq: event.seq, label: deliveryLabel(batterRuns, extras, wicket), runs: total, batterRuns, extras,
      legal, dot: total === 0 && legal, wicket, fielder: payload.fielder, batter: payload.batterName ?? inn.striker,
      bowler: inn.bowler, shot: payload.shot,
      commentary: payload.commentary && payload.commentary.trim()
        ? payload.commentary.trim()
        : `${inn.striker} to ${inn.bowler}: ${deliveryLabel(batterRuns, extras, wicket)}${payload.shot ? `, ${payload.shot.type} (${payload.shot.angle}°)` : ""}`,
    };
    inn.allBalls.push(record);
    inn.recentBalls = [...inn.recentBalls, record].slice(-12);

    // Free hit is compulsory after every no-ball — not a configurable option.
    state.freeHit = extras.noBalls > 0;

    if (inn.legalBalls > 0 && inn.legalBalls % 6 === 0) {
      const prevStriker = inn.striker;
      inn.striker = inn.nonStriker;
      inn.nonStriker = prevStriker;
      inn.batters.forEach((b) => { b.onStrike = b.name === inn.striker; });
      if (bowler && bowler.overRuns === 0 && legal) bowler.maidens += 1;
      if (bowler) bowler.overRuns = 0;
      // Bowler changes are explicit events only — no silent auto-rotation.
    }

    // Automatic innings / match completion from the recorded ball itself.
    const maxBalls = Math.max(1, config.overs) * 6;
    const allOut = inn.batters.length > 0 && inn.wickets >= maxWickets(inn, config);
    const oversDone = inn.legalBalls >= maxBalls;
    const chased = state.activeInnings === 2 && state.target !== null && inn.runs >= state.target;
    if (chased) {
      inn.complete = true;
      state.innings[0].complete = true;
      state.result = `${secondTeam.name} won by ${wicketsRemaining(inn, config)} wickets`;
    } else if (allOut || oversDone) {
      closePartnership(inn);
      inn.complete = true;
      if (state.activeInnings === 1) {
        state.target = inn.runs + 1;
        state.activeInnings = 2;
        state.freeHit = false;
      } else {
        state.innings[0].complete = true;
        const a = state.innings[0].runs, b = state.innings[1].runs;
        state.superOverRequired = a === b && !!config.superOver;
        state.result = a === b ? (state.superOverRequired ? "Match tied — Super Over required" : "Match tied")
          : a > b ? `${firstTeam.name} won by ${a - b} runs`
            : `${secondTeam.name} won by ${wicketsRemaining(inn, config)} wickets`;
      }
    }
  }

  return state;
}

/** Structured chase information shared by the scorer, public page and overlay. */
export function targetInfo(state: MatchState, config: MatchConfig) {
  const inn = state.innings[1];
  const runsNeeded = state.target === null ? 0 : Math.max(0, state.target - inn.runs);
  const ballsLeft = Math.max(0, config.overs * 6 - inn.legalBalls);
  return {
    target: state.target,
    runsNeeded,
    ballsLeft,
    rrr: ballsLeft > 0 ? (runsNeeded / (ballsLeft / 6)).toFixed(2) : "—",
    crr: inn.legalBalls > 0 ? (inn.runs / (inn.legalBalls / 6)).toFixed(2) : "0.00",
    par: parScore(state, config),
  };
}

/** Over-by-over breakdown derived from legal balls, not event sequence numbers. */
export function overSummaries(inn: InningsState): { over: number; bowler: string; runs: number; wickets: number; dots: number; boundaries: number }[] {
  const rows: { over: number; bowler: string; runs: number; wickets: number; dots: number; boundaries: number }[] = [];
  let legalIndex = -1;
  for (const ball of inn.allBalls) {
    if (ball.legal) {
      legalIndex += 1;
      if (legalIndex % 6 === 0) rows.push({ over: Math.floor(legalIndex / 6) + 1, bowler: ball.bowler ?? "", runs: 0, wickets: 0, dots: 0, boundaries: 0 });
    }
    const row = rows[rows.length - 1] ?? (rows.push({ over: 1, bowler: ball.bowler ?? "", runs: 0, wickets: 0, dots: 0, boundaries: 0 }), rows[0]);
    row.runs += ball.runs;
    if (ball.wicket) row.wickets += 1;
    if (ball.dot) row.dots += 1;
    if (ball.batterRuns === 4 || ball.batterRuns === 6) row.boundaries += 1;
  }
  return rows;
}

/** The last delivery that still counts, skipping undone balls. */
export function lastEffectiveDelivery(events: MatchEvent[]): (MatchEvent & { kind: "DELIVERY" }) | null {
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  const undone = new Set<number>();
  for (const event of ordered) {
    if (event.kind === "UNDO") undone.add(event.targetSeq);
    if (event.kind === "CORRECTION") undone.delete(event.targetSeq);
  }
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    const event = ordered[i];
    if (event.kind === "DELIVERY" && !undone.has(event.seq)) return event;
  }
  return null;
}

export function eligibleBowlers(state: MatchState, config: MatchConfig, allowCurrent = false): string[] {
  const inn = state.innings[state.activeInnings - 1];
  const withinQuota = inn.bowlers.filter((b) => b.balls / 6 < config.maxOversPerBowler).map((b) => b.name);
  // If everyone has used their quota, allow anyone so the match cannot stall.
  const base = withinQuota.length ? withinQuota : inn.bowlers.map((b) => b.name);
  // A bowler cannot bowl two overs in a row — except at innings start / explicit
  // mid-over changes, where the current bowler must remain a valid choice.
  if (allowCurrent) return base;
  const rotated = base.filter((name) => name !== inn.bowler);
  return rotated.length ? rotated : base;
}

export function winProbability(state: MatchState, config: MatchConfig): number {
  if (!state.target) return 50;
  const inn = state.innings[1];
  const runsNeeded = Math.max(0, state.target - inn.runs);
  const ballsLeft = Math.max(0, config.overs * 6 - inn.legalBalls);
  const wicketsLeft = wicketsRemaining(inn, config);
  if (runsNeeded <= 0) return 100;
  if (ballsLeft <= 0 || wicketsLeft <= 0) return 0;
  const resource = (ballsLeft / (config.overs * 6)) * 0.6 + (wicketsLeft / Math.max(1, maxWickets(inn, config))) * 0.4;
  const requiredRate = runsNeeded / (ballsLeft / 6);
  const par = state.target / config.overs;
  return Math.max(2, Math.min(98, Math.round(50 + (resource - requiredRate / Math.max(par, 1) * 0.5) * 100)));
}

export function parScore(state: MatchState, config: MatchConfig): number {
  if (!state.target) return 0;
  const inn = state.innings[1];
  const ballsLeft = Math.max(0, config.overs * 6 - inn.legalBalls);
  const wicketsLeft = wicketsRemaining(inn, config);
  const resourceUsed = 1 - (ballsLeft / (config.overs * 6)) * 0.6 - (wicketsLeft / Math.max(1, maxWickets(inn, config))) * 0.4;
  return Math.round((state.target - 1) * Math.min(1, Math.max(0.2, resourceUsed)));
}
