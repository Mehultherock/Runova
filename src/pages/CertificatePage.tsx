import { useEffect, useState } from "react";
import { Printer, Award as AwardIcon } from "lucide-react";
import { useRunovaData } from "@/data/store";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { matchAwards } from "@/domain/matchAwards";
import { aiText } from "@/lib/ai";
import { navigate } from "@/router";

const TITLES: Record<string, string> = {
  pom: "Player of the Match",
  fighter: "Fighter of the Match",
  bowler: "Best Bowler",
  batter: "Best Batter",
};

export function CertificatePage({ matchId, awardKey }: { matchId: string; awardKey: string }) {
  const { matches } = useRunovaData();
  const match = matches.find((m) => m.id === matchId);
  const [paragraph, setParagraph] = useState("");
  const state = match ? replayMatchEvents(match.config, match.events) : null;
  const awards = match && state ? matchAwards(state, match.config, matches) : null;

  useEffect(() => {
    if (!awards || !match) return;
    const all = state?.innings.flatMap((i) => i.batters) ?? [];
    const bowlers = state?.innings.flatMap((i) => i.bowlers) ?? [];
    const detail = awardKey === "pom" ? awards.playerOfMatch
      : awardKey === "fighter" ? awards.fighter
        : awardKey === "bowler" ? bowlers.slice().sort((a, b) => b.wickets - a.wickets)[0]
          : all.slice().sort((a, b) => b.runs - a.runs)[0];
    if (!detail) return;
    void aiText(`Write a warm, professional cricket certificate appreciation paragraph (max 70 words) for ${detail.name} named ${TITLES[awardKey] ?? "Award"} in ${match.config.title}. Use ONLY these verified figures: ${awards.playerOfMatch?.detail ?? ""} ${awards.fighter?.detail ?? ""}. Mention their role and contribution. No invented facts, no scores that are not provided.`).then((text) => setParagraph(text ?? `${detail.name} delivered a standout performance in ${match.config.title}. This certificate recognises their contribution to the match.`));
  }, [awards, awardKey, match]);

  if (!match || !state || !awards) return <div className="card card-pad empty"><h3>Match not found</h3><button className="btn btn-ghost" onClick={() => navigate("/fixtures")}>Back to matches</button></div>;
  const all = state.innings.flatMap((i) => i.batters);
  const bowlers = state.innings.flatMap((i) => i.bowlers);
  const detail = awardKey === "pom" ? awards.playerOfMatch
    : awardKey === "fighter" ? awards.fighter
      : awardKey === "bowler" ? bowlers.slice().sort((a, b) => b.wickets - a.wickets)[0]
        : all.slice().sort((a, b) => b.runs - a.runs)[0];
  const figures = awardKey === "bowler" && detail && "wickets" in detail
    ? `${detail.wickets} wickets · ${detail.runs} runs conceded`
    : awardKey === "batter" && detail && "runs" in detail
      ? `${detail.runs} runs off ${detail.balls} balls`
      : awards.playerOfMatch?.detail ?? "";

  return (
    <div className="cert-shell">
      <div className="cert-actions"><button className="btn btn-dark" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button><button className="btn btn-ghost" onClick={() => navigate(`/matches/${match.id}`)}>Back to match</button></div>
      <article className="certificate">
        <div className="cert-top"><span className="cert-mark">R</span><div><b>RUNOVA</b><small>EVERY BALL. COUNTED RIGHT.</small></div></div>
        <div className="cert-kicker">{TITLES[awardKey] ?? "Match Award"}</div>
        <div className="cert-name">{detail?.name ?? "No eligible player"}</div>
        <div className="cert-rule" />
        <div className="cert-figures num">{figures}</div>
        <p className="cert-paragraph">{paragraph || "Preparing appreciation from recorded match events…"}</p>
        <div className="cert-meta"><div><span className="stat-label">Match</span><strong>{match.config.title}</strong></div><div><span className="stat-label">Date</span><strong className="num">{match.config.date}</strong></div><div><span className="stat-label">Venue</span><strong>{match.config.venue}</strong></div></div>
        <div className="cert-foot"><AwardIcon size={14} /> Verified from ball-by-ball events · {new Date().toLocaleDateString()}</div>
      </article>
    </div>
  );
}
