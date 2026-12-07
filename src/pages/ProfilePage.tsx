import { Lock } from "lucide-react";
import { store, userStore, useRunovaData } from "@/data/store";
import { PlayerProfilePage } from "@/pages/PlayerProfilePage";
import { navigate } from "@/router";

interface Props { rnvId?: string; section?: "edit" | "settings" }

export function ProfilePage({ rnvId, section }: Props) {
  const { players } = useRunovaData();
  const viewer = userStore.get();
  const target = rnvId
    ? players.find((p) => p.signUpNo.toLowerCase() === rnvId.toLowerCase())
    : players.find((p) => p.signUpNo === viewer?.signUpNo);

  if (!target) {
    return <div className="card card-pad empty">
      <Lock size={30} />
      <h3>Link your player passport</h3>
      <p>No player record is linked to account <b className="num">{viewer?.signUpNo ?? "—"}</b> yet. Choose the player that is yours to see your real matches, badges and career data.</p>
      {players.length > 0 && <div className="chip-row" style={{ justifyContent: "center" }}>
        {players.slice(0, 20).map((p) => <button key={p.id} className="chip" onClick={() => {
          if (viewer) store.updatePlayer(p.id, { signUpNo: viewer.signUpNo });
        }}>{p.name} · <span className="num">{p.signUpNo}</span></button>)}
      </div>}
      <button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button>
    </div>;
  }

  const isOwner = target.signUpNo === viewer?.signUpNo;
  if (target.under18 && !isOwner) {
    return <div className="card card-pad empty">
      <Lock size={30} />
      <h3>Private profile</h3>
      <p>This under-18 account is private by default. Photos, location and contact details are hidden from other users.</p>
      <button className="btn btn-ghost" onClick={() => navigate("/community")}>Back to community</button>
    </div>;
  }

  return <PlayerProfilePage playerId={target.id} initialSection={section} />;
}
