import { useMemo, useState } from "react";
import QRCode from "qrcode";
import { CalendarDays, Check, Copy, Plus, Share2, Trophy } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { navigate } from "@/router";
import type { Tournament } from "@/types";

interface TeamRecord { name: string; p: number; w: number; l: number; t: number; pts: number; nrr: number; ballsFor: number; ballsAgainst: number; runsFor: number; runsAgainst: number }
const FORMATS = ["Round robin", "Double round-robin", "Knockout", "Groups + Super 8", "Groups + QF + SF + Final", "Double elimination", "League + playoffs", "Swiss system", "Custom"];
const STEPS = ["Details", "Format", "Rules", "Visibility", "Review"];

export function TournamentsPage() {
  const data = useRunovaData();
  const [wizard, setWizard] = useState(false);
  const [step, setStep] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [error, setError] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [h1, setH1] = useState(""); const [h2, setH2] = useState("");
  const [nrrTeam, setNrrTeam] = useState("");
  const [nrrTarget, setNrrTarget] = useState("");
  const [nrrOvers, setNrrOvers] = useState(20);
  const [form, setForm] = useState<Partial<Tournament>>({
    name: "", shortName: "", season: new Date().getFullYear().toString(), city: "", venue: "",
    format: "Round robin", overs: 20, ballType: "Tennis-ball", ageGroup: "Open", category: "Mixed",
    visibility: "private", description: "", rulesText: "",
    pointsConfig: { win: 2, tie: 1, noResult: 1, bonus: 0 },
    rulePreset: { powerplay: 6, bowlerQuota: 4, wideRuns: 1, noBallRuns: 1, freeHit: true, dls: false },
  });
  const tournament = data.tournaments.find((t) => t.id === selectedId);
  const set = (patch: Partial<Tournament>) => setForm((f) => ({ ...f, ...patch }));

  const completed = useMemo(() => data.matches.filter((m) => m.config.tournamentId === selectedId && m.status === "completed"), [data.matches, selectedId]);

  const table = useMemo(() => {
    if (!tournament) return [] as TeamRecord[];
    const records = new Map<string, TeamRecord>();
    tournament.teamIds.forEach((id) => {
      const t = data.teams.find((x) => x.id === id);
      if (t) records.set(t.name, { name: t.name, p: 0, w: 0, l: 0, t: 0, pts: 0, nrr: 0, ballsFor: 0, ballsAgainst: 0, runsFor: 0, runsAgainst: 0 });
    });
    completed.forEach((m) => {
      const s = replayMatchEvents(m.config, m.events);
      const first = s.firstBatting === "A" ? m.config.teamA.name : m.config.teamB.name;
      const second = s.firstBatting === "A" ? m.config.teamB.name : m.config.teamA.name;
      const a = records.get(first), b = records.get(second);
      if (!a || !b) return;
      a.p += 1; b.p += 1;
      a.runsFor += s.innings[0].runs; a.ballsFor += s.innings[0].legalBalls;
      a.runsAgainst += s.innings[1].runs; a.ballsAgainst += s.innings[1].legalBalls;
      b.runsFor += s.innings[1].runs; b.ballsFor += s.innings[1].legalBalls;
      b.runsAgainst += s.innings[0].runs; b.ballsAgainst += s.innings[0].legalBalls;
      const aRR = s.innings[0].runs / Math.max(1, s.innings[0].legalBalls / 6);
      const bRR = s.innings[1].runs / Math.max(1, s.innings[1].legalBalls / 6);
      a.nrr += aRR - bRR; b.nrr += bRR - aRR;
      const win = tournament.pointsConfig?.win ?? 2, tie = tournament.pointsConfig?.tie ?? 1;
      if (s.innings[0].runs === s.innings[1].runs) { a.t += 1; b.t += 1; a.pts += tie; b.pts += tie; }
      else if (s.innings[0].runs > s.innings[1].runs) { a.w += 1; b.l += 1; a.pts += win; }
      else { b.w += 1; a.l += 1; b.pts += win; }
    });
    return [...records.values()].map((r) => ({ ...r, nrr: Number(r.nrr.toFixed(2)) })).sort((a, b) => b.pts - a.pts || b.nrr - a.nrr);
  }, [tournament, completed, data.teams]);

  const leaders = useMemo(() => {
    const names = new Set(tournament?.teamIds.map((id) => data.players.find((p) => p.id === id)?.name ?? ""));
    const relevant = data.performances.filter((p) => [...names].some((n) => n && p.team === n));
    const sum = (fn: (p: typeof relevant[number]) => number) => relevant.reduce((s, p) => s + fn(p), 0);
    return {
      runs: sum((p) => p.batting?.runs ?? 0), sixes: sum((p) => p.batting?.sixes ?? 0),
      fours: sum((p) => p.batting?.fours ?? 0), wickets: sum((p) => p.bowling?.wickets ?? 0),
      catches: sum((p) => p.fielding?.catches ?? 0),
    };
  }, [data.performances, tournament, data.players]);

  const create = () => {
    if (!form.name?.trim()) return setError("Tournament name is required.");
    if (!form.venue?.trim()) return setError("Venue is required.");
    const created = store.addTournament(form as Parameters<typeof store.addTournament>[0]);
    setSelectedId(created.id); setWizard(false); setStep(0); setError("");
    setForm({ name: "", shortName: "", season: new Date().getFullYear().toString(), city: "", venue: "", format: "Round robin", overs: 20, visibility: "private" });
  };

  const fixtures = useMemo(() => {
    if (!tournament) return [];
    const pairs: [string, string][] = [];
    for (let i = 0; i < tournament.teamIds.length; i++) for (let j = i + 1; j < tournament.teamIds.length; j++) pairs.push([tournament.teamIds[i], tournament.teamIds[j]]);
    return pairs;
  }, [tournament]);

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Tournament console</div><h1 className="page-title">Tournaments</h1><p className="page-sub">Create, configure and run competitions from your teams and recorded matches.</p></div>
        <button className="btn btn-primary" onClick={() => setWizard((v) => !v)}>{wizard ? "Close" : <><Plus size={16} /> Create tournament</>}</button>
      </div>

      {wizard && (
        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <div className="card-head"><h3 className="card-title">Tournament setup wizard</h3><span className="badge">{step + 1} / 5</span></div>
          <div className="stepper">{STEPS.map((label, i) => <button key={label} className={`step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`} onClick={() => i <= step && setStep(i)}><span>{i + 1}</span>{label}</button>)}</div>
          <div style={{ marginTop: 18 }}>
            {step === 0 && <div className="form-grid">
              <div className="field"><label>Name *</label><input className="input" value={form.name ?? ""} onChange={(e) => set({ name: e.target.value })} /></div>
              <div className="field"><label>Short name</label><input className="input" maxLength={5} value={form.shortName ?? ""} onChange={(e) => set({ shortName: e.target.value.toUpperCase() })} /></div>
              <div className="field"><label>Season / year</label><input className="input" value={form.season ?? ""} onChange={(e) => set({ season: e.target.value })} /></div>
              <div className="field"><label>City</label><input className="input" value={form.city ?? ""} onChange={(e) => set({ city: e.target.value })} /></div>
              <div className="field"><label>Venue *</label><input className="input" value={form.venue ?? ""} onChange={(e) => set({ venue: e.target.value })} /></div>
              <div className="field"><label>Start date</label><input className="input" type="date" value={form.startDate ?? ""} onChange={(e) => set({ startDate: e.target.value })} /></div>
              <div className="field"><label>End date</label><input className="input" type="date" value={form.endDate ?? ""} onChange={(e) => set({ endDate: e.target.value })} /></div>
              <div className="field" style={{ gridColumn: "1 / -1" }}><label>Description</label><textarea className="textarea" value={form.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></div>
            </div>}
            {step === 1 && <div className="form-grid">
              <div className="field"><label>Format template</label><select className="select" value={form.format} onChange={(e) => set({ format: e.target.value })}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select></div>
              <div className="field"><label>Overs per match</label><input className="input" type="number" min={1} max={450} value={form.overs ?? 20} onChange={(e) => set({ overs: Number(e.target.value) })} /></div>
              <div className="field"><label>Ball type</label><select className="select" value={form.ballType} onChange={(e) => set({ ballType: e.target.value })}><option>Tennis-ball</option><option>Hard tennis</option><option>Leather</option><option>Box cricket</option></select></div>
              <div className="field"><label>Age group</label><select className="select" value={form.ageGroup} onChange={(e) => set({ ageGroup: e.target.value })}>{["U-13", "U-16", "U-19", "Open", "Veterans"].map((v) => <option key={v}>{v}</option>)}</select></div>
              <div className="field"><label>Category</label><select className="select" value={form.category} onChange={(e) => set({ category: e.target.value })}><option>Men's</option><option>Women's</option><option>Mixed</option></select></div>
            </div>}
            {step === 2 && <div className="form-grid">
              <div className="field"><label>Powerplay overs</label><input className="input" type="number" value={form.rulePreset?.powerplay ?? 6} onChange={(e) => set({ rulePreset: { ...form.rulePreset!, powerplay: Number(e.target.value) } })} /></div>
              <div className="field"><label>Bowler quota</label><input className="input" type="number" value={form.rulePreset?.bowlerQuota ?? 4} onChange={(e) => set({ rulePreset: { ...form.rulePreset!, bowlerQuota: Number(e.target.value) } })} /></div>
              <div className="field"><label>Wide runs</label><input className="input" type="number" value={form.rulePreset?.wideRuns ?? 1} onChange={(e) => set({ rulePreset: { ...form.rulePreset!, wideRuns: Number(e.target.value) } })} /></div>
              <div className="field"><label>No-ball runs</label><input className="input" type="number" value={form.rulePreset?.noBallRuns ?? 1} onChange={(e) => set({ rulePreset: { ...form.rulePreset!, noBallRuns: Number(e.target.value) } })} /></div>
              <div className="field"><label>Win points</label><input className="input" type="number" value={form.pointsConfig?.win ?? 2} onChange={(e) => set({ pointsConfig: { ...form.pointsConfig!, win: Number(e.target.value) } })} /></div>
              <div className="field"><label>Tie points</label><input className="input" type="number" value={form.pointsConfig?.tie ?? 1} onChange={(e) => set({ pointsConfig: { ...form.pointsConfig!, tie: Number(e.target.value) } })} /></div>
              <div className="field" style={{ gridColumn: "1 / -1" }}><label>Rules text</label><textarea className="textarea" value={form.rulesText ?? ""} onChange={(e) => set({ rulesText: e.target.value })} /></div>
            </div>}
            {step === 3 && <div className="field"><label>Visibility</label><select className="select" value={form.visibility} onChange={(e) => set({ visibility: e.target.value as Tournament["visibility"] })}><option value="public">Public</option><option value="private">Private</option><option value="invite">Invite-only</option></select></div>}
            {step === 4 && <div className="stat-tiles">
              <div className="stat-tile"><div className="stat-label">Name</div><div className="row-title">{form.name || "—"}</div></div>
              <div className="stat-tile"><div className="stat-label">Format</div><div className="row-title">{form.format} · {form.overs} ov</div></div>
              <div className="stat-tile"><div className="stat-label">Season</div><div className="row-title">{form.season}</div></div>
              <div className="stat-tile"><div className="stat-label">Visibility</div><div className="row-title">{form.visibility}</div></div>
            </div>}
            {error && <p className="error-text" style={{ marginTop: 12 }}>{error}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
              {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
              {step < 4 ? <button className="btn btn-primary" onClick={() => { if (step === 0 && !form.name?.trim()) return setError("Enter a tournament name."); if (step === 0 && !form.venue?.trim()) return setError("Enter a venue."); setError(""); setStep(step + 1); }}>Next</button>
                : <button className="btn btn-primary" onClick={create}><Check size={15} /> Create tournament</button>}
            </div>
          </div>
        </div>
      )}

      {data.tournaments.length === 0 ? (
        <div className="card card-pad empty"><Trophy size={30} /><h3>No tournaments yet</h3><p>Create one with the setup wizard. Nothing is pre-seeded.</p><button className="btn btn-primary" onClick={() => setWizard(true)}>Create tournament</button></div>
      ) : (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card card-pad">
            <div className="card-head"><h3 className="card-title">Your tournaments</h3><span className="badge">{data.tournaments.length}</span></div>
            {data.tournaments.map((t) => <div className="list-row" key={t.id} style={{ cursor: "pointer" }} onClick={() => { setSelectedId(t.id); setTab(0); }}><Trophy size={16} color="var(--lime)" /><div className="row-main"><div className="row-title">{t.name} <span className="badge">{t.shortName ?? "—"}</span></div><div className="row-sub">{t.format} · {t.season} · {t.teamIds.length} teams</div></div></div>)}
          </div>
          {tournament && <div className="stack">
            <div className="card card-pad">
              <div className="card-head"><h3 className="card-title">{tournament.name}</h3><div style={{ display: "flex", gap: 6 }}><button className="btn btn-ghost btn-sm" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${window.location.pathname}#/p/tournament/${tournament.id}`); }}><Share2 size={13} /> Public page</button><button className="btn btn-ghost btn-sm" onClick={() => { const c = store.cloneTournament(tournament.id); if (c) setSelectedId(c.id); }}><Copy size={13} /> Clone</button><button className="btn btn-ghost btn-sm" onClick={() => navigate("/create-match")}>Create match</button></div></div>
              <div className="invite-box"><code>{`${window.location.origin}${window.location.pathname}#/tournament/${tournament.inviteToken}`}</code><button className="btn btn-ghost btn-sm" onClick={() => { void QRCode.toDataURL(`${window.location.origin}/#/tournament/${tournament.inviteToken}`, { width: 150 }).then(setQr); }}>QR</button></div>
              {qr && <img src={qr} alt="Tournament invite QR" style={{ width: 140, marginTop: 10, borderRadius: 8 }} />}
              <p className="hint" style={{ marginTop: 8 }}>{tournament.description || "No description."} · {tournament.ballType} · {tournament.ageGroup} · {tournament.category}</p>
            </div>
            <div className="card card-pad">
              <div className="tabbar">{["Standings", "Fixtures", "Leaderboards", "Head-to-head", "Teams"].map((t, i) => <button key={t} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
              <div style={{ marginTop: 14 }}>
                {tab === 0 && (table.length === 0 ? <p className="hint">No teams added yet. Add teams below, then record completed matches.</p> : <>
                  <div style={{ overflowX: "auto" }}><table><thead><tr><th>Pos</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead><tbody>{table.map((r, i) => <tr key={r.name}><td className="num">{i + 1}</td><td>{r.name}</td><td className="num">{r.p}</td><td className="num">{r.w}</td><td className="num">{r.l}</td><td className="num">{r.t}</td><td className="num">{r.pts}</td><td className="num">{r.nrr > 0 ? "+" : ""}{r.nrr.toFixed(2)}</td></tr>)}</tbody></table></div>
                  <div className="inline-panel" style={{ marginTop: 16 }}>
                    <div className="card-title">Smart NRR calculator</div>
                    <p className="hint">Required net run rate in the remaining matches to overtake another team in the standings.</p>
                    <div className="form-grid">
                      <div className="field"><label>Your team</label><select className="select" value={nrrTeam} onChange={(e) => setNrrTeam(e.target.value)}><option value="">Select</option>{table.map((r) => <option key={r.name}>{r.name}</option>)}</select></div>
                      <div className="field"><label>Team to overtake</label><select className="select" value={nrrTarget} onChange={(e) => setNrrTarget(e.target.value)}><option value="">Select</option>{table.map((r) => <option key={r.name}>{r.name}</option>)}</select></div>
                      <div className="field"><label>Overs remaining</label><input className="input" type="number" min={1} value={nrrOvers} onChange={(e) => setNrrOvers(Number(e.target.value))} /></div>
                    </div>
                    {(() => {
                      const own = table.find((r) => r.name === nrrTeam), opp = table.find((r) => r.name === nrrTarget);
                      if (!own || !opp || nrrOvers <= 0) return <p className="hint">Select two teams and overs remaining.</p>;
                      const played = (own.ballsFor / 6) || 1;
                      const current = (own.runsFor / played) - (own.ballsAgainst ? own.runsAgainst / (own.ballsAgainst / 6) : 0);
                      const required = ((opp.nrr * (played + nrrOvers)) - (current * played)) / nrrOvers;
                      return <div className="stat-tiles">
                        <div className="stat-tile"><div className="stat-label">Your NRR</div><div className="stat-value num">{Number.isFinite(current) ? current.toFixed(2) : "—"}</div></div>
                        <div className="stat-tile"><div className="stat-label">Target NRR</div><div className="stat-value num">{opp.nrr.toFixed(2)}</div></div>
                        <div className="stat-tile"><div className="stat-label">Required NRR</div><div className="stat-value num">{Number.isFinite(required) ? required.toFixed(2) : "—"}</div></div>
                        <div className="stat-tile"><div className="stat-label">Win margin guide</div><div className="stat-value num">{Number.isFinite(required) ? (required * nrrOvers).toFixed(0) : "—"}<small style={{ fontSize: 11, display: "block", color: "var(--muted)" }}>runs above opponent over {nrrOvers} ov</small></div></div>
                      </div>;
                    })()}
                  </div>
                </>)}
                {tab === 1 && (fixtures.length === 0 ? <p className="hint">Add at least two teams to generate fixtures.</p> : fixtures.map(([a, b], i) => <div className="list-row" key={i}><span className="badge num">M{i + 1}</span><div className="row-main"><div className="row-title">{data.teams.find((t) => t.id === a)?.name} vs {data.teams.find((t) => t.id === b)?.name}</div><div className="row-sub">{tournament.overs} overs · {tournament.venue}</div></div></div>))}
                {tab === 2 && <div className="stat-tiles">
                  <div className="stat-tile"><div className="stat-label">Runs</div><div className="stat-value num">{leaders.runs}</div></div>
                  <div className="stat-tile"><div className="stat-label">Wickets</div><div className="stat-value num">{leaders.wickets}</div></div>
                  <div className="stat-tile"><div className="stat-label">Sixes</div><div className="stat-value num">{leaders.sixes}</div></div>
                  <div className="stat-tile"><div className="stat-label">Fours</div><div className="stat-value num">{leaders.fours}</div></div>
                  <div className="stat-tile"><div className="stat-label">Catches</div><div className="stat-value num">{leaders.catches}</div></div>
                </div>}
                {tab === 3 && <div>
                  <div className="form-grid"><div className="field"><label>Team A</label><select className="select" value={h1} onChange={(e) => setH1(e.target.value)}><option value="">Select</option>{data.teams.map((t) => <option key={t.id}>{t.name}</option>)}</select></div><div className="field"><label>Team B</label><select className="select" value={h2} onChange={(e) => setH2(e.target.value)}><option value="">Select</option>{data.teams.map((t) => <option key={t.id}>{t.name}</option>)}</select></div></div>
                  {h1 && h2 && h1 !== h2 ? <p className="hint">Meetings: {completed.filter((m) => (m.config.teamA.name === h1 && m.config.teamB.name === h2) || (m.config.teamA.name === h2 && m.config.teamB.name === h1)).length}</p> : <p className="hint">Select two different teams.</p>}
                </div>}
                {tab === 4 && <div>{data.teams.filter((t) => !tournament.teamIds.includes(t.id)).map((t) => <div className="list-row" key={t.id}><div className="row-main"><div className="row-title">{t.name}</div></div><button className="btn btn-ghost btn-sm" onClick={() => store.addTeamToTournament(tournament.id, t.id)}>Add</button></div>)}{tournament.teamIds.map((id) => { const t = data.teams.find((x) => x.id === id); return t ? <div className="list-row" key={id}><div className="row-main"><div className="row-title">{t.name}</div></div><span className="badge">Entered</span></div> : null; })}<div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => downloadIcs(tournament, fixtures, data.teams)}><CalendarDays size={13} /> Export calendar</button></div></div>}
              </div>
            </div>
          </div>}
        </div>
      )}
    </>
  );
}

function downloadIcs(t: Tournament, fixtures: [string, string][], teams: { id: string; name: string }[]) {
  const lines = fixtures.map(([a, b], i) => ["BEGIN:VEVENT", `UID:${t.id}-${i}@runova`, `DTSTART:${(t.startDate ?? new Date().toISOString().slice(0, 10)).replace(/-/g, "")}T090000`, `SUMMARY:${teams.find((x) => x.id === a)?.name} vs ${teams.find((x) => x.id === b)?.name}`, `LOCATION:${t.venue}`, "END:VEVENT"].join("\r\n"));
  const blob = new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", ...lines, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `${t.shortName ?? t.name}-fixtures.ics`; a.click(); URL.revokeObjectURL(url);
}
