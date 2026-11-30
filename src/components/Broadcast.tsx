import type { ReactNode } from "react";

export function LiveBadge({ label = "Live" }: { label?: string }) {
  return <span className="live-badge"><i className="live-dot" /> {label}</span>;
}

export function BallDot({ value }: { value: string | number }) {
  const label = String(value);
  const cls = label === "W" ? "wicket" : label === "4" ? "boundary" : label === "6" ? "six" : /^\d$/.test(label) ? "" : "extra";
  return <span className={`ball ${cls}`}>{label}</span>;
}

export function ScoreBug({
  teamA, teamB, runsA, wicketsA, oversA, runsB, wicketsB, oversB, target, requiredRate, status,
}: {
  teamA: string; teamB: string; runsA: number; wicketsA: number; oversA: string;
  runsB: number; wicketsB: number; oversB: string; target?: number | null;
  requiredRate?: string; status?: string;
}) {
  return (
    <div className="scorebug">
      <div><div className="stat-label">{teamA.slice(0, 3).toUpperCase()}</div><div className="score-line"><span className="num">{runsA}/{wicketsA}</span><span className="overs">{oversA}</span></div></div>
      <div style={{ flex: 1 }}><div className="hint">{teamB.slice(0, 3).toUpperCase()} {runsB}/{wicketsB} · {oversB} ov</div>{target && <div className="score-target">Target {target}{requiredRate ? ` · RRR ${requiredRate}` : ""}</div>}</div>
      {status && (status === "LIVE" ? <LiveBadge /> : <span className="badge">{status}</span>)}
    </div>
  );
}

export function MatchCard({ title, teamA, teamB, scoreA, scoreB, overs, requiredRate, children }: {
  title: string; teamA: string; teamB: string; scoreA: string; scoreB: string; overs: string;
  requiredRate?: string; children?: ReactNode;
}) {
  return (
    <div className="card card-pad match-card">
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span className="avatar">{teamA.slice(0, 2).toUpperCase()}</span>
        <div className="row-main"><div className="row-title">{title}</div><div className="row-sub">{teamA} vs {teamB} · {overs}</div></div>
        <div style={{ textAlign: "right" }}><div className="stat-value num" style={{ fontSize: 20 }}>{scoreA}</div><div className="hint num">{scoreB}</div></div>
      </div>
      {requiredRate && <div className="prob-bar" style={{ marginTop: 10, maxWidth: "none" }}><div style={{ width: `${Math.min(100, Number(requiredRate) * 4)}%` }} /></div>}
      {children}
    </div>
  );
}

export function PlayerCard({ name, initials, tier, subtitle, photo, children }: {
  name: string; initials: string; tier?: "bronze" | "silver" | "gold"; subtitle?: string; photo?: string; children?: ReactNode;
}) {
  const color = tier === "gold" ? "linear-gradient(135deg,#d4af37,#f5d76e)" : tier === "silver" ? "linear-gradient(135deg,#94a3b8,#dbe3ef)" : "linear-gradient(135deg,#a97142,#cd8c5f)";
  return (
    <div className="player-card" style={{ borderImage: color, borderImageSlice: 1 }}>
      {photo ? <img src={photo} alt={name} style={{ width: 58, height: 58, borderRadius: 12, objectFit: "cover" }} /> : <div className="avatar" style={{ width: 58, height: 58, fontSize: 24 }}>{initials}</div>}
      <div className="row-main"><div className="row-title">{name}</div><div className="row-sub">{subtitle}</div>{children}</div>
      {tier && <span className="badge badge-lime">{tier}</span>}
    </div>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div className="stat-tile"><div className="stat-label">{label}</div><div className="stat-value num">{value}</div>{hint && <div className="hint">{hint}</div>}</div>;
}
