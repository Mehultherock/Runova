import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, CalendarDays, Check, Download, Mic2, ShieldAlert, Trash2, UserPlus, Wallet } from "lucide-react";
import { QuickAddPlayerModal } from "@/components/QuickAddPlayerModal";
import { PlayerLookup } from "@/components/PlayerLookup";
import { BadgeStudio } from "@/components/BadgeStudio";
import { store, useRunovaData, userStore } from "@/data/store";
import { generateLogo, icsForTeam, teamInsights, downloadFile } from "@/domain/team";
import { requestOtp, verifyOtp } from "@/domain/verification";
import { navigate } from "@/router";
import type { AvailabilitySlot, SquadGroup, Team, TeamMember, TeamRole } from "@/types";

interface Props { teamId: string }
const TABS = ["Overview", "Squad", "Roles & safety", "Team tools", "Insights", "Club & finance"];
const ALL_ROLES: TeamRole[] = ["Owner", "Captain", "Vice-captain", "Manager", "Scorer", "Coach", "Treasurer", "Player"];
const STATUSES = ["active", "injured", "unavailable", "on break"] as const;
const GROUPS: SquadGroup[] = ["Core", "Reserve", "A", "B"];

export function TeamWorkspacePage({ teamId }: Props) {
  const data = useRunovaData();
  const user = userStore.get();
  const team = data.teams.find((t) => t.id === teamId);
  const [tab, setTab] = useState(0);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [guestName, setGuestName] = useState("");
  const [transferTarget, setTransferTarget] = useState<Record<string, string>>({});
  const [otpFor, setOtpFor] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [xiIds, setXiIds] = useState<string[]>([]);
  const [xiName, setXiName] = useState("Default XI");
  const [announcement, setAnnouncement] = useState("");
  const [pollQ, setPollQ] = useState("");
  const [pollOptions, setPollOptions] = useState("");
  const [slotTitle, setSlotTitle] = useState("");
  const [slotDate, setSlotDate] = useState("");
  const [slotDeadline, setSlotDeadline] = useState("");
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState(50);
  const [financeTitle, setFinanceTitle] = useState("");
  const [financeAmount, setFinanceAmount] = useState(0);
  const [financeType, setFinanceType] = useState<"income" | "expense">("income");
  const [quickAdd, setQuickAdd] = useState(false);

  const link = team ? `${window.location.origin}${window.location.pathname}#/join/${team.inviteToken}` : "";
  useEffect(() => { if (team) void QRCode.toDataURL(link, { width: 180, margin: 1 }).then(setQr); }, [team?.id, link]);

  const memberRoles = useMemo(() => {
    if (!team || !user) return [] as TeamRole[];
    return team.members.find((m) => m.playerId === user.id || data.players.find((p) => p.id === m.playerId)?.phone === user.phone)?.roles ?? [];
  }, [team, user, data.players]);
  const can = (permission: "roster" | "score" | "invite" | "money" | "manage") => {
    if (!user) return true; // local single-device owner
    if (memberRoles.includes("Owner") || memberRoles.includes("Admin")) return true;
    if (permission === "roster") return memberRoles.some((r) => ["Captain", "Manager", "Coach"].includes(r));
    if (permission === "invite") return memberRoles.some((r) => ["Captain", "Manager"].includes(r));
    if (permission === "score") return memberRoles.includes("Scorer") || memberRoles.includes("Captain");
    if (permission === "money") return memberRoles.includes("Treasurer");
    return memberRoles.includes("Manager");
  };

  if (!team) return <div className="card card-pad empty"><h3>Team not found</h3><button className="btn btn-ghost" onClick={() => navigate("/teams")}>Back to teams</button></div>;

  const insights = teamInsights(team, data.players, data.performances, data.matches);
  const playerOf = (id: string) => data.players.find((p) => p.id === id);
  const pendingRequests = data.joinRequests.filter((r) => r.teamId === team.id && r.status === "pending");
  const teamInvitations = data.invitations.filter((i) => i.teamId === team.id && i.status === "pending");
  const members = team.members.map((m) => ({ member: m, player: playerOf(m.playerId) })).filter((x) => x.player);

  const addGuest = () => {
    if (!guestName.trim()) return;
    const player = store.addPlayer({ name: guestName.trim(), role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None", guest: true });
    store.addMember(team.id, player.id);
    setGuestName("");
  };
  const saveXI = () => {
    if (xiIds.length < 2) return setError("Select at least two players.");
    store.addDefaultXI(team.id, { id: crypto.randomUUID(), name: xiName || "Default XI", playerIds: xiIds, order: xiIds });
    setError("");
  };

  return (
    <>
      <button className="back-link" onClick={() => navigate("/teams")}><ArrowLeft size={14} /> All teams</button>
      <section className="profile-hero">
        <img src={team.logoDataUrl ?? generateLogo(team.name, team.jerseyPrimary, team.jerseySecondary)} alt="" style={{ width: 86, height: 86, borderRadius: 20 }} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="eyebrow" style={{ color: "#94a3b8" }}>Team passport · {team.shortName}</div>
          <h2>{team.name}</h2>
          <div className="profile-meta">
            <span className="meta-chip">{team.type ?? "Club"}</span><span className="meta-chip">{team.level ?? "Tennis-ball"}</span>
            <span className="meta-chip">{team.ageGroup ?? "Open"}</span><span className="meta-chip">{team.city}</span>
            <span className="meta-chip">{team.privacy ?? "private"}</span>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create match</button>
      </section>

      <div className="tabbar" style={{ marginTop: 18 }}>{TABS.map((t, i) => <button key={t} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        {tab === 0 && (
          <div className="stack">
            <BadgeStudio team={team} />
            <div className="grid-2">
            <div>
              <div className="card-title">Identity</div>
              <table><tbody>
                <tr><td>Short code</td><td className="num">{team.shortName}</td></tr>
                <tr><td>Home ground</td><td>{team.homeGround || "—"}</td></tr>
                <tr><td>Founded</td><td className="num">{team.foundedYear ?? "—"}</td></tr>
                <tr><td>Jersey</td><td><span className="swatch" style={{ background: team.jerseyPrimary ?? "#0B1220" }} /> <span className="swatch" style={{ background: team.jerseySecondary ?? "#C7F000" }} /></td></tr>
                <tr><td>Consent required</td><td>{team.consentRequired ? "Yes" : "No"}</td></tr>
              </tbody></table>
              <p className="hint" style={{ marginTop: 10 }}>{team.bio || "No bio added."}</p>
            </div>
            <div>
              <div className="card-title">Public link & QR</div>
              <div className="invite-box"><code>{link}</code><button className="btn btn-ghost btn-sm" onClick={() => { void navigator.clipboard?.writeText(link); }}>Copy</button><a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`Join ${team.name} on RUNOVA: ${link}`)}`} target="_blank" rel="noreferrer">WhatsApp</a></div>
              {qr && <img src={qr} alt="Team QR code" style={{ width: 150, borderRadius: 10, marginTop: 10 }} />}
              <p className="hint" style={{ marginTop: 10 }}>runova.app/t/{team.name.toLowerCase().replace(/\s+/g, "-")} — shareable public team page concept (this build uses the hash link above).</p>
            </div>
            </div>
          </div>
        )}

        {tab === 1 && (
          <fieldset className="stack" disabled={!can("roster")} style={{ border: 0, margin: 0, padding: 0 }}>
            <div className="card-head"><h3 className="card-title">Roster</h3><div style={{ display: "flex", gap: 8 }}><span className="badge">{members.length} players</span><button className="btn btn-primary btn-sm" onClick={() => setQuickAdd(true)}><UserPlus size={13} /> Quick add player</button></div></div>
            {!can("roster") && <p className="error-text">Your team role does not allow roster edits.</p>}
            <table>
              <thead><tr><th>Player</th><th>No.</th><th>Pos</th><th>Status</th><th>Group</th><th>Roles</th><th>Attendance</th><th /></tr></thead>
              <tbody>{members.map(({ member, player }) => (
                <tr key={member.playerId}>
                  <td><div className="row-title">{player?.name} {player?.unclaimed && <span className="badge">Unclaimed</span>} {player?.guest && <span className="badge">Guest</span>} {player?.under18 && <span className="badge">U-18</span>}</div><div className="row-sub num">{player?.signUpNo}{player?.phone ? ` · ${player.phone}` : ""}</div>
                    {member.emergencyContact && <div className="row-sub">Emergency: {member.emergencyContact} (admins only)</div>}
                    {member.guardianContact && <div className="row-sub">Guardian: {member.guardianContact}</div>}
                    <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                      {member.consented ? <span className="badge badge-lime">Consented</span> : <button className="btn btn-ghost btn-sm" onClick={() => store.updateMember(team.id, member.playerId, { consented: true })}>Mark consent</button>}
                      {member.verified ? <span className="badge badge-lime">Verified</span> : <button className="btn btn-ghost btn-sm" onClick={() => { setOtpFor(member.playerId); setIssuedCode(null); }}>Verify phone</button>}
                      {player?.unclaimed && <button className="btn btn-ghost btn-sm" onClick={() => store.updatePlayer(member.playerId, { unclaimed: false, claimedBy: user?.id })}>Claim profile</button>}
                    </div>
                  </td>
                  <td><input className="input" style={{ width: 58 }} type="number" value={member.jerseyNumber ?? ""} onChange={(e) => store.updateMember(team.id, member.playerId, { jerseyNumber: Number(e.target.value) })} /></td>
                  <td><input className="input" style={{ width: 92 }} value={member.preferredPosition ?? ""} placeholder="Opener" onChange={(e) => store.updateMember(team.id, member.playerId, { preferredPosition: e.target.value })} /></td>
                  <td><select className="select" style={{ width: 110 }} value={member.status} onChange={(e) => store.updateMember(team.id, member.playerId, { status: e.target.value as TeamMember["status"] })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td><select className="select" style={{ width: 90 }} value={member.group ?? "Core"} onChange={(e) => store.updateMember(team.id, member.playerId, { group: e.target.value as SquadGroup })}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></td>
                  <td><select className="select" style={{ width: 130 }} value={member.roles[0] ?? "Player"} onChange={(e) => store.updateMember(team.id, member.playerId, { roles: [e.target.value as TeamRole] })}>{ALL_ROLES.map((r) => <option key={r}>{r}</option>)}</select></td>
                  <td className="num">{member.total ? `${Math.round((member.present / member.total) * 100)}%` : "—"}</td>
                  <td>
                    <select className="select" style={{ width: 110 }} value={transferTarget[member.playerId] ?? ""} onChange={(e) => setTransferTarget((s) => ({ ...s, [member.playerId]: e.target.value }))}><option value="">Transfer…</option>{data.teams.filter((t) => t.id !== team.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                    {transferTarget[member.playerId] && <button className="btn btn-primary btn-sm" onClick={() => store.transferPlayer(team.id, transferTarget[member.playerId], member.playerId)}>Move</button>}
                    <button className="btn btn-ghost btn-sm" onClick={() => store.removeMember(team.id, member.playerId)}>Release</button>
                  </td>
                </tr>
              ))}</tbody>
            </table>

            <PlayerLookup label="Add existing player by number" onAdd={(_name, id) => { if (id) store.addMember(team.id, id); }} />

            {otpFor && <div className="inline-panel">
              <div className="card-title">Phone verification (local demonstration)</div>
              <p className="hint">Real SMS OTP requires an external provider. The code below is shown on-device only.</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setIssuedCode(requestOtp(playerOf(otpFor)?.phone ?? ""))}>Generate code</button>
                {issuedCode && <span className="badge badge-lime num">Code: {issuedCode}</span>}
                <input className="input" style={{ width: 110 }} value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="6-digit code" />
                <button className="btn btn-primary btn-sm" onClick={() => {
                  if (issuedCode && verifyOtp(playerOf(otpFor)?.phone ?? "", otpCode)) {
                    store.updateMember(team.id, otpFor, { verified: true }); setOtpFor(null); setOtpCode("");
                  } else setError("Invalid or expired code.");
                }}>Verify</button>
              </div>
            </div>}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input className="input" style={{ width: 200 }} value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Player name (no mobile needed)" />
              <button className="btn btn-ghost" onClick={addGuest}>Add player without number</button>
            </div>

            <div className="grid-2">
              <div><div className="card-title">Join requests</div>{pendingRequests.length === 0 ? <p className="hint">No pending requests.</p> : pendingRequests.map((r) => <div className="list-row" key={r.id}><div className="row-main"><div className="row-title">{r.name}</div><div className="row-sub">{r.phone} · {r.note || "No note"}</div></div><button className="btn btn-primary btn-sm" onClick={() => store.respondToJoinRequest(r.id, "accepted")}><Check size={13} /> Accept</button><button className="btn btn-ghost btn-sm" onClick={() => store.respondToJoinRequest(r.id, "declined")}>Decline</button></div>)}</div>
              <div><div className="card-title">Pending invites</div>{teamInvitations.length === 0 ? <p className="hint">No pending invites.</p> : teamInvitations.map((i) => <div className="list-row" key={i.id}><div className="row-main"><div className="row-title num">{i.phoneOrCode}</div></div><button className="btn btn-ghost btn-sm" onClick={() => store.removeInvitation(i.id)}><Trash2 size={13} /></button></div>)}</div>
            </div>
            {error && <p className="error-text">{error}</p>}
          </fieldset>
        )}

        {tab === 2 && (
          <fieldset className="grid-2" disabled={!can("manage")} style={{ border: 0, margin: 0, padding: 0 }}>
            <div>
              <div className="card-title">Roles & permissions</div>
              <p className="hint">Owner and co-admins manage the team. Scoring / roster / invite / money permissions are checked in this workspace.</p>
              {members.filter((m) => m.member.roles.some((r) => r !== "Player")).map(({ member, player }) => <div className="list-row" key={member.playerId}><div className="row-main"><div className="row-title">{player?.name}</div><div className="row-sub">{member.roles.join(", ")}</div></div><select className="select" style={{ width: 140 }} value={member.roles[0]} onChange={(e) => store.updateMember(team.id, member.playerId, { roles: [e.target.value as TeamRole] })}>{ALL_ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>)}
              <div className="field" style={{ marginTop: 12 }}><label>Transfer ownership</label><select className="select" disabled={!memberRoles.includes("Owner")} value="" onChange={(e) => { if (e.target.value) { store.updateTeam(team.id, { ownerId: e.target.value }); store.updateMember(team.id, e.target.value, { roles: ["Owner"] }); } }}><option value="">Choose a new owner…</option>{members.map(({ player }) => <option key={player!.id} value={player!.id}>{player!.name}</option>)}</select></div>
            </div>
            <div>
              <div className="card-title">Privacy & safety</div>
              <div className="field"><label>Visibility</label><select className="select" value={team.privacy ?? "private"} onChange={(e) => store.updateTeam(team.id, { privacy: e.target.value as Team["privacy"] })}><option value="public">Public</option><option value="private">Private — invite only</option><option value="hidden">Hidden</option></select></div>
              <label style={{ display: "flex", gap: 8, fontSize: 13, alignItems: "center" }}><input type="checkbox" checked={!!team.consentRequired} onChange={(e) => store.updateTeam(team.id, { consentRequired: e.target.checked })} /> Require consent before public roster listing</label>
              <p className="hint" style={{ marginTop: 10 }}><ShieldAlert size={12} style={{ verticalAlign: -2 }} /> Under-18 players have guardian contact fields and private-by-default profiles. Exact locations and emergency contacts are never public.</p>
              <div className="card-title" style={{ marginTop: 16 }}>Blocked contacts</div>
              {data.blocked.length === 0 ? <p className="hint">No blocked contacts.</p> : data.blocked.map((b) => <div className="list-row" key={b.id}><div className="row-main"><div className="row-title num">{b.phoneOrCode}</div></div><button className="btn btn-ghost btn-sm" onClick={() => store.unblockContact(b.id)}>Unblock</button></div>)}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}><input className="input" style={{ width: 180 }} placeholder="Number or RNV code" id="block-input" /><button className="btn btn-ghost btn-sm" onClick={() => { const el = document.getElementById("block-input") as HTMLInputElement; if (el.value) { store.blockContact(el.value.trim()); el.value = ""; } }}>Block spam invite</button></div>
            </div>
          </fieldset>
        )}

        {tab === 3 && (
          <div className="stack">
            <div className="grid-2">
              <div>
                <div className="card-title">Announcements</div>
                <div style={{ display: "flex", gap: 8 }}><input className="input" value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="Write an announcement" /><button className="btn btn-primary btn-sm" onClick={() => { if (announcement.trim()) { store.addAnnouncement(team.id, announcement.trim(), user?.id); setAnnouncement(""); } }}>Post</button></div>
                {team.announcements.map((a) => <div className="list-row" key={a.id}><div className="row-main"><div className="row-title">{a.text}</div><div className="row-sub">Read by {a.reads.length} of {team.members.length}</div></div><button className="btn btn-ghost btn-sm" onClick={() => user && store.readAnnouncement(team.id, a.id, user.id)}>Mark read</button></div>)}
              </div>
              <div>
                <div className="card-title">Poll</div>
                <div className="field"><label>Question</label><input className="input" value={pollQ} onChange={(e) => setPollQ(e.target.value)} /></div>
                <div className="field"><label>Options (comma separated)</label><input className="input" value={pollOptions} onChange={(e) => setPollOptions(e.target.value)} /></div>
                <div className="field"><label>Closes</label><input className="input" type="date" value={slotDeadline} onChange={(e) => setSlotDeadline(e.target.value)} /></div>
                <button className="btn btn-primary btn-sm" onClick={() => { if (pollQ.trim()) { store.addPoll(team.id, pollQ, pollOptions.split(","), slotDeadline || new Date().toISOString().slice(0, 10)); setPollQ(""); setPollOptions(""); } }}>Create poll</button>
                {team.polls.map((p) => <div className="list-row" key={p.id}><div className="row-main"><div className="row-title">{p.question}</div><div className="row-sub">{p.options.map((o) => `${o.label}: ${o.votes.length}`).join(" · ")}</div></div><select className="select" style={{ width: 100 }} value="" onChange={(e) => user && store.votePoll(team.id, p.id, e.target.value, user.id)}><option value="">Vote…</option>{p.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></div>)}
              </div>
            </div>

            <div className="grid-2">
              <div>
                <div className="card-title">Availability by match</div>
                <div className="form-grid">
                  <div className="field"><label>Match / event</label><input className="input" value={slotTitle} onChange={(e) => setSlotTitle(e.target.value)} /></div>
                  <div className="field"><label>Date</label><input className="input" type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} /></div>
                  <div className="field"><label>RSVP deadline</label><input className="input" type="date" value={slotDeadline} onChange={(e) => setSlotDeadline(e.target.value)} /></div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => { if (slotTitle.trim()) { store.addAvailability(team.id, slotTitle, slotDate, slotDeadline); setSlotTitle(""); } }}>Add event</button>
                {team.availability.map((slot: AvailabilitySlot) => <div key={slot.id} className="list-row"><div className="row-main"><div className="row-title">{slot.title} · {slot.date}</div><div className="row-sub">Deadline {slot.deadline} · {Object.values(slot.responses).filter((r) => r === "Yes").length} yes</div></div><select className="select" style={{ width: 100 }} value="" onChange={(e) => user && store.respondAvailability(team.id, slot.id, user.id, e.target.value as "Yes" | "No" | "Maybe")}><option value="">RSVP…</option><option>Yes</option><option>No</option><option>Maybe</option></select></div>)}
              </div>
              <div>
                <div className="card-title">Documents</div>
                <div className="field"><label>Title</label><input className="input" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Consent form / team rules" /></div>
                <div className="field"><label>Content or link</label><textarea className="textarea" value={docContent} onChange={(e) => setDocContent(e.target.value)} /></div>
                <button className="btn btn-ghost btn-sm" onClick={() => { if (docTitle.trim()) { store.addDocument(team.id, docTitle, docContent); setDocTitle(""); setDocContent(""); } }}>Add document</button>
                {team.documents.map((d) => <div className="list-row" key={d.id}><div className="row-main"><div className="row-title">{d.title}</div><div className="row-sub">{d.content}</div></div></div>)}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => downloadFile(`${team.shortName}-calendar.ics`, icsForTeam(team, data.matches), "text/calendar")}><CalendarDays size={14} /> Export calendar</button></div>
              </div>
            </div>

            <div>
              <div className="card-title">Selection board — drag players into the XI</div>
              <div className="selection-board">
                <div className="selection-col"><div className="stat-label">Available</div>{members.filter(({ member }) => !xiIds.includes(member.playerId)).map(({ member, player }) => <div key={member.playerId} className="selection-item" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", member.playerId)}>{player?.name}</div>)}</div>
                <div className="selection-col"><div className="stat-label">Playing XI ({xiIds.length})</div>{xiIds.map((id) => <div key={id} className="selection-item xi" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const from = e.dataTransfer.getData("text/plain"); if (from !== id) setXiIds((list) => list.map((x) => (x === id ? from : x))); }}>{playerOf(id)?.name}</div>)}<div className="drop-zone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id && !xiIds.includes(id)) setXiIds((l) => [...l, id]); }}>Drop here to add</div></div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><input className="input" style={{ width: 180 }} value={xiName} onChange={(e) => setXiName(e.target.value)} /><button className="btn btn-primary btn-sm" onClick={saveXI}>Save as XI template</button></div>
              {team.defaultXIs.map((xi) => <div className="list-row" key={xi.id}><div className="row-main"><div className="row-title">{xi.name}</div><div className="row-sub">{xi.playerIds.length} players</div></div><button className="btn btn-ghost btn-sm" onClick={() => setXiIds(xi.playerIds)}>Load</button><button className="btn btn-ghost btn-sm" onClick={() => store.deleteDefaultXI(team.id, xi.id)}><Trash2 size={13} /></button></div>)}
            </div>
          </div>
        )}

        {tab === 4 && (
          <div className="stack">
            <div className="stat-tiles">
              <div className="stat-tile"><div className="stat-label">Matches</div><div className="stat-value num">{insights.matches}</div></div>
              <div className="stat-tile"><div className="stat-label">Win %</div><div className="stat-value num">{insights.winPercent}</div></div>
              <div className="stat-tile"><div className="stat-label">W / L / T</div><div className="stat-value num">{insights.won}/{insights.lost}/{insights.tied}</div></div>
              <div className="stat-tile"><div className="stat-label">Current streak</div><div className="row-title">{insights.streak}</div></div>
            </div>
            <div className="grid-2">
              <div className="card-pad" style={{ boxShadow: "none", border: "1px solid var(--border)", borderRadius: 12 }}><div className="card-title">Top run-scorer</div><p className="row-title">{insights.topScorer?.name ?? "—"}</p><p className="hint num">{insights.topScorer?.runs ?? 0} runs</p></div>
              <div className="card-pad" style={{ boxShadow: "none", border: "1px solid var(--border)", borderRadius: 12 }}><div className="card-title">Top wicket-taker</div><p className="row-title">{insights.topWicketTaker?.name ?? "—"}</p><p className="hint num">{insights.topWicketTaker?.wickets ?? 0} wickets</p></div>
            </div>
            <div className="card-pad" style={{ boxShadow: "none", border: "1px solid var(--border)", borderRadius: 12 }}>
              <div className="card-title">Squad depth report</div>
              <p className="hint">{insights.bowlerShortage ? "⚠ Short of bowlers — add more bowlers or all-rounders." : "✓ Bowling depth looks healthy."}</p>
              <p className="hint">{insights.keeperShortage ? "⚠ No wicketkeeper in the squad." : "✓ Wicketkeeper available."}</p>
              <p className="hint">{insights.openerShortage ? "⚠ Fewer than two designated openers." : "✓ Opening options available."}</p>
              <p className="hint">Average attendance / reliability: <b className="num">{insights.reliability}%</b></p>
            </div>
            <div className="card-pad" style={{ boxShadow: "none", border: "1px solid var(--border)", borderRadius: 12 }}>
              <div className="card-title">Head-to-head vs opponents</div>
              {data.teams.filter((t) => t.id !== team.id).length === 0 ? <p className="hint">Create another team to compare.</p> : data.teams.filter((t) => t.id !== team.id).map((opp) => {
                const meetings = data.performances.filter((p) => p.team === team.name || p.team === opp.name);
                const h2h = meetings.length ? `${new Set(meetings.map((p) => p.matchTitle)).size} recorded meetings` : "No recorded meetings";
                return <div className="list-row" key={opp.id}><div className="row-main"><div className="row-title">{opp.name}</div><div className="row-sub">{h2h}</div></div><button className="btn btn-ghost btn-sm" onClick={() => navigate("/tournaments")}>Compare</button></div>;
              })}
            </div>
            <div style={{ display: "flex", gap: 8 }}><button className="btn btn-ghost" onClick={() => downloadFile(`${team.shortName}-data.json`, store.exportData(), "application/json")}><Download size={14} /> Export team data</button></div>
          </div>
        )}

        {tab === 5 && (
          <div className="grid-2">
            <div>
              <div className="card-title">Club objectives & practice goals</div>
              <div className="field"><label>Goal</label><input className="input" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="e.g. 50 catches this season" /></div>
              <div className="field"><label>Target</label><input className="input" type="number" value={goalTarget} onChange={(e) => setGoalTarget(Number(e.target.value))} /></div>
              <button className="btn btn-primary btn-sm" onClick={() => { if (goalTitle.trim()) { store.addGoal(goalTitle, goalTarget); setGoalTitle(""); } }}>Add goal</button>
              {data.goals.map((g) => <div className="list-row" key={g.id}><div className="row-main"><div className="row-title">{g.title}</div><div className="row-sub num">{g.current} / {g.target}</div></div><input className="input" style={{ width: 74 }} type="number" value={g.current} onChange={(e) => store.updateGoal(g.id, Number(e.target.value))} /></div>)}
              <div className="card-title" style={{ marginTop: 18 }}><Mic2 size={14} /> Selection notes</div>
              <p className="hint">Selector notes and drills can be recorded as team documents in the Team tools tab.</p>
            </div>
            <div>
              <div className="card-title"><Wallet size={14} /> Club finance — manual mark-as-paid</div>
              <p className="hint">UPI / Razorpay payments are not connected in this build.</p>
              <div className="form-grid">
                <div className="field"><label>Title</label><input className="input" value={financeTitle} onChange={(e) => setFinanceTitle(e.target.value)} placeholder="Match fee / membership" /></div>
                <div className="field"><label>Amount</label><input className="input" type="number" value={financeAmount} onChange={(e) => setFinanceAmount(Number(e.target.value))} /></div>
                <div className="field"><label>Type</label><select className="select" value={financeType} onChange={(e) => setFinanceType(e.target.value as "income" | "expense")}><option value="income">Income</option><option value="expense">Expense</option></select></div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => { if (financeTitle.trim() && financeAmount > 0) { store.addFinance({ title: financeTitle, amount: financeAmount, type: financeType, paidBy: user?.name ?? "You", paid: false }); setFinanceTitle(""); setFinanceAmount(0); } }}>Add entry</button>
              {data.finance.map((f) => <div className="list-row" key={f.id}><div className="row-main"><div className="row-title">{f.title} · <span className="num">₹{f.amount}</span></div><div className="row-sub">{f.type} · {f.paidBy} · {f.paid ? "Paid" : "Unpaid"}</div></div><button className="btn btn-ghost btn-sm" onClick={() => store.toggleFinancePaid(f.id)}>{f.paid ? "Unmark" : "Mark paid"}</button></div>)}
            </div>
          </div>
        )}
      </div>
      {quickAdd && <QuickAddPlayerModal team={team} onClose={() => setQuickAdd(false)} />}
    </>
  );
}
