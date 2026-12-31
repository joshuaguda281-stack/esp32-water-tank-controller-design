import { useId } from "react";
import { useElementWidth } from "@/hooks/useElementWidth";
import type { PlantSim } from "@/hooks/usePlantSim";

const HEIGHT = 258;
const PAD = { l: 34, r: 16, t: 16, b: 27 } as const;
const WINDOW_S = 300;

function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function TrendChart({ sim }: { sim: PlantSim }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const clipId = `trend-clip-${rawId}`;
  const areaId = `trend-area-${rawId}`;

  const W = Math.max(measured || 0, 290);
  const plotW = W - PAD.l - PAD.r;
  const plotH = HEIGHT - PAD.t - PAD.b;
  const now = sim.clock;
  const windowStart = now - WINDOW_S;

  const samples = sim.history.filter((s) => s.t >= windowStart);
  const xOf = (t: number) => PAD.l + plotW * (1 - Math.max(0, now - t) / WINDOW_S);
  const yOf = (pct: number) => PAD.t + plotH * (1 - clampPct(pct) / 100);

  const lineFor = (key: "tank" | "source") =>
    samples
      .map(
        (sample, index) =>
          `${index === 0 ? "M" : "L"} ${xOf(sample.t).toFixed(1)} ${yOf(sample[key]).toFixed(1)}`,
      )
      .join(" ");

  const tankLine = lineFor("tank");
  const sourceLine = lineFor("source");
  const areaPath =
    samples.length > 1
      ? `${tankLine} L ${xOf(samples[samples.length - 1].t).toFixed(1)} ${(PAD.t + plotH).toFixed(
          1,
        )} L ${xOf(samples[0].t).toFixed(1)} ${(PAD.t + plotH).toFixed(1)} Z`
      : "";

  const bands: Array<{ x: number; w: number }> = [];
  let runStart: number | null = null;
  for (const sample of samples) {
    const x = xOf(sample.t);
    if (sample.pump && runStart === null) {
      runStart = x;
    } else if (!sample.pump && runStart !== null) {
      bands.push({ x: runStart, w: Math.max(1.5, x - runStart) });
      runStart = null;
    }
  }
  if (runStart !== null) {
    bands.push({ x: runStart, w: Math.max(1.5, xOf(now) - runStart) });
  }

  const tankLast = samples.length > 0 ? samples[samples.length - 1] : null;

  return (
    <div className="flex h-full flex-col rounded-[22px] border border-white/10 bg-white/[0.025] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="label-mono text-white/50">
          Trend <span className="text-white/25">/</span> LT-101 · LT-102 · K1
        </div>
        <div className="label-mono text-[9px] text-white/35">−5 min → now · plant time</div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10px]">
        <span className="flex items-center gap-1.5 text-white/55">
          <span className="h-1.5 w-1.5 rounded-full bg-aqua" />
          Tank <span className="nums text-white/85">{tankLast ? tankLast.tank.toFixed(1) : "—"} %</span>
        </span>
        <span className="flex items-center gap-1.5 text-white/55">
          <span className="h-1.5 w-1.5 rounded-full bg-amber" />
          Sump{" "}
          <span className="nums text-white/85">
            {tankLast ? tankLast.source.toFixed(0) : "—"} %
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-white/55">
          <span className="h-1 w-3 rounded-sm bg-aqua/60" />
          Pump run
        </span>
      </div>

      <div ref={ref} className="mt-3 min-w-0">
        <svg
          width={W}
          height={HEIGHT}
          viewBox={`0 0 ${W} ${HEIGHT}`}
          className="block max-w-full"
          role="img"
          aria-label={`Tank level trend, currently ${sim.tankPct.toFixed(1)} percent; sump ${sim.sourcePct.toFixed(0)} percent`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD.l} y={PAD.t} width={plotW} height={plotH} />
            </clipPath>
            <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5fded6" stopOpacity="0.26" />
              <stop offset="1" stopColor="#5fded6" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* y grid */}
          {[0, 25, 50, 75, 100].map((value) => {
            const y = yOf(value);
            return (
              <g key={value}>
                <line
                  x1={PAD.l}
                  x2={PAD.l + plotW}
                  y1={y}
                  y2={y}
                  stroke="rgba(233,243,238,0.08)"
                  strokeWidth="1"
                />
                <text
                  x={PAD.l - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fill="rgba(233,243,238,0.35)"
                >
                  {value}
                </text>
              </g>
            );
          })}

          {/* x grid */}
          {[0, 1, 2, 3, 4, 5].map((k) => {
            const x = PAD.l + plotW * (1 - (k * 60) / WINDOW_S);
            const label = k === 0 ? "now" : `-${k}:00`;
            return (
              <g key={k}>
                {k > 0 ? (
                  <line
                    x1={x}
                    x2={x}
                    y1={PAD.t}
                    y2={PAD.t + plotH}
                    stroke="rgba(233,243,238,0.055)"
                    strokeWidth="1"
                  />
                ) : null}
                <text
                  x={x}
                  y={HEIGHT - 8}
                  textAnchor={k === 0 ? "end" : k === 5 ? "start" : "middle"}
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fill="rgba(233,243,238,0.35)"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* threshold bands and labels */}
          {(
            [
              { pct: 90, label: "90 STOP", color: "rgba(154,244,236,0.6)" },
              { pct: 20, label: "20 START", color: "rgba(242,239,232,0.42)" },
            ] as const
          ).map(({ pct, label, color }) => {
            const y = yOf(pct);
            return (
              <g key={pct}>
                <line
                  x1={PAD.l}
                  x2={PAD.l + plotW}
                  y1={y}
                  y2={y}
                  stroke={color}
                  strokeWidth="1"
                  strokeDasharray="4 5"
                />
                <text
                  x={PAD.l + plotW - 4}
                  y={y - 4}
                  textAnchor="end"
                  fontFamily="var(--font-mono)"
                  fontSize="9"
                  letterSpacing="0.08em"
                  fill={color}
                >
                  {label}
                </text>
              </g>
            );
          })}

          <g clipPath={`url(#${clipId})`}>
            {bands.map((band, index) => (
              <rect
                key={index}
                x={band.x}
                y={PAD.t + plotH - 5}
                width={band.w}
                height="3.5"
                rx="1.75"
                fill="rgba(95,222,214,0.55)"
              />
            ))}
            {areaPath ? <path d={areaPath} fill={`url(#${areaId})`} /> : null}
            <path
              d={sourceLine}
              fill="none"
              stroke="#e2a33c"
              strokeWidth="1.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity="0.78"
            />
            <path
              d={tankLine}
              fill="none"
              stroke="#5fded6"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle
              cx={xOf(now)}
              cy={yOf(sim.sourcePct)}
              r="2.6"
              fill="#e2a33c"
              stroke="#071518"
              strokeWidth="1"
            />
            <circle
              cx={xOf(now)}
              cy={yOf(sim.tankPct)}
              r="3.4"
              fill="#5fded6"
              stroke="#071518"
              strokeWidth="1.4"
            />
          </g>
        </svg>
      </div>

      <p className="mt-auto pt-2 font-mono text-[9px] leading-relaxed text-white/30">
        Sampled every 0.5 s of plant time. Pump-run bands sit on the floor of the plot. History is
        cleared when the acceptance sequence starts.
      </p>
    </div>
  );
}
