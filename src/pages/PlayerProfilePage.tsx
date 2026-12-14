import { lazy, Suspense, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft, BadgeCheck, Camera, ClipboardPlus, Copy, Download, Image as ImageIcon,
  MapPin, Share2, ShieldCheck, Star, Trophy, UserPlus,
} from "lucide-react";
import { CareerMiniStats } from "@/components/CareerMiniStats";
import { CareerChart } from "@/components/CareerChart";
import { ShareCardModal } from "@/components/ShareCardModal";
import { PlayerCard, StatTile } from "@/components/Broadcast";
import { badgesFor, hasHatTrick } from "@/domain/badges";
import { FORMATS } from "@/domain/matchRules";

const AIAvatarStudio = lazy(() => import("@/components/AIAvatarStudio"));
import { calculateCareerStats } from "@/domain/stats";
import { playerCardCard } from "@/lib/shareCards";
import { store, useRunovaData, userStore } from "@/data/store";
import { postStore, usePosts } from "@/data/posts";
import { navigate } from "@/router";
import type { Player } from "@/types";

const TABS = [
  "Overview", "Career stats", "Matches", "Teams & tournaments", "Highlights", "Awards",
  "Insights", "Rankings", "Social", "Settings & privacy", "Contributions", "Pro",
];

export function PlayerProfilePage({ playerId, initialSection }: Props) {
  const data = useRunovaData();
  const { posts: storedPosts, follows } = usePosts();
  const player = data.players.find((p) => p.id === playerId);
  const viewer = userStore.get();
  const [tab, setTab] = useState(initialSection === "settings" ? 9 : 0);
  const [shareOpen, setShareOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [formatFilter, setFormatFilter] = useState("");
  const [formWindow, setFormWindow] = useState<5 | 10 | 0>(5);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const own = useMemo(() => (player ? data.performances.filter((p) => p.playerId === player.id) : []), [data.performances, player]);
  const filtered = useMemo(() => own.filter((p) => !formatFilter || p.format === formatFilter), [own, formatFilter]);

  const stats = useMemo(() => (player ? calculateCareerStats(player, filtered) : null), [player, filtered]);
  const allTime = useMemo(() => (player ? calculateCareerStats(player, own) : null), [player, own]);

  if (!player || !stats || !allTime) {
    return <div className="card card-pad empty"><h3>Player not found</h3><button className="btn btn-ghost" onClick={() => navigate("/players")}>Back to players</button></div>;
  }

  const hatTrick = hasHatTrick(player.name, data.matches);
  const badges = badgesFor(allTime, hatTrick).filter((b) => b.unlocked);
  const link = `${window.location.origin}${window.location.pathname}#/p/player/${player.id}`;
  const followers = follows.filter((f) => f.targetType === "user" && f.targetId === player.id).length;
  const following = follows.filter((f) => f.followerId === player.id).length;
  const isFollowing = follows.some((f) => f.followerId === viewer?.id && f.targetType === "user" && f.targetId === player.id);
  const teams = data.teams.filter((t) => t.playerIds.includes(player.id));
  const tournaments = data.tournaments.filter((t) => t.teamIds.some((id) => teams.some((tm) => tm.id === id)));
  const upcoming = data.matches.filter((m) => m.status === "live" && (m.config.teamA.players.some((p) => p.playerId === player.id) || m.config.teamB.players.some((p) => p.playerId === player.id)));
  const myPosts = storedPosts.filter((p) => p.authorId === player.id);
  const highlights = myPosts.filter((p) => p.type === "highlight");
  const completion = [
    !!player.name, !!player.phone, !!player.city, !!player.bio, !!player.battingStyle,
    !!player.bowlingStyle, !!player.jerseyNumber, !!player.preferredPosition, !!player.coverDataUrl,
  ].filter(Boolean).length * 10;

  const exportCsv = () => {
    const header = "match,date,format,team,opponent,result,runs,balls,4s,6s,notOut,bowlingBalls,runsConceded,wickets";
    const rows = [...own].map((p) => [p.matchTitle, p.date, p.format, p.team, p.opponent, p.result,
      p.batting?.runs ?? 0, p.batting?.balls ?? 0, p.batting?.fours ?? 0, p.batting?.sixes ?? 0,
      p.batting?.notOut ? "yes" : "no", p.bowling?.balls ?? 0, p.bowling?.runsConceded ?? 0, p.bowling?.wickets ?? 0]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }));
    a.download = `${player.name.replace(/\s+/g, "-").toLowerCase()}-career.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const ranked = useMemo(() => data.players.map((p) => ({ p, s: calculateCareerStats(p, data.performances) }))
    .sort((a, b) => b.s.batting.runs - a.s.batting.runs), [data.players, data.performances]);
  const rank = ranked.findIndex((r) => r.p.id === player.id) + 1;

  const update = (patch: Partial<Player>) => store.updatePlayer(player.id, patch);

  return (
    <>
      <button className="back-link" onClick={() => navigate("/players")}><ArrowLeft size={14} /> All players</button>

      <section className="profile-hero" style={{ backgroundImage: player.coverDataUrl ? `linear-gradient(rgba(11,18,32,.72),rgba(11,18,32,.88)),url(${player.coverDataUrl})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }}>
        <PlayerCard name={player.name} initials={player.name.slice(0, 1).toUpperCase()} photo={player.photoDataUrl} tier={player.pro ? "gold" : allTime.matches >= 25 ? "silver" : "bronze"} subtitle={player.role} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="eyebrow">Cricket passport · <span className="num">{player.signUpNo}</span></div>
          <h2>{player.name} {player.verified && <BadgeCheck size={22} color="var(--accent)" />} {player.pro && <span className="badge badge-lime">PRO</span>}</h2>
          <div className="profile-meta">
            <span className="meta-chip"><MapPin size={11} /> {[player.city, player.state, player.country].filter(Boolean).join(", ") || "Location private"}</span>
            {!player.under18 && player.dob && <span className="meta-chip">DOB {player.dob}</span>}
            <span className="meta-chip">{player.battingHand ?? player.battingStyle} · {player.bowlingType ?? player.bowlingStyle}</span>
            {player.preferredPosition && <span className="meta-chip">Pos {player.preferredPosition}</span>}
            {player.jerseyNumber && <span className="meta-chip num">#{player.jerseyNumber}</span>}
            {(userStore.get()?.roles ?? []).map((r) => <span className="meta-chip" key={r}>{r}</span>)}
          </div>
          <div className="hint" style={{ marginTop: 8 }}>{player.bio || "No bio added yet."}</div>
          <div className="hint" style={{ marginTop: 8 }}><b className="num">{followers}</b> followers · <b className="num">{following}</b> following</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>{teams.map((t) => <button key={t.id} className="badge badge-lime" onClick={() => navigate(`/teams/${t.id}`)}>{t.shortName} · {t.name}</button>)}</div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button className="btn btn-ghost btn-sm" onClick={() => { void navigator.clipboard?.writeText(player.signUpNo); setCopied(true); }}><Copy size={13} /> {copied ? "Copied" : "Copy ID"}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => void QRCode.toDataURL(link, { width: 160 }).then(setQr)}><Share2 size={13} /> QR</button>
          <button className="btn btn-ghost btn-sm" onClick={() => viewer && postStore.follow(viewer.id, "user", player.id)}><UserPlus size={13} /> {isFollowing ? "Following" : "Follow"}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShareOpen(true)}><ImageIcon size={13} /> Share card</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setStudioOpen(true)}><Star size={13} /> Create AI Avatar</button>
        </div>
        {qr && <img src={qr} alt="Profile QR code" style={{ width: 130, borderRadius: 8 }} />}
      </section>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="hint">Profile completion <b className="num">{completion}%</b></div>
        <div className="prob-bar" style={{ maxWidth: "none", marginTop: 6 }}><div style={{ width: `${completion}%` }} /></div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="tabbar">{TABS.map((t, i) => <button key={t} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
        <div className="stack" style={{ marginTop: 16 }}>
          {tab === 0 && <>
            <CareerMiniStats stats={allTime} />
            <div className="stat-tiles">
              <StatTile label="Matches" value={allTime.matches} /><StatTile label="Runs" value={allTime.batting.runs} />
              <StatTile label="Wickets" value={allTime.bowling.wickets} /><StatTile label="Best score" value={allTime.batting.highestScore} />
            </div>
            <div className="grid-2">
              <div><div className="card-title">Badges earned</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{badges.map((b) => <span key={b.id} className="badge badge-lime" title={b.description}>★ {b.label}</span>)}</div></div>
              <div><div className="card-title">Looking for team</div><label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={!!player.lookingForTeam} onChange={(e) => update({ lookingForTeam: e.target.checked })} /> Available for a team</label></div>
            </div>
          </>}

          {tab === 1 && <>
            <div className="card-head"><h3 className="card-title">Career stats — format</h3></div>
            <div className="field"><label>Format</label><select className="select" value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}><option value="">All formats</option>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select></div>
            <div className="chip-row" style={{ marginBottom: 12 }}>{FORMATS.map((f) => <button key={f} className={`chip ${formatFilter === f ? "active" : ""}`} onClick={() => setFormatFilter(formatFilter === f ? "" : f)}>{f}</button>)}</div>
            <p className="hint">Showing every supported format. Season/team/opponent filters were removed — no extra data is required.</p>
            <div className="grid-2">
              <div><div className="card-title">Batting</div><table><tbody>
                {Object.entries({
                  Matches: stats.matches, Innings: stats.batting.innings, Runs: stats.batting.runs, Balls: stats.batting.ballsFaced,
                  "Highest": stats.batting.highestScore, "Average": stats.batting.average ?? "—", "Strike rate": stats.batting.strikeRate ?? "—",
                  "30s": stats.batting.thirties, "50s": stats.batting.fifties, "100s": stats.batting.hundreds,
                  "4s": stats.batting.fours, "6s": stats.batting.sixes, "Not outs": stats.batting.notOuts, "Ducks": stats.batting.ducks,
                }).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num" style={{ textAlign: "right" }}>{v}</td></tr>)}
              </tbody></table></div>
              <div><div className="card-title">Bowling</div><table><tbody>
                {Object.entries({
                  Matches: stats.matches, Innings: stats.bowling.innings, "Overs": (stats.bowling.ballsBowled / 6).toFixed(1),
                  Runs: stats.bowling.runsConceded, Wickets: stats.bowling.wickets, "Average": stats.bowling.average ?? "—",
                  "Economy": stats.bowling.economy ?? "—", "Strike rate": stats.bowling.strikeRate ?? "—",
                  "Best": stats.bowling.bestWickets, "3-wicket hauls": stats.bowling.threeWickets, "5-wicket hauls": stats.bowling.fiveWickets,
                }).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num" style={{ textAlign: "right" }}>{v}</td></tr>)}
              </tbody></table>
              <p className="hint">Maidens, wides and no-balls are not stored on bowling performances yet.</p></div>
            </div>
            <div className="grid-2">
              <div><div className="card-title">Fielding</div><p className="hint num">Catches {stats.fielding.catches} · Run-outs {stats.fielding.runOuts} · Stumpings {stats.fielding.stumpings} · Drops —</p></div>
              <div><div className="card-title">Captaincy & overall</div><p className="hint">Matches led, won/lost and Player of the Match counts are not recorded in match events yet — no numbers are invented.</p></div>
            </div>
          </>}

          {tab === 2 && <>
            <div className="card-head"><h3 className="card-title">Match history</h3><button className="btn btn-ghost btn-sm" onClick={exportCsv}><Download size={13} /> CSV</button></div>
            <p className="hint">Upcoming: {upcoming.length ? upcoming.map((m) => m.config.title).join(", ") : "none recorded"}</p>
            {filtered.length === 0 ? <div className="empty"><ClipboardPlus size={30} /><h3>No matches yet</h3><p>Start scoring your first match to build this history.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button></div> : <table>
              <thead><tr><th>Match</th><th>Date</th><th>Team</th><th>Batting</th><th>Bowling</th><th>Result</th><th /></tr></thead>
              <tbody>{[...filtered].sort((a, b) => b.date.localeCompare(a.date)).map((p) => <tr key={p.id}>
                <td><div className="row-title">{p.matchTitle}</div><div className="row-sub">vs {p.opponent}</div></td>
                <td className="num">{p.date}</td><td>{p.team}</td>
                <td className="num">{p.batting ? `${p.batting.runs} (${p.batting.balls})` : "—"}</td>
                <td className="num">{p.bowling ? `${p.bowling.wickets}/${p.bowling.runsConceded}` : "—"}</td>
                <td><span className="badge">{p.result}</span></td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => { const m = data.matches.find((x) => x.config.title === p.matchTitle); if (m) navigate(`/matches/${m.id}`); }}>Scorecard</button></td>
              </tr>)}</tbody></table>}
          </>}

          {tab === 3 && <div className="grid-2">
            <div><div className="card-title">Teams</div>{teams.length === 0 ? <p className="hint">No teams yet.</p> : teams.map((t) => {
              const m = t.members.find((x) => x.playerId === player.id);
              return <div className="list-row" key={t.id}><div className="avatar">{t.shortName.slice(0, 2)}</div><div className="row-main"><div className="row-title">{t.name}</div><div className="row-sub">{m?.roles.join(", ")} · joined {m?.joinedAt.slice(0, 10)} · {own.filter((p) => p.team === t.name).length} matches</div></div></div>;
            })}</div>
            <div><div className="card-title">Tournaments</div>{tournaments.length === 0 ? <p className="hint">No tournaments recorded for these teams.</p> : tournaments.map((t) => <div className="list-row" key={t.id}><Trophy size={15} /><div className="row-main"><div className="row-title">{t.name}</div><div className="row-sub">{t.format} · {t.season}</div></div></div>)}</div>
          </div>}

          {tab === 4 && <>
            <div className="card-title">Highlight clips</div>
            {highlights.length === 0 ? <p className="hint">No highlight clips tagged to this player yet. Save one from a match.</p> : highlights.map((p) => <div className="list-row" key={p.id}><Camera size={15} /><div className="row-main"><div className="row-title">{p.body}</div><div className="row-sub">{p.meta?.timestamp ?? ""}</div></div>{p.meta?.videoUrl && <video src={p.meta.videoUrl} controls preload="none" style={{ width: 140 }} />}</div>)}
            <div className="card-title" style={{ marginTop: 16 }}>Pinned best performances</div>
            {[...own].sort((a, b) => (b.batting?.runs ?? 0) - (a.batting?.runs ?? 0)).slice(0, 3).map((p) => <div className="list-row" key={p.id}><Star size={14} /><div className="row-main"><div className="row-title">{p.matchTitle}</div><div className="row-sub num">{p.batting?.runs} off {p.batting?.balls}</div></div></div>)}
            <p className="hint">Photo gallery is empty — add a cover image from Settings to start it.</p>
          </>}

          {tab === 5 && <>
            <div className="card-title">Awards & achievements</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{badges.map((b) => <span key={b.id} className="badge badge-lime" title={b.description}><Trophy size={11} /> {b.label}</span>)}</div>
            <p className="hint" style={{ marginTop: 10 }}>Player of the Match, Player of the Series, Orange Cap, Purple Cap and Best Fielder are not awarded by stored events yet. Badges above unlock from verified stats only.</p>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => navigate(`/report/${data.matches.find((m) => m.config.title === own[0]?.matchTitle)?.id ?? ""}`)}>Certificate / career PDF (print)</button>
          </>}

          {tab === 6 && <>
            <div className="card-head"><div className="card-title">Form graph</div><div className="chip-row">
              {([5, 10, 0] as const).map((n) => <button key={n} className={`chip ${formWindow === n ? "active" : ""}`} onClick={() => setFormWindow(n)}>{n === 0 ? "All" : `Last ${n}`}</button>)}
            </div></div>
            <CareerChart points={[...(formWindow ? own.slice(-formWindow) : own)].reverse().map((p) => ({ label: p.matchTitle, strikeRate: p.batting?.balls ? (p.batting.runs / p.batting.balls) * 100 : 0, bowlingAvg: p.bowling?.wickets ? p.bowling.runsConceded / p.bowling.wickets : null }))} />
            <div className="grid-2">
              <div><div className="card-title">Runs per match</div><svg viewBox="0 0 300 100" style={{ width: "100%" }}><polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={own.map((p, i) => `${10 + (i / Math.max(1, own.length - 1)) * 280},${90 - (p.batting?.runs ?? 0) / 2}`).join(" ")} /></svg></div>
              <div><div className="card-title">Wickets per match</div><svg viewBox="0 0 300 100" style={{ width: "100%" }}><polyline fill="none" stroke="#22D3EE" strokeWidth="2" points={own.map((p, i) => `${10 + (i / Math.max(1, own.length - 1)) * 280},${90 - (p.bowling?.wickets ?? 0) * 12}`).join(" ")} /></svg></div>
            </div>
            <p className="hint">Wagon wheel and shot zones are available in the Match Centre. Phase, opponent and ground splits need per-ball venue data that is not stored on performances yet.</p>
          </>}

          {tab === 7 && <div>
            <div className="card-title">Local batting rankings</div>
            <table><thead><tr><th>#</th><th>Player</th><th>Runs</th><th>Wickets</th></tr></thead><tbody>{ranked.slice(0, 10).map((r, i) => <tr key={r.p.id}><td className="num">{i + 1}</td><td>{r.p.name}{r.p.id === player.id ? " ★" : ""}</td><td className="num">{r.s.batting.runs}</td><td className="num">{r.s.bowling.wickets}</td></tr>)}</tbody></table>
            <p className="hint">Your rank: <b className="num">#{rank}</b>. City/state/country tiers and form-based rating points need verified region data and are not shown as official.</p>
          </div>}

          {tab === 8 && <div>
            <div className="card-title">Posts by {player.name}</div>
            {myPosts.length === 0 ? <p className="hint">No posts shared yet.</p> : myPosts.map((p) => <div className="list-row" key={p.id}><div className="row-main"><div className="row-title">{p.body}</div><div className="row-sub">{p.type} · {p.visibility}</div></div></div>)}
            <p className="hint" style={{ marginTop: 10 }}>Followers/following lists can be hidden in Settings & privacy. Mentions are generated in match cards and milestone posts.</p>
          </div>}

          {tab === 9 && <div className="grid-2">
            <div><div className="card-title">Profile & privacy</div>
              <div className="field"><label>City</label><input className="input" value={player.city ?? ""} onChange={(e) => update({ city: e.target.value })} /></div>
              <div className="field"><label>State</label><input className="input" value={player.state ?? ""} onChange={(e) => update({ state: e.target.value })} /></div>
              <div className="field"><label>Country</label><input className="input" value={player.country ?? ""} onChange={(e) => update({ country: e.target.value })} /></div>
              <div className="field"><label>Date of birth {player.under18 && "(hidden publicly)"}</label><input className="input" type="date" value={player.dob ?? ""} onChange={(e) => update({ dob: e.target.value })} /></div>
              <div className="field"><label>Bio</label><textarea className="textarea" value={player.bio ?? ""} onChange={(e) => update({ bio: e.target.value })} /></div>
              <div className="field"><label>Who can see profile</label><select className="select" value={player.privacy ?? "public"} onChange={(e) => update({ privacy: e.target.value as Player["privacy"] })}><option value="public">Public</option><option value="followers">Followers</option><option value="team">Team only</option></select></div>
              {(["showStats", "showMatches", "showPhotos", "showPhone"] as const).map((k) => <label key={k} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={!!player[k]} onChange={(e) => update({ [k]: e.target.checked })} /> {k.replace("show", "Show ")}</label>)}
              <div className="field"><label>Profile photo</label><input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = () => update({ photoDataUrl: String(r.result) }); r.readAsDataURL(f); } }} /></div>
              <div className="field"><label>Cover banner</label><input type="file" accept="image/*" onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)} /><button className="btn btn-ghost btn-sm" onClick={() => { if (!coverFile) return; const r = new FileReader(); r.onload = () => update({ coverDataUrl: String(r.result) }); r.readAsDataURL(coverFile); }}>Save cover</button></div>
            </div>
            <div><div className="card-title">Account & safety</div>
              <p className="hint">Under-18 accounts keep private-by-default visibility, no public contact info and guardian contact. Phone and Google linking are managed on the Account page.</p>
              <button className="btn btn-ghost btn-sm" onClick={exportCsv}>Export data (CSV)</button>
              <p className="hint" style={{ marginTop: 10 }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> Blocked users and report profile are available in Community moderation.</p>
              <div className="card card-pad" style={{ marginTop: 12 }}>
                <div className="card-title">Identity verification</div>
                <p className="hint">A verified badge needs a phone number from your signed-in account. A profile photo is optional but recommended. No fake badges.</p>
                {player.verified ? <span className="badge badge-lime" style={{ marginTop: 8 }}><BadgeCheck size={12} /> Verified {player.verifiedVia ? `· ${player.verifiedVia}` : ""}</span> : <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} disabled={!viewer?.phone || player.signUpNo !== viewer?.signUpNo} onClick={() => update({ verified: true, verifiedAt: new Date().toISOString(), verifiedVia: player.photoDataUrl ? "phone+photo" : "phone" })}>Verify with phone + photo</button>}
                {!viewer?.phone && <p className="hint" style={{ marginTop: 6 }}>Sign in with phone OTP on the Account page first.</p>}
                {viewer?.phone && !player.photoDataUrl && <p className="hint" style={{ marginTop: 6 }}>No photo yet — you can still verify with your phone number.</p>}
                {player.verifiedAt && <p className="hint num" style={{ marginTop: 6 }}>Verified {new Date(player.verifiedAt).toLocaleDateString()}</p>}
              </div>
            </div>
          </div>}

          {tab === 10 && <div className="grid-2">
            <div><div className="card-title">Scorer & umpire</div><p className="hint num">Matches scored: 0 · Matches umpired: 0</p><p className="hint">These counts need official assignments stored per match; none are invented here.</p>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={!!player.hireAsScorer} onChange={(e) => update({ hireAsScorer: e.target.checked })} /> Hire me as scorer</label>
              <div className="field"><label>Scorer city</label><input className="input" value={player.scorerCity ?? ""} onChange={(e) => update({ scorerCity: e.target.value })} /></div>
            </div>
            <div><div className="card-title">Roles</div><div className="profile-meta">{(viewer?.roles ?? []).map((r) => <span className="meta-chip" key={r}>{r}</span>)}</div></div>
          </div>}

          {tab === 11 && <div>
            <div className="card-title">RUNOVA Pro</div>
            <p className="hint">Free summary: {allTime.batting.runs} runs at {allTime.batting.average ?? "—"} average, {allTime.bowling.wickets} wickets. Advanced opposition splits, phase analysis and profile boosts are Pro features — not unlocked in this build.</p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><input type="checkbox" checked={!!player.pro} onChange={(e) => update({ pro: e.target.checked })} /> Show Pro badge (local demo toggle)</label>
          </div>}
        </div>
      </div>

      {shareOpen && <ShareCardModal title={`Share ${player.name}'s card`} shareText={`${player.name} (${player.signUpNo}) — ${allTime.batting.runs} runs, ${allTime.bowling.wickets} wickets on RUNOVA`} dataUrls={[{ label: "Player card", dataUrl: playerCardCard(player.name, player.signUpNo, allTime) }]} onClose={() => setShareOpen(false)} />}
      {studioOpen && <Suspense fallback={<div className="card card-pad">Loading studio…</div>}><AIAvatarStudio onClose={() => setStudioOpen(false)} /></Suspense>}
    </>
  );
}

interface Props { playerId: string; initialSection?: "edit" | "settings" }
