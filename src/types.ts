export type ID = string;

export type PlayerRole = "Batter" | "Bowler" | "All-rounder" | "Wicketkeeper";
export type UserRole = "Player" | "Scorer" | "Captain" | "Organiser" | "Umpire" | "Commentator";
export type TeamType = "Club" | "School" | "College" | "Corporate" | "Street/Gully" | "Academy" | "District";
export type TeamLevel = "Tennis-ball" | "Hard tennis" | "Leather" | "Box cricket";
export type AgeGroup = "U-13" | "U-16" | "U-19" | "Open" | "Veterans" | "Women's" | "Mixed";
export type TeamPrivacy = "public" | "private" | "hidden";
export type TeamRole = "Owner" | "Admin" | "Captain" | "Vice-captain" | "Manager" | "Scorer" | "Coach" | "Treasurer" | "Player";
export type PlayerStatus = "active" | "injured" | "unavailable" | "on break";
export type SquadGroup = "Core" | "Reserve" | "A" | "B";

export interface Player {
  id: ID;
  name: string;
  signUpNo: string;
  phone?: string;
  role: PlayerRole;
  battingStyle: string;
  bowlingStyle: string;
  team?: string;
  bio?: string;
  under18?: boolean;
  guardianContact?: string;
  city?: string;
  state?: string;
  country?: string;
  dob?: string;
  battingHand?: "Right-hand" | "Left-hand";
  bowlingType?: string;
  preferredPosition?: string;
  jerseyNumber?: number;
  verified?: boolean;
  verifiedAt?: string;
  verifiedVia?: "phone" | "phone+photo";
  coverDataUrl?: string;
  photoDataUrl?: string;
  lookingForTeam?: boolean;
  privacy?: "public" | "followers" | "team";
  showStats?: boolean;
  showMatches?: boolean;
  showPhotos?: boolean;
  showPhone?: boolean;
  pro?: boolean;
  hireAsScorer?: boolean;
  scorerCity?: string;
  guest?: boolean;
  unclaimed?: boolean;
  claimedBy?: ID;
  createdAt: string;
}

export interface TeamMember {
  playerId: ID;
  roles: TeamRole[];
  jerseyNumber?: number;
  preferredPosition?: string;
  status: PlayerStatus;
  joinedAt: string;
  emergencyContact?: string;
  under18?: boolean;
  guardianContact?: string;
  consented?: boolean;
  verified?: boolean;
  group?: SquadGroup;
  present: number;
  total: number;
}

export interface Announcement { id: ID; text: string; at: string; reads: ID[] }
export interface PollOption { id: ID; label: string; votes: ID[] }
export interface Poll { id: ID; question: string; options: PollOption[]; closesAt: string; createdAt: string }
export interface AvailabilitySlot { id: ID; title: string; date: string; deadline: string; responses: Record<ID, "Yes" | "No" | "Maybe"> }
export interface TeamDoc { id: ID; title: string; content: string; at: string }
export interface DefaultXI { id: ID; name: string; playerIds: ID[]; order: string[] }
export interface JoinRequest { id: ID; teamId: ID; name: string; phone: string; note: string; status: "pending" | "accepted" | "declined"; at: string }
export interface TransferLog { id: ID; playerId: ID; fromTeamId: ID; toTeamId: ID; at: string }
export interface BlockedContact { id: ID; phoneOrCode: string; at: string }

export interface Team {
  id: ID;
  name: string;
  shortName: string;
  city: string;
  captainId?: ID;
  playerIds: ID[];
  createdAt: string;
  logoDataUrl?: string;
  jerseyPrimary?: string;
  jerseySecondary?: string;
  homeGround?: string;
  foundedYear?: number;
  bio?: string;
  type?: TeamType;
  level?: TeamLevel;
  ageGroup?: AgeGroup;
  privacy?: TeamPrivacy;
  inviteToken: string;
  members: TeamMember[];
  announcements: Announcement[];
  polls: Poll[];
  availability: AvailabilitySlot[];
  documents: TeamDoc[];
  defaultXIs: DefaultXI[];
  consentRequired?: boolean;
  ownerId?: ID;
}

export interface BattingPerformance { runs: number; balls: number; fours: number; sixes: number; notOut: boolean }
export interface BowlingPerformance { balls: number; runsConceded: number; wickets: number }
export interface FieldingPerformance { catches: number; runOuts: number; stumpings: number }
export type MatchResult = "Won" | "Lost" | "Tied" | "No result";

export interface MatchPerformance {
  id: ID;
  playerId: ID;
  matchTitle: string;
  date: string;
  format: string;
  team: string;
  opponent: string;
  result: MatchResult;
  batting?: BattingPerformance;
  bowling?: BowlingPerformance;
  fielding?: FieldingPerformance;
}

export interface SquadPlayer {
  playerId?: ID;
  name: string;
  captain?: boolean;
  viceCaptain?: boolean;
  wicketkeeper?: boolean;
  substitute?: boolean;
}
export interface MatchTeam { teamId?: ID; name: string; players: SquadPlayer[] }
export interface MatchConfig {
  title: string;
  format: string;
  date: string;
  time: string;
  venue: string;
  region: string;
  tournamentId?: ID;
  tournamentName?: string;
  overs: number;
  ballType: string;
  powerplayOvers: number;
  maxOversPerBowler: number;
  /** Optional house rules — existing matches are unaffected. */
  commonPlayer?: boolean;
  lastManStanding?: boolean;
  superOver?: boolean;
  freeHitEnabled?: boolean;
  wideRuns?: number;
  noBallRuns?: number;
  houseRules?: string;
  presetId?: string;
  venueKind?: string;
  tossWinner: "A" | "B";
  tossDecision: "bat" | "bowl";
  openingBowler?: string;
  teamA: MatchTeam;
  teamB: MatchTeam;
}

export type DismissalType =
  | "bowled" | "caught" | "caught behind" | "caught & bowled" | "lbw"
  | "run out" | "stumped" | "hit wicket" | "retired hurt" | "retired out"
  | "obstructing the field" | "timed out";
export interface PitchLocation { line: number; length: number } // 0-100 across, 0-100 from batter
export interface Shot { type: string; angle: number; depth: "near" | "mid" | "deep"; pitch?: PitchLocation }
export interface Extras { wides: number; noBalls: number; byes: number; legByes: number; penalty: number }
export type DeliveryPayload = {
  runs: number;
  extras: Extras;
  wicket?: { type: DismissalType; batterName: string; fielder?: string; newBatter?: string };
  shot?: Shot;
  commentary?: string;
  fielders?: Record<string, { x: number; y: number }>;
};
export type MatchEvent =
  | ({ kind: "DELIVERY"; id: ID; seq: number; innings: 1 | 2; at: string } & DeliveryPayload)
  | { kind: "UNDO"; id: ID; seq: number; targetSeq: number; at: string }
  | { kind: "CORRECTION"; id: ID; seq: number; targetSeq: number; payload: DeliveryPayload; at: string }
  | { kind: "INNINGS_END"; id: ID; seq: number; innings: 1 | 2; at: string }
  | { kind: "BOWLER_CHANGE"; id: ID; seq: number; innings: 1 | 2; bowler: string; at: string }
  | { kind: "INNINGS_START"; id: ID; seq: number; innings: 1 | 2; striker: string; nonStriker: string; bowler?: string; at: string }
  | { kind: "BATTER_RESUME"; id: ID; seq: number; innings: 1 | 2; batter: string; at: string }
  | { kind: "SUBSTITUTE"; id: ID; seq: number; innings: 1 | 2; name: string; forPlayer: string; at: string }
  | { kind: "MATCH_END"; id: ID; seq: number; at: string };
export interface Match { id: ID; config: MatchConfig; events: MatchEvent[]; status: "setup" | "live" | "completed" | "abandoned"; createdAt: string; createdBy?: ID; claimedBy?: ID; quickMatch?: boolean; summary?: string; notes?: string }
export interface Goal { id: ID; title: string; target: number; current: number; at: string }
export interface FinanceEntry { id: ID; type: "income" | "expense"; title: string; amount: number; paidBy: string; paid: boolean; at: string }

export interface Tournament {
  id: ID; name: string; format: string; overs: number; venue: string; teamIds: ID[]; createdAt: string;
  shortName?: string; logoDataUrl?: string; bannerDataUrl?: string; season?: string; city?: string;
  startDate?: string; endDate?: string; description?: string; rulesText?: string;
  ballType?: string; ageGroup?: string; category?: string; visibility?: "public" | "private" | "invite";
  pointsConfig?: { win: number; tie: number; noResult: number; bonus: number };
  rulePreset?: { powerplay: number; bowlerQuota: number; wideRuns: number; noBallRuns: number; freeHit: boolean; dls: boolean };
  inviteToken?: string;
}
export interface MatchTemplate { id: ID; name: string; config: MatchConfig; createdAt: string }
export interface Invitation { id: ID; teamId: ID; phoneOrCode: string; status: "pending" | "accepted" | "declined"; createdAt: string }

export interface RunovaData {
  players: Player[];
  performances: MatchPerformance[];
  teams: Team[];
  invitations: Invitation[];
  joinRequests: JoinRequest[];
  transfers: TransferLog[];
  blocked: BlockedContact[];
  matches: Match[];
  tournaments: Tournament[];
  goals: Goal[];
  finance: FinanceEntry[];
  templates: MatchTemplate[];
}
export interface CurrentUser { id: ID; name: string; phone?: string; email?: string; signUpNo: string; roles: UserRole[]; under18?: boolean }
export interface Account {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  signUpNo: string;
  passwordHash?: string;
  roles: UserRole[];
  under18?: boolean;
  createdAt: string;
}
