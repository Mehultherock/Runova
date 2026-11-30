import { useState } from "react";
import { UserPlus, X } from "lucide-react";
import { store } from "@/data/store";
import type { PlayerRole, Team } from "@/types";

interface Props { team: Team; onClose: () => void }

export function QuickAddPlayerModal({ team, onClose }: Props) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<PlayerRole>("Batter");
  const [jersey, setJersey] = useState("");
  const [done, setDone] = useState(false);

  const save = () => {
    if (!name.trim()) return;
    const player = store.addPlayer({ name: name.trim(), role, battingStyle: "Right-hand bat", bowlingStyle: "None", guest: true });
    store.addMember(team.id, player.id);
    if (jersey) store.updateMember(team.id, player.id, { jerseyNumber: Number(jersey) });
    setName(""); setJersey(""); setDone(true);
    window.setTimeout(onClose, 900);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="card-head"><h3 className="card-title"><UserPlus size={15} style={{ verticalAlign: -3 }} /> Quick add player</h3><button className="icon-btn" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "transparent" }} onClick={onClose}><X size={15} /></button></div>
        <div className="field"><label>Name *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Player name" /></div>
        <div className="field"><label>Primary role</label><select className="select" value={role} onChange={(e) => setRole(e.target.value as PlayerRole)}><option>Batter</option><option>Bowler</option><option>All-rounder</option><option>Wicketkeeper</option></select></div>
        <div className="field"><label>Jersey number (optional)</label><input className="input" type="number" value={jersey} onChange={(e) => setJersey(e.target.value)} /></div>
        {done ? <p className="hint" style={{ color: "#16a34a", fontWeight: 700 }}>Player added to {team.name}.</p> : <button className="btn btn-primary" onClick={save}>Add to squad</button>}
      </div>
    </div>
  );
}
