import { useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { useAccountLookup } from "@/hooks/useAccountLookup";
import type { PlayerRole } from "@/types";

interface Props {
  onAdd: (name: string, playerId?: string) => void;
  label?: string;
  role?: PlayerRole;
}

const TEN = /^\d{10}$/;

export function PlayerLookup({ onAdd, label = "Add by mobile number", role = "Batter" }: Props) {
  const { players } = useRunovaData();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  const { account, loading } = useAccountLookup(TEN.test(code) ? code : "");

  const player = TEN.test(code) ? players.find((p) => p.phone === code) : undefined;
  const knownName = player?.name ?? account?.name;
  const knownId = player?.id ?? account?.id;
  const knownPhone = player?.phone ?? account?.phone;
  const showNameField = TEN.test(code) && !loading && !knownName;

  const add = () => {
    const finalName = knownName ?? name.trim();
    if (!finalName) return;
    let id = knownId;
    if (player) id = player.id;
    else if (account) id = store.addAccountPlayer(account).id;
    else {
      const created = store.addPlayer({ name: finalName, phone: code, role, battingStyle: "Right-hand bat", bowlingStyle: "None" });
      id = created.id;
    }
    onAdd(finalName, id);
    setDone(true); setCode(""); setName("");
    window.setTimeout(() => setDone(false), 1200);
  };

  return (
    <div className="inline-panel compact-lookup">
      <div className="card-title"><UserPlus size={13} style={{ verticalAlign: -3 }} /> {label}</div>
      <div className="field">
        <label>Mobile number</label>
        <input
          className="input" inputMode="numeric" maxLength={10} value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
          placeholder="10-digit mobile number"
        />
      </div>
      {knownName && (
        <div className="invite-box">
          <span className="avatar">{knownName.slice(0, 1)}</span>
          <div className="row-main"><div className="row-title">{knownName}</div><div className="row-sub num">{knownPhone ?? code}</div></div>
          <span className="badge badge-lime">Found</span>
        </div>
      )}
      {showNameField && (
        <div className="field"><label>Enter your name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" /></div>
      )}
      <button className="btn btn-primary btn-sm" disabled={!knownName && !name.trim()} onClick={add}>
        {done ? <><Check size={13} /> Added</> : knownName ? `Add ${knownName}` : "Add player"}
      </button>
    </div>
  );
}
