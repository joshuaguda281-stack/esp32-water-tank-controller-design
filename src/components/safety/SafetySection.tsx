import { memo } from "react";
import { Check, Play, RotateCw, X } from "lucide-react";
import { SectionIntro } from "@/components/ui";
import { FMEA, FRAMEWORKS, REQUIREMENTS } from "@/data/engineering";
import type { PlantSim } from "@/hooks/usePlantSim";
import { CTRL } from "@/sim/engine";
import { cn } from "@/utils/cn";

type Tone = "pass" | "fail" | "pending";

interface EvidenceCheck {
  key: string;
  label: string;
  tone: Tone;
  note: string;
  hint: string;
}

const REQ_CHECKS: Record<string, string[]> = {
  "R-01": ["R1"],
  "R-02": ["R2"],
  "R-03": ["R3a", "R3b"],
  "R-04": ["R4"],
  "R-05": ["R5"],
  "D-01": ["R6"],
  "D-02": ["R7"],
};

const TONE_BADGE: Record<Tone, string> = {
  pass: "border-[#8de3a4]/25 bg-[#8de3a4]/10 text-[#b8f2c5]",
  fail: "border-coral/35 bg-coral/10 text-[#ffb3a4]",
  pending: "border-white/10 bg-white/[0.03] text-white/35",
};

function fmtLevel(value: number | null, digits = 1): string {
  return value === null || !Number.isFinite(value) ? "—" : `${value.toFixed(digits)} %`;
}

function buildChecks(sim: PlantSim): EvidenceCheck[] {
  const t = sim.trace;
  const step = (key: string) => sim.test?.steps.find((s) => s.key === key);
  const failedTest = (key: string) => step(key)?.result === "fail";
  const toneFor = (key: string, live: boolean): Tone =>
    live ? "pass" : failedTest(key) ? "fail" : "pending";
  const failNote = (key: string, fallback: string) => step(key)?.note || fallback;

  const startLive =
    t.startObserved && t.lastStartLevel !== null && t.lastStartLevel <= CTRL.startPct;
  const stopLive = t.stopObserved && t.lastStopLevel !== null && t.lastStopLevel >= CTRL.stopPct;

  return [
    {
      key: "R1",
      label: "Start below 20 %",
      tone: toneFor("R1", startLive),
      note: startLive
        ? `LT-101 ${fmtLevel(t.lastStartLevel)} at start · 0.6 s debounce met`
        : failNote("R1", "start threshold check failed in the last sequence run"),
      hint: "Draw the tank to 15 %, or run the acceptance sequence.",
    },
    {
      key: "R2",
      label: "Stop at 90 %",
      tone: toneFor("R2", stopLive),
      note: stopLive
        ? `LT-101 ${fmtLevel(t.lastStopLevel)} at stop · 0.6 s debounce met`
        : failNote("R2", "stop threshold check failed in the last sequence run"),
      hint: "Let the pump fill to 90 %, or run the acceptance sequence.",
    },
    {
      key: "R3a",
      label: "MIN_ON prevents an early stop",
      tone: toneFor("R3a", t.holdMinOnObserved),
      note: t.holdMinOnObserved
        ? "stop request held until run time reached 20.0 s"
        : failNote("R3a", "MIN_ON hold was not observed"),
      hint: "While filling early, force Tank → 92 %. Stop stays blocked for 20 s.",
    },
    {
      key: "R3b",
      label: "MIN_OFF prevents an early restart",
      tone: toneFor("R3b", t.holdMinOffObserved),
      note: t.holdMinOffObserved
        ? "restart held until off time reached 15.0 s"
        : failNote("R3b", "MIN_OFF hold was not observed"),
      hint: "Just after a stop, force Tank → 15 %. Restart waits 15 s.",
    },
    {
      key: "R4",
      label: "Empty source stops the pump",
      tone: toneFor("R4", t.dryStopObserved),
      note: t.dryStopObserved
        ? `trip at LT-102 ${fmtLevel(t.lastDrySourcePct)} · relay OFF immediately, MIN_ON overridden`
        : failNote("R4", "dry-source trip was not observed"),
      hint: "Press Sump → 3 % while the pump is filling, or run the sequence.",
    },
    {
      key: "R5",
      label: "Level streams on the serial monitor",
      tone: toneFor("R5", t.telemetryObserved),
      note: t.telemetryObserved
        ? "structured [LEVEL] lines every 2 s at 115200 8N1"
        : failNote("R5", "no serial level line was observed"),
      hint: "Telemetry starts with the first 2 s tick.",
    },
    {
      key: "R6",
      label: "Echo loss fails safe",
      tone: toneFor("R6", t.sensorFaultObserved),
      note: t.sensorFaultObserved
        ? "invalid ≥ 1.0 s → SENSOR_FAULT, relay OFF; resumes after 1.5 s valid"
        : failNote("R6", "echo-fault response was not observed"),
      hint: "Inject Echo fault 6 s, or run the acceptance sequence.",
    },
    {
      key: "R7",
      label: "E-stop fails safe and latches",
      tone: toneFor("R7", t.estopObserved),
      note: t.estopObserved
        ? "relay OFF immediately · latched · RESET only after mushroom release"
        : failNote("R7", "E-stop check failed in the last sequence run"),
      hint: "Press Emergency stop — or run the acceptance sequence.",
    },
  ];
}

function CheckIcon({ tone }: { tone: Tone }) {
  return (
    <span
      className={cn(
        "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border",
        tone === "pass"
          ? "border-[#8de3a4]/40 bg-[#8de3a4]/15 text-[#8de3a4]"
          : tone === "fail"
            ? "border-coral/40 bg-coral/15 text-coral"
            : "border-white/15 text-white/25",
      )}
    >
      {tone === "pass" ? (
        <Check size={11} aria-hidden="true" />
      ) : tone === "fail" ? (
        <X size={11} aria-hidden="true" />
      ) : (
        <span className="h-1 w-1 rounded-full bg-current" />
      )}
    </span>
  );
}

/* ───────────────────────── static, memoized blocks ───────────────────────── */

const FrameworkCards = memo(function FrameworkCards() {
  return (
    <div className="flex h-full min-w-0 flex-col rounded-[22px] border border-white/10 bg-white/[0.025] p-5 sm:p-6 lg:col-span-5">
      <div className="label-mono text-white/45">Frameworks applied</div>
      <p className="mt-2.5 text-[12px] leading-relaxed text-white/40">
        This is not a random collection of thresholds. The design borrows its structure from
        recognised practice so another engineer can audit it.
      </p>
      <div className="mt-4 space-y-2.5">
        {FRAMEWORKS.map((framework) => (
          <div key={framework.code} className="rounded-xl border border-white/10 px-3.5 py-3">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-[9px] tracking-[0.08em] text-aqua/85">
                {framework.code}
              </span>
              <span className="text-[13px] font-medium text-white/85">{framework.name}</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/45">{framework.how}</p>
          </div>
        ))}
      </div>
    </div>
  );
});

const FmeaTable = memo(function FmeaTable() {
  return (
    <div className="overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.025]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6">
        <div className="label-mono text-white/45">Failure Mode & Effects Analysis · indicative</div>
        <div className="label-mono text-[8px] text-white/30">RPN = S × O × D · IEC 60812 method</div>
      </div>
      <div className="scroll-dark w-full max-w-full overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse text-left">
          <thead>
            <tr className="border-y border-white/10">
              {["ID", "Item · failure mode", "Effect", "S", "O", "D", "RPN", "Detection & control"].map(
                (heading) => (
                  <th
                    key={heading}
                    className="label-mono px-4 py-2.5 font-medium text-white/35 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6"
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {FMEA.map((row) => {
              const rpn = row.severity * row.occurrence * row.detection;
              const rpnTone =
                rpn >= 45
                  ? "border-coral/35 bg-coral/10 text-[#ffb3a4]"
                  : rpn >= 35
                    ? "border-amber/35 bg-amber/10 text-amber"
                    : "border-[#8de3a4]/25 bg-[#8de3a4]/10 text-[#b8f2c5]";
              return (
                <tr key={row.id} className="border-b border-white/[0.06] align-top last:border-b-0">
                  <td className="px-4 py-3.5 pl-5 font-mono text-[10px] text-white/45 sm:pl-6">
                    {row.id}
                  </td>
                  <td className="max-w-[20ch] px-4 py-3.5">
                    <div className="font-mono text-[9px] tracking-[0.08em] text-white/35">
                      {row.item}
                    </div>
                    <div className="mt-1 text-[12px] font-medium leading-snug text-white/80">
                      {row.failure}
                    </div>
                  </td>
                  <td className="max-w-[20ch] px-4 py-3.5 text-[12px] leading-snug text-white/50">
                    {row.effect}
                  </td>
                  {[row.severity, row.occurrence, row.detection].map((value, index) => (
                    <td
                      key={index}
                      className="nums px-4 py-3.5 text-center font-mono text-[11px] text-white/65"
                    >
                      {value}
                    </td>
                  ))}
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        "nums inline-flex rounded-md border px-2 py-1 font-mono text-[10px]",
                        rpnTone,
                      )}
                    >
                      {rpn}
                    </span>
                  </td>
                  <td className="max-w-[46ch] px-4 py-3.5 pr-5 text-[12px] leading-relaxed text-white/55 sm:pr-6">
                    {row.control}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-white/10 px-5 py-4 font-mono text-[9.5px] leading-relaxed text-white/30 sm:px-6">
        Scores are a prototype-level judgement, not a certified FMEDA. The pattern matters more than
        the numbers: every high-severity failure has at least one control that does not depend on
        the ESP32. FM-05 (sensor stuck high) is the known gap in rev A — the high-high float S3 and
        an overflow pipe are the mitigation until rev B adds a stuck-value watchdog.
      </p>
    </div>
  );
});

const HonestyCards = memo(function HonestyCards() {
  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <div className="rounded-[22px] border border-white/10 bg-white/[0.025] p-5 sm:p-6">
        <div className="label-mono text-[#8de3a4]/80">Verified on this page</div>
        <ul className="mt-4 space-y-2.5">
          {[
            "The same state machine, thresholds, debounce times and hard timers as the sketch — exercised against forced level, source, echo and E-stop events.",
            "Guard behaviour under edge cases: premature stop requests, premature restart requests, dry source, echo loss and a latched emergency stop.",
            "The serial reporting format and rate (115200 8N1, [LEVEL] every 2 s, event lines on every transition).",
          ].map((line) => (
            <li key={line} className="flex gap-2.5 text-[12.5px] leading-relaxed text-white/55">
              <Check size={13} className="mt-[3px] shrink-0 text-[#8de3a4]" aria-hidden="true" />
              {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[22px] border border-amber/20 bg-amber/[0.045] p-5 sm:p-6">
        <div className="label-mono text-amber/85">Still needs a bench & a competent person</div>
        <ul className="mt-4 space-y-2.5">
          {[
            "Real echo behaviour: foam, condensation, splash and sensor mounting. The twin's noise model is deliberately kind.",
            "Contactor pick-up and drop-out timing, actual YF-S201 pulses, and a dry-run test that you are willing to let the real pump survive.",
            "Protective-device tests: RCD trip button, PE continuity, overload setting against the pump nameplate, E-stop coil-chain proof test.",
            "Mains installation, enclosure ingress rating and local compliance sign-off. This page cannot substitute for any of them.",
          ].map((line) => (
            <li key={line} className="flex gap-2.5 text-[12.5px] leading-relaxed text-white/60">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber/80" />
              {line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
});

/* ───────────────────────────────── section ───────────────────────────────── */

export function SafetySection({ sim }: { sim: PlantSim }) {
  const checks = buildChecks(sim);
  const byKey = new Map(checks.map((check) => [check.key, check]));
  const observed = checks.filter((check) => check.tone === "pass").length;
  const failed = checks.filter((check) => check.tone === "fail").length;
  const testActive = sim.test?.active === true;
  const summary = sim.test?.summary ?? null;

  const evidenceFor = (ids: string[]) => {
    const selected = ids
      .map((id) => byKey.get(id))
      .filter((check): check is EvidenceCheck => Boolean(check));
    const tone: Tone = selected.every((check) => check.tone === "pass")
      ? "pass"
      : selected.some((check) => check.tone === "fail")
        ? "fail"
        : "pending";
    const text =
      tone === "pass"
        ? selected.map((check) => check.note).join(" · ")
        : tone === "fail"
          ? selected
              .filter((check) => check.tone !== "pass")
              .map((check) => check.key)
              .join(" · ") + " did not pass in the last sequence run"
          : `Awaiting live evidence: ${selected
              .filter((check) => check.tone !== "pass")
              .map((check) => check.key)
              .join(" · ")}`;
    return { tone, text };
  };

  return (
    <section
      id="safety"
      className="relative scroll-mt-16 overflow-hidden bg-ink py-20 text-[#E9F0EA] sm:py-28"
    >
      <div className="tech-grid pointer-events-none absolute inset-0 opacity-50" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 15% 0%, rgba(43,181,177,0.16), transparent 65%)",
        }}
      />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="06"
          dark
          kicker="Verification, safety & standards"
          title={
            <>
              Prove it first.
              <br />
              <span className="text-white/45">Then trust it.</span>
            </>
          }
          lead={
            <>
              Safety is not the good behaviour you test. It is the behaviour that remains when a
              sensor lies, a wire breaks or someone presses the wrong button. This register turns
              each requirement into live evidence from the bench above, and the sequencer runs the
              ugly cases for you.
            </>
          }
        />

        <div className="grid gap-4 lg:grid-cols-12">
          {/* commissioning register */}
          <div className="min-w-0 rounded-[22px] border border-white/10 bg-white/[0.025] p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="label-mono text-white/45">Commissioning register · live evidence</div>
                <div className="nums mt-2 text-[26px] font-medium leading-none tracking-[-0.03em] text-white">
                  {observed}
                  <span className="text-[0.55em] font-normal text-white/35"> / {checks.length}</span>
                  <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.12em] text-white/35">
                    checks observed
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => sim.runAcceptance()}
                disabled={testActive}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[12px] font-medium transition-colors",
                  testActive
                    ? "cursor-wait bg-white/10 text-white/55"
                    : "bg-aqua text-ink hover:bg-[#89eae2]",
                )}
                title="Forces every edge case at sim speed ×10. Operator controls lock while it runs."
              >
                {testActive ? (
                  <RotateCw size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Play size={13} aria-hidden="true" />
                )}
                {testActive
                  ? "Sequence running…"
                  : summary
                    ? "Run acceptance again"
                    : "Run acceptance sequence"}
              </button>
            </div>

            <p className="mt-4 max-w-[62ch] text-[12.5px] leading-relaxed text-white/50">
              The sequencer does not read the source: it drives the simulated plant through a soft
              reboot, a draw-down, a premature stop request, a premature restart request, a dry
              source, an E-stop under load and an echo dropout. It runs at ×10 and returns every
              control to you afterwards. You can also earn each tick by hand with the field
              scenarios.
            </p>

            {testActive ? (
              <div className="mt-4 rounded-xl border border-[#c8b6ff]/25 bg-[#c8b6ff]/[0.06] px-3.5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="label-mono text-[9px] text-[#c8b6ff]">Sequence in progress</span>
                  <span className="font-mono text-[9px] text-white/35">sim speed ×10</span>
                </div>
                <div className="mt-1.5 font-mono text-[10.5px] text-white/65">
                  {sim.test?.progress}
                </div>
              </div>
            ) : summary ? (
              <div
                className={cn(
                  "mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border px-3.5 py-2.5 font-mono text-[10px]",
                  failed > 0
                    ? "border-coral/30 bg-coral/[0.07] text-[#ffb3a4]"
                    : "border-[#8de3a4]/25 bg-[#8de3a4]/[0.06] text-[#b8f2c5]",
                )}
              >
                <span>Last acceptance run · {summary}</span>
                <span className="text-white/35">sequence notes below</span>
              </div>
            ) : (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 font-mono text-[9px] text-white/35">
                <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                No acceptance run yet this session
              </div>
            )}

            <div className="mt-5 grid gap-x-6 gap-y-4 border-t border-white/10 pt-5 sm:grid-cols-2">
              {checks.map((check) => (
                <div key={check.key} className="flex gap-2.5">
                  <CheckIcon tone={check.tone} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-mono text-[9px] text-white/30">{check.key}</span>
                      <span
                        className={cn(
                          "text-[12.5px] font-medium leading-snug",
                          check.tone === "pass" ? "text-white/85" : "text-white/55",
                        )}
                      >
                        {check.label}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-white/40">
                      {check.tone === "pass" || check.tone === "fail" ? check.note : check.hint}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-5 border-t border-white/10 pt-4 font-mono text-[9px] leading-relaxed text-white/30">
              Evidence is live for this browsing session only. Nothing is uploaded or stored. The
              register reflects simulated plant behaviour; bench results must still be recorded
              separately for a real installation.
            </p>
          </div>

          <FrameworkCards />
        </div>

        {/* requirements traceability */}
        <div className="mt-4 overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.025]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6">
            <div className="label-mono text-white/45">Requirements traceability · V-model</div>
            <div className="label-mono text-[8px] text-white/30">
              requirement → design response → verification → live evidence
            </div>
          </div>
          <div className="scroll-dark w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[1020px] border-collapse text-left">
              <thead>
                <tr className="border-y border-white/10">
                  {["ID", "Requirement", "Design response", "Verification method", "Live evidence"].map(
                    (heading) => (
                      <th
                        key={heading}
                        className="label-mono px-4 py-2.5 font-medium text-white/35 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6"
                      >
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {REQUIREMENTS.map((row) => {
                  const evidence = evidenceFor(REQ_CHECKS[row.id] ?? []);
                  return (
                    <tr key={row.id} className="border-b border-white/[0.06] align-top last:border-b-0">
                      <td className="px-4 py-4 pl-5 sm:pl-6">
                        <span
                          className={cn(
                            "rounded-md border px-2 py-1 font-mono text-[9.5px]",
                            row.derived
                              ? "border-[#c8b6ff]/25 bg-[#c8b6ff]/10 text-[#d6c9ff]"
                              : "border-aqua/25 bg-aqua/10 text-aqua",
                          )}
                        >
                          {row.id}
                        </span>
                      </td>
                      <td className="max-w-[22ch] px-4 py-4 text-[12.5px] font-medium leading-snug text-white/80">
                        {row.requirement}
                      </td>
                      <td className="max-w-[44ch] px-4 py-4 text-[12px] leading-relaxed text-white/50">
                        {row.response}
                      </td>
                      <td className="max-w-[28ch] px-4 py-4 text-[12px] leading-relaxed text-white/45">
                        {row.verification}
                      </td>
                      <td className="max-w-[26ch] px-4 py-4 pr-5 sm:pr-6">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[8.5px] tracking-[0.06em]",
                            TONE_BADGE[evidence.tone],
                          )}
                        >
                          {evidence.tone === "pass" ? (
                            <Check size={9} aria-hidden="true" />
                          ) : evidence.tone === "fail" ? (
                            <X size={9} aria-hidden="true" />
                          ) : (
                            <span className="h-1 w-1 rounded-full bg-current" />
                          )}
                          {evidence.tone === "pass"
                            ? "OBSERVED"
                            : evidence.tone === "fail"
                              ? "FAILED"
                              : "PENDING"}
                        </span>
                        <p className="mt-1.5 font-mono text-[9.5px] leading-relaxed text-white/40">
                          {evidence.text}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/10 px-5 py-4 font-mono text-[9.5px] leading-relaxed text-white/30 sm:px-6">
            D-01 and D-02 are derived requirements added during the safety review: the stated
            threshold rules assume the sensors tell the truth and that someone can stop the machine.
            These two make that assumption explicit and testable.
          </p>
        </div>

        <div className="mt-4">
          <FmeaTable />
        </div>

        <HonestyCards />

        <p className="mt-8 max-w-[72ch] text-[15px] leading-relaxed text-white/45">
          A water tank controller is a small machine, but it is still a machine: it can flood a
          roof, burn a pump out, or sit silently while nobody has water. The thresholds are the easy
          part. The engineering is in the fifteen seconds of patience, the latched fault, and the
          normally-closed contact that does not care what the firmware believes.
        </p>
      </div>
    </section>
  );
}
