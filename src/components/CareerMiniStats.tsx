import { Activity, BarChart3 } from "lucide-react";
import { Gauge, useGaugeState, type GaugeTier } from "@/components/Gauge";
import type { CareerStats } from "@/domain/stats";

const BATTING_TIERS: GaugeTier[] = [
  { upTo: 20, label: "Developing", color: "slate" },
  { upTo: 35, label: "Solid", color: "amber" },
  { upTo: 50, label: "Good", color: "lime" },
  { upTo: Infinity, label: "Elite", color: "lime" },
];

const BOWLING_TIERS: GaugeTier[] = [
  { upTo: 18, label: "Elite", color: "lime" },
  { upTo: 24, label: "Good", color: "lime" },
  { upTo: 30, label: "Solid", color: "amber" },
  { upTo: Infinity, label: "Developing", color: "slate" },
];

interface Props {
  stats: CareerStats;
}

export function CareerMiniStats({ stats }: Props) {
  const batting = useGaugeState(stats.batting.average, 60, BATTING_TIERS);
  const bowling = useGaugeState(stats.bowling.strikeRate, 60, BOWLING_TIERS, true);

  return (
    <section className="card card-pad">
      <div className="card-head">
        <div>
          <h3 className="card-title">Career Mini-Stats</h3>
          <p className="hint" style={{ marginTop: 4 }}>
            Live gauges computed from recorded match performances only.
          </p>
        </div>
        <span className="badge badge-lime">
          <Activity size={12} style={{ verticalAlign: -2, marginRight: 4 }} /> Dynamic
        </span>
      </div>

      <div className="gauges">
        <div className="gauge-card">
          <Gauge state={batting} />
          <div className="gauge-info">
            <div className="gauge-name">Batting Average</div>
            <div className="gauge-tier" style={{ color: "var(--lime)" }}>
              {stats.batting.average === null
                ? stats.batting.innings > 0 ? "Awaiting dismissal" : "No data"
                : batting.tier?.label}
            </div>
            <div className="gauge-desc">
              {stats.batting.average === null && stats.batting.innings > 0
                ? "Undefined while every innings is not out. It appears once a dismissal is recorded."
                : "Runs per dismissal. Higher is better — 50+ is elite."}
            </div>
            <div className="gauge-sample">
              <BarChart3 size={11} style={{ verticalAlign: -1, marginRight: 4 }} />
              {stats.batting.innings > 0
                ? `${stats.batting.runs} runs from ${stats.batting.innings} innings · ${stats.batting.notOuts} not out`
                : "No batting innings recorded yet"}
            </div>
          </div>
        </div>

        <div className="gauge-card">
          <Gauge state={bowling} />
          <div className="gauge-info">
            <div className="gauge-name">Bowling Strike Rate</div>
            <div className="gauge-tier" style={{ color: "var(--lime)" }}>
              {stats.bowling.strikeRate === null ? "No data" : bowling.tier?.label}
            </div>
            <div className="gauge-desc">
              Balls per wicket. Lower is better — under 18 is elite.
            </div>
            <div className="gauge-sample">
              <BarChart3 size={11} style={{ verticalAlign: -1, marginRight: 4 }} />
              {stats.bowling.wickets > 0
                ? `${stats.bowling.wickets} wickets from ${stats.bowling.ballsBowled} balls`
                : "No bowling wickets recorded yet"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
