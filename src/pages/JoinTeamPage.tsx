import { useState } from "react";
import { Check, Send, ShieldCheck } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { generateLogo } from "@/domain/team";
import { navigate } from "@/router";

interface Props { token: string }

export function JoinTeamPage({ token }: Props) {
  const data = useRunovaData();
  const team = data.teams.find((t) => t.inviteToken === token);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  if (!team) return <div className="card card-pad empty"><h3>Invite link not found</h3><p>This link may have expired or the team was removed.</p><button className="btn btn-ghost" onClick={() => navigate("/teams")}>Browse teams</button></div>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter your name.");
    if (!/^\d{10}$/.test(phone)) return setError("Enter a valid 10-digit mobile number.");
    store.addJoinRequest(team.id, name.trim(), phone, note.trim());
    setSent(true); setError("");
  };

  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      <div className="card card-pad">
        <div className="profile-hero" style={{ marginBottom: 20 }}>
          <img src={team.logoDataUrl ?? generateLogo(team.name, team.jerseyPrimary, team.jerseySecondary)} alt="" style={{ width: 64, height: 64, borderRadius: 16 }} />
          <div><div className="eyebrow" style={{ color: "#94a3b8" }}>Join request</div><h2>{team.name}</h2><div className="profile-meta"><span className="meta-chip">{team.type ?? "Club"}</span><span className="meta-chip">{team.city}</span><span className="meta-chip">{team.ageGroup ?? "Open"}</span></div></div>
        </div>
        {sent ? (
          <div className="empty"><Check size={30} /><h3>Request sent</h3><p>The captain will review your request. You'll appear on the roster only after approval.</p><button className="btn btn-ghost" onClick={() => navigate("/teams")}>Done</button></div>
        ) : (
          <form onSubmit={submit}>
            <div className="field"><label>Your name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label>10-digit mobile *</label><input className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
            <div className="field"><label>Note to captain (optional)</label><textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Your role, availability, experience…" /></div>
            {error && <p className="error-text">{error}</p>}
            <button className="btn btn-primary" type="submit"><Send size={15} /> Request to join</button>
          </form>
        )}
      </div>
      <p className="hint" style={{ textAlign: "center", marginTop: 12 }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> Under-18 players need guardian approval before joining.</p>
    </div>
  );
}
