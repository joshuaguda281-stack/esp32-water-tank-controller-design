import { PlantScene, SCENE, tankSurfaceY } from "@/components/PlantScene";
import { STATE_META } from "@/data/engineering";
import type { PlantSim } from "@/hooks/usePlantSim";

function pctTop(y: number): string {
  return `${(y / SCENE.h) * 100}%`;
}

export function PlantTwin({ sim }: { sim: PlantSim }) {
  const meta = STATE_META[sim.state];
  const litres = (sim.tankPct / 100) * 120;
  const stopTop = pctTop(tankSurfaceY(90));
  const startTop = pctTop(tankSurfaceY(20));

  let timerLabel = "MIN_OFF";
  let timerValue = "armed";
  if (sim.state === "FILLING" && sim.inMinOnHold) {
    timerLabel = "STOP HELD · MIN_ON";
    timerValue = `${sim.minOnRemainingS.toFixed(1)} s left`;
  } else if (sim.state === "FILLING") {
    timerLabel = "RUN TIME";
    timerValue = `${sim.runElapsedS.toFixed(1)} s`;
  } else if (sim.state === "IDLE" && sim.inMinOffHold) {
    timerLabel = "START HELD · MIN_OFF";
    timerValue = `${sim.minOffRemainingS.toFixed(1)} s left`;
  } else if (sim.state === "IDLE" && sim.stats.stops > 0) {
    timerLabel = "MIN_OFF";
    timerValue = sim.minOffRemainingS > 0 ? `${sim.minOffRemainingS.toFixed(1)} s left` : "elapsed";
  } else if (sim.state !== "IDLE") {
    timerLabel = "STATE";
    timerValue = meta.label;
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[22px] border border-white/10 bg-[#071518]">
      <div className="tech-grid absolute inset-0 opacity-60" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 55% 45%, rgba(43,181,177,0.12), transparent 62%)",
        }}
      />

      <div className="relative flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="label-mono text-white/50">
          Digital twin <span className="text-white/25">/</span> P&amp;ID WT-01
        </div>
        <div className="label-mono flex items-center gap-2 text-[9px] text-white/45">
          <span className="soft-pulse h-1.5 w-1.5 rounded-full bg-aqua" />
          {sim.tankValid ? "LT-101 valid" : "LT-101 echo lost"}
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center px-2 py-2 sm:px-4">
        <div className="relative w-full" style={{ aspectRatio: `${SCENE.w} / ${SCENE.h}` }}>
          <PlantScene
            tankPct={sim.tankPct}
            sourcePct={sim.sourcePct}
            pumpOn={sim.pumpOn}
            flowing={sim.pumpOn && sim.flowLpm > 3}
            state={sim.state}
            echoFault={sim.echoFaultRemainingS > 0}
            className="absolute inset-0 h-full w-full"
          />

          {/* Tank readout sits on the vessel like a sight-glass scale */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-[78.3%] top-[24.4%] -translate-x-1/2 -translate-y-1/2"
          >
            <div className="label-mono whitespace-nowrap text-[8px] text-aqua/85 sm:text-[9px]">
              Tank · LT-101
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute left-[78.3%] top-[46%] -translate-x-1/2 -translate-y-1/2 text-center"
          >
            <div className="nums whitespace-nowrap text-[clamp(1.45rem,3.1vw,2.7rem)] font-medium leading-none tracking-[-0.03em] text-white [text-shadow:0_2px_16px_rgba(0,0,0,0.65)]">
              {sim.tankPct.toFixed(1)}
              <span className="ml-0.5 text-[0.48em] font-normal text-white/70">%</span>
            </div>
            <div className="label-mono mt-1.5 whitespace-nowrap text-[8px] tracking-[0.12em] text-white/55">
              {litres.toFixed(1)} / 120 L
            </div>
          </div>

          <div
            aria-hidden
            className="pointer-events-none absolute left-[79.2%] hidden -translate-y-1/2 sm:block"
            style={{ top: stopTop }}
          >
            <span className="label-mono whitespace-nowrap text-[8px] tracking-[0.1em] text-[#a9f2ea]/80">
              stop 90
            </span>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute left-[79.2%] hidden -translate-y-1/2 sm:block"
            style={{ top: startTop }}
          >
            <span className="label-mono whitespace-nowrap text-[8px] tracking-[0.1em] text-white/60">
              start 20
            </span>
          </div>

          {/* Sump readout */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-[21.2%] top-[73%] -translate-x-1/2"
          >
            <div className="label-mono whitespace-nowrap text-[8px] text-amber/85 sm:text-[9px]">
              Sump · LT-102
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute left-[21.2%] top-[82.6%] -translate-x-1/2 -translate-y-1/2 text-center"
          >
            <div className="nums whitespace-nowrap text-[clamp(1.05rem,2.2vw,1.75rem)] font-medium leading-none text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.65)]">
              {sim.sourcePct.toFixed(0)}
              <span className="ml-0.5 text-[0.55em] font-normal text-white/65">%</span>
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute left-[21.2%] top-[89.6%] -translate-x-1/2"
          >
            <div className="label-mono whitespace-nowrap text-[7.5px] tracking-[0.1em] text-white/45">
              {sim.supplyFailed ? "make-up cut" : "make-up 18 L/min"}
            </div>
          </div>

          {/* P-101 tag */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-[57%] top-[77%] hidden -translate-x-1/2 sm:block"
          >
            <div className="label-mono whitespace-nowrap text-[8px] text-white/45">
              P-101 · 0.37 kW
            </div>
          </div>
        </div>
      </div>

      <div className="relative grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/20">
        <div className="px-3 py-2.5 sm:px-4">
          <div className="label-mono text-[8px] text-white/40">K1 relay</div>
          <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-white/85">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sim.relayOn ? "bg-[#8de3a4] shadow-[0_0_8px_rgba(141,227,164,0.7)]" : "bg-white/20"
              }`}
            />
            {sim.relayOn ? "ENERGISED" : "OFF"}
          </div>
        </div>
        <div className="px-3 py-2.5 sm:px-4">
          <div className="label-mono text-[8px] text-white/40">FT-101 flow</div>
          <div className="nums mt-1 font-mono text-[11px] text-white/85">
            {sim.measuredFlowLpm.toFixed(1)} <span className="text-white/40">L/min</span>
          </div>
        </div>
        <div className="px-3 py-2.5 sm:px-4">
          <div className="label-mono text-[8px] text-white/40">{timerLabel}</div>
          <div className="nums mt-1 font-mono text-[11px] text-white/85">{timerValue}</div>
        </div>
      </div>
    </div>
  );
}
