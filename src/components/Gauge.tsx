import { useEffect, useRef, useState } from "react";

export interface GaugeTier {
  upTo: number;
  label: string;
  color: "lime" | "amber" | "slate";
}

export interface GaugeState {
  hasValue: boolean;
  numeric: number;
  animated: number;
  percent: number;
  tier: GaugeTier | null;
  circumference: number;
  animatedOffset: number;
  invert: boolean;
}

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

function useAnimatedNumber(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      setValue(current);
      fromRef.current = current;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

export function useGaugeState(
  value: number | null,
  max: number,
  tiers: GaugeTier[],
  invert = false,
): GaugeState {
  const hasValue = value !== null && Number.isFinite(value);
  const numeric = hasValue ? (value as number) : 0;
  const animated = useAnimatedNumber(numeric);

  const ratio = clamp(numeric / max, 0, 1);
  const percent = invert ? 1 - ratio : ratio;
  const animatedRatio = clamp(animated / max, 0, 1);
  const animatedPercent = invert ? 1 - animatedRatio : animatedRatio;

  return {
    hasValue,
    numeric,
    animated,
    percent,
    tier: hasValue ? tiers.find((t) => numeric <= t.upTo) ?? tiers[tiers.length - 1] : null,
    circumference: CIRCUMFERENCE,
    animatedOffset: CIRCUMFERENCE * (1 - animatedPercent),
    invert,
  };
}

export function Gauge({ state }: { state: GaugeState }) {
  return (
    <div className="gauge-visual" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle className="gauge-track" cx="50" cy="50" r={RADIUS} />
        <circle
          className={`gauge-fill ${state.tier?.color ?? "slate"}`}
          cx="50"
          cy="50"
          r={RADIUS}
          strokeDasharray={state.circumference}
          strokeDashoffset={state.hasValue ? state.animatedOffset : state.circumference}
        />
      </svg>
      <div className="gauge-center">
        <div className="gauge-value num">
          {state.hasValue ? (Math.round(state.animated * 100) / 100).toFixed(2) : "—"}
        </div>
        <div className="gauge-unit">
          {state.invert ? "balls / wicket" : "runs / dismissal"}
        </div>
      </div>
    </div>
  );
}
