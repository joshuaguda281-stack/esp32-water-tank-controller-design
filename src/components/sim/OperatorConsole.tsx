import type { CSSProperties } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { STATE_META } from "@/data/engineering";
import type { PlantSim } from "@/hooks/usePlantSim";
import { SPEED_OPTIONS, fmtClock } from "@/sim/engine";
import { cn } from "@/utils/cn";

const TONE_DOT: Record<string, string> = {
  idle: "bg-white/35",
  info: "bg-aqua",
  ok: "bg-[#8de3a4] shadow-[0_0_10px_rgba(141,227,164,0.65)]",
  warn: "bg-amber shadow-[0_0_10px_rgba(226,163,60,0.6)]",
  alarm: "bg-coral shadow-[0_0_10px_rgba(226,101,79,0.7)]",
};

function IoRow({
  name,
  value,
  dot,
  valueClass,
}: {
  name: string;
  value: string;
  dot: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-white/40">
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
        {name}
      </span>
      <span className={cn("nums font-mono text-[10.5px] text-white/80", valueClass)}>{value}</span>
    </div>
  );
}

const SCENARIO_BTN =
  "rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left text-[11px] font-medium leading-tight text-white/80 transition-colors hover:border-aqua/40 hover:bg-aqua/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-white/[0.03]";

export function OperatorConsole({ sim }: { sim: PlantSim }) {
  const meta = STATE_META[sim.state];
  const testActive = sim.test?.active === true;
  const buzzer =
    sim.state === "DRY_LOCKOUT" || sim.state === "SENSOR_FAULT" || sim.state === "E_STOP";
  const hasStopped = sim.stats.stops > 0;

  const demandFill = `${Math.min(100, (sim.demandLpm / 60) * 100)}%`;

  const minOnElapsed = sim.state === "FILLING" ? Math.min(20, sim.runElapsedS) : 0;
  const minOnPct = (minOnElapsed / 20) * 100;
  const minOnText =
    sim.state === "FILLING"
      ? sim.inMinOnHold
        ? `held · ${sim.minOnRemainingS.toFixed(1)} s left`
        : sim.minOnRemainingS > 0
          ? `armed · ${minOnElapsed.toFixed(1)} / 20 s`
          : "satisfied"
      : "idle";

  const minOffElapsed = hasStopped ? Math.min(15, sim.offElapsedS) : 0;
  const minOffPct = (minOffElapsed / 15) * 100;
  const minOffHeld = hasStopped && sim.minOffRemainingS > 0 && sim.state !== "FILLING";
  const minOffText = !hasStopped
    ? "armed"
    : minOffHeld
      ? `held · ${sim.minOffRemainingS.toFixed(1)} s left`
      : "elapsed";

  const s0Text = sim.estopOpen ? "OPEN" : sim.estopLatched ? "LATCHED" : "CLOSED";
  const s0Dot = sim.estopOpen
    ? "bg-coral led-blink"
    : sim.estopLatched
      ? "bg-amber"
      : "bg-[#8de3a4]";

  return (
    <div className="flex h-full flex-col rounded-[22px] border border-white/10 bg-white/[0.025] p-4 sm:p-5">
      {/* header */}
      <div className="flex items-center justify-between gap-3">
        <div className="label-mono flex items-center gap-2 text-white/50">
          Operator station
          <span className="rounded-full border border-aqua/25 bg-aqua/10 px-2 py-0.5 text-[8px] tracking-[0.14em] text-aqua">
            AUTO
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="nums font-mono text-[10px] text-white/40">{fmtClock(sim.clock)}</span>
          <button
            type="button"
            onClick={() => sim.setRunning(!sim.running)}
            disabled={testActive}
            aria-label={sim.running ? "Pause simulation" : "Resume simulation"}
            title={sim.running ? "Pause simulation" : "Resume simulation"}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-white/60 transition-colors hover:border-aqua/40 hover:text-white disabled:opacity-30"
          >
            {sim.running ? <Pause size={12} /> : <Play size={12} />}
          </button>
        </div>
      </div>

      {/* state banner */}
      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.035] p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", TONE_DOT[meta.tone])} />
            <span className="text-[19px] font-medium leading-none tracking-[-0.01em] text-white">
              {meta.label}
            </span>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-md border px-2 py-1 font-mono text-[9px] tracking-[0.08em]",
              sim.relayOn
                ? "border-[#8de3a4]/25 bg-[#8de3a4]/10 text-[#b8f2c5]"
                : "border-white/10 bg-white/[0.02] text-white/45",
            )}
          >
            K1 {sim.relayOn ? "ON" : "OFF"}
          </span>
        </div>
        <p className="mt-2.5 text-[12.5px] leading-snug text-white/55">{meta.blurb}</p>
      </div>

      {testActive ? (
        <div className="mt-3 rounded-xl border border-[#c8b6ff]/25 bg-[#c8b6ff]/[0.06] px-3 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="label-mono text-[9px] text-[#c8b6ff]">Acceptance sequence running</span>
            <span className="font-mono text-[9px] text-white/40">speed ×10</span>
          </div>
          <div className="mt-1.5 text-[12px] text-white/70">{sim.test?.progress}</div>
          <p className="mt-1.5 text-[11px] leading-snug text-white/40">
            Operator controls are locked. The sequencer is forcing edge cases; watch the serial log
            and the commissioning register.
          </p>
        </div>
      ) : null}

      {/* hard timers */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-white/10 px-3 py-2.5">
          <div className="label-mono text-[8px] text-white/40">Min run · 20 s</div>
          <div className="nums mt-1.5 whitespace-nowrap font-mono text-[10px] text-white/70">
            {minOnText}
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-150",
                sim.inMinOnHold ? "bg-amber" : sim.state === "FILLING" ? "bg-aqua" : "bg-white/20",
              )}
              style={{ width: `${minOnPct}%` }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-white/10 px-3 py-2.5">
          <div className="label-mono text-[8px] text-white/40">Min off · 15 s</div>
          <div className="nums mt-1.5 whitespace-nowrap font-mono text-[10px] text-white/70">
            {minOffText}
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-150",
                minOffHeld ? "bg-amber" : hasStopped ? "bg-aqua" : "bg-white/20",
              )}
              style={{ width: `${minOffPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* live I/O summary */}
      <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 border-t border-white/10 pt-4 font-mono text-[10.5px]">
        <IoRow
          name="LT-101"
          value={sim.tankValid && sim.tankFiltered !== null ? `${sim.tankFiltered.toFixed(1)} %` : "INVALID"}
          dot={sim.tankValid ? "bg-[#8de3a4]" : "bg-coral led-blink"}
        />
        <IoRow
          name="S0"
          value={s0Text}
          dot={s0Dot}
          valueClass={sim.estopOpen || sim.estopLatched ? "text-[#ffb3a4]" : "text-white/80"}
        />
        <IoRow
          name="LT-102"
          value={sim.sourceFiltered !== null ? `${sim.sourceFiltered.toFixed(1)} %` : "INVALID"}
          dot={sim.sourceValid ? "bg-[#8de3a4]" : "bg-coral led-blink"}
        />
        <IoRow
          name="K1"
          value={sim.relayOn ? "ON" : "OFF"}
          dot={sim.relayOn ? "bg-aqua" : "bg-white/20"}
        />
        <IoRow
          name="FT-101"
          value={`${sim.measuredFlowLpm.toFixed(1)} L/m`}
          dot={sim.measuredFlowLpm > 2 ? "bg-aqua" : "bg-white/20"}
        />
        <IoRow
          name="M-101"
          value={sim.pumpOn ? "RUN" : "OFF"}
          dot={sim.pumpOn ? "bg-[#8de3a4]" : "bg-white/20"}
        />
        <IoRow
          name="BZ-101"
          value={buzzer ? "ALARM" : "OFF"}
          dot={buzzer ? "bg-coral led-blink" : "bg-white/20"}
          valueClass={buzzer ? "text-[#ffb3a4]" : undefined}
        />
        <IoRow
          name="TX"
          value={`${sim.serial.length} ln`}
          dot="bg-[#c8b6ff]/70"
        />
      </div>

      {/* controls */}
      <div className="mt-4 border-t border-white/10 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="label-mono text-white/40">Demand · draw from tank</span>
          <span className="nums font-mono text-[11px] text-white/80">
            {sim.demandLpm.toFixed(1)} <span className="text-white/35">L/min</span>
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={60}
          step={0.6}
          value={Number(sim.demandLpm.toFixed(1))}
          onChange={(event) => sim.setDemandLpm(Number(event.target.value))}
          disabled={testActive}
          className="range mt-3 disabled:opacity-40"
          style={{ "--fill": demandFill } as CSSProperties}
          aria-label="Simulated draw from the tank in litres per minute"
        />
        <div className="mt-1.5 flex justify-between font-mono text-[9px] text-white/30">
          <span>0</span>
          <span>household 8–12</span>
          <span>60</span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="label-mono text-white/40">Sim speed</span>
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-1">
            {SPEED_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => sim.setSpeed(option)}
                disabled={testActive}
                className={cn(
                  "rounded-md px-2.5 py-1 font-mono text-[10px] transition-colors disabled:opacity-40",
                  Math.round(sim.speed) === option
                    ? "bg-aqua text-ink"
                    : "text-white/50 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                {option}×
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1.5 font-mono text-[9px] leading-relaxed text-white/30">
          Sim seconds per real second. Controller timers stay in plant time.
        </p>
      </div>

      {/* field scenarios */}
      <div className="mt-4 border-t border-white/10 pt-4">
        <div className="label-mono flex items-center justify-between text-white/40">
          Field scenarios
          <span className="text-white/25">inject → observe</span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            className={SCENARIO_BTN}
            onClick={() => sim.drawTo(15)}
            disabled={testActive}
            title="Force the tank below the 20 % start threshold"
          >
            Tank → 15 %
          </button>
          <button
            type="button"
            className={SCENARIO_BTN}
            onClick={() => sim.fillTo(92)}
            disabled={testActive}
            title="Force the tank above the 90 % stop threshold"
          >
            Tank → 92 %
          </button>
          <button
            type="button"
            className={SCENARIO_BTN}
            onClick={() => sim.cutSource()}
            disabled={testActive}
            title="Stop make-up inflow; the sump drains while the pump runs"
          >
            Cut make-up
          </button>
          <button
            type="button"
            className={SCENARIO_BTN}
            onClick={() => sim.sumpEmpty()}
            disabled={testActive}
            title="Force the sump to 3 % and cut inflow — tests dry-source protection"
          >
            Sump → 3 %
          </button>
          <button
            type="button"
            className={SCENARIO_BTN}
            onClick={() => sim.injectEchoFault()}
            disabled={testActive}
            title="Lose the LT-101 echo for 6 simulated seconds"
          >
            Echo fault 6 s
          </button>
          <button
            type="button"
            className={cn(SCENARIO_BTN, "border-aqua/20 text-aqua/90")}
            onClick={() => sim.restoreSource()}
            disabled={testActive}
            title="Refill the sump, restore inflow and clear an injected echo fault"
          >
            Restore source
          </button>
        </div>
      </div>

      {/* E-stop & reset */}
      <div className="mt-4 border-t border-white/10 pt-4">
        <div className="grid grid-cols-[1.1fr_0.9fr] gap-2">
          <button
            type="button"
            onClick={() => sim.toggleEstop()}
            className={cn(
              "rounded-lg px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
              sim.estopOpen
                ? "bg-[#6f2a23] text-white ring-1 ring-coral/60 hover:bg-[#82342b]"
                : "bg-coral text-[#1f0805] hover:bg-[#f07c64]",
            )}
          >
            {sim.estopOpen ? "Twist to release" : "Emergency stop"}
          </button>
          <button
            type="button"
            onClick={() => sim.resetLatch()}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/75 transition-colors hover:border-aqua/40 hover:text-white"
          >
            <RotateCcw size={12} />
            Reset latch
          </button>
        </div>
        <p className="mt-2 font-mono text-[9px] leading-relaxed text-white/35">
          {sim.estopOpen
            ? "E-stop NC loop open · coil de-energised · twist release, then RESET."
            : sim.estopLatched
              ? "E-stop latched. Press RESET to re-arm; MIN_OFF still applies."
              : "S0 closed · hardware NC chain completes the 24 V K1 coil circuit."}
        </p>
      </div>
    </div>
  );
}
