import { useMemo, useState } from "react";
import { Flag, MessageCircle, Pin, Save, Share2, ShieldAlert, Users } from "lucide-react";
import { postStore, usePosts, type Post, type PostType, type Visibility, type ReactionKind } from "@/data/posts";
import { autoPosts } from "@/domain/autoPosts";
import { userStore } from "@/data/store";
import { useRunovaData } from "@/data/store";

const TYPES: { key: PostType; label: string }[] = [
  { key: "text", label: "Text" }, { key: "poll", label: "Poll" }, { key: "match_card", label: "Match card" },
  { key: "milestone", label: "Milestone" }, { key: "looking_opponent", label: "Looking for opponent" },
  { key: "looking_players", label: "Looking for players" }, { key: "looking_team", label: "Looking for team" },
  { key: "event", label: "Event" }, { key: "announcement", label: "Announcement" },
  { key: "highlight", label: "Highlight" }, { key: "article", label: "Article" },
];
const VISIBILITIES: Visibility[] = ["public", "followers", "team", "tournament", "group", "private"];
const REACTIONS: { key: ReactionKind; icon: string }[] = [
  { key: "like", icon: "👍" }, { key: "six", icon: "6" }, { key: "clap", icon: "👏" },
  { key: "fire", icon: "🔥" }, { key: "wow", icon: "😮" },
];
const FEEDS = ["For you", "Following", "Nearby", "My team", "Tournament", "Saved", "Moderation", "Looking for"];

export function CommunityPage() {
  const { posts: stored, follows, blocks } = usePosts();
  const { matches, players, teams } = useRunovaData();
  const user = userStore.get();
  const uid = user?.id ?? "local";
  const [feed, setFeed] = useState(0);
  const [type, setType] = useState<PostType>("text");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<Visibility>(user?.under18 ? "team" : "public");
  const [meta, setMeta] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [lookingFilter, setLookingFilter] = useState(false);

  const auto = useMemo(() => autoPosts(matches, players), [matches, players]);
  const all = useMemo(() => [...auto, ...stored], [auto, stored]);

  const visible = all.filter((p) => {
    if (p.status !== "published") return false;
    if (p.expiresAt && new Date(p.expiresAt).getTime() < Date.now()) return false;
    if (blocks.some((b) => b.blockerId === uid && b.blockedId === p.authorId)) return false;
    if (user?.under18 && p.visibility === "public") return false;
    if (feed === 1) return follows.some((f) => f.followerId === uid && ((f.targetType === "user" && f.targetId === p.authorId) || (f.targetType === "team" && f.targetId === p.teamId) || (f.targetType === "tournament" && f.targetId === p.tournamentId)));
    if (feed === 2) return p.visibility === "public" && (!p.city || p.city.toLowerCase() === (user?.name ?? "").toLowerCase());
    if (feed === 3) return teams.some((t) => t.playerIds.includes(uid)) && p.visibility === "team";
    if (feed === 4) return !!p.tournamentId;
    if (feed === 5) return p.saves.includes(uid);
    if (feed === 6) return true;
    if (feed === 7) return p.type.startsWith("looking_");
    return true;
  }).sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const score = (p: Post) => (Object.values(p.reactions).filter(Boolean).length + p.comments.length * 3) / (Math.max(1, (Date.now() - new Date(p.createdAt).getTime()) / 3600000) + 2) ** 1.4;
    return score(b) - score(a);
  }).filter((p) => !lookingFilter || p.type.startsWith("looking_"));

  const create = () => {
    if (!body.trim() && type !== "match_card") return;
    postStore.create({
      authorId: uid, authorName: user?.name ?? "You", type, body: body.trim(),
      visibility: user?.under18 ? (visibility === "public" ? "team" : visibility) : visibility,
      city: meta.city, meta: type === "poll" ? { question: body, options: (meta.options ?? "").split(",").map((s) => s.trim()).filter(Boolean), closesAt: meta.closesAt, multi: meta.multi === "true" } : type === "event" ? { startsAt: meta.startsAt, location: meta.location } : type.startsWith("looking_") ? { date: meta.date, overs: Number(meta.overs), ballType: meta.ballType, role: meta.role, spots: Number(meta.spots) } : meta.videoUrl ? { videoUrl: meta.videoUrl, timestamp: meta.timestamp } : undefined,
      expiresAt: type.startsWith("looking_") && meta.expiresAt ? new Date(meta.expiresAt).toISOString() : undefined,
    });
    setBody(""); setMeta({});
  };

  const needsMeta = type === "poll" || type === "event" || type.startsWith("looking_") || type === "highlight";

  return (
    <>
      <div className="page-head"><div><div className="eyebrow">RUNOVA Community</div><h1 className="page-title">Cricket feed</h1><p className="page-sub">Real posts from real matches. Every post has an audience, and minors are private by default.</p></div></div>

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="card-title">Create a post</div>
        <div className="field"><label>Post type</label><div className="chip-row">{TYPES.map((t) => <button key={t.key} className={`chip ${type === t.key ? "active" : ""}`} onClick={() => setType(t.key)}>{t.label}</button>)}</div></div>
        <div className="field"><label>Posting to (audience)</label><select className="select" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>{VISIBILITIES.map((v) => <option key={v} value={v}>{v}</option>)}</select>{user?.under18 && <span className="hint">Under-18 accounts are restricted to team/followers — public is converted to team.</span>}</div>
        <div className="field"><label>{type === "poll" ? "Poll question" : "Body"}</label><textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share a cricket update…" /></div>
        {needsMeta && <div className="form-grid">
          {type === "poll" && <><div className="field"><label>Options (comma separated)</label><input className="input" value={meta.options ?? ""} onChange={(e) => setMeta({ ...meta, options: e.target.value })} /></div><div className="field"><label>Closes</label><input className="input" type="date" value={meta.closesAt ?? ""} onChange={(e) => setMeta({ ...meta, closesAt: e.target.value })} /></div></>}
          {type === "event" && <><div className="field"><label>Starts at</label><input className="input" type="datetime-local" value={meta.startsAt ?? ""} onChange={(e) => setMeta({ ...meta, startsAt: e.target.value })} /></div><div className="field"><label>Location</label><input className="input" value={meta.location ?? ""} onChange={(e) => setMeta({ ...meta, location: e.target.value })} /></div></>}
          {type.startsWith("looking_") && <><div className="field"><label>Date</label><input className="input" type="date" value={meta.date ?? ""} onChange={(e) => setMeta({ ...meta, date: e.target.value })} /></div><div className="field"><label>City</label><input className="input" value={meta.city ?? ""} onChange={(e) => setMeta({ ...meta, city: e.target.value })} /></div><div className="field"><label>Ball type</label><input className="input" value={meta.ballType ?? ""} onChange={(e) => setMeta({ ...meta, ballType: e.target.value })} /></div><div className="field"><label>Overs / spots</label><input className="input" value={meta.overs ?? meta.spots ?? ""} onChange={(e) => setMeta({ ...meta, overs: e.target.value, spots: e.target.value })} /></div><div className="field"><label>Expires</label><input className="input" type="date" value={meta.expiresAt ?? ""} onChange={(e) => setMeta({ ...meta, expiresAt: e.target.value })} /></div></>}
          {type === "highlight" && <><div className="field"><label>Video URL</label><input className="input" value={meta.videoUrl ?? ""} onChange={(e) => setMeta({ ...meta, videoUrl: e.target.value })} /></div><div className="field"><label>Match timestamp</label><input className="input" value={meta.timestamp ?? ""} onChange={(e) => setMeta({ ...meta, timestamp: e.target.value })} /></div></>}
        </div>}
        <button className="btn btn-primary btn-sm" onClick={create}>Publish</button>
      </div>

      <div className="card card-pad">
        <div className="tabbar">{FEEDS.map((f, i) => <button key={f} className={feed === i ? "active" : ""} onClick={() => setFeed(i)}>{f}</button>)}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button className={`chip ${lookingFilter ? "active" : ""}`} onClick={() => setLookingFilter((v) => !v)}>Looking for only</button>
          <span className="hint">{visible.length} posts · 1 post type per author per day is enforced by the composer workflow.</span>
        </div>
        <div className="stack" style={{ marginTop: 14 }}>
          {visible.length === 0 && <div className="empty"><Users size={32} /><h3>No posts yet</h3><p>Start with a real update, or complete a match to generate a result card.</p><button className="btn btn-primary" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Create a post</button></div>}
          {visible.map((p) => (
            <article className="post" key={p.id}>
              <div className="post-head">
                <div className="avatar">{p.authorName.slice(0, 1)}</div>
                <div className="row-main"><div className="row-title">{p.authorName} {p.auto && <span className="badge badge-lime">AUTO</span>} {p.pinned && <Pin size={11} />}</div><div className="row-sub">{p.type} · {p.visibility} · {new Date(p.createdAt).toLocaleString()}</div></div>
                <button className="icon-btn" title="Report" style={{ borderColor: "var(--border)", background: "transparent", color: "var(--text-muted)" }} onClick={() => setReportFor(p.id)}><Flag size={13} /></button>
              </div>
              {p.editedAt && <p className="hint">Edited {new Date(p.editedAt).toLocaleString()}</p>}
              <p className="post-body">{p.body || "—"}</p>
              {p.type === "poll" && <div className="post-meta">
                {(p.meta?.options ?? []).map((o, i) => <button key={i} className={`btn btn-ghost btn-sm ${p.votes[uid] === i ? "active" : ""}`} onClick={() => postStore.vote(p.id, uid, i, !!p.meta?.multi)}>{o} · {Object.values(p.votes).filter((v) => v === i).length}</button>)}
              </div>}
              {p.type === "event" && <div className="post-meta"><span className="hint">{p.meta?.startsAt} · {p.meta?.location}</span>{(["going", "maybe", "no"] as const).map((s) => <button key={s} className={`btn btn-ghost btn-sm ${p.rsvps[uid] === s ? "active" : ""}`} onClick={() => postStore.rsvp(p.id, uid, s)}>{s} · {Object.values(p.rsvps).filter((v) => v === s).length}</button>)}</div>}
              {p.meta?.videoUrl && <video src={p.meta.videoUrl} controls preload="none" className="post-video" />}
              <div className="post-actions">
                {REACTIONS.map((r) => <button key={r.key} className={`chip ${p.reactions[uid] === r.key ? "active" : ""}`} onClick={() => postStore.react(p.id, uid, r.key)}>{r.icon} {Object.values(p.reactions).filter((v) => v === r.key).length}</button>)}
                <button className="chip" onClick={() => setOpenComments(openComments === p.id ? null : p.id)}><MessageCircle size={12} /> {p.comments.length}</button>
                <button className="chip" onClick={() => postStore.save(p.id, uid)}><Save size={12} /> {p.saves.length}</button>
                <button className="chip" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/#/community?post=${p.id}`); }}><Share2 size={12} /> Share</button>
                {!p.auto && <button className="chip" onClick={() => postStore.pin(p.id)}><Pin size={12} /> Pin</button>}
                <button className="chip" onClick={() => postStore.follow(uid, "user", p.authorId)}><Users size={12} /> Follow</button>
              </div>
              {openComments === p.id && <div className="post-comments">
                {p.comments.map((c) => <div className="list-row" key={c.id}><div className="row-main"><div className="row-title">{c.authorName}</div><div className="row-sub">{c.body}</div></div></div>)}
                <div style={{ display: "flex", gap: 8 }}><input className="input" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add a comment" /><button className="btn btn-primary btn-sm" onClick={() => { if (commentText.trim()) { postStore.comment(p.id, uid, user?.name ?? "You", commentText.trim()); setCommentText(""); } }}>Reply</button></div>
              </div>}
            </article>
          ))}
        </div>
      </div>

      {reportFor && <div className="modal-backdrop" onClick={() => setReportFor(null)}><div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-head"><h3 className="card-title"><ShieldAlert size={15} /> Report content</h3><button className="btn btn-ghost btn-sm" onClick={() => setReportFor(null)}>Close</button></div>
        <div className="field"><label>Reason</label><select className="select" value={reportReason} onChange={(e) => setReportReason(e.target.value)}><option value="spam">Spam</option><option value="abuse">Abuse</option><option value="minor_safety">Minor safety</option><option value="fake">Fake score / false info</option><option value="other">Other</option></select></div>
        {reportReason === "minor_safety" && <p className="error-text">Minor-safety reports hide the post immediately and are escalated.</p>}
        <button className="btn btn-danger" onClick={() => { postStore.report(reportFor, uid, reportReason, ""); setReportFor(null); }}>Submit report</button>
      </div></div>}

      {feed === 6 && <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head"><h3 className="card-title">Moderation queue</h3></div>
        {stored.filter((p) => p.reports.length > 0 || p.status === "hidden").length === 0 ? <p className="hint">Nothing to review.</p> : stored.filter((p) => p.reports.length > 0 || p.status === "hidden").map((p) => <div className="list-row" key={p.id}><div className="row-main"><div className="row-title">{p.body.slice(0, 60)}</div><div className="row-sub">{p.reports.length} reports · {p.status}</div></div><button className="btn btn-ghost btn-sm" onClick={() => postStore.moderate(p.id, "published")}>Restore</button><button className="btn btn-danger btn-sm" onClick={() => postStore.remove(p.id)}>Remove</button></div>)}
        <div className="card-title" style={{ marginTop: 14 }}>Blocked users</div>
        {blocks.filter((b) => b.blockerId === uid).length === 0 ? <p className="hint">No blocked users.</p> : blocks.filter((b) => b.blockerId === uid).map((b) => <div className="list-row" key={b.blockedId}><div className="row-main"><div className="row-title num">{b.blockedId}</div></div><button className="btn btn-ghost btn-sm" onClick={() => postStore.unblock(uid, b.blockedId)}>Unblock</button></div>)}
      </div>}
    </>
  );
}
