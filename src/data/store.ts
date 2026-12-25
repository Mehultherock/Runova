import { useSyncExternalStore } from "react";
import { requestOtp, verifyOtp } from "@/domain/verification";
import { firebaseConfigured } from "@/lib/firebaseConfig";
import { currentFirebaseIdToken, saveAccount } from "@/lib/firebase";
import { api } from "@/lib/api";
import type {
  Account, Announcement, AvailabilitySlot, CurrentUser, DefaultXI, FinanceEntry, Goal, ID, Invitation,
  JoinRequest, Match, MatchConfig, MatchEvent, MatchPerformance, MatchTemplate, Player, Poll, RunovaData, Team,
  TeamDoc, TeamMember, TeamRole, Tournament, TransferLog, UserRole,
} from "@/types";

const ACCOUNTS_KEY = "runova.accounts.v1";
const SESSION_KEY = "runova.session.v1";
const LEGACY_KEY = "runova.data.v4";
const dataKey = (id: string) => `runova.data.v4:${id}`;

const emptyData = (): RunovaData => ({
  players: [], performances: [], teams: [], invitations: [], joinRequests: [],
  transfers: [], blocked: [], matches: [], tournaments: [], goals: [], finance: [], templates: [],
});

function load(id: string): RunovaData {
  try {
    const raw = localStorage.getItem(dataKey(id)) ?? (id === "guest" ? localStorage.getItem(LEGACY_KEY) : null);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw) as Partial<RunovaData>;
    return { ...emptyData(), ...parsed };
  } catch { return emptyData(); }
}

function loadAccounts(): Account[] {
  try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "[]") as Account[]; }
  catch { return []; }
}
function saveAccounts(accounts: Account[]) {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); } catch { /* in-memory */ }
}
function currentAccountId(): string {
  try { return localStorage.getItem(SESSION_KEY) ?? "guest"; } catch { return "guest"; }
}

let accountId = currentAccountId();
let data = load(accountId);
const listeners = new Set<() => void>();
let pushTimer: number | undefined;
function persist() {
  try { localStorage.setItem(dataKey(accountId), JSON.stringify(data)); } catch { /* in-memory */ }
  // Everything (balls, wickets, extras, corrections) is durable locally first.
  // The pending flag survives reloads and is cleared only after a successful push.
  try { localStorage.setItem("runova.sync.pending", "1"); } catch { /* in-memory */ }
  if (api.token()) {
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => {
      void api.pushData(data).then((ok) => { if (ok) clearPending(); });
    }, 300);
  }
  listeners.forEach((fn) => fn());
}
function clearPending() { try { localStorage.removeItem("runova.sync.pending"); } catch { /* in-memory */ } }
export function pendingSync(): boolean {
  try { return localStorage.getItem("runova.sync.pending") === "1"; } catch { return false; }
}
export function hasGuestData(): boolean {
  try { return !!(localStorage.getItem(dataKey("guest")) ?? localStorage.getItem(LEGACY_KEY)); } catch { return false; }
}
export function hasPendingGuestClaim(): boolean {
  try { return localStorage.getItem("runova.guest.pending") === "1"; } catch { return false; }
}
export function notifyData() { listeners.forEach((fn) => fn()); }
const patchTeam = (id: ID, fn: (t: Team) => Team) => {
  data = { ...data, teams: data.teams.map((t) => (t.id === id ? fn(t) : t)) };
  persist();
};
const newMember = (playerId: ID, roles: TeamRole[] = ["Player"]): TeamMember => ({
  playerId, roles, status: "active", joinedAt: new Date().toISOString(), present: 0, total: 0,
});

let mergeConflicts = 0;
/** True once when two devices' offline edits were merged automatically. */
export function consumeMergeNotice(): boolean {
  const found = mergeConflicts > 0;
  mergeConflicts = 0;
  return found;
}

/** Merge two local datasets by record id. Match events are unioned by event id. */
function mergeDatasets(a: RunovaData, b: RunovaData): RunovaData {
  const out = emptyData();
  for (const key of Object.keys(out) as (keyof RunovaData)[]) {
    const entries = [...((a as unknown as Record<string, unknown[]>)[key] ?? []), ...((b as unknown as Record<string, unknown[]>)[key] ?? [])];
    const byId = new Map<string, Record<string, unknown>>();
    for (const raw of entries) {
      const item = raw as Record<string, unknown>;
      const id = typeof item.id === "string" ? item.id : undefined;
      if (!id) continue;
      const prev = byId.get(id);
      if (!prev) { byId.set(id, item); continue; }
      const prevEvents = Array.isArray(prev.events) ? prev.events as { id: string; seq: number }[] : null;
      const newEvents = Array.isArray(item.events) ? item.events as { id: string; seq: number }[] : null;
      if (prevEvents && newEvents) {
        const merged = new Map(prevEvents.map((e) => [e.id, e]));
        newEvents.forEach((e) => merged.set(e.id, e));
        if (merged.size > prevEvents.length && merged.size > newEvents.length) {
          mergeConflicts += 1;
          try { window.dispatchEvent(new Event("runova:merged")); } catch { /* no window */ }
        }
        byId.set(id, { ...prev, ...item, events: [...merged.values()].sort((x, y) => x.seq - y.seq) });
      } else byId.set(id, item);
    }
    (out as unknown as Record<string, unknown[]>)[key] = [...byId.values()];
  }
  return out;
}

export const store = {
  subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
  getSnapshot() { return data; },

  addAccountPlayer(account: Account): Player {
    const existing = data.players.find((p) => p.id === account.id || p.phone === account.phone);
    if (existing) return existing;
    const player: Player = {
      id: account.id, name: account.name, phone: account.phone || undefined,
      signUpNo: account.signUpNo, role: "Batter", battingStyle: "Right-hand bat",
      bowlingStyle: "None", createdAt: account.createdAt,
    };
    data = { ...data, players: [...data.players, player] }; persist(); return player;
  },
  addPlayer(input: Omit<Player, "id" | "signUpNo" | "createdAt">): Player {
    const player: Player = {
      ...input, id: crypto.randomUUID(), signUpNo: `RNV-${1001 + data.players.length}`,
      createdAt: new Date().toISOString(),
    };
    data = { ...data, players: [...data.players, player] }; persist(); return player;
  },
  updatePlayer(id: ID, patch: Partial<Player>) {
    data = { ...data, players: data.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }; persist();
  },
  removePlayer(id: ID) {
    data = {
      ...data, players: data.players.filter((p) => p.id !== id),
      performances: data.performances.filter((p) => p.playerId !== id),
      teams: data.teams.map((t) => ({
        ...t, playerIds: t.playerIds.filter((pid) => pid !== id),
        members: t.members.filter((m) => m.playerId !== id),
      })),
    };
    persist();
  },
  addPerformance(input: Omit<MatchPerformance, "id">) {
    const performance = { ...input, id: crypto.randomUUID() };
    data = { ...data, performances: [...data.performances, performance] }; persist(); return performance;
  },
  removePerformance(id: ID) {
    data = { ...data, performances: data.performances.filter((p) => p.id !== id) }; persist();
  },

  addTeam(input: {
    name: string; shortName: string; city: string; captainId?: ID;
    logoDataUrl?: string; jerseyPrimary?: string; jerseySecondary?: string;
    homeGround?: string; foundedYear?: number; bio?: string;
    type?: Team["type"]; level?: Team["level"]; ageGroup?: Team["ageGroup"];
    privacy?: Team["privacy"]; consentRequired?: boolean; ownerId?: ID;
  }): Team {
    const team: Team = {
      id: crypto.randomUUID(), inviteToken: crypto.randomUUID().slice(0, 8),
      members: [], announcements: [], polls: [], availability: [], documents: [], defaultXIs: [],
      playerIds: [], privacy: "private", consentRequired: false,
      createdAt: new Date().toISOString(),
      ...input,
    };
    data = { ...data, teams: [...data.teams, team] }; persist(); return team;
  },
  updateTeam(id: ID, patch: Partial<Team>) { patchTeam(id, (t) => ({ ...t, ...patch })); },
  deleteTeam(id: ID) {
    data = {
      ...data, teams: data.teams.filter((t) => t.id !== id),
      joinRequests: data.joinRequests.filter((r) => r.teamId !== id),
      invitations: data.invitations.filter((i) => i.teamId !== id),
    };
    persist();
  },
  addMember(teamId: ID, playerId: ID, roles: TeamRole[] = ["Player"]) {
    patchTeam(teamId, (t) => t.playerIds.includes(playerId) ? t : {
      ...t, playerIds: [...t.playerIds, playerId],
      members: [...t.members, newMember(playerId, roles)],
    });
  },
  updateMember(teamId: ID, playerId: ID, patch: Partial<TeamMember>) {
    patchTeam(teamId, (t) => ({
      ...t, members: t.members.map((m) => (m.playerId === playerId ? { ...m, ...patch } : m)),
    }));
  },
  removeMember(teamId: ID, playerId: ID) {
    const team = data.teams.find((t) => t.id === teamId);
    if (team) {
      const log: TransferLog = { id: crypto.randomUUID(), playerId, fromTeamId: teamId, toTeamId: "released", at: new Date().toISOString() };
      data = { ...data, transfers: [...data.transfers, log] };
    }
    patchTeam(teamId, (t) => ({
      ...t, playerIds: t.playerIds.filter((id) => id !== playerId),
      members: t.members.filter((m) => m.playerId !== playerId),
      captainId: t.captainId === playerId ? undefined : t.captainId,
    }));
  },
  transferPlayer(fromTeamId: ID, toTeamId: ID, playerId: ID) {
    const log: TransferLog = { id: crypto.randomUUID(), playerId, fromTeamId, toTeamId, at: new Date().toISOString() };
    data = { ...data, transfers: [...data.transfers, log] };
    const player = data.players.find((p) => p.id === playerId);
    patchTeam(fromTeamId, (t) => ({
      ...t, playerIds: t.playerIds.filter((id) => id !== playerId),
      members: t.members.filter((m) => m.playerId !== playerId),
      captainId: t.captainId === playerId ? undefined : t.captainId,
    }));
    patchTeam(toTeamId, (t) => t.playerIds.includes(playerId) ? t : {
      ...t, playerIds: [...t.playerIds, playerId], members: [...t.members, newMember(playerId)],
    });
    if (player) this.updatePlayer(playerId, { team: data.teams.find((t) => t.id === toTeamId)?.name });
  },
  setCaptain(teamId: ID, captainId: ID) { patchTeam(teamId, (t) => ({ ...t, captainId })); },

  addInvitation(teamId: ID, phoneOrCode: string) {
    const invitation: Invitation = { id: crypto.randomUUID(), teamId, phoneOrCode, status: "pending", createdAt: new Date().toISOString() };
    data = { ...data, invitations: [...data.invitations, invitation] }; persist(); return invitation;
  },
  removeInvitation(id: ID) {
    data = { ...data, invitations: data.invitations.filter((i) => i.id !== id) }; persist();
  },
  respondToInvitation(id: ID, status: "accepted" | "declined", playerId?: ID) {
    const invitation = data.invitations.find((i) => i.id === id);
    data = {
      ...data, invitations: data.invitations.map((i) => (i.id === id ? { ...i, status } : i)),
      teams: status === "accepted" && invitation && playerId
        ? data.teams.map((t) => (t.id === invitation.teamId ? {
          ...t, playerIds: t.playerIds.includes(playerId) ? t.playerIds : [...t.playerIds, playerId],
          members: t.members.some((m) => m.playerId === playerId) ? t.members : [...t.members, newMember(playerId)],
        } : t))
        : data.teams,
    };
    persist();
  },
  addJoinRequest(teamId: ID, name: string, phone: string, note: string) {
    const request: JoinRequest = { id: crypto.randomUUID(), teamId, name, phone, note, status: "pending", at: new Date().toISOString() };
    data = { ...data, joinRequests: [...data.joinRequests, request] }; persist(); return request;
  },
  respondToJoinRequest(id: ID, status: "accepted" | "declined") {
    const request = data.joinRequests.find((r) => r.id === id);
    let playerId: ID | undefined;
    if (status === "accepted" && request) {
      const existing = data.players.find((p) => p.phone === request.phone);
      const player = existing ?? this.addPlayer({
        name: request.name, phone: /^\d{10}$/.test(request.phone) ? request.phone : undefined,
        role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None",
        unclaimed: !existing,
      });
      playerId = player.id;
    }
    data = { ...data, joinRequests: data.joinRequests.map((r) => (r.id === id ? { ...r, status } : r)) };
    persist();
    if (playerId && request) this.addMember(request.teamId, playerId);
  },
  blockContact(phoneOrCode: string) {
    data = { ...data, blocked: [...data.blocked, { id: crypto.randomUUID(), phoneOrCode, at: new Date().toISOString() }] };
    data.invitations = data.invitations.filter((i) => i.phoneOrCode !== phoneOrCode);
    persist();
  },
  unblockContact(id: ID) {
    data = { ...data, blocked: data.blocked.filter((b) => b.id !== id) }; persist();
  },

  addAnnouncement(teamId: ID, text: string, userId?: ID) {
    const item: Announcement = { id: crypto.randomUUID(), text, at: new Date().toISOString(), reads: userId ? [userId] : [] };
    patchTeam(teamId, (t) => ({ ...t, announcements: [item, ...t.announcements] }));
  },
  readAnnouncement(teamId: ID, announcementId: ID, userId: ID) {
    patchTeam(teamId, (t) => ({ ...t, announcements: t.announcements.map((a) => a.id === announcementId && !a.reads.includes(userId) ? { ...a, reads: [...a.reads, userId] } : a) }));
  },
  addPoll(teamId: ID, question: string, options: string[], closesAt: string) {
    const poll: Poll = {
      id: crypto.randomUUID(), question, closesAt, createdAt: new Date().toISOString(),
      options: options.filter(Boolean).map((label) => ({ id: crypto.randomUUID(), label, votes: [] })),
    };
    patchTeam(teamId, (t) => ({ ...t, polls: [poll, ...t.polls] }));
  },
  votePoll(teamId: ID, pollId: ID, optionId: ID, userId: ID) {
    patchTeam(teamId, (t) => ({ ...t, polls: t.polls.map((p) => p.id !== pollId ? p : {
      ...p, options: p.options.map((o) => ({
        ...o, votes: o.id === optionId ? [...new Set([...o.votes, userId])] : o.votes.filter((v) => v !== userId),
      })),
    }) }));
  },
  addAvailability(teamId: ID, title: string, date: string, deadline: string) {
    const slot: AvailabilitySlot = { id: crypto.randomUUID(), title, date, deadline, responses: {} };
    patchTeam(teamId, (t) => ({ ...t, availability: [slot, ...t.availability] }));
  },
  respondAvailability(teamId: ID, slotId: ID, playerId: ID, answer: "Yes" | "No" | "Maybe") {
    patchTeam(teamId, (t) => ({ ...t, availability: t.availability.map((a) => a.id === slotId ? { ...a, responses: { ...a.responses, [playerId]: answer } } : a) }));
  },
  addDocument(teamId: ID, title: string, content: string) {
    const doc: TeamDoc = { id: crypto.randomUUID(), title, content, at: new Date().toISOString() };
    patchTeam(teamId, (t) => ({ ...t, documents: [doc, ...t.documents] }));
  },
  addDefaultXI(teamId: ID, xi: DefaultXI) { patchTeam(teamId, (t) => ({ ...t, defaultXIs: [...t.defaultXIs, xi] })); },
  deleteDefaultXI(teamId: ID, xiId: ID) {
    patchTeam(teamId, (t) => ({ ...t, defaultXIs: t.defaultXIs.filter((x) => x.id !== xiId) }));
  },

  addGoal(title: string, target: number) {
    const goal: Goal = { id: crypto.randomUUID(), title, target, current: 0, at: new Date().toISOString() };
    data = { ...data, goals: [...data.goals, goal] }; persist(); return goal;
  },
  updateGoal(id: ID, current: number) {
    data = { ...data, goals: data.goals.map((g) => (g.id === id ? { ...g, current } : g)) }; persist();
  },
  addFinance(entry: Omit<FinanceEntry, "id" | "at">) {
    const item: FinanceEntry = { ...entry, id: crypto.randomUUID(), at: new Date().toISOString() };
    data = { ...data, finance: [...data.finance, item] }; persist(); return item;
  },
  toggleFinancePaid(id: ID) {
    data = { ...data, finance: data.finance.map((f) => (f.id === id ? { ...f, paid: !f.paid } : f)) }; persist();
  },
  saveTemplate(name: string, config: MatchConfig): MatchTemplate {
    const template: MatchTemplate = { id: crypto.randomUUID(), name: name.trim() || config.title, config, createdAt: new Date().toISOString() };
    data = { ...data, templates: [...data.templates, template] }; persist(); return template;
  },
  deleteTemplate(id: ID) { data = { ...data, templates: data.templates.filter((t) => t.id !== id) }; persist(); },
  addMatch(config: MatchConfig, quickMatch = false): Match {
    const match: Match = { id: crypto.randomUUID(), config, events: [], status: "live", createdAt: new Date().toISOString(), createdBy: accountId === "guest" ? undefined : accountId, quickMatch };
    data = { ...data, matches: [...data.matches, match] }; persist(); return match;
  },
  appendEvent(matchId: ID, event: MatchEvent) {
    data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, events: [...m.events, event] } : m)) }; persist();
  },
  linkMatchParent(matchId: ID, parentMatchId: ID) { data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, parentMatchId } : m)) }; persist(); },
  setMatchNotes(matchId: ID, notes: string) { data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, notes } : m)) }; persist(); },
  renameTemplate(id: ID, name: string) { data = { ...data, templates: data.templates.map((t) => (t.id === id ? { ...t, name } : t)) }; persist(); },
  claimMatch(matchId: ID, userId: ID) {
    data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, createdBy: m.createdBy ?? userId, claimedBy: userId } : m)) }; persist();
  },
  claimAllGuestMatches(userId: ID) {
    data = { ...data, matches: data.matches.map((m) => (m.createdBy ? m : { ...m, createdBy: userId, claimedBy: userId })) }; persist();
  },
  setMatchSummary(matchId: ID, summary: string) { data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, summary } : m)) }; persist(); },
  setMatchStatus(matchId: ID, status: Match["status"]) {
    data = { ...data, matches: data.matches.map((m) => (m.id === matchId ? { ...m, status } : m)) }; persist();
  },
  removeMatch(matchId: ID) { data = { ...data, matches: data.matches.filter((m) => m.id !== matchId) }; persist(); },
  addTournament(input: Partial<Tournament> & { name: string; format: string; overs: number; venue: string }): Tournament {
    const tournament: Tournament = {
      ...input, id: crypto.randomUUID(), inviteToken: crypto.randomUUID().slice(0, 8),
      teamIds: input.teamIds ?? [], createdAt: new Date().toISOString(),
    };
    data = { ...data, tournaments: [...data.tournaments, tournament] }; persist(); return tournament;
  },
  updateTournament(id: ID, patch: Partial<Tournament>) {
    data = { ...data, tournaments: data.tournaments.map((t) => (t.id === id ? { ...t, ...patch } : t)) }; persist();
  },
  cloneTournament(id: ID): Tournament | null {
    const source = data.tournaments.find((t) => t.id === id);
    if (!source) return null;
    const { id: _id, createdAt: _createdAt, name: _name, inviteToken: _token, ...rest } = source;
    void _id; void _createdAt; void _token;
    const clone: Tournament = { ...rest, name: `${_name} (copy)`, id: crypto.randomUUID(), inviteToken: crypto.randomUUID().slice(0, 8), createdAt: new Date().toISOString() };
    data = { ...data, tournaments: [...data.tournaments, clone] }; persist(); return clone;
  },
  addTeamToTournament(tournamentId: ID, teamId: ID) {
    data = { ...data, tournaments: data.tournaments.map((t) => (t.id === tournamentId && !t.teamIds.includes(teamId) ? { ...t, teamIds: [...t.teamIds, teamId] } : t)) };
    persist();
  },
  claimPendingGuest(): boolean {
    const ok = this.claimGuestData();
    if (ok) this.claimAllGuestMatches(accountId);
    try { localStorage.removeItem("runova.guest.pending"); } catch { /* memory */ }
    return ok;
  },
  /** Bring matches scored before sign-in into the signed-in account. */
  claimGuestData(): boolean {
    if (accountId === "guest") return false;
    let guestRaw: string | null = null;
    try { guestRaw = localStorage.getItem(dataKey("guest")) ?? localStorage.getItem(LEGACY_KEY); } catch { /* memory */ }
    if (!guestRaw) return false;
    try {
      const guest = JSON.parse(guestRaw) as RunovaData;
      data = mergeDatasets(guest, data);
      persist();
      try { localStorage.removeItem(dataKey("guest")); localStorage.removeItem(LEGACY_KEY); } catch { /* memory */ }
      return true;
    } catch { return false; }
  },
  async pushNow(): Promise<boolean> {
    window.clearTimeout(pushTimer);
    if (!api.token()) return false;
    const ok = await api.pushData(data);
    if (ok) clearPending();
    return ok;
  },
  async pullNow(): Promise<boolean> {
    const remote = await api.pullData<RunovaData>();
    if (!remote) return false;
    this.hydrate(remote);
    return true;
  },
  hydrate(remote: RunovaData) {
    data = mergeDatasets({ ...emptyData(), ...data }, { ...emptyData(), ...remote }) as RunovaData;
    try { localStorage.setItem(dataKey(accountId), JSON.stringify(data)); } catch { /* memory */ }
    listeners.forEach((fn) => fn());
  },
  setAccount(id: string) {
    if (id === accountId) return;
    try { localStorage.setItem(SESSION_KEY, id); } catch { /* in-memory */ }
    accountId = id;
    data = load(id);
    listeners.forEach((fn) => fn());
    if (api.token()) {
      void api.pullData<RunovaData>().then((remote) => {
        if (remote && accountId === id) {
          data = { ...emptyData(), ...remote };
          try { localStorage.setItem(dataKey(id), JSON.stringify(data)); } catch { /* memory */ }
          listeners.forEach((fn) => fn());
        }
      });
    }
  },
  exportData(): string { return JSON.stringify(data, null, 2); },
};

export function useRunovaData(): RunovaData { return useSyncExternalStore(store.subscribe, store.getSnapshot); }

function isEmptyDataset(value: RunovaData): boolean {
  return !value.players.length && !value.matches.length && !value.teams.length &&
    !value.performances.length && !value.tournaments.length;
}
function migrateLegacyData(accountId: string) {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const legacy = JSON.parse(raw) as RunovaData;
    if (isEmptyDataset(legacy)) return;
    const current = load(accountId);
    if (!isEmptyDataset(current)) return;
    store.hydrate({ ...emptyData(), ...legacy });
    void api.pushData(data);
  } catch { /* ignore malformed legacy data */ }
}

function syncLocalAccount(account: Account) {
  const accounts = loadAccounts();
  saveAccounts([...accounts.filter((a) => a.id !== account.id), account]);
}

async function hashPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`runova:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type ApiResult<T> = { ok: T; status: number } | { error: string; status: number } | null;
async function apiCall<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`/api${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({})) as T & { error?: string };
    if (!response.ok) return { error: payload?.error ?? "Request failed", status: response.status };
    return { ok: payload, status: response.status };
  } catch { return null; }
}

export const accountStore = {
  list(): Account[] { return loadAccounts(); },
  byPhone(phone: string): Account | undefined { return loadAccounts().find((a) => a.phone === phone); },
  byPhoneAll(phone: string): Account[] { return loadAccounts().filter((a) => a.phone === phone); },
  byEmail(email: string): Account | undefined { return loadAccounts().find((a) => a.email?.toLowerCase() === email.toLowerCase()); },
  current(): Account | null { return loadAccounts().find((a) => a.id === accountId) ?? null; },
  sessionId(): string { return accountId; },
  async register(input: { name: string; phone: string; email?: string; password: string; under18?: boolean; roles?: UserRole[] }): Promise<Account> {
    if (!/^\d{10}$/.test(input.phone)) throw new Error("Enter a valid 10-digit mobile number.");
    if (!input.name.trim()) throw new Error("Enter your name.");
    if (input.password.length < 6) throw new Error("Password must be at least 6 characters.");
    if (input.email && this.byEmail(input.email)) throw new Error("An account with this email already exists.");
    const accounts = loadAccounts();
    let account: Account = {
      id: crypto.randomUUID(), name: input.name.trim(), phone: input.phone, email: input.email?.trim() || undefined,
      signUpNo: `RNV-${1001 + accounts.length}`, roles: input.roles?.length ? input.roles : ["Player"], under18: !!input.under18,
      passwordHash: await hashPassword(input.password), createdAt: new Date().toISOString(),
    };
    const remote = await apiCall<{ account: Account; token: string }>("/auth/register", {
      name: input.name, phone: input.phone, email: input.email, password: input.password,
      roles: input.roles, under18: input.under18,
    });
    if (remote && "error" in remote) throw new Error(remote.error);
    if (remote) { account = remote.ok.account; api.setToken(remote.ok.token); }
    saveAccounts([...accounts.filter((a) => a.id !== account.id), account]);
    try { localStorage.setItem(SESSION_KEY, account.id); } catch { /* in-memory */ }
    accountId = account.id;
    data = load(account.id);
    store.setAccount(account.id);
    migrateLegacyData(account.id);
    store.addPlayer({
      name: account.name, phone: account.phone, role: "Batter",
      battingStyle: "Right-hand bat", bowlingStyle: "None", under18: account.under18,
    });
    listeners.forEach((fn) => fn());
    if (firebaseConfigured) {
      try { await saveAccount(account); } catch { /* cloud optional */ }
    }
    return account;
  },
  async login(phone: string, password: string, accountId?: string): Promise<Account> {
    const remote = await apiCall<{ account: Account; token: string }>("/auth/login", { phone, password, accountId });
    if (remote && "error" in remote && remote.status !== 404) throw new Error(remote.error);
    let account: Account | undefined;
    if (remote && "ok" in remote) {
      account = remote.ok.account; api.setToken(remote.ok.token); syncLocalAccount(account);
    } else {
      const candidates = this.byPhoneAll(phone);
      const localHash = await hashPassword(password);
      account = (accountId ? candidates.find((a) => a.id === accountId) : undefined)
        ?? candidates.find((a) => a.passwordHash === localHash) ?? candidates[0];
      if (account) {
        const accounts = loadAccounts().map((a) => (a.id === account!.id ? account! : a));
        saveAccounts(accounts);
      }
    }
    if (!account) throw new Error(`No account found for ${phone}. Check the 10-digit number you registered with.`);
    if (account.passwordHash && account.passwordHash !== await hashPassword(password)) throw new Error("Incorrect password for this profile.");
    try { localStorage.setItem(SESSION_KEY, account.id); } catch { /* in-memory */ }
    store.setAccount(account.id);
    await store.pullNow();
    migrateLegacyData(account.id);
    listeners.forEach((fn) => fn());
    return account;
  },
  async requestOtp(phone: string): Promise<{ code: string; note: string }> {
    const remote = await apiCall<{ code?: string; note?: string }>("/auth/otp/request", { phone });
    if (remote && "error" in remote) throw new Error(remote.error);
    if (remote) return { code: remote.ok.code ?? "", note: remote.ok.note ?? "" };
    return { code: requestOtp(phone), note: "Demo code. No SMS provider is connected." };
  },
  async lookup(phoneOrCode: string): Promise<Account | null> {
    const digits = phoneOrCode.replace(/\D/g, "");
    const normalized = digits.length >= 10 ? digits.slice(-10) : phoneOrCode.trim();
    const remote = await api.lookupAccount(normalized);
    if (remote.found && remote.account) {
      const a = remote.account;
      return { ...a, roles: a.roles as UserRole[], createdAt: new Date().toISOString() };
    }
    const query = phoneOrCode.trim().toLowerCase();
    return loadAccounts().find((a) => a.phone === normalized || a.signUpNo.toLowerCase() === query) ?? null;
  },
  async profilesForPhone(phone: string): Promise<Account[]> {
    const remote = await apiCall<{ profiles: Account[] }>("/auth/profiles", { phone });
    if (remote && "ok" in remote && remote.ok.profiles.length) return remote.ok.profiles;
    return this.byPhoneAll(phone);
  },
  async loginOtp(phone: string, code: string, accountId?: string): Promise<Account> {
    const remote = await apiCall<{ account: Account; token: string }>("/auth/otp/login", { phone, code, accountId });
    if (remote && "error" in remote && remote.status !== 404) throw new Error(remote.error);
    if (remote && "ok" in remote) {
      const account = remote.ok.account;
      api.setToken(remote.ok.token); syncLocalAccount(account);
      try { localStorage.setItem(SESSION_KEY, account.id); } catch { /* memory */ }
      store.setAccount(account.id);
      await store.pullNow();
      listeners.forEach((fn) => fn());
      return account;
    }
    if (!verifyOtp(phone, code)) throw new Error("Invalid or expired OTP.");
    let account = accountId ? this.byPhoneAll(phone).find((a) => a.id === accountId) : this.byPhone(phone);
    if (!account) {
      const accounts = loadAccounts();
      account = { id: crypto.randomUUID(), name: `Player ${phone.slice(-4)}`, phone, signUpNo: `RNV-${1001 + accounts.length}`, roles: ["Player"], createdAt: new Date().toISOString() };
      saveAccounts([...accounts, account]);
      store.setAccount(account.id);
      store.addPlayer({ name: account.name, phone, role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None" });
    } else store.setAccount(account.id);
    listeners.forEach((fn) => fn());
    return account;
  },
  async loginFirebaseUser(user: CurrentUser): Promise<Account> {
    const accounts = loadAccounts();
    let account = accounts.find((a) => (user.phone && a.phone === user.phone) || (user.email && a.email?.toLowerCase() === user.email.toLowerCase()) || a.id === user.id);
    if (!account) {
      account = {
        id: user.id, name: user.name, phone: user.phone ?? "", email: user.email,
        signUpNo: user.signUpNo, roles: user.roles, under18: user.under18,
        createdAt: new Date().toISOString(),
      };
      saveAccounts([...accounts, account]);
    }
    try { localStorage.setItem(SESSION_KEY, account.id); } catch { /* in-memory */ }
    if (hasGuestData()) {
      try { localStorage.setItem("runova.guest.pending", "1"); } catch { /* memory */ }
    }
    store.setAccount(account.id);

    // Exchange the real Firebase ID token for a RUNOVA API session so this
    // account's data is persisted to the server and public share links work.
    try {
      const idToken = await currentFirebaseIdToken();
      if (idToken) {
        const session = await api.request<{ token: string }>("/auth/firebase", {
          method: "POST", body: { idToken, name: account.name, phone: account.phone }, auth: false,
        });
        api.setToken(session.token);
        void store.pushNow();
      }
    } catch { /* retry on next sync */ }

    // Every Firebase account needs a linked player passport so /profile shows
    // that user's real records instead of the empty state.
    const players = store.getSnapshot().players;
    let linked = players.find((p) => p.signUpNo === account.signUpNo)
      ?? (account.phone ? players.find((p) => p.phone === account.phone) : undefined)
      ?? players.find((p) => p.name.toLowerCase() === account.name.toLowerCase());
    if (linked) {
      if (linked.signUpNo !== account.signUpNo) store.updatePlayer(linked.id, { signUpNo: account.signUpNo });
    } else {
      const created = store.addPlayer({
        name: account.name,
        phone: /^\d{10}$/.test(account.phone) ? account.phone : undefined,
        role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None",
        under18: account.under18,
      });
      store.updatePlayer(created.id, { signUpNo: account.signUpNo });
    }

    listeners.forEach((fn) => fn());
    return account;
  },
  async loginGoogle(name: string, email: string): Promise<Account> {
    let account = this.byEmail(email);
    if (!account) {
      const accounts = loadAccounts();
      account = { id: crypto.randomUUID(), name, email, phone: "", signUpNo: `RNV-${1001 + accounts.length}`, roles: ["Player"], createdAt: new Date().toISOString() };
      saveAccounts([...accounts, account]);
      store.setAccount(account.id);
      store.addPlayer({ name, role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None" });
    } else store.setAccount(account.id);
    try { localStorage.setItem(SESSION_KEY, account.id); } catch { /* in-memory */ }
    listeners.forEach((fn) => fn());
    return account;
  },
  async logout() {
    await store.pushNow();
    if (api.token()) { void api.request("/auth/logout", { method: "POST" }).catch(() => undefined); }
    api.clearToken();
    try { localStorage.removeItem(SESSION_KEY); } catch { /* in-memory */ }
    store.setAccount("guest");
    listeners.forEach((fn) => fn());
  },
};

export const userStore = {
  get(): CurrentUser | null {
    const a = accountStore.current();
    if (!a) return null;
    return { id: a.id, name: a.name, phone: a.phone, email: a.email, signUpNo: a.signUpNo, roles: a.roles, under18: a.under18 };
  },
  signOut() { void accountStore.logout(); },
  subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
};
