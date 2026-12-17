export interface Allocation {
  totalOvers: number;
  maxOversPerBowler: number;
  powerplayOvers: number;
  activePlayers: number;
  eligibleBowlers: number;
  note: string;
}

/** Dynamically balances the workload across the available squad.
 *  - max overs per bowler = ceil(overs / 5) by convention, but never more than
 *    the number of active players, and never fewer than 1.
 *  - powerplay is proportional: 20 overs -> 6, 12 -> 3, 16 -> 4, 40 -> 12, Test -> capped 15.
 */
export function allocateOvers(overs: number, activePlayers: number, bowlers = activePlayers): Allocation {
  const safeOvers = Math.max(1, Math.floor(overs));
  const safePlayers = Math.max(2, Math.floor(activePlayers));
  const safeBowlers = Math.max(1, Math.min(Math.floor(bowlers), safePlayers));
  const proportional = Math.max(1, Math.ceil(safeOvers / 5));
  const maxOversPerBowler = Math.min(proportional, safeBowlers);
  const powerplayOvers = Math.min(Math.max(1, Math.floor(safeOvers * 0.3)), 15);
  const note =
    maxOversPerBowler * safeBowlers < safeOvers
      ? `Only ${safeBowlers} bowlers available for ${safeOvers} overs — quotas cannot cover the full innings. Add bowlers or extend quotas manually.`
      : `Each of ${safeBowlers} bowlers can bowl up to ${maxOversPerBowler} over${maxOversPerBowler === 1 ? "" : "s"}.`;
  return { totalOvers: safeOvers, maxOversPerBowler, powerplayOvers, activePlayers: safePlayers, eligibleBowlers: safeBowlers, note };
}

/** Unbiased coin flip using cryptographic parity — exactly 50/50 in expectation. */
export function flipFairCoin(): "Heads" | "Tails" {
  const buffer = new Uint8Array(1);
  let bit: number;
  do {
    crypto.getRandomValues(buffer);
    bit = buffer[0] & 1;
  } while (bit > 1); // defensive; parity of a single bit is already unbiased
  return bit === 1 ? "Heads" : "Tails";
}

export const FORMATS = [
  "T10", "T20", "T25", "T30", "T40", "T50", "The Hundred (100 ball)", "6-a-side",
  "Pairs cricket", "Indoor cricket", "Kwik Cricket", "Last Man Stands", "ODI",
  "Test / multi-day", "Box", "Tennis-ball", "Custom",
];
export interface GullyPreset {
  id: string;
  label: string;
  ballType: string;
  venueKind: string;
  commonPlayer: boolean;
  lastManStanding: boolean;
  superOver: boolean;
  freeHitEnabled: boolean;
  wideRuns: number;
  noBallRuns: number;
  powerplayOvers: number;
}

/** One-tap local cricket modes. Selecting a preset fills the loose rule fields. */
export const GULLY_PRESETS: GullyPreset[] = [
  { id: "street-tennis", label: "Street / tennis ball", ballType: "Tennis-ball", venueKind: "Street / ground", commonPlayer: true, lastManStanding: false, superOver: false, freeHitEnabled: true, wideRuns: 1, noBallRuns: 1, powerplayOvers: 2 },
  { id: "rubber-ball", label: "Rubber ball cricket", ballType: "Rubber-ball", venueKind: "Ground / park", commonPlayer: true, lastManStanding: false, superOver: false, freeHitEnabled: true, wideRuns: 1, noBallRuns: 1, powerplayOvers: 2 },
  { id: "box-indoor", label: "Box / indoor cricket", ballType: "Tennis-ball", venueKind: "Box / indoor", commonPlayer: false, lastManStanding: false, superOver: false, freeHitEnabled: false, wideRuns: 1, noBallRuns: 1, powerplayOvers: 1 },
  { id: "last-man", label: "Last Man Standing", ballType: "Tennis-ball", venueKind: "Street / ground", commonPlayer: true, lastManStanding: true, superOver: false, freeHitEnabled: true, wideRuns: 1, noBallRuns: 1, powerplayOvers: 2 },
  { id: "common-player", label: "Common player rule", ballType: "Tennis-ball", venueKind: "Street / ground", commonPlayer: true, lastManStanding: false, superOver: false, freeHitEnabled: true, wideRuns: 1, noBallRuns: 1, powerplayOvers: 2 },
  { id: "leather", label: "Leather ball / standard", ballType: "Leather-ball", venueKind: "Ground", commonPlayer: false, lastManStanding: false, superOver: true, freeHitEnabled: true, wideRuns: 1, noBallRuns: 1, powerplayOvers: 0 },
];

/** Common ground rules that can be appended to a match's custom rules. */
export const GROUND_RULES = [
  { id: "wide-2", label: "Wide = 2 runs + 1 penalty", note: "Wide counts as 2 runs + 1 penalty" },
  { id: "wide-1", label: "Wide = 1 run + 1 penalty", note: "Wide counts as 1 run + 1 penalty" },
  { id: "nb-2", label: "No-ball = 2 runs + 1 penalty", note: "No-ball counts as 2 runs + 1 penalty" },
  { id: "free-hit", label: "Free hit after a no-ball", note: "Free hit after no-ball" },
  { id: "no-free-hit", label: "No free hit after a no-ball", note: "No free hit after no-ball" },
  { id: "last-man", label: "Last Man Standing (last batter bats alone)", note: "Last Man Standing" },
  { id: "common-player", label: "Common player can play for both teams", note: "Common player rule" },
  { id: "super-over", label: "Super Over when scores are tied", note: "Super Over on tie" },
  { id: "powerplay-2", label: "2-over powerplay", note: "Powerplay of 2 overs" },
  { id: "no-powerplay", label: "No powerplay", note: "No powerplay restrictions" },
  { id: "box", label: "Box / indoor cricket rules", note: "Box/indoor cricket" },
  { id: "rubber", label: "Rubber ball match", note: "Rubber ball match" },
  { id: "retire", label: "Retired hurt may return", note: "Retired hurt player may return" },
] as const;

export const DISMISSALS = [
  "bowled", "caught", "caught behind", "caught & bowled", "lbw", "run out",
  "stumped", "hit wicket", "retired hurt", "retired out", "obstructing the field", "timed out",
] as const;

export const SHOT_CATALOG = [
  "Cover Drive", "Straight Drive", "On Drive", "Off Drive", "Square Drive", "Cut Shot",
  "Late Cut", "Pull Shot", "Hook Shot", "Sweep Shot", "Reverse Sweep", "Paddle Sweep",
  "Flick Shot", "Glance", "Leg Glance", "Upper Cut", "Slog Sweep", "Slog Shot",
  "Ramp Shot", "Scoop Shot",
] as const;

export function inferShot(angle: number, depth: "near" | "mid" | "deep"): string {
  const side = angle >= 300 || angle < 60 ? "Off" : angle < 150 ? "Leg" : angle < 240 ? "Straight" : "Off";
  if (depth === "deep") return side === "Leg" ? (angle < 100 ? "Pull Shot" : "Slog Sweep") : side === "Straight" ? "Slog Shot" : "Cut Shot";
  if (depth === "near") return side === "Leg" ? "Leg Glance" : side === "Straight" ? "Flick Shot" : "Square Drive";
  return side === "Leg" ? "Sweep Shot" : side === "Straight" ? "Straight Drive" : "Cover Drive";
}
