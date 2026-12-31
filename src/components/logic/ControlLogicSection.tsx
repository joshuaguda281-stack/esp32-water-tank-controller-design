import { Fragment, useState } from "react";
import { ST_EXCERPT } from "@/data/firmware";
import { STATE_META } from "@/data/engineering";
import { SectionIntro } from "@/components/ui";
import type { PlantSim } from "@/hooks/usePlantSim";
import type { CtrlState } from "@/sim/engine";
import { CTRL } from "@/sim/engine";
import { cn } from "@/utils/cn";

const STATE_ORDER: CtrlState[] = [
  "INIT",
  "IDLE",
  "FILLING",
  "DRY_LOCKOUT",
  "SENSOR_FAULT",
  "E_STOP",
];

const ACTIVE_DOT: Record<string, string> = {
  idle: "bg-ink/20",
  info: "bg-aqua-2",
  ok: "bg-[#3c9b62]",
  warn: "bg-amber",
  alarm: "bg-coral",
};

interface TransitionRow {
  from: CtrlState | "ANY";
  to: string;
  guard: string;
  action: string;
  tone: "normal" | "hold" | "safety" | "latch";
}

const TRANSITIONS: TransitionRow[] = [
  {
    from: "INIT",
    to: "IDLE",
    guard: "t ≥ 1.5 s ∧ LT-101, LT-102 valid ∧ median buffers full (5)",
    action: "K1 := OFF · AUTO mode",
    tone: "normal",
  },
  {
    from: "IDLE",
    to: "FILLING",
    guard: "lvl ≤ 20.0 % (0.6 s) ∧ src ≥ 5 % ∧ (now − lastStop) ≥ 15 s",
    action: "K1 := ON · run timer",
    tone: "normal",
  },
  {
    from: "IDLE",
    to: "IDLE",
    guard: "lvl ≤ 20.0 % (0.6 s) ∧ (now − lastStop) < 15 s",
    action: "hold OFF · MIN_OFF",
    tone: "hold",
  },
  {
    from: "FILLING",
    to: "IDLE",
    guard: "lvl ≥ 90.0 % (0.6 s) ∧ run ≥ 20 s",
    action: "K1 := OFF · stop debounce met",
    tone: "normal",
  },
  {
    from: "FILLING",
    to: "FILLING",
    guard: "lvl ≥ 90.0 % (0.6 s) ∧ run < 20 s",
    action: "hold ON · MIN_ON",
    tone: "hold",
  },
  {
    from: "FILLING",
    to: "DRY_LOCKOUT",
    guard: "LT-102 < 5.0 % (0.35 s) ∨ no flow after 4 s prove",
    action: "K1 := OFF · safety override",
    tone: "safety",
  },
  {
    from: "IDLE",
    to: "DRY_LOCKOUT",
    guard: "LT-102 < 5.0 % (0.35 s)",
    action: "pump inhibited",
    tone: "safety",
  },
  {
    from: "DRY_LOCKOUT",
    to: "IDLE",
    guard: "cause = SOURCE_EMPTY ∧ LT-102 ≥ 15.0 % (1.0 s) ∨ cause = NO_FLOW ∧ RESET",
    action: "re-arm · MIN_OFF enforced",
    tone: "latch",
  },
  {
    from: "ANY",
    to: "SENSOR_FAULT",
    guard: "LT-101 or LT-102 invalid / out of range for ≥ 1.0 s",
    action: "K1 := OFF · fail safe",
    tone: "safety",
  },
  {
    from: "SENSOR_FAULT",
    to: "IDLE",
    guard: "both sensors valid and stable for 1.5 s ∧ buffers full",
    action: "stay OFF until MIN_OFF allows",
    tone: "latch",
  },
  {
    from: "ANY",
    to: "E_STOP",
    guard: "S0 NC loop open (pressed, broken wire or lost wetting)",
    action: "K1 := OFF · latch · RESET only",
    tone: "safety",
  },
  {
    from: "E_STOP",
    to: "IDLE",
    guard: "S0 closed ∧ S1 RESET pressed",
    action: "clear latch · MIN_OFF still enforced",
    tone: "latch",
  },
];

function isRowLive(row: TransitionRow, state: CtrlState): boolean {
  if (row.from === "ANY") return state !== "E_STOP" && state !== "SENSOR_FAULT";
  return row.from === state;
}

/* ────────────────────────────── live ladder ────────────────────────────── */

type LadderElement =
  | { kind: "contact"; label: string; nc?: boolean; closed: boolean }
  | { kind: "coil"; tag: string; caption: string; on: boolean; prefix?: "S" | "R" };

interface LadderRow {
  id: string;
  elements: LadderElement[];
}

function buildLadder(sim: PlantSim): LadderRow[] {
  const level = sim.tankFiltered ?? (sim.tankValid ? 0 : 100);
  const source = sim.sourceFiltered ?? 0;
  const tankValid = sim.tankValid;
  const sourceValid = sim.sourceValid;

  const startReqOn =
    tankValid &&
    level <= CTRL.startPct &&
    sourceValid &&
    source >= CTRL.srcEmptyPct &&
    sim.minOffRemainingS <= 0 &&
    !sim.estopOpen;

  const tankHigh = tankValid && level >= CTRL.stopPct;
  const minOnDone = sim.state === "FILLING" && sim.runElapsedS >= CTRL.minOnS;
  const safetyOk =
    sim.state !== "SENSOR_FAULT" &&
    sim.state !== "E_STOP" &&
    sim.state !== "DRY_LOCKOUT" &&
    !sim.estopOpen;

  const s0Closed = !sim.estopOpen;
  const s2Closed = sim.sourcePct > 1.5;
  const s3Closed = sim.tankPct < CTRL.highHighPct;
  const overloadClosed = true; // F2 is not tripped in the digital twin

  return [
    {
      id: "R1",
      elements: [
        { kind: "contact", label: "LT-101 ≤ 20.0 %", closed: tankValid && level <= CTRL.startPct },
        { kind: "contact", label: "LT-102 ≥ 5.0 %", closed: sourceValid && source >= CTRL.srcEmptyPct },
        { kind: "contact", label: "MIN_OFF done", closed: sim.minOffRemainingS <= 0 },
        { kind: "contact", label: "S0 NC closed", nc: true, closed: s0Closed },
        { kind: "coil", tag: "START_REQ", caption: "start request", on: startReqOn },
      ],
    },
    {
      id: "R2",
      elements: [
        { kind: "contact", label: "START_REQ", closed: startReqOn },
        {
          kind: "coil",
          tag: "RUN",
          caption: "seal-in latch",
          on: sim.state === "FILLING",
          prefix: "S",
        },
      ],
    },
    {
      id: "R3",
      elements: [
        { kind: "contact", label: "LT-101 ≥ 90.0 %", closed: tankHigh },
        { kind: "contact", label: "MIN_ON done", closed: minOnDone },
        {
          kind: "coil",
          tag: "RUN",
          caption: "reset latch",
          on: tankHigh && minOnDone && sim.state === "FILLING",
          prefix: "R",
        },
      ],
    },
    {
      id: "R4",
      elements: [
        { kind: "contact", label: "RUN latch", closed: sim.state === "FILLING" },
        { kind: "contact", label: "SAFETY_OK", closed: safetyOk },
        { kind: "coil", tag: "K1 RELAY", caption: "GPIO26 · 5 V coil", on: sim.relayOn },
      ],
    },
    {
      id: "R5",
      elements: [
        { kind: "contact", label: "S0 NC", nc: true, closed: s0Closed },
        { kind: "contact", label: "S2 NC low sump", nc: true, closed: s2Closed },
        { kind: "contact", label: "S3 NC high-high", nc: true, closed: s3Closed },
        { kind: "contact", label: "F2 NC overload", nc: true, closed: overloadClosed },
        { kind: "contact", label: "K1A NO aux", closed: sim.relayOn },
        {
          kind: "coil",
          tag: "K1 COIL",
          caption: "24 VDC · hardwired",
          on: sim.relayOn && s0Closed && s2Closed && s3Closed && overloadClosed,
        },
      ],
    },
  ];
}

function ContactView({ element }: { element: Extract<LadderElement, { kind: "contact" }> }) {
  const wire = element.closed ? "bg-aqua/70" : "bg-white/15";
  const bar = element.closed ? "bg-aqua" : "bg-white/25";
  return (
    <div className="flex w-[102px] shrink-0 flex-col items-center px-1">
      <div className="relative flex h-6 w-full items-center justify-center">
        <span className={cn("h-px flex-1", wire)} />
        <span className={cn("h-5 w-[2.5px] shrink-0 rounded-sm", bar)} />
        <span className={cn("h-px w-[18px] shrink-0", wire)} />
        <span className={cn("h-5 w-[2.5px] shrink-0 rounded-sm", bar)} />
        <span className={cn("h-px flex-1", wire)} />
        {element.nc ? (
          <span
            className={cn(
              "absolute left-1/2 top-1/2 h-[1.5px] w-[22px] -translate-x-1/2 -translate-y-1/2 -rotate-[58deg] rounded-full",
              element.closed ? "bg-aqua/80" : "bg-white/35",
            )}
          />
        ) : null}
      </div>
      <div className="mt-1.5 text-center font-mono text-[8px] leading-[1.35] text-white/45">
        {element.label}
      </div>
    </div>
  );
}

function CoilView({ element }: { element: Extract<LadderElement, { kind: "coil" }> }) {
  return (
    <div className="flex w-[132px] shrink-0 flex-col items-center px-1">
      <div className="relative flex h-6 w-full items-center justify-center">
        <span className={cn("h-px flex-1", element.on ? "bg-aqua/70" : "bg-white/15")} />
        <span
          className={cn(
            "relative flex h-6 min-w-[44px] items-center justify-center gap-1 rounded-full border-2 px-2.5 font-mono text-[8.5px] whitespace-nowrap transition-colors",
            element.on
              ? "border-aqua bg-aqua/15 text-aqua shadow-[0_0_18px_rgba(95,222,214,0.28)]"
              : "border-white/25 text-white/40",
          )}
        >
          {element.prefix ? (
            <span
              className={cn(
                "-ml-0.5 rounded-sm border px-1 text-[7px] leading-[1.35]",
                element.on ? "border-aqua/50" : "border-white/20",
              )}
            >
              {element.prefix}
            </span>
          ) : null}
          {element.tag}
        </span>
        <span className={cn("h-px flex-1", element.on ? "bg-aqua/70" : "bg-white/15")} />
      </div>
      <div className="mt-1.5 text-center font-mono text-[8px] leading-[1.35] text-white/45">
        {element.caption}
      </div>
    </div>
  );
}

function Ladder({ sim }: { sim: PlantSim }) {
  const rows = buildLadder(sim);
  return (
    <div className="scroll-dark w-full max-w-full overflow-x-auto px-4 py-5 sm:px-6">
      <div className="min-w-[880px]">
        <div className="min-w-[880px] space-y-3.5 rounded-xl border border-white/10 bg-black/20 px-4 py-5">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center">
              <div className="w-[3px] shrink-0 self-stretch rounded-full bg-white/20" />
              <div className="flex flex-1 items-center">
                <span className="mx-2 w-5 shrink-0 font-mono text-[8px] text-white/25">
                  {row.id}
                </span>
                {row.elements.map((element, index) => (
                  <Fragment key={index}>
                    <span className="h-px min-w-[6px] flex-1 bg-white/15" />
                    {element.kind === "contact" ? (
                      <ContactView element={element} />
                    ) : (
                      <CoilView element={element} />
                    )}
                  </Fragment>
                ))}
                <span className="h-px min-w-[6px] flex-1 bg-white/15" />
              </div>
              <div className="w-[3px] shrink-0 self-stretch rounded-full bg-white/20" />
            </div>
          ))}
        </div>
        <p className="mt-3 font-mono text-[9.5px] leading-relaxed text-white/35">
          R1–R4 are the logical equivalent of the firmware state machine. R5 is the independent
          hardwired chain that can break the K1 coil even if the ESP32 is hung. Contact highlights
          follow the live plant: aqua = conducting, grey = open. &ldquo;Conducting&rdquo; is shown
          from the contact&rsquo;s own state, so an NC safety contact is aqua when it is closed.
          F2 is not tripped in the simulation.
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────────── section ───────────────────────────── */

export function ControlLogicSection({ sim }: { sim: PlantSim }) {
  const [tab, setTab] = useState<"st" | "ladder">("st");
  const meta = STATE_META[sim.state];
  const stateAge = Math.max(0, sim.clock - sim.stateSince).toFixed(1);

  return (
    <section id="logic" className="relative scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="02"
          kicker="Control design"
          title={
            <>
              A short list of rules,
              <br />
              <span className="text-ink/40">enforced twice.</span>
            </>
          }
          lead={
            <>
              One state register, six states and a small set of guards. Level rules decide{" "}
              <em className="not-italic text-ink">when</em> the pump should run; safety rules decide
              it must stop. That separation is what makes the controller predictable under fault.
            </>
          }
        />

        <div className="grid gap-4 lg:grid-cols-12">
          {/* state register */}
          <div className="min-w-0 rounded-[22px] border border-ink/10 bg-white/45 p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <div className="label-mono text-ink/45">State register · live</div>
              <div className="label-mono flex items-center gap-2 text-[8px] text-ink/35">
                <span className="h-1.5 w-1.5 rounded-full bg-teal soft-pulse" />
                FSM 1 of 6
              </div>
            </div>

            <div className="mt-4 space-y-1">
              {STATE_ORDER.map((state, index) => {
                const stateMeta = STATE_META[state];
                const active = sim.state === state;
                return (
                  <div
                    key={state}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                      active
                        ? "border-teal/25 bg-[rgba(12,106,103,0.07)]"
                        : "border-transparent",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-[3px] w-5 shrink-0 font-mono text-[9px]",
                        active ? "text-teal" : "text-ink/25",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            "font-mono text-[11px] tracking-[0.08em]",
                            active ? "text-ink" : "text-ink/50",
                          )}
                        >
                          {stateMeta.label}
                        </span>
                        {active ? (
                          <span className="label-mono shrink-0 text-[8px] text-teal">
                            active · {stateAge} s
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cn(
                          "mt-1 text-[12.5px] leading-snug",
                          active ? "text-ink/65" : "line-clamp-1 text-ink/35",
                        )}
                      >
                        {active ? meta.blurb : stateMeta.blurb}
                      </p>
                      {active ? (
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[9px]">
                          <span className="rounded-md bg-ink/[0.05] px-1.5 py-1 text-ink/55">
                            LT-101 {sim.tankFiltered !== null ? `${sim.tankFiltered.toFixed(1)} %` : "invalid"}
                          </span>
                          <span className="rounded-md bg-ink/[0.05] px-1.5 py-1 text-ink/55">
                            LT-102 {sim.sourceFiltered !== null ? `${sim.sourceFiltered.toFixed(1)} %` : "invalid"}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        active ? ACTIVE_DOT[stateMeta.tone] : "bg-ink/15",
                      )}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-ink/10 bg-paper/60 px-3.5 py-3">
              <div className="label-mono text-[8px] text-ink/35">Hard-timer view</div>
              <div className="mt-2.5 space-y-2.5">
                <div>
                  <div className="flex items-baseline justify-between gap-3 font-mono text-[10px] text-ink/60">
                    <span>MIN_ON · 20 s</span>
                    <span className="nums">
                      {sim.state === "FILLING"
                        ? sim.inMinOnHold
                          ? `holding · ${sim.minOnRemainingS.toFixed(1)} s left`
                          : sim.minOnRemainingS > 0
                            ? `${sim.runElapsedS.toFixed(1)} / 20 s`
                            : "satisfied"
                        : "idle"}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink/[0.08]">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        sim.inMinOnHold ? "bg-amber" : "bg-teal",
                      )}
                      style={{
                        width: `${sim.state === "FILLING" ? Math.min(100, (sim.runElapsedS / 20) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-3 font-mono text-[10px] text-ink/60">
                    <span>MIN_OFF · 15 s</span>
                    <span className="nums">
                      {sim.stats.stops === 0
                        ? "armed"
                        : sim.minOffRemainingS > 0 && sim.state !== "FILLING"
                          ? `holding · ${sim.minOffRemainingS.toFixed(1)} s left`
                          : "elapsed"}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink/[0.08]">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        sim.state !== "FILLING" && sim.minOffRemainingS > 0
                          ? "bg-amber"
                          : "bg-teal",
                      )}
                      style={{
                        width: `${sim.stats.stops > 0 ? Math.min(100, (sim.offElapsedS / 15) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* transitions */}
          <div className="flex min-w-0 flex-col rounded-[22px] border border-ink/10 bg-white/45 p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="label-mono text-ink/45">Transition table · guards</div>
              <div className="label-mono text-[8px] text-ink/35">
                highlighted = source state is live now
              </div>
            </div>

            <div className="scroll-light mt-4 w-full max-w-full -mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-ink/10">
                    <th className="label-mono py-2.5 pr-3 font-medium text-ink/35">From → to</th>
                    <th className="label-mono py-2.5 pr-3 font-medium text-ink/35">Guard</th>
                    <th className="label-mono py-2.5 font-medium text-ink/35">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {TRANSITIONS.map((row, index) => {
                    const live = isRowLive(row, sim.state);
                    return (
                      <tr
                        key={index}
                        className={cn(
                          "border-b border-ink/[0.06] align-top",
                          live && "bg-[rgba(12,106,103,0.055)]",
                        )}
                      >
                        <td className="py-3 pr-3">
                          <div className="flex items-start gap-2">
                            <span
                              className={cn(
                                "mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full",
                                live ? "bg-teal" : "bg-transparent",
                              )}
                            />
                            <span
                              className={cn(
                                "whitespace-nowrap font-mono text-[10.5px] leading-snug",
                                live ? "text-ink" : "text-ink/55",
                              )}
                            >
                              {row.from === "ANY" ? "ANY*" : row.from}
                              <span className="mx-1 text-ink/25">→</span>
                              {row.to}
                            </span>
                          </div>
                        </td>
                        <td
                          className={cn(
                            "py-3 pr-4 font-mono text-[10px] leading-relaxed",
                            live ? "text-ink/75" : "text-ink/50",
                          )}
                        >
                          {row.guard}
                        </td>
                        <td className="py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-md px-2 py-1 font-mono text-[9px] leading-snug",
                              row.tone === "safety"
                                ? "bg-coral/10 text-[#a8432f]"
                                : row.tone === "hold"
                                  ? "bg-amber/15 text-[#8a5b12]"
                                  : row.tone === "latch"
                                    ? "bg-ink/[0.06] text-ink/60"
                                    : "bg-teal/[0.08] text-teal",
                            )}
                          >
                            {row.action}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col gap-2 border-t border-ink/10 pt-4 font-mono text-[9.5px] leading-relaxed text-ink/40 sm:flex-row sm:items-center sm:justify-between">
              <span>
                * ANY means any non-E-stop state, unless the row says otherwise. Safety rows
                pre-empt every normal transition.
              </span>
              <span className="shrink-0 rounded-md bg-ink/[0.05] px-2 py-1 text-ink/55">
                RUN {sim.state === "FILLING" ? `${sim.runElapsedS.toFixed(1)} s` : "0.0 s"} ·
                LT-101 {sim.tankFiltered !== null ? `${sim.tankFiltered.toFixed(2)} %` : "invalid"}
              </span>
            </div>
          </div>
        </div>

        {/* implementation tabs */}
        <div className="mt-4 overflow-hidden rounded-[22px] border border-ink/10 bg-ink text-[#E9F0EA]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
            <div>
              <div className="label-mono text-white/45">
                Implementation <span className="text-white/20">/</span> same guards, two views
              </div>
              <div className="mt-1 font-mono text-[9px] text-white/25">
                The ST excerpt is the specification; the ladder is the relay-logic equivalent; the
                C++ firmware is the shipped implementation.
              </div>
            </div>
            <div
              role="tablist"
              aria-label="Control logic implementation views"
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "st"}
                onClick={() => setTab("st")}
                className={cn(
                  "rounded-md px-3 py-1.5 font-mono text-[10px] transition-colors",
                  tab === "st"
                    ? "bg-aqua text-ink"
                    : "text-white/50 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                Structured text
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "ladder"}
                onClick={() => setTab("ladder")}
                className={cn(
                  "rounded-md px-3 py-1.5 font-mono text-[10px] transition-colors",
                  tab === "ladder"
                    ? "bg-aqua text-ink"
                    : "text-white/50 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                Ladder logic · live
              </button>
            </div>
          </div>

          {tab === "st" ? (
            <pre className="scroll-dark max-h-[480px] overflow-auto p-5 font-mono text-[11px] leading-[1.75] text-white/70 sm:p-6">
              {ST_EXCERPT}
            </pre>
          ) : (
            <Ladder sim={sim} />
          )}
        </div>
      </div>
    </section>
  );
}
