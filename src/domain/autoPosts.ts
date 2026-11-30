import { replayMatchEvents } from "@/domain/scoringEngine";
import type { Match, Player } from "@/types";
import type { Post } from "@/data/posts";

/** Auto-generated posts are derived from stored match events only — never from user text. */
export function autoPosts(matches: Match[], players: Player[]): Post[] {
  const out: Post[] = [];
  matches.filter((m) => m.status === "completed").forEach((m) => {
    const state = replayMatchEvents(m.config, m.events);
    const winner = state.result ?? "Result";
    const first = state.innings[0].batters.slice().sort((a, b) => b.runs - a.runs)[0];
    const bowl = state.innings[0].bowlers.concat(state.innings[1].bowlers).sort((a, b) => b.wickets - a.wickets)[0];
    out.push({
      id: `auto-result-${m.id}`, authorId: "runova", authorName: "RUNOVA Match Feed", postAs: "user",
      type: "match_card", visibility: "public", matchId: m.id,
      body: `${m.config.title}: ${winner}. ${first ? `${first.name} ${first.runs} (${first.balls})` : ""}${bowl ? ` · ${bowl.name} ${bowl.wickets}/${bowl.runs}` : ""}`,
      media: [], pinned: false, commentsLocked: false, status: "published",
      reactions: {}, comments: [], votes: {}, rsvps: {}, saves: [], reports: [],
      createdAt: m.createdAt, auto: true,
    });
    state.innings.forEach((inn) => inn.batters.forEach((b) => {
      if (b.runs >= 50) out.push(milestone(`auto-milestone-${m.id}-${b.name}-${b.runs}`, b.name, `${b.runs} runs`, m.config.title));
    }));
    state.innings.forEach((inn) => inn.bowlers.forEach((b) => {
      if (b.wickets >= 5) out.push(milestone(`auto-five-${m.id}-${b.name}`, b.name, `${b.wickets} wickets`, m.config.title));
    }));
  });
  void players;
  return out;
}

function milestone(id: string, name: string, detail: string, match: string): Post {
  return {
    id, authorId: "runova", authorName: "RUNOVA Milestones", postAs: "user", type: "milestone",
    visibility: "public", body: `${name} — ${detail} in ${match}`,
    media: [], pinned: false, commentsLocked: false, status: "published",
    reactions: {}, comments: [], votes: {}, rsvps: {}, saves: [], reports: [],
    createdAt: new Date().toISOString(), auto: true,
  };
}
