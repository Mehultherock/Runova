import { useEffect, useState } from "react";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { ProfileMenu } from "@/components/ProfileMenu";
import { store, useRunovaData } from "@/data/store";
import { calculateCareerStats } from "@/domain/stats";
import { useAccountLookup } from "@/hooks/useAccountLookup";
import type { PlayerRole } from "@/types";

const PHONE_RE = /^\d{10}$/;

export function PlayersPage() {
  const { players, performances } = useRunovaData();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<PlayerRole>("Batter");
  const [battingStyle, setBattingStyle] = useState("Right-hand bat");
  const [bowlingStyle, setBowlingStyle] = useState("None");
  const [error, setError] = useState("");
  const detected = useAccountLookup(phone);

  useEffect(() => {
    if (detected.name && !name.trim()) setName(detected.name);
  }, [detected.name]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Player name is required.");
    if (phone && !PHONE_RE.test(phone)) return setError("Mobile number must be exactly 10 digits.");
    store.addPlayer({
      name: name.trim(),
      phone: phone || undefined,
      role,
      battingStyle,
      bowlingStyle,
    });
    setName("");
    setPhone("");
    setError("");
    setShowForm(false);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Cricket identity</div>
          <h1 className="page-title">Players</h1>
          <p className="page-sub">
            Add the people who play. Each player gets a Sign-Up Number and a passport that fills up
            as you record matches.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Close" : <><UserPlus size={16} /> Add player</>}
        </button>
      </div>

      {showForm && (
        <form className="card card-pad" style={{ marginBottom: 22 }} onSubmit={submit}>
          <div className="card-head">
            <h3 className="card-title">New player</h3>
            <span className="hint">Fields marked optional can be left blank.</span>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Full name *</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rohan Verma" />
            </div>
            <div className="field">
              <label>Mobile number (optional, 10 digits)</label>
              <input className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="9876543210" />
              {detected.loading && <span className="hint">Checking database…</span>}
              {detected.name && <span className="badge badge-lime">Detected: {detected.name} · {detected.account?.signUpNo}</span>}
            </div>
            <div className="field">
              <label>Playing role</label>
              <select className="select" value={role} onChange={(e) => setRole(e.target.value as PlayerRole)}>
                <option>Batter</option>
                <option>Bowler</option>
                <option>All-rounder</option>
                <option>Wicketkeeper</option>
              </select>
            </div>
            <div className="field">
              <label>Batting style</label>
              <input className="input" value={battingStyle} onChange={(e) => setBattingStyle(e.target.value)} />
            </div>
            <div className="field">
              <label>Bowling style</label>
              <input className="input" value={bowlingStyle} onChange={(e) => setBowlingStyle(e.target.value)} />
            </div>
          </div>
          {error && <p className="error-text" style={{ marginTop: -6 }}>{error}</p>}
          <button className="btn btn-primary" type="submit" style={{ marginTop: 4 }}>
            <Plus size={16} /> Save player
          </button>
        </form>
      )}

      <div className="card card-pad">
        <div className="card-head">
          <h3 className="card-title">Player directory</h3>
          <span className="badge">{players.length} players</span>
        </div>
        {players.length === 0 ? (
          <div className="empty">
            <UserPlus size={30} />
            <h3>No players yet</h3>
            <p>Add a player to start building their cricket passport. Nothing is pre-seeded.</p>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>Add a player</button>
          </div>
        ) : (
          players.map((player) => {
            const stats = calculateCareerStats(player, performances);
            return (
              <div className="list-row" key={player.id}>
                <div className="avatar">{player.name.slice(0, 1).toUpperCase()}</div>
                <div className="row-main">
                  <div className="row-title">{player.name} {player.unclaimed && <span className="badge">Unclaimed</span>}</div>
                  <div className="row-sub num">{player.signUpNo} · {player.role} · {stats.matches} matches</div>
                </div>
                {player.unclaimed && <button className="btn btn-primary btn-sm" onClick={() => store.updatePlayer(player.id, { unclaimed: false, name: player.name.replace(/\s*\(unregistered\)\s*/i, "").trim() })}>Claim</button>}
                <ProfileMenu player={player} />
                <button className="icon-btn" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "transparent" }} title="Remove player" onClick={() => { if (confirm(`Remove ${player.name} and their records?`)) store.removePlayer(player.id); }}>
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
