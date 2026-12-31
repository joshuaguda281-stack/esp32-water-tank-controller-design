import { ArrowDown, ArrowUpRight } from "lucide-react";
import { PlantScene } from "@/components/PlantScene";
import { STATE_META } from "@/data/engineering";
import type { PlantSim } from "@/hooks/usePlantSim";
import { cn } from "@/utils/cn";

const TONE_DOT: Record<string, string> = {
  idle: "bg-white/35",
  info: "bg-aqua",
  ok: "bg-[#8de3a4]",
  warn: "bg-amber",
  alarm: "bg-coral",
};

function Spec({
  value,
  unit,
  label,
  sub,
}: {
  value: string;
  unit: string;
  label: string;
  sub: string;
}) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="nums text-[clamp(1.75rem,2.7vw,2.4rem)] font-medium leading-none tracking-[-0.035em] text-ink">
          {value}
        </span>
        <span className="ml-1 font-mono text-[12px] text-ink/45">{unit}</span>
        <span className="label-mono mt-2 block text-[9px] text-ink/45">{label}</span>
        <span className="mt-1 hidden text-[11.5px] leading-snug text-ink/50 sm:block">{sub}</span>
      </dd>
    </div>
  );
}

function HeroPlant({ sim }: { sim: PlantSim }) {
  const meta = STATE_META[sim.state];

  return (
    <div className="relative">
      <div
        aria-hidden
        className="absolute -right-10 -top-10 hidden h-64 w-64 rounded-full border border-ink/[0.08] lg:block"
      />
      <div
        aria-hidden
        className="absolute -right-24 -top-24 hidden h-96 w-96 rounded-full border border-ink/[0.05] lg:block"
      />

      <div className="relative overflow-hidden rounded-[28px] border border-ink/10 bg-ink p-3 text-white shadow-[0_38px_90px_-48px_rgba(11,28,30,0.65)] sm:p-4">
        <div className="tech-grid pointer-events-none absolute inset-0 opacity-70" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 62% 38%, rgba(43,181,177,0.22), transparent 62%)",
          }}
        />

        <div className="relative flex items-center justify-between gap-3 px-1.5 pb-2.5 pt-1">
          <div className="label-mono text-white/45">
            Live process <span className="text-white/20">/</span> WT-01
          </div>
          <div className="label-mono flex items-center gap-2 text-[8.5px] text-white/40">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full bg-aqua",
                sim.running ? "soft-pulse" : "opacity-40",
              )}
            />
            {sim.running ? `SIM RUNNING ×${sim.speed}` : "SIM PAUSED"}
          </div>
        </div>

        <div className="relative aspect-[820/540] w-full overflow-hidden rounded-[20px] border border-white/[0.06] bg-[#061315]">
          <div className="tech-grid pointer-events-none absolute inset-0 opacity-40" />
          <PlantScene
            tankPct={sim.tankPct}
            sourcePct={sim.sourcePct}
            pumpOn={sim.pumpOn}
            flowing={sim.pumpOn && sim.flowLpm > 3}
            state={sim.state}
            echoFault={sim.echoFaultRemainingS > 0}
            className="absolute inset-0 h-full w-full"
          />

          <div
            aria-hidden
            className="absolute left-[3%] top-[8%] w-[37%] min-w-[116px] rounded-2xl border border-white/10 bg-[#041113]/75 p-3 backdrop-blur-sm sm:p-4"
          >
            <div className="label-mono whitespace-nowrap text-[8px] text-white/40 sm:text-[9px]">
              Tank level · LT-101
            </div>
            <div className="nums mt-1.5 flex items-baseline font-medium leading-none tracking-[-0.03em] text-white">
              <span className="text-[clamp(1.65rem,3.1vw,2.7rem)]">
                {sim.tankPct.toFixed(1)}
              </span>
              <span className="ml-1 text-[0.42em] font-normal text-white/55">%</span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 font-mono text-[9px] text-white/45">
              <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TONE_DOT[meta.tone])} />
              <span className="whitespace-nowrap">{meta.label}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[9px] text-white/40">
              <span>SUMP</span>
              <span className="nums text-white/70">{sim.sourcePct.toFixed(0)} %</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[9px] text-white/40">
              <span>K1</span>
              <span className={sim.relayOn ? "text-[#98e6ab]" : "text-white/50"}>
                {sim.relayOn ? "ON" : "OFF"}
              </span>
            </div>
          </div>

          <div
            aria-hidden
            className="absolute bottom-[3.5%] left-[3%] flex items-center gap-2 rounded-full border border-white/10 bg-[#041113]/70 px-2.5 py-1.5 font-mono text-[9px] text-white/45 backdrop-blur-sm"
          >
            <span className="text-white/30">FT-101</span>
            <span className="nums text-white/80">{sim.measuredFlowLpm.toFixed(1)} L/min</span>
          </div>
        </div>

        <div className="relative grid grid-cols-3 gap-3 px-1.5 pb-1 pt-3 font-mono text-[10px]">
          <div>
            <div className="label-mono text-[8px] text-white/35">Relay K1</div>
            <div
              className={cn(
                "mt-1 flex items-center gap-1.5",
                sim.relayOn ? "text-[#98e6ab]" : "text-white/55",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  sim.relayOn ? "bg-[#8de3a4]" : "bg-white/20",
                )}
              />
              {sim.relayOn ? "ENERGISED" : "OFF"}
            </div>
          </div>
          <div>
            <div className="label-mono text-[8px] text-white/35">Start / stop</div>
            <div className="nums mt-1 text-white/70">20 % / 90 %</div>
          </div>
          <div>
            <div className="label-mono text-[8px] text-white/35">Interlocks</div>
            <div className="mt-1 text-white/70">nominal</div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-1.5 px-1 font-mono text-[9px] leading-relaxed text-ink/35 sm:flex-row sm:items-center sm:justify-between">
        <span>Digital twin of the 120 L / 0.37 kW plant. Updates live.</span>
        <span className="nums">SIM CLOCK {sim.clock.toFixed(1)} s · WAVE MODEL + MEDIAN-5 SENSORS</span>
      </div>
    </div>
  );
}

export function Hero({ sim }: { sim: PlantSim }) {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="paper-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 45% 55% at 92% 30%, rgba(26,143,139,0.10), transparent 70%)",
        }}
      />

      <div className="relative mx-auto grid max-w-[1320px] gap-12 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:gap-14 lg:px-12 lg:pb-24 lg:pt-16">
        <div>
          <div className="label-mono flex flex-wrap items-center gap-x-3 gap-y-2 text-ink/50">
            <span className="flex items-center gap-2">
              <span className="soft-pulse h-1.5 w-1.5 rounded-full bg-teal" />
              Live digital twin
            </span>
            <span className="h-3 w-px bg-ink/15" />
            <span>ESP32 · open firmware · rev A</span>
          </div>

          <h1 className="mt-6 text-[clamp(2.5rem,5.6vw,5.5rem)] font-medium leading-[0.93] tracking-[-0.05em] text-ink">
            <span className="block">Never dry.</span>
            <span className="block">
              Never{" "}
              <span className="relative inline-block text-teal">
                overflow.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 10"
                  preserveAspectRatio="none"
                  className="absolute -bottom-1.5 left-0 h-2.5 w-full text-teal/70"
                >
                  <path
                    d="M2 6 C 36 1, 72 9, 108 5 S 176 2, 198 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </span>
          </h1>

          <p className="mt-7 max-w-[50ch] text-[16px] leading-[1.65] text-ink/65 sm:text-[17px]">
            An ESP32-controlled pump that starts at 20 %, stops at 90 %, refuses to chatter, and
            will not pump a dry sump. Everything on this page is live: the plant, the control
            guards, the serial monitor and the commissioning tests.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a
              href="#plant"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[13px] font-medium text-paper transition-colors hover:bg-ink-2"
            >
              Open the live plant
              <ArrowDown size={14} aria-hidden="true" />
            </a>
            <a
              href="#firmware"
              className="group inline-flex items-center gap-2 text-[13.5px] font-medium text-ink/75 underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink hover:decoration-teal"
            >
              Read the firmware
              <ArrowUpRight
                size={14}
                aria-hidden="true"
                className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </a>
          </div>

          <dl className="mt-12 grid grid-cols-3 gap-5 border-t border-ink/15 pt-5 sm:gap-8">
            <Spec
              value="20"
              unit="%"
              label="Start band"
              sub="≤ 20.0 % held for 0.6 s, then start"
            />
            <Spec
              value="90"
              unit="%"
              label="Stop band"
              sub="≥ 90.0 % held for 0.6 s, then stop"
            />
            <Spec
              value="20/15"
              unit="s"
              label="Min on / off"
              sub="Hard timers make chatter impossible"
            />
          </dl>

          <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.14em] leading-relaxed text-ink/35">
            0.37 kW pump · 51 L/min at 20 m · 120 L tank · 300 L sump buffer
          </p>
        </div>

        <HeroPlant sim={sim} />
      </div>
    </section>
  );
}
