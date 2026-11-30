import { useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, ArrowRight, Check, Plus, QrCode, Sparkles, Upload } from "lucide-react";
import { accountStore, store, useRunovaData } from "@/data/store";
import { generateLogo, similarTeamNames } from "@/domain/team";
import { useAccountLookup } from "@/hooks/useAccountLookup";
import { navigate } from "@/router";
import type { AgeGroup, PlayerRole, Team, TeamLevel, TeamPrivacy, TeamType } from "@/types";

const STEPS = ["Details", "Logo & colours", "Add players", "Set roles", "Share"];

function BulkToken({ token }: { token: string }) {
  const { account, loading } = useAccountLookup(token);
  return (
    <div className="list-row">
      <div className="row-main">
        <div className="row-title">{account?.name ?? token}</div>
        <div className="row-sub">{loading ? "Checking database…" : account ? `${account.signUpNo} · detected from database` : "Not registered — will be invited / added manually"}</div>
      </div>
      {account && <span className="badge badge-lime">Found</span>}
    </div>
  );
}
const inviteUrl = (token: string) => `${window.location.origin}${window.location.pathname}#/join/${token}`;

export function TeamsPage() {
  const data = useRunovaData();
  const [wizard, setWizard] = useState(() => window.location.hash.includes("create=1"));
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState<TeamType>("Club");
  const [level, setLevel] = useState<TeamLevel>("Tennis-ball");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("Open");
  const [privacy, setPrivacy] = useState<TeamPrivacy>("private");
  const [bio, setBio] = useState("");
  const [homeGround, setHomeGround] = useState("");
  const [foundedYear, setFoundedYear] = useState<number | undefined>();
  const [primary, setPrimary] = useState("#0B1220");
  const [secondary, setSecondary] = useState("#C7F000");
  const [logo, setLogo] = useState<string | undefined>();
  const [bulk, setBulk] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>("Batter");
  const [created, setCreated] = useState<Team | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const duplicates = useMemo(() => similarTeamNames(name, city, data.teams), [name, city, data.teams]);
  const checklist = [
    { label: "Add 11 players", done: (created?.playerIds.length ?? 0) >= 11 },
    { label: "Set a captain", done: !!created?.captainId },
    { label: "Add a logo", done: !!created?.logoDataUrl },
    { label: "Set home ground", done: !!created?.homeGround },
    { label: "Set privacy", done: !!created?.privacy },
  ];
  const percent = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  const reset = () => {
    setWizard(false); setStep(0); setCreated(null); setLogo(undefined); setQr(null);
    setName(""); setShortName(""); setCity(""); setBio(""); setHomeGround(""); setFoundedYear(undefined); setBulk(""); setError("");
  };

  const createBasics = () => {
    if (!name.trim()) return setError("Team name is required.");
    const team = store.addTeam({
      name: name.trim(), shortName: (shortName.trim() || name.trim().slice(0, 3)).toUpperCase().slice(0, 4),
      city: city.trim(), type, level, ageGroup, privacy, bio: bio.trim(),
      homeGround: homeGround.trim(), foundedYear, jerseyPrimary: primary, jerseySecondary: secondary,
      logoDataUrl: logo ?? generateLogo(name, primary, secondary),
    });
    setCreated(team); setError(""); setStep(1);
  };

  const saveIdentity = (patch: { logoDataUrl?: string; jerseyPrimary?: string; jerseySecondary?: string }) => {
    if (!created) return;
    store.updateTeam(created.id, patch);
    setCreated((prev) => (prev ? { ...prev, ...patch } : prev));
  };
  const applyLogo = () => {
    const generated = generateLogo(name || created?.name || "RNV", primary, secondary);
    setLogo(generated);
    saveIdentity({ logoDataUrl: generated, jerseyPrimary: primary, jerseySecondary: secondary });
  };
  const changeColor = (which: "primary" | "secondary", value: string) => {
    if (which === "primary") setPrimary(value); else setSecondary(value);
    const p = which === "primary" ? value : primary;
    const s = which === "secondary" ? value : secondary;
    saveIdentity({ jerseyPrimary: p, jerseySecondary: s });
    if (logo && !logo.startsWith("data:image/svg+xml")) {
      const generated = generateLogo(name || created?.name || "RNV", p, s);
      setLogo(generated);
      saveIdentity({ logoDataUrl: generated });
    }
  };
  const uploadLogo = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setLogo(dataUrl);
      saveIdentity({ logoDataUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const addBulk = async () => {
    if (!created) return;
    const tokens = bulk.split(/[\n,;\s]+/).map((t) => t.trim()).filter(Boolean);
    let added = 0;
    for (const token of tokens) {
      const local = data.players.find((p) => p.signUpNo.toLowerCase() === token.toLowerCase() || p.phone === token);
      if (local) { store.addMember(created.id, local.id); added += 1; continue; }
      const account = await accountStore.lookup(token);
      if (account) { const player = store.addAccountPlayer(account); store.addMember(created.id, player.id); added += 1; continue; }
      if (/^\d{10}$/.test(token)) store.addInvitation(created.id, token);
    }
    setBulk(""); setError(added ? "" : "No matching players found. 10-digit numbers were saved as invitations.");
  };

  const share = async () => {
    if (!created) return;
    const url = inviteUrl(created.inviteToken);
    setQr(await QRCode.toDataURL(url, { width: 200, margin: 1 }));
  };

  const suggestions = data.players.filter((p) => !data.teams.some((t) => t.playerIds.includes(p.id)));
  const createFromMatch = (matchTitle: string, names: string[]) => {
    const team = store.addTeam({
      name: matchTitle.replace(/\s+vs\s+.*/i, "").trim() || "Match Team",
      shortName: "RNV", city: "—", type: "Street/Gully", level: "Tennis-ball", ageGroup: "Open", privacy: "private",
    });
    names.forEach((n) => {
      const existing = data.players.find((p) => p.name === n);
      const player = existing ?? store.addPlayer({ name: n, role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None", guest: true });
      store.addMember(team.id, player.id);
    });
    navigate(`/teams/${team.id}`);
  };

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Team identity</div><h1 className="page-title">Teams</h1><p className="page-sub">Clubs, schools, street sides and academies — each with its own identity, roles and private workspace.</p></div>
        <button className="btn btn-primary" onClick={() => { if (wizard) reset(); else setWizard(true); }}>{wizard ? "Close" : <><Plus size={16} /> Create team</>}</button>
      </div>

      {wizard && (
        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <div className="card-head"><h3 className="card-title">Guided team setup</h3><span className="badge badge-lime">{percent}% complete</span></div>
          <div className="stepper">{STEPS.map((label, i) => <button key={label} className={`step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`} onClick={() => i <= step && setStep(i)}><span>{i + 1}</span>{label}</button>)}</div>

          <div style={{ marginTop: 18 }}>
            {step === 0 && (
              <div className="form-grid">
                <div className="field"><label>Team name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Metro Strikers" /></div>
                <div className="field"><label>Short code (3–4 letters)</label><input className="input" value={shortName} maxLength={4} onChange={(e) => setShortName(e.target.value.toUpperCase())} placeholder="MST" /></div>
                <div className="field"><label>City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Mumbai" /></div>
                <div className="field"><label>Home ground</label><input className="input" value={homeGround} onChange={(e) => setHomeGround(e.target.value)} /></div>
                <div className="field"><label>Founded year</label><input className="input" type="number" value={foundedYear ?? ""} onChange={(e) => setFoundedYear(e.target.value ? Number(e.target.value) : undefined)} /></div>
                <div className="field"><label>Team type</label><select className="select" value={type} onChange={(e) => setType(e.target.value as TeamType)}>{["Club", "School", "College", "Corporate", "Street/Gully", "Academy", "District"].map((v) => <option key={v}>{v}</option>)}</select></div>
                <div className="field"><label>Ball / format</label><select className="select" value={level} onChange={(e) => setLevel(e.target.value as TeamLevel)}>{["Tennis-ball", "Hard tennis", "Leather", "Box cricket"].map((v) => <option key={v}>{v}</option>)}</select></div>
                <div className="field"><label>Age group</label><select className="select" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}>{["U-13", "U-16", "U-19", "Open", "Veterans", "Women's", "Mixed"].map((v) => <option key={v}>{v}</option>)}</select></div>
                <div className="field"><label>Privacy</label><select className="select" value={privacy} onChange={(e) => setPrivacy(e.target.value as TeamPrivacy)}><option value="public">Public</option><option value="private">Private — invite only</option><option value="hidden">Hidden</option></select></div>
                <div className="field" style={{ gridColumn: "1 / -1" }}><label>Bio</label><textarea className="textarea" value={bio} onChange={(e) => setBio(e.target.value)} /></div>
              </div>
            )}
            {duplicates.length > 0 && step === 0 && <p className="error-text">Similar team in {city || "your area"}: {duplicates.map((t) => t.name).join(", ")}. Consider a distinct name.</p>}

            {step === 1 && (
              <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
                <img src={logo ?? generateLogo(name || "RNV", primary, secondary)} alt="Team logo preview" style={{ width: 130, height: 130, borderRadius: 26 }} />
                <div style={{ minWidth: 220, flex: 1 }}>
                  <div className="field"><label>Jersey primary</label><input type="color" value={primary} onChange={(e) => changeColor("primary", e.target.value)} /></div>
                  <div className="field"><label>Jersey accent</label><input type="color" value={secondary} onChange={(e) => changeColor("secondary", e.target.value)} /></div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-primary" onClick={applyLogo}><Sparkles size={15} /> Generate from initials</button>
                    <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadLogo(f); }} />
                    <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={15} /> Upload logo</button>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="stack">
                <div className="inline-panel">
                  <div className="card-title">Add a player without a mobile number</div>
                  <div className="form-grid">
                    <div className="field"><label>Player name *</label><input className="input" value={newPlayerName} onChange={(e) => setNewPlayerName(e.target.value)} placeholder="e.g. Rahul Sharma" /></div>
                    <div className="field"><label>Playing role</label><select className="select" value={newPlayerRole} onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}><option>Batter</option><option>Bowler</option><option>All-rounder</option><option>Wicketkeeper</option></select></div>
                  </div>
                  <button className="btn btn-primary" onClick={() => {
                    if (!created || !newPlayerName.trim()) return setError("Enter a player name.");
                    const player = store.addPlayer({ name: newPlayerName.trim(), role: newPlayerRole, battingStyle: "Right-hand bat", bowlingStyle: "None", guest: true });
                    store.addMember(created.id, player.id);
                    setNewPlayerName(""); setError("");
                  }}>Add player by name</button>
                  <p className="hint" style={{ marginTop: 8 }}>No phone required. They get an RNV Sign-Up Number and can claim their profile later.</p>
                </div>
                <div>
                  <div className="field"><label>Paste mobile numbers or RNV codes (one per line)</label><textarea className="textarea" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"9876543210\nRNV-1002"} /></div>
                  {bulk.split(/[\n,;\s]+/).filter(Boolean).slice(0, 12).map((token) => <BulkToken key={token} token={token} />)}
                  <button className="btn btn-ghost" onClick={() => void addBulk()}>Add players / invite numbers</button>
                </div>
                <div className="hint">{created?.playerIds.length ?? 0} players added so far.</div>
              </div>
            )}

            {step === 3 && (
              <div>
                <p className="hint">Assign roles in the squad workspace after creation. Captain and vice-captain are also set per match in the Playing XI step.</p>
                <ul className="hint">{["Owner", "Captain", "Vice-captain", "Manager", "Scorer", "Coach", "Treasurer", "Player"].map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}

            {step === 4 && created && (
              <div>
                <p className="hint">Share this link. Anyone can request to join; you approve or decline.</p>
                <div className="invite-box">
                  <code>{inviteUrl(created.inviteToken)}</code>
                  <button className="btn btn-ghost btn-sm" onClick={() => { void navigator.clipboard?.writeText(inviteUrl(created.inviteToken)); }}>Copy</button>
                  <a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`Join ${created.name} on RUNOVA: ${inviteUrl(created.inviteToken)}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
                </div>
                <button className="btn btn-ghost" onClick={share}><QrCode size={15} /> Show QR code</button>
                {qr && <div style={{ marginTop: 12 }}><img src={qr} alt="Team invite QR code" style={{ width: 180, borderRadius: 10 }} /></div>}
              </div>
            )}

            {error && <p className="error-text" style={{ marginTop: 12 }}>{error}</p>}

            <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
              {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}><ArrowLeft size={14} /> Back</button>}
              {step < 4
                ? <button className="btn btn-primary" onClick={() => {
                  if (step === 0) return createBasics();
                  if (!created) return setError("Create the team first.");
                  setError(""); setStep(step + 1);
                }}>Next <ArrowRight size={14} /></button>
                : <button className="btn btn-primary" onClick={() => { setWizard(false); navigate(`/teams/${created?.id}`); }}><Check size={15} /> Open workspace</button>}
            </div>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="card card-pad">
          <div className="card-head"><h3 className="card-title">Your teams</h3><span className="badge">{data.teams.length}</span></div>
          {data.teams.length === 0 ? <div className="empty"><h3>No teams yet</h3><p>Create your first team with the guided setup.</p><button className="btn btn-primary" onClick={() => setWizard(true)}>Create a team</button></div> : data.teams.map((t) => (
            <div className="list-row" key={t.id} style={{ cursor: "pointer" }} onClick={() => navigate(`/teams/${t.id}`)}>
              <img src={t.logoDataUrl ?? generateLogo(t.name, t.jerseyPrimary, t.jerseySecondary)} alt="" style={{ width: 42, height: 42, borderRadius: 11 }} />
              <div className="row-main"><div className="row-title">{t.name} <span className="badge">{t.shortName}</span></div><div className="row-sub">{t.type ?? "Club"} · {t.city} · {t.playerIds.length} players · {t.privacy ?? "private"}</div></div>
              <ArrowRight size={15} />
            </div>
          ))}
        </div>

        <div className="stack">
          <div className="card card-pad">
            <div className="card-head"><h3 className="card-title">Suggested players</h3><span className="badge">{suggestions.length}</span></div>
            <p className="hint">Players in your roster who are not on a team yet.</p>
            {suggestions.length === 0 ? <p className="hint">Everyone already belongs to a team.</p> : suggestions.slice(0, 8).map((p) => <div className="list-row" key={p.id}><div className="avatar">{p.name[0]}</div><div className="row-main"><div className="row-title">{p.name}</div><div className="row-sub num">{p.signUpNo} · {p.role}</div></div><button className="btn btn-ghost btn-sm" onClick={() => { if (data.teams[0]) { store.addMember(data.teams[0].id, p.id); } else { setWizard(true); } }}>Add to team</button></div>)}
          </div>
          <div className="card card-pad">
            <div className="card-head"><h3 className="card-title">Team from a past match</h3></div>
            {data.matches.length === 0 ? <p className="hint">No matches recorded yet.</p> : data.matches.slice(0, 5).map((m) => {
              const names = [...m.config.teamA.players, ...m.config.teamB.players].filter((p) => !p.playerId).map((p) => p.name);
              if (names.length < 2) return null;
              return <div className="list-row" key={m.id}><div className="row-main"><div className="row-title">{m.config.title}</div><div className="row-sub">{names.length} unregistered players</div></div><button className="btn btn-ghost btn-sm" onClick={() => createFromMatch(m.config.title, names)}>Create team</button></div>;
            })}
          </div>
        </div>
      </div>
    </>
  );
}
