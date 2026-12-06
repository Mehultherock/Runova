import { useSyncExternalStore } from "react";

export type PostType = "text" | "poll" | "match_card" | "milestone" | "looking_opponent" | "looking_players" | "looking_team" | "event" | "announcement" | "highlight" | "article";
export type Visibility = "public" | "followers" | "team" | "tournament" | "group" | "private";
export type PostStatus = "published" | "pending_review" | "hidden" | "removed" | "draft" | "scheduled";
export type ReactionKind = "like" | "six" | "clap" | "fire" | "wow";

export interface Comment { id: string; authorId: string; authorName: string; body: string; status: PostStatus; createdAt: string; editedAt?: string }
export interface Report { id: string; reporterId: string; reason: string; note: string; status: "open" | "actioned" | "dismissed"; at: string }
export interface Post {
  id: string; authorId: string; authorName: string; postAs: "user" | "team" | "tournament"; postAsId?: string;
  type: PostType; body: string; visibility: Visibility; teamId?: string; tournamentId?: string;
  matchId?: string; playerId?: string; groundId?: string; city?: string;
  meta?: { question?: string; options?: string[]; closesAt?: string; multi?: boolean; date?: string; overs?: number; ballType?: string; spots?: number; role?: string; startsAt?: string; location?: string; videoUrl?: string; timestamp?: string; title?: string; matchId?: string };
  media: string[]; pinned: boolean; commentsLocked: boolean; status: PostStatus;
  reactions: Record<string, ReactionKind>; comments: Comment[]; votes: Record<string, number>;
  rsvps: Record<string, "going" | "maybe" | "no">; saves: string[]; reports: Report[];
  expiresAt?: string; createdAt: string; editedAt?: string; auto?: boolean;
}
export interface Follow { followerId: string; targetType: "user" | "team" | "tournament" | "ground"; targetId: string }
export interface Block { blockerId: string; blockedId: string }
interface PostData { posts: Post[]; follows: Follow[]; blocks: Block[] }

const KEY = "runova.posts.v1";
const EMPTY: PostData = { posts: [], follows: [], blocks: [] };
let data: PostData = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<PostData> | null;
    return parsed ? { posts: parsed.posts ?? [], follows: parsed.follows ?? [], blocks: parsed.blocks ?? [] } : EMPTY;
  } catch { return EMPTY; }
})();
const listeners = new Set<() => void>();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* memory */ } listeners.forEach((f) => f()); };
const patch = (id: string, fn: (p: Post) => Post) => {
  data = { ...data, posts: data.posts.map((p) => (p.id === id ? fn(p) : p)) }; persist();
};

export const postStore = {
  subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
  getSnapshot() { return data; },
  create(input: Partial<Post> & { authorId: string; authorName: string; type: PostType }): Post {
    const post: Post = {
      id: crypto.randomUUID(), body: "", visibility: "public", postAs: "user", media: [],
      pinned: false, commentsLocked: false, status: "published", reactions: {}, comments: [],
      votes: {}, rsvps: {}, saves: [], reports: [], createdAt: new Date().toISOString(), ...input,
    };
    data = { ...data, posts: [post, ...data.posts] }; persist(); return post;
  },
  react(id: string, userId: string, kind: ReactionKind) { patch(id, (p) => ({ ...p, reactions: { ...p.reactions, [userId]: p.reactions[userId] === kind ? undefined as unknown as ReactionKind : kind } })); },
  comment(id: string, authorId: string, authorName: string, body: string, parentId?: string) {
    const comment: Comment = { id: crypto.randomUUID(), authorId, authorName, body: parentId ? `@reply ${body}` : body, status: "published", createdAt: new Date().toISOString() };
    patch(id, (p) => ({ ...p, comments: [...p.comments, comment] }));
  },
  vote(id: string, userId: string, optionIdx: number, multi: boolean) {
    patch(id, (p) => {
      const votes = { ...p.votes };
      if (!multi) Object.keys(votes).forEach((k) => { if (k === userId) delete votes[k]; });
      votes[userId] = optionIdx;
      return { ...p, votes };
    });
  },
  rsvp(id: string, userId: string, status: "going" | "maybe" | "no") { patch(id, (p) => ({ ...p, rsvps: { ...p.rsvps, [userId]: status } })); },
  save(id: string, userId: string) { patch(id, (p) => ({ ...p, saves: p.saves.includes(userId) ? p.saves.filter((s) => s !== userId) : [...p.saves, userId] })); },
  pin(id: string) { patch(id, (p) => ({ ...p, pinned: !p.pinned })); },
  edit(id: string, body: string) { patch(id, (p) => ({ ...p, body, editedAt: new Date().toISOString() })); },
  remove(id: string) { patch(id, (p) => ({ ...p, status: "removed", body: "This post was removed." })); },
  report(id: string, reporterId: string, reason: string, note: string) {
    const report: Report = { id: crypto.randomUUID(), reporterId, reason, note, status: "open", at: new Date().toISOString() };
    patch(id, (p) => ({
      ...p, status: reason === "minor_safety" ? "hidden" : p.status,
      reports: [...p.reports, report],
    }));
  },
  moderate(id: string, status: PostStatus) { patch(id, (p) => ({ ...p, status })); },
  follow(followerId: string, targetType: Follow["targetType"], targetId: string) {
    const exists = data.follows.some((f) => f.followerId === followerId && f.targetType === targetType && f.targetId === targetId);
    data = { ...data, follows: exists ? data.follows.filter((f) => !(f.followerId === followerId && f.targetType === targetType && f.targetId === targetId)) : [...data.follows, { followerId, targetType, targetId }] };
    persist();
  },
  block(blockerId: string, blockedId: string) {
    data = { ...data, blocks: [...data.blocks, { blockerId, blockedId }] }; persist();
  },
  unblock(blockerId: string, blockedId: string) {
    data = { ...data, blocks: data.blocks.filter((b) => !(b.blockerId === blockerId && b.blockedId === blockedId)) }; persist();
  },
};

export function usePosts() { return useSyncExternalStore(postStore.subscribe, postStore.getSnapshot); }
