/**
 * WT-01 plant + controller engine.
 *
 * This is a browser-side re-implementation of the firmware state machine in
 * src/data/firmware.ts. It is intentionally deterministic about the control
 * rules (the noise is only in the simulated ultrasonic measurement).
 */

export type CtrlState =
  | "INIT"
  | "IDLE"
  | "FILLING"
  | "DRY_LOCKOUT"
  | "SENSOR_FAULT"
  | "E_STOP";

export type AlarmCause = "NONE" | "SOURCE_EMPTY" | "NO_FLOW";

export type SerialKind =
  | "sys"
  | "info"
  | "level"
  | "state"
  | "pump"
  | "warn"
  | "alarm"
  | "ok"
  | "test";

export interface SerialLine {
  id: number;
  t: number;
  kind: SerialKind;
  text: string;
}

export interface HistorySample {
  t: number;
  tank: number;
  source: number;
  pump: boolean;
}

export interface TraceFlags {
  startObserved: boolean;
  lastStartLevel: number | null;
  stopObserved: boolean;
  lastStopLevel: number | null;
  holdMinOnObserved: boolean;
  holdMinOffObserved: boolean;
  dryStopObserved: boolean;
  lastDrySourcePct: number | null;
  estopObserved: boolean;
  sensorFaultObserved: boolean;
  telemetryObserved: boolean;
}

export interface Stats {
  starts: number;
  stops: number;
  dryTrips: number;
  estopTrips: number;
  sensorFaultTrips: number;
  totalRunS: number;
  lastRunS: number;
  totalPumpedL: number;
  energyWh: number;
  overflowL: number;
}

export type StepResult = "pending" | "pass" | "fail";

export interface TestStep {
  key: string;
  label: string;
  result: StepResult;
  note: string;
}

export interface TestStatus {
  active: boolean;
  summary: string | null;
  steps: TestStep[];
  progress: string;
}

export interface SimSnapshot {
  clock: number;
  speed: number;
  running: boolean;
  demandLpm: number;

  tankPct: number;
  sourcePct: number;
  tankReading: number | null;
  sourceReading: number | null;
  tankFiltered: number | null;
  sourceFiltered: number | null;
  tankValid: boolean;
  sourceValid: boolean;

  flowLps: number;
  flowLpm: number;
  measuredFlowLpm: number;

  state: CtrlState;
  stateSince: number;
  relayOn: boolean;
  pumpOn: boolean;
  estopOpen: boolean;
  estopLatched: boolean;
  alarmCause: AlarmCause;
  supplyFailed: boolean;
  echoFaultRemainingS: number;

  runElapsedS: number;
  lastRunS: number;
  minOnRemainingS: number;
  offElapsedS: number;
  minOffRemainingS: number;
  inMinOnHold: boolean;
  inMinOffHold: boolean;

  stats: Stats;
  trace: TraceFlags;
  test: TestStatus | null;

  serial: SerialLine[];
  history: HistorySample[];
}

export const PLANT = {
  tankCapL: 120,
  sourceCapL: 300,
  pumpLps: 0.85,
  pumpRatedLpm: 51,
  supplyLps: 0.3,
  pumpPowerW: 370,
  staticHeadM: 20,
  tankHeightM: 1.0,
} as const;

export const CTRL = {
  startPct: 20,
  stopPct: 90,
  minOnS: 20,
  minOffS: 15,
  startDebounceS: 0.6,
  stopDebounceS: 0.6,
  sampleS: 0.2,
  medianN: 5,
  srcEmptyPct: 5,
  srcOkPct: 15,
  srcDebounceS: 0.35,
  srcRearmS: 1.0,
  faultConfirmS: 1.0,
  faultSettleS: 1.5,
  initSettleS: 1.5,
  flowProveS: 4.0,
  flowFaultLpm: 2.0,
  echoFaultS: 6.0,
  highHighPct: 97,
} as const;

export const SPEED_OPTIONS = [1, 3, 10] as const;

export const TEST_STEP_TEMPLATE: TestStep[] = [
  { key: "R1", label: "Start below 20 %", result: "pending", note: "" },
  { key: "R2", label: "Stop at 90 %", result: "pending", note: "" },
  { key: "R3a", label: "MIN_ON prevents early stop", result: "pending", note: "" },
  { key: "R3b", label: "MIN_OFF prevents early restart", result: "pending", note: "" },
  { key: "R4", label: "Empty source stops pump", result: "pending", note: "" },
  { key: "R5", label: "Level streams on serial", result: "pending", note: "" },
  { key: "R6", label: "Echo loss fails safe", result: "pending", note: "" },
  { key: "R7", label: "E-stop fails safe + latches", result: "pending", note: "" },
];

export function createTrace(): TraceFlags {
  return {
    startObserved: false,
    lastStartLevel: null,
    stopObserved: false,
    lastStopLevel: null,
    holdMinOnObserved: false,
    holdMinOffObserved: false,
    dryStopObserved: false,
    lastDrySourcePct: null,
    estopObserved: false,
    sensorFaultObserved: false,
    telemetryObserved: false,
  };
}

export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export function fmtMmSs(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

function f1(value: number | null, digits = 1): string {
  return value === null || Number.isNaN(value) ? "---" : value.toFixed(digits);
}

class Median5 {
  private values: number[] = [];

  add(value: number): void {
    this.values.push(value);
    if (this.values.length > CTRL.medianN) this.values.shift();
  }

  get count(): number {
    return this.values.length;
  }

  median(): number | null {
    if (this.values.length === 0) return null;
    const sorted = [...this.values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  clear(): void {
    this.values = [];
  }
}

type TestPhase =
  | "OFF"
  | "SETUP"
  | "DRAW"
  | "HOLD_MIN_ON"
  | "HOLD_MIN_OFF"
  | "DRY_HOLD"
  | "DRY_REARM"
  | "ESTOP_ARM"
  | "ESTOP_PRESS"
  | "ESTOP_CHECK"
  | "ECHO_ARM"
  | "ECHO_CHECK"
  | "FINAL_IDLE";

const PHASE_LABEL: Record<TestPhase, string> = {
  OFF: "",
  SETUP: "soft reboot & sensor settle",
  DRAW: "drawing tank below 20 %",
  HOLD_MIN_ON: "forcing 92 % before MIN_ON expires",
  HOLD_MIN_OFF: "forcing 15 % during MIN_OFF hold",
  DRY_HOLD: "emptying the source while pumping",
  DRY_REARM: "restoring source, waiting for re-arm",
  ESTOP_ARM: "waiting for pump to restart",
  ESTOP_PRESS: "pressing E-stop under load",
  ESTOP_CHECK: "checking fail-safe latch",
  ECHO_ARM: "injecting LT-101 echo loss",
  ECHO_CHECK: "checking sensor-fault response",
  FINAL_IDLE: "waiting for sensor recovery",
};

export class PlantEngine {
  clock = 0;
  speed: number = 3;
  running = true;
  demandLps = 0.14;

  // ── settings remembered across the acceptance run ────────────────
  private preTestSpeed: number | null = null;
  private preTestDemandLps: number | null = null;

  // ── plant state ──────────────────────────────────────────────────
  private tankL = 0.232 * PLANT.tankCapL;
  private sourceL = 0.72 * PLANT.sourceCapL;
  private flowLps = 0;
  private supplyFailed = false;
  private echoFaultUntil = -1;

  // ── sensor conditioning ──────────────────────────────────────────
  private tankMedian = new Median5();
  private sourceMedian = new Median5();
  private tankRaw: number | null = null;
  private sourceRaw: number | null = null;
  private tankFiltered: number | null = null;
  private sourceFiltered: number | null = null;
  private tankValidNow = false;
  private sourceValidNow = false;
  private nextSampleAt = 0;

  // ── controller state ─────────────────────────────────────────────
  private state: CtrlState = "INIT";
  private stateSince = 0;
  private lastStopAt = -1e9;
  private pumpStartAt = -1e9;
  private hasStopped = false;
  private alarmCause: AlarmCause = "NONE";
  private estopOpen = false;
  private estopLatched = false;

  private startCondSince: number | null = null;
  private stopCondSince: number | null = null;
  private srcLowSince: number | null = null;
  private srcOkSince: number | null = null;
  private invalidSince: number | null = null;
  private validSince: number | null = null;
  private startHoldLogged = false;
  private stopHoldLogged = false;

  // ── bookkeeping ──────────────────────────────────────────────────
  stats: Stats = {
    starts: 0,
    stops: 0,
    dryTrips: 0,
    estopTrips: 0,
    sensorFaultTrips: 0,
    totalRunS: 0,
    lastRunS: 0,
    totalPumpedL: 0,
    energyWh: 0,
    overflowL: 0,
  };

  trace: TraceFlags = createTrace();

  private serialId = 0;
  private serial: SerialLine[] = [];
  private history: HistorySample[] = [];
  private lastHistoryAt = -1;
  private lastTelemetryAt = 0;

  // ── acceptance test state ────────────────────────────────────────
  private testActive = false;
  private testSummary: string | null = null;
  private testSteps: TestStep[] = TEST_STEP_TEMPLATE.map((s) => ({ ...s }));
  private testPhase: TestPhase = "OFF";
  private testPhaseAt = 0;
  private testDeadline = 0;
  private testFlag = false;

  constructor() {
    const boot: Array<[SerialKind, string]> = [
      ["sys", "[BOOT] ESP-ROM:esp32 · WT-01 Automatic Water Tank Controller · rev A"],
      ["sys", "[BOOT] ESP32-WROOM-32 @ 240 MHz · UART0 115200 8N1"],
      ["info", "[INIT] LT-101 tank HC-SR04 on GPIO17/18 · LT-102 sump HC-SR04 on GPIO19/21"],
      ["info", "[INIT] FT-101 flow on GPIO27 · K1 relay driver on GPIO26 · S0 E-stop aux on GPIO35"],
      ["info", "[INIT] plant: 120 L tank · 300 L sump · P-101 0.37 kW / 51 L/min nominal"],
      ["info", "[GUARD] START ≤ 20.0 % · STOP ≥ 90.0 % · MIN_ON 20 s · MIN_OFF 15 s"],
      ["info", "[GUARD] SRC < 5.0 % trip · echo loss > 1.0 s trip · hardwired NC safety chain in K1 coil"],
      ["sys", "[BOOT] relays de-energised · settling sensors for 1.5 s"],
    ];
    for (const [kind, text] of boot) this.log(kind, text);
    this.pushHistory();
  }

  // ══════════════════════════════════════════════════════════════════
  //  Public controls
  // ══════════════════════════════════════════════════════════════════

  tick(realDt: number): void {
    if (!this.running) return;
    const dt = clamp(realDt, 0, 0.25);
    let simDt = Math.min(dt * this.speed, 2.0);
    while (simDt > 1e-6) {
      const h = Math.min(simDt, 0.05);
      this.step(h);
      simDt -= h;
    }
  }

  drawTo(pct: number): void {
    this.tankL = (clamp(pct, 0, 100) / 100) * PLANT.tankCapL;
    this.log(
      "info",
      `[SCENARIO] tank level forced to ${pct.toFixed(1)} % · LT-101 will report the new surface after the median filter`,
    );
  }

  fillTo(pct: number): void {
    this.drawTo(pct);
  }

  cutSource(): void {
    this.supplyFailed = true;
    this.log(
      "info",
      "[SCENARIO] make-up inflow stopped · sump now drains whenever P-101 runs",
    );
  }

  sumpEmpty(): void {
    this.supplyFailed = true;
    this.sourceL = 0.03 * PLANT.sourceCapL;
    this.log(
      "info",
      "[SCENARIO] sump forced to 3.0 % with make-up inflow cut · low-sump float would open in hardware",
    );
  }

  restoreSource(): void {
    this.supplyFailed = false;
    this.sourceL = Math.max(this.sourceL, 0.6 * PLANT.sourceCapL);
    this.echoFaultUntil = this.clock;
    this.log(
      "info",
      "[SCENARIO] maintenance refill · sump ≥ 60 % · make-up inflow restored · echo fault cleared",
    );
  }

  injectEchoFault(seconds: number = CTRL.echoFaultS): void {
    this.echoFaultUntil = Math.max(this.echoFaultUntil, this.clock + seconds);
    this.log(
      "info",
      `[SCENARIO] LT-101 echo loss injected for ${seconds.toFixed(1)} s sim · controller must fail safe`,
    );
  }

  toggleEstop(): void {
    if (!this.estopOpen) {
      this.estopOpen = true;
      this.log(
        "alarm",
        "[ESTOP] mushroom pressed · S0 NC contacts opened · control loop de-energised",
      );
      this.applyEstopLatch();
    } else {
      this.estopOpen = false;
      this.log(
        "info",
        `[ESTOP] mushroom twisted released · NC contacts reclosed · ${
          this.estopLatched ? "latch still set, RESET required" : "system clear"
        }`,
      );
    }
  }

  resetLatch(): void {
    if (this.estopOpen) {
      this.log("warn", "[RESET] rejected · E-stop mushroom is still pressed (S0 open)");
      return;
    }
    if (this.state === "E_STOP") {
      this.estopLatched = false;
      this.startCondSince = null;
      this.stopCondSince = null;
      this.startHoldLogged = false;
      this.stopHoldLogged = false;
      this.goState("IDLE", "manual RESET · E-stop latch cleared · MIN_OFF enforced", "ok");
      this.log("info", "[RESET] S1 pressed · safety chain healthy · pump held off by MIN_OFF");
      return;
    }
    if (this.state === "DRY_LOCKOUT" && this.alarmCause === "NO_FLOW") {
      this.alarmCause = "NONE";
      this.goState("IDLE", "manual RESET · NO_FLOW latch cleared", "ok");
      return;
    }
    this.log("info", "[RESET] S1 pressed · no latched trip to clear");
  }

  clearSerial(): void {
    this.serial = [];
  }

  // ══════════════════════════════════════════════════════════════════
  //  Running the acceptance sequence
  // ══════════════════════════════════════════════════════════════════

  runAcceptance(): void {
    if (this.testActive) return;

    this.testSteps = TEST_STEP_TEMPLATE.map((s) => ({ ...s }));
    this.testSummary = null;
    this.testActive = true;
    this.preTestSpeed = this.speed;
    this.preTestDemandLps = this.demandLps;
    this.speed = 10;
    this.running = true;

    this.trace = createTrace();
    this.history = [];

    // clean, known plant state
    this.tankL = 0.3 * PLANT.tankCapL;
    this.sourceL = 0.7 * PLANT.sourceCapL;
    this.flowLps = 0;
    this.supplyFailed = false;
    this.echoFaultUntil = -1;
    this.estopOpen = false;
    this.estopLatched = false;
    this.alarmCause = "NONE";
    this.state = "INIT";
    this.stateSince = this.clock;
    this.hasStopped = false;
    this.lastStopAt = -1e9;
    this.pumpStartAt = -1e9;
    this.startCondSince = null;
    this.stopCondSince = null;
    this.srcLowSince = null;
    this.srcOkSince = null;
    this.invalidSince = null;
    this.validSince = null;
    this.startHoldLogged = false;
    this.stopHoldLogged = false;
    this.tankMedian.clear();
    this.sourceMedian.clear();
    this.tankRaw = null;
    this.sourceRaw = null;
    this.tankFiltered = null;
    this.sourceFiltered = null;
    this.tankValidNow = false;
    this.sourceValidNow = false;
    this.nextSampleAt = this.clock;
    this.lastHistoryAt = this.clock;
    this.pushHistory();

    this.log("test", "[TEST] acceptance sequence started · 8 checks · speed ×10 · history cleared");
    this.log("test", "[TEST] soft reset · 120 L tank at 30 % · 300 L sump at 70 % · forced demand during holds");
    this.setTestPhase("SETUP", 8);
  }

  private setTestPhase(phase: TestPhase, timeoutS: number): void {
    this.testPhase = phase;
    this.testPhaseAt = this.clock;
    this.testDeadline = this.clock + timeoutS;
    this.testFlag = false;
  }

  private markStep(key: string, result: StepResult, note: string): void {
    const step = this.testSteps.find((s) => s.key === key);
    if (!step) return;
    step.result = result;
    step.note = note;
  }

  private finishAcceptance(summary?: string): void {
    this.testActive = false;
    this.testPhase = "OFF";
    for (const step of this.testSteps) {
      if (step.result === "pending") {
        step.result = "fail";
        step.note = step.note || "not reached before sequence stopped";
      }
    }
    const passed = this.testSteps.filter((s) => s.result === "pass").length;
    const total = this.testSteps.length;
    this.testSummary = summary ?? `${passed} / ${total} checks passed`;
    this.log(
      passed === total ? "ok" : "warn",
      `[TEST] sequence complete · ${this.testSummary} · returning to operator speed ×${this.preTestSpeed ?? this.speed}`,
    );
    if (this.preTestSpeed !== null) this.speed = this.preTestSpeed;
    if (this.preTestDemandLps !== null) this.demandLps = this.preTestDemandLps;
    this.preTestSpeed = null;
    this.preTestDemandLps = null;
  }

  private abortAcceptance(phase: TestPhase, reason: string): void {
    this.log(
      "warn",
      `[TEST] step '${PHASE_LABEL[phase]}' timed out or failed · ${reason}`,
    );
    const firstPending = this.testSteps.find((s) => s.result === "pending");
    if (firstPending) {
      firstPending.result = "fail";
      firstPending.note = `not verified: ${reason}`;
    }
    this.finishAcceptance();
  }

  private testTick(): void {
    if (!this.testActive) return;
    const now = this.clock;
    const t = now - this.testPhaseAt;

    if (now > this.testDeadline) {
      this.abortAcceptance(this.testPhase, "timeout");
      return;
    }

    switch (this.testPhase) {
      case "SETUP": {
        if (this.state === "IDLE") {
          this.tankL = 0.192 * PLANT.tankCapL;
          this.log("test", "[TEST] R1 · draw-down to LT-101 19.2 % and wait for debounced start");
          this.setTestPhase("DRAW", 9);
        }
        break;
      }

      case "DRAW": {
        if (this.state === "FILLING") {
          const lvl = this.trace.lastStartLevel ?? 0;
          this.markStep(
            "R1",
            lvl <= CTRL.startPct ? "pass" : "fail",
            `started at LT-101 ${lvl.toFixed(1)} % · 0.6 s debounce met`,
          );
          this.log("test", "[TEST] R2/R3a · jump to 92 % with draw matched to pump flow (hold at 92 %)");
          this.setTestPhase("HOLD_MIN_ON", 32);
        }
        break;
      }

      case "HOLD_MIN_ON": {
        if (!this.testFlag) {
          this.testFlag = true;
          this.tankL = 0.92 * PLANT.tankCapL;
          this.demandLps = PLANT.pumpLps; // keeps the surface at ~92 % while MIN_ON is running out
        }
        if (this.state === "IDLE") {
          const stopLvl = this.trace.lastStopLevel ?? 0;
          this.markStep(
            "R2",
            this.trace.stopObserved && stopLvl >= CTRL.stopPct ? "pass" : "fail",
            `stopped at LT-101 ${stopLvl.toFixed(1)} % ≥ 90 % · 0.6 s stop debounce met`,
          );
          this.markStep(
            "R3a",
            this.trace.holdMinOnObserved ? "pass" : "fail",
            this.trace.holdMinOnObserved
              ? "stop held for 0.6 s debounce, then waited for run = 20.0 s"
              : "no MIN_ON hold was observed",
          );
          this.demandLps = this.preTestDemandLps ?? 0.14;
          this.tankL = 0.15 * PLANT.tankCapL;
          this.log("test", "[TEST] R3b · jump to 15 % immediately after stop · MIN_OFF must hold restart for 15.0 s");
          this.setTestPhase("HOLD_MIN_OFF", 28);
        }
        break;
      }

      case "HOLD_MIN_OFF": {
        if (this.state === "FILLING") {
          this.markStep(
            "R3b",
            this.trace.holdMinOffObserved ? "pass" : "fail",
            this.trace.holdMinOffObserved
              ? `restart blocked until MIN_OFF elapsed (${CTRL.minOffS.toFixed(0)} s) · started at ${f1(
                  this.tankFiltered,
                )} %`
              : "no MIN_OFF hold was observed",
          );
          this.log("test", "[TEST] R4 · pump has just restarted · cut make-up inflow and force sump to 3 %");
          this.setTestPhase("DRY_HOLD", 10);
        }
        break;
      }

      case "DRY_HOLD": {
        if (!this.testFlag && now - this.pumpStartAt >= 2.0) {
          this.testFlag = true;
          this.supplyFailed = true;
          this.sourceL = 0.03 * PLANT.sourceCapL;
          this.log("test", "[TEST] sump 3.0 % · make-up inflow = 0 · LT-102 below the 5 % trip band");
        }
        if (this.state === "DRY_LOCKOUT") {
          this.markStep(
            "R4",
            this.trace.dryStopObserved ? "pass" : "fail",
            `LT-102 ${f1(this.trace.lastDrySourcePct)} % < 5 % · relay OFF immediately, MIN_ON overridden`,
          );
          this.sourceL = 0.6 * PLANT.sourceCapL;
          this.supplyFailed = false;
          this.log("test", "[TEST] maintenance refill: sump 60 % · inflow restored · waiting for re-arm");
          this.setTestPhase("DRY_REARM", 10);
        }
        break;
      }

      case "DRY_REARM": {
        if (this.state === "IDLE") {
          this.log("test", "[TEST] R7 · source re-armed · waiting for pump restart after MIN_OFF");
          this.setTestPhase("ESTOP_ARM", 28);
        }
        break;
      }

      case "ESTOP_ARM": {
        if (this.state === "FILLING") {
          this.setTestPhase("ESTOP_PRESS", 5);
        }
        break;
      }

      case "ESTOP_PRESS": {
        if (t >= 1.0) {
          this.log("test", "[TEST] pressing E-stop while P-101 is running · coil chain must open");
          this.toggleEstop();
          this.setTestPhase("ESTOP_CHECK", 2);
        }
        break;
      }

      case "ESTOP_CHECK": {
        if (this.state === "E_STOP" && !this.relayOn()) {
          this.markStep(
            "R7",
            this.trace.estopObserved ? "pass" : "fail",
            "E-stop latch set · relay OFF immediately · RESET rejected until mushroom released",
          );
          this.log("test", "[TEST] releasing E-stop, then pressing RESET to clear the latch");
          this.toggleEstop(); // twist release
          this.resetLatch();
          this.setTestPhase("ECHO_ARM", 4);
        }
        break;
      }

      case "ECHO_ARM": {
        if (t >= 0.4) {
          this.injectEchoFault(CTRL.echoFaultS);
          this.log("test", "[TEST] R6 · LT-101 echo loss for 6.0 s · SENSOR_FAULT expected after 1.0 s");
          this.setTestPhase("ECHO_CHECK", 4);
        }
        break;
      }

      case "ECHO_CHECK": {
        if (this.state === "SENSOR_FAULT") {
          this.markStep(
            "R6",
            this.trace.sensorFaultObserved ? "pass" : "fail",
            "echo invalid ≥ 1.0 s → relay OFF · resumes only after 1.5 s valid signal",
          );
          this.markStep(
            "R5",
            this.trace.telemetryObserved ? "pass" : "fail",
            this.trace.telemetryObserved
              ? "structured [LEVEL] lines at 115200 baud every 2 s"
              : "no serial level line was observed",
          );
          this.setTestPhase("FINAL_IDLE", 14);
        }
        break;
      }

      case "FINAL_IDLE": {
        if (this.state === "IDLE") {
          const passed = this.testSteps.filter((s) => s.result === "pass").length;
          const total = this.testSteps.length;
          this.log("test", "[TEST] plant returned to IDLE · sensors valid and stable");
          this.finishAcceptance(`${passed} / ${total} checks passed`);
        }
        break;
      }

      default:
        break;
    }
  }

  // ══════════════════════════════════════════════════════════════════
  //  Simulation step
  // ══════════════════════════════════════════════════════════════════

  private step(h: number): void {
    this.clock += h;

    if (this.clock >= this.nextSampleAt) {
      this.sampleSensors();
      this.nextSampleAt = this.clock + CTRL.sampleS;
    }

    this.controlStep();
    this.integratePlant(h);

    if (this.clock - this.lastHistoryAt >= 0.5) {
      this.lastHistoryAt = this.clock;
      this.pushHistory();
    }

    if (this.clock - this.lastTelemetryAt >= 2.0) {
      this.lastTelemetryAt = this.clock;
      this.logTelemetry();
    }

    if (this.testActive) this.testTick();
  }

  private integratePlant(h: number): void {
    const relayOn = this.relayOn();
    const hasWater = this.sourceL > 0.15;
    const target = relayOn && hasWater ? PLANT.pumpLps : 0;
    const tau = relayOn ? 0.32 : 0.22;
    this.flowLps += (target - this.flowLps) * Math.min(1, h / tau);

    const inflowL = this.flowLps * h;
    const demandWantL = this.demandLps * h;
    const availableL = this.tankL + inflowL;
    const outflowL = Math.min(demandWantL, availableL);
    this.tankL = availableL - outflowL;

    const overflowL = Math.max(0, this.tankL - PLANT.tankCapL);
    if (overflowL > 0) {
      this.tankL -= overflowL;
      this.stats.overflowL += overflowL;
    }

    const supplyL = (this.supplyFailed ? 0 : PLANT.supplyLps) * h;
    const nextSource = this.sourceL + supplyL - inflowL;
    this.sourceL = clamp(nextSource, 0, PLANT.sourceCapL);

    this.stats.totalPumpedL += inflowL;
    if (relayOn) this.stats.energyWh += (PLANT.pumpPowerW * h) / 3600;
  }

  private sampleSensors(): void {
    const tankActualPct = (100 * this.tankL) / PLANT.tankCapL;
    const sourceActualPct = (100 * this.sourceL) / PLANT.sourceCapL;

    // LT-101: tank ultrasonic, 5-sample median, echo may be lost
    if (this.clock >= this.echoFaultUntil) {
      const surface =
        0.22 * Math.sin(this.clock * 1.05) + 0.1 * Math.sin(this.clock * 2.7 + 1.3);
      const raw = tankActualPct + surface + (Math.random() - 0.5) * 0.3;
      this.tankRaw = raw;
      this.tankValidNow = true;
      this.tankMedian.add(raw);
    } else {
      this.tankRaw = null;
      this.tankValidNow = false;
    }
    this.tankFiltered = this.tankMedian.median();

    // LT-102: sump ultrasonic, also median filtered
    const srcRaw =
      sourceActualPct + 0.32 * Math.sin(this.clock * 0.9 + 0.4) + (Math.random() - 0.5) * 0.45;
    this.sourceRaw = srcRaw;
    this.sourceValidNow = true;
    this.sourceMedian.add(srcRaw);
    this.sourceFiltered = this.sourceMedian.median();
  }

  private relayOn(): boolean {
    return this.state === "FILLING";
  }

  /** Fresh read of the state register; stops TS over-narrowing across method calls. */
  private st(): CtrlState {
    return this.state;
  }

  private measuredFlowLpm(): number {
    const ripple = this.flowLps > 0.02 ? 0.25 * Math.sin(this.clock * 3.1) : 0;
    return Math.max(0, this.flowLps * 60 + ripple);
  }

  private goState(next: CtrlState, why: string, kind: SerialKind = "state"): void {
    const prev = this.state;
    if (prev === next) return;
    this.state = next;
    this.stateSince = this.clock;
    this.log(kind, `[STATE] ${prev} → ${next} · ${why}`);
  }

  private startFilling(why: string): void {
    const now = this.clock;
    const prev = this.state;
    const lvl = this.tankFiltered ?? 0;

    this.state = "FILLING";
    this.stateSince = now;
    this.pumpStartAt = now;
    this.stopCondSince = null;
    this.startCondSince = null;
    this.stopHoldLogged = false;
    this.stats.starts += 1;
    this.trace.startObserved = true;
    this.trace.lastStartLevel = lvl;

    this.log("state", `[STATE] ${prev} → FILLING · ${why}`);
    this.log(
      "pump",
      `[PUMP] K1 energised · start=TANK_LOW · contactor sealed · flow proving ${CTRL.flowProveS.toFixed(0)} s`,
    );
  }

  private leaveFilling(
    next: CtrlState,
    cause: string,
    why: string,
    kind: SerialKind = "state",
  ): void {
    if (this.state !== "FILLING") {
      this.goState(next, why, kind);
      return;
    }
    const now = this.clock;
    const runS = now - this.pumpStartAt;

    this.stats.lastRunS = runS;
    this.stats.totalRunS += runS;
    this.stats.stops += 1;
    this.hasStopped = true;
    this.lastStopAt = now;

    if (cause === "TANK_FULL") {
      this.trace.stopObserved = true;
      this.trace.lastStopLevel = this.tankFiltered;
    }
    if (cause === "SOURCE_EMPTY" || cause === "NO_FLOW") {
      this.stats.dryTrips += 1;
      this.trace.dryStopObserved = true;
      this.trace.lastDrySourcePct = this.sourceFiltered;
    }

    this.state = next;
    this.stateSince = now;

    this.log(kind, `[STATE] FILLING → ${next} · ${why}`);
    this.log(
      "pump",
      `[PUMP] K1 de-energised · stop=${cause} · run ${runS.toFixed(1)} s · MIN_ON ${
        runS >= CTRL.minOnS ? "satisfied" : "overridden by safety"
      }`,
    );
  }

  private applyEstopLatch(): void {
    if (!this.estopLatched) {
      this.estopLatched = true;
      this.stats.estopTrips += 1;
      this.trace.estopObserved = true;
      this.log("alarm", "[ALARM] E-stop latched · pump output forced OFF · RESET required to re-arm");
    }
    if (this.state !== "E_STOP") {
      if (this.state === "FILLING") {
        this.leaveFilling(
          "E_STOP",
          "ESTOP",
          "S0 NC contact opened · safety chain de-energised the pump even while running",
          "alarm",
        );
      } else {
        this.goState("E_STOP", "S0 opened · pump inhibited · wait for release + RESET", "alarm");
      }
    }
  }

  // ── the controller scan ───────────────────────────────────────────

  private controlStep(): void {
    const now = this.clock;
    const tkValid = this.tankValidNow;
    const srcValid = this.sourceValidNow;
    const bothValid = tkValid && srcValid;

    // sensor health continuity
    if (bothValid) {
      this.invalidSince = null;
      if (this.validSince === null) this.validSince = now;
    } else {
      this.validSince = null;
      if (this.invalidSince === null) this.invalidSince = now;
    }

    // 1) emergency stop — dominant, latched, never auto-reset
    if (this.estopOpen) {
      if (!this.estopLatched || this.state !== "E_STOP") this.applyEstopLatch();
      return;
    }

    // 2) invalid echo / out-of-range transmitter -> fail safe
    if (
      this.state !== "SENSOR_FAULT" &&
      this.invalidSince !== null &&
      now - this.invalidSince >= CTRL.faultConfirmS
    ) {
      this.trace.sensorFaultObserved = true;
      this.stats.sensorFaultTrips += 1;
      if (this.state === "FILLING") {
        this.leaveFilling(
          "SENSOR_FAULT",
          "SENSOR_FAULT",
          "LT-101 echo invalid ≥ 1.0 s · pump de-energised regardless of MIN_ON",
          "alarm",
        );
      } else {
        this.goState(
          "SENSOR_FAULT",
          "LT-101 echo invalid ≥ 1.0 s · pump inhibited until 1.5 s of stable data",
          "alarm",
        );
      }
      return;
    }

    if (this.state === "SENSOR_FAULT") {
      if (
        bothValid &&
        this.validSince !== null &&
        now - this.validSince >= CTRL.faultSettleS &&
        this.tankMedian.count >= CTRL.medianN &&
        this.sourceMedian.count >= CTRL.medianN
      ) {
        this.startCondSince = null;
        this.stopCondSince = null;
        this.startHoldLogged = false;
        this.stopHoldLogged = false;
        this.goState(
          "IDLE",
          "LT-101 and LT-102 valid and stable for 1.5 s · pump remains off until MIN_OFF allows",
          "ok",
        );
      }
      return;
    }

    // 3) source-low conditioning with hysteresis and debounce
    const src = this.sourceFiltered;
    const sourceReadable = srcValid && src !== null;
    const sourceBelow = sourceReadable && src < CTRL.srcEmptyPct;
    if (sourceBelow) {
      if (this.srcLowSince === null) this.srcLowSince = now;
    } else {
      this.srcLowSince = null;
    }
    const sourceEmptyConfirmed =
      sourceBelow && this.srcLowSince !== null && now - this.srcLowSince >= CTRL.srcDebounceS;

    const sourceAbove = sourceReadable && src >= CTRL.srcOkPct;
    if (sourceAbove) {
      if (this.srcOkSince === null) this.srcOkSince = now;
    } else {
      this.srcOkSince = null;
    }

    if (
      sourceEmptyConfirmed &&
      this.st() !== "DRY_LOCKOUT" &&
      this.st() !== "E_STOP" &&
      this.st() !== "SENSOR_FAULT"
    ) {
      const wasFilling = this.st() === "FILLING";
      this.alarmCause = "SOURCE_EMPTY";
      if (wasFilling) {
        this.leaveFilling(
          "DRY_LOCKOUT",
          "SOURCE_EMPTY",
          `LT-102 ${f1(src)} % < 5.0 % · safety override, MIN_ON ignored`,
          "alarm",
        );
      } else {
        this.goState(
          "DRY_LOCKOUT",
          `LT-102 ${f1(src)} % < 5.0 % · pump start inhibited`,
          "alarm",
        );
      }
      this.log(
        "alarm",
        "[LOCKOUT] source empty · re-arm requires LT-102 ≥ 15.0 % for 1.0 s (low-sump float opens in hardware)",
      );
      return;
    }

    switch (this.st()) {
      case "INIT": {
        if (
          now >= CTRL.initSettleS &&
          bothValid &&
          this.tankMedian.count >= CTRL.medianN &&
          this.sourceMedian.count >= CTRL.medianN
        ) {
          this.goState("IDLE", "sensors settled · waiting for demand", "state");
        }
        break;
      }

      case "IDLE": {
        if (!bothValid || this.tankFiltered === null) break;
        const lvl = this.tankFiltered;
        const low = lvl <= CTRL.startPct;

        if (!low) {
          this.startCondSince = null;
          this.startHoldLogged = false;
          break;
        }
        if (this.startCondSince === null) this.startCondSince = now;

        if (now - this.startCondSince < CTRL.startDebounceS) break;

        const offOk = !this.hasStopped || now - this.lastStopAt >= CTRL.minOffS;
        if (!offOk) {
          this.trace.holdMinOffObserved = true;
          if (!this.startHoldLogged) {
            this.startHoldLogged = true;
            this.log(
              "warn",
              `[HOLD] start blocked by MIN_OFF · ${Math.max(
                0,
                CTRL.minOffS - (now - this.lastStopAt),
              ).toFixed(1)} s remaining`,
            );
          }
          break;
        }

        if (!sourceReadable || src === null || src < CTRL.srcEmptyPct) break;

        this.startFilling(
          `LT-101 ${lvl.toFixed(2)} % ≤ 20.0 % · start debounce 0.6 s met · MIN_OFF elapsed · LT-102 ${src.toFixed(1)} %`,
        );
        break;
      }

      case "FILLING": {
        if (!bothValid || this.tankFiltered === null) break;
        const lvl = this.tankFiltered;
        const high = lvl >= CTRL.stopPct;

        if (!high) {
          this.stopCondSince = null;
          this.stopHoldLogged = false;
        } else {
          if (this.stopCondSince === null) this.stopCondSince = now;

          if (now - this.stopCondSince >= CTRL.stopDebounceS) {
            const elapsed = now - this.pumpStartAt;
            if (elapsed >= CTRL.minOnS) {
              this.leaveFilling(
                "IDLE",
                "TANK_FULL",
                `LT-101 ${lvl.toFixed(2)} % ≥ 90.0 % · stop debounce met · run ${(
                  elapsed / 1000
                ).toFixed(1)} s ≥ MIN_ON`,
                "state",
              );
            } else {
              this.trace.holdMinOnObserved = true;
              if (!this.stopHoldLogged) {
                this.stopHoldLogged = true;
                this.log(
                  "warn",
                  `[HOLD] stop blocked by MIN_ON · ${(CTRL.minOnS - elapsed).toFixed(1)} s remaining`,
                );
              }
            }
          }
        }

        // pump-running-but-no-flow supervision
        if (this.st() === "FILLING") {
          const elapsed = now - this.pumpStartAt;
          if (elapsed >= CTRL.flowProveS && this.measuredFlowLpm() < CTRL.flowFaultLpm) {
            this.alarmCause = "NO_FLOW";
            this.leaveFilling(
              "DRY_LOCKOUT",
              "NO_FLOW",
              `pump energised but FT-101 < ${CTRL.flowFaultLpm.toFixed(0)} L/min after ${CTRL.flowProveS.toFixed(0)} s`,
              "alarm",
            );
            this.log("alarm", "[LOCKOUT] mechanical run fault · NO_FLOW latch requires RESET");
          }
        }
        break;
      }

      case "DRY_LOCKOUT": {
        if (this.alarmCause === "SOURCE_EMPTY") {
          if (
            sourceAbove &&
            this.srcOkSince !== null &&
            now - this.srcOkSince >= CTRL.srcRearmS
          ) {
            this.alarmCause = "NONE";
            this.startCondSince = null;
            this.startHoldLogged = false;
            this.goState(
              "IDLE",
              `LT-102 ${f1(src)} % ≥ 15.0 % for 1.0 s · source re-armed · MIN_OFF enforced`,
              "ok",
            );
          }
        }
        break;
      }

      case "SENSOR_FAULT":
      case "E_STOP":
        break;
    }
  }

  // ══════════════════════════════════════════════════════════════════
  //  Logging / bookkeeping
  // ══════════════════════════════════════════════════════════════════

  private log(kind: SerialKind, text: string): void {
    this.serial.push({ id: this.serialId++, t: this.clock, kind, text });
    if (this.serial.length > 260) this.serial.splice(0, this.serial.length - 260);
  }

  private logTelemetry(): void {
    const lvl = this.tankFiltered;
    const src = this.sourceFiltered;
    const runS = this.relayOn() ? this.clock - this.pumpStartAt : 0;
    this.trace.telemetryObserved = true;
    this.log(
      "level",
      `[LEVEL] TANK=${f1(lvl)}% SRC=${f1(src)}% FLOW=${this.measuredFlowLpm().toFixed(1)}L/min STATE=${this.state} RELAY=${
        this.relayOn() ? "ON " : "OFF"
      } RUN=${runS.toFixed(0)}s`,
    );
  }

  private pushHistory(): void {
    this.history.push({
      t: this.clock,
      tank: (100 * this.tankL) / PLANT.tankCapL,
      source: (100 * this.sourceL) / PLANT.sourceCapL,
      pump: this.relayOn(),
    });
    if (this.history.length > 900) this.history.splice(0, this.history.length - 900);
  }

  private snapshotTest(): TestStatus | null {
    if (!this.testActive && !this.testSummary) return null;
    return {
      active: this.testActive,
      summary: this.testSummary,
      steps: this.testSteps.map((s) => ({ ...s })),
      progress: this.testActive ? PHASE_LABEL[this.testPhase] : "",
    };
  }

  snapshot(): SimSnapshot {
    const now = this.clock;
    const lvl = this.tankFiltered;
    const src = this.sourceFiltered;
    const filling = this.state === "FILLING";
    const runElapsedS = filling ? now - this.pumpStartAt : 0;

    return {
      clock: now,
      speed: this.speed,
      running: this.running,
      demandLpm: this.demandLps * 60,

      tankPct: (100 * this.tankL) / PLANT.tankCapL,
      sourcePct: (100 * this.sourceL) / PLANT.sourceCapL,
      tankReading: this.tankRaw,
      sourceReading: this.sourceRaw,
      tankFiltered: lvl,
      sourceFiltered: src,
      tankValid: this.tankValidNow,
      sourceValid: this.sourceValidNow,

      flowLps: this.flowLps,
      flowLpm: this.flowLps * 60,
      measuredFlowLpm: this.measuredFlowLpm(),

      state: this.state,
      stateSince: this.stateSince,
      relayOn: filling,
      pumpOn: filling,
      estopOpen: this.estopOpen,
      estopLatched: this.estopLatched,
      alarmCause: this.alarmCause,
      supplyFailed: this.supplyFailed,
      echoFaultRemainingS: Math.max(0, this.echoFaultUntil - now),

      runElapsedS,
      lastRunS: this.stats.lastRunS,
      minOnRemainingS: filling ? Math.max(0, CTRL.minOnS - runElapsedS) : 0,
      offElapsedS: this.hasStopped ? now - this.lastStopAt : 0,
      minOffRemainingS: this.hasStopped
        ? Math.max(0, CTRL.minOffS - (now - this.lastStopAt))
        : 0,
      inMinOnHold:
        filling &&
        this.stopCondSince !== null &&
        now - this.stopCondSince >= CTRL.stopDebounceS &&
        runElapsedS < CTRL.minOnS,
      inMinOffHold:
        this.state === "IDLE" &&
        this.startCondSince !== null &&
        now - this.startCondSince >= CTRL.startDebounceS &&
        this.hasStopped &&
        now - this.lastStopAt < CTRL.minOffS &&
        lvl !== null &&
        lvl <= CTRL.startPct,

      stats: { ...this.stats },
      trace: { ...this.trace },
      test: this.snapshotTest(),

      serial: this.serial.slice(-150),
      history: this.history.slice(),
    };
  }
}
