import type { CtrlState } from "@/sim/engine";

/* ──────────────────────────────────────────────────────────────
   State labels used throughout the interface
   ────────────────────────────────────────────────────────────── */
export const STATE_META: Record<
  CtrlState,
  { label: string; blurb: string; tone: "info" | "ok" | "warn" | "alarm" | "idle" }
> = {
  INIT: {
    label: "INIT",
    blurb: "Settling sensors. Relay stays de-energised.",
    tone: "idle",
  },
  IDLE: {
    label: "IDLE",
    blurb: "Tank is inside the hysteresis band. Pump is resting; waiting for 20 % or a safety trip.",
    tone: "info",
  },
  FILLING: {
    label: "FILLING",
    blurb: "K1 energised. Pump is moving water from the sump to the tank; guards are armed.",
    tone: "ok",
  },
  DRY_LOCKOUT: {
    label: "DRY LOCKOUT",
    blurb: "Source empty or no flow proven. Restart is inhibited until re-armed or reset.",
    tone: "warn",
  },
  SENSOR_FAULT: {
    label: "SENSOR FAULT",
    blurb: "Echo invalid for 1 s. Fail-safe output; wait for 1.5 s of stable data.",
    tone: "alarm",
  },
  E_STOP: {
    label: "E-STOP",
    blurb: "Safety chain open. Latch held until the mushroom is released and RESET is pressed.",
    tone: "alarm",
  },
};

/* ──────────────────────────────────────────────────────────────
   ESP32 DevKit V1 (30-pin) header layout, top → bottom
   ────────────────────────────────────────────────────────────── */
export interface BoardPin {
  label: string;
  key: string | null;
}

export const BOARD_LEFT: BoardPin[] = [
  { label: "EN", key: null },
  { label: "VP", key: null },
  { label: "VN", key: null },
  { label: "D34", key: null },
  { label: "D35", key: "35" },
  { label: "D32", key: "32" },
  { label: "D33", key: null },
  { label: "D25", key: "25" },
  { label: "D26", key: "26" },
  { label: "D27", key: "27" },
  { label: "D14", key: null },
  { label: "D12", key: null },
  { label: "D13", key: null },
  { label: "GND", key: "GND" },
  { label: "VIN", key: "VIN" },
];

export const BOARD_RIGHT: BoardPin[] = [
  { label: "D23", key: null },
  { label: "D22", key: null },
  { label: "TX0", key: null },
  { label: "RX0", key: null },
  { label: "D21", key: "21" },
  { label: "D19", key: "19" },
  { label: "D18", key: "18" },
  { label: "D5", key: null },
  { label: "TX2", key: "17" },
  { label: "RX2", key: null },
  { label: "D4", key: null },
  { label: "D2", key: null },
  { label: "D15", key: null },
  { label: "GND", key: "GND" },
  { label: "3V3", key: "3V3" },
];

export interface PinUse {
  tag: string;
  title: string;
  gpio: string;
  direction: "DO" | "DI" | "PULSE" | "POWER" | "GND";
  signal: string;
  wiring: string;
  firmware: string;
}

export const PIN_USES: Record<string, PinUse> = {
  "17": {
    tag: "LT-101",
    title: "Tank ultrasonic · trigger",
    gpio: "GPIO17",
    direction: "DO",
    signal: "10 µs trigger pulse, every 200 ms",
    wiring: "Direct to HC-SR04 TRIG. 3.3 V logic high is accepted by the module's trigger input.",
    firmware: "GPIO17 configured OUTPUT LOW; trigger sequence in readDistanceM().",
  },
  "18": {
    tag: "LT-101",
    title: "Tank ultrasonic · echo",
    gpio: "GPIO18",
    direction: "DI",
    signal: "Pulse width = round-trip time of flight",
    wiring: "HC-SR04 ECHO → 1 kΩ series → GPIO18, with 2 kΩ from GPIO18 to GND. 5 V becomes 3.33 V.",
    firmware: "pulseIn(…, 30000 µs) → distance → percentage; 5-sample median, out-of-range rejection.",
  },
  "19": {
    tag: "LT-102",
    title: "Sump ultrasonic · trigger",
    gpio: "GPIO19",
    direction: "DO",
    signal: "10 µs trigger pulse, every 200 ms",
    wiring: "Direct to HC-SR04 TRIG. Mounted in the sump with a drip shield above the high-water line.",
    firmware: "GPIO19 OUTPUT; read in the same sampling slot as LT-101.",
  },
  "21": {
    tag: "LT-102",
    title: "Sump ultrasonic · echo",
    gpio: "GPIO21",
    direction: "DI",
    signal: "Pulse width = sump head",
    wiring: "HC-SR04 ECHO → 1 kΩ series → GPIO21, 2 kΩ to GND. GPIO21 is also I²C SDA; it is used as plain digital input here.",
    firmware: "Same median-5 filter; source < 5 % for 0.35 s → dry-source trip.",
  },
  "26": {
    tag: "K1",
    title: "Pump contactor command",
    gpio: "GPIO26",
    direction: "DO",
    signal: "HIGH = run request · LOW = stop",
    wiring: "GPIO26 → 1 kΩ → gate of 2N7002; 10 kΩ gate–source pull-down. Drain sinks the 5 V relay coil; 1N4007 flyback across the coil. Relay NO contact sits in the 24 V K1 coil chain.",
    firmware: "Relay is derived from state == FILLING. The pull-down keeps the relay de-energised during reset and boot.",
  },
  "27": {
    tag: "FT-101",
    title: "Flow meter pulse input",
    gpio: "GPIO27",
    direction: "PULSE",
    signal: "YF-S201 · 7.5 Hz per L/min",
    wiring: "Sensor output (5 V square wave) → 10 kΩ series → GPIO27, 20 kΩ to GND. Sensor powered from 5 V. Add 4.7 kΩ to 3.3 V only if your sensor has an open-collector output.",
    firmware: "Rising-edge ISR counts pulses; flow L/min = pulses ÷ 7.5 over a 500 ms window. Pump on with < 2 L/min after 4 s → NO_FLOW lockout.",
  },
  "25": {
    tag: "BZ-101",
    title: "Panel buzzer",
    gpio: "GPIO25",
    direction: "DO",
    signal: "HIGH = audible alarm",
    wiring: "3.3 V active buzzer through 2N2222 / 2N7002; 1 kΩ base/gate resistor, 10 kΩ pull-down.",
    firmware: "Driven in DRY_LOCKOUT, SENSOR_FAULT and E_STOP only.",
  },
  "32": {
    tag: "S1",
    title: "Reset pushbutton",
    gpio: "GPIO32",
    direction: "DI",
    signal: "Momentary LOW = pressed",
    wiring: "GPIO32 → normally-open pushbutton → GND. Internal 45 kΩ pull-up enabled.",
    firmware: "Falling-edge detection: clears the E-stop latch when S0 is closed, or the NO_FLOW latch.",
  },
  "35": {
    tag: "S0",
    title: "E-stop auxiliary contact",
    gpio: "GPIO35",
    direction: "DI",
    signal: "HIGH = safety chain healthy (fail-safe wiring)",
    wiring: "3V3 → S0 second NC contact → GPIO35, with a 10 kΩ pull-down to GND. Pressed, open circuit or broken wire reads LOW.",
    firmware: "Input-only pin, no internal pull-up. LOW immediately latches E_STOP; only a manual RESET can clear it.",
  },
  VIN: {
    tag: "PWR",
    title: "5 V logic supply",
    gpio: "VIN",
    direction: "POWER",
    signal: "5 VDC from the logic SMPS",
    wiring: "Enclosed 5 V / 2 A SMPS → 1 A fuse → VIN, with 100 µF + 100 nF at the board. Common 0 V starred to sensor and driver grounds.",
    firmware: "The on-board 3.3 V regulator supplies the ESP32 and the 3.3 V wetting rail for S0.",
  },
  "3V3": {
    tag: "PWR",
    title: "3.3 V wetting rail",
    gpio: "3V3",
    direction: "POWER",
    signal: "Used only for the S0 auxiliary contact",
    wiring: "3.3 V → S0 NC contact → GPIO35. Do not feed this rail into the relay coil or sensors.",
    firmware: "Not a software signal. Kept separate from the 5 V sensor supply so an ECHO fault cannot back-feed the rail.",
  },
  GND: {
    tag: "PWR",
    title: "Signal ground",
    gpio: "GND",
    direction: "GND",
    signal: "0 V reference",
    wiring: "Common 0 V for the 5 V SMPS, HC-SR04 modules, dividers, 2N7002 source, buzzer driver and flow sensor. Keep mains PE separate until the single earth stud.",
    firmware: "No software function; a single bond prevents ground loops on the long sensor cables.",
  },
};

/* ──────────────────────────────────────────────────────────────
   I/O schedule
   ────────────────────────────────────────────────────────────── */
export const IO_ROWS = [
  {
    tag: "LT-101",
    signal: "Tank level, 0–100 % (ultrasonic)",
    pins: "GPIO17 → TRIG · GPIO18 ← ECHO",
    dir: "DO / DI",
    band: "5 V sensor",
    note: "1 kΩ / 2 kΩ divider on ECHO. Median-5, range check, 0.6 s debounce on both thresholds.",
  },
  {
    tag: "LT-102",
    signal: "Sump / source level, 0–100 % (ultrasonic)",
    pins: "GPIO19 → TRIG · GPIO21 ← ECHO",
    dir: "DO / DI",
    band: "5 V sensor",
    note: "Divider on ECHO. < 5.0 % for 0.35 s trips dry-source lockout; re-arm at ≥ 15.0 % for 1.0 s.",
  },
  {
    tag: "FT-101",
    signal: "Pump delivery flow, L/min",
    pins: "GPIO27",
    dir: "PULSE",
    band: "3.3 V after divider",
    note: "YF-S201 Hall output. Flow proven after 4 s; < 2 L/min → NO_FLOW lockout (reset required).",
  },
  {
    tag: "S0",
    signal: "Emergency stop auxiliary contact",
    pins: "GPIO35",
    dir: "DI",
    band: "3.3 V wetting",
    note: "NC contact from 3V3 with 10 kΩ pull-down. LOW = stop, latched. Main NC contact is hardwired in the K1 coil chain.",
  },
  {
    tag: "S1",
    signal: "Reset pushbutton",
    pins: "GPIO32",
    dir: "DI",
    band: "3.3 V",
    note: "Internal pull-up, active LOW. Clears E_STOP when S0 is closed; clears NO_FLOW latches.",
  },
  {
    tag: "K1 / P-101",
    signal: "Pump run command via relay driver",
    pins: "GPIO26 → 2N7002 → relay coil",
    dir: "DO",
    band: "ELV isolated",
    note: "HIGH = run. Relay NO contact completes the 24 V K1 coil safety chain. De-energised = stop.",
  },
  {
    tag: "BZ-101",
    signal: "Audible alarm",
    pins: "GPIO25",
    dir: "DO",
    band: "3.3 V + driver",
    note: "Pulsing buzzer in DRY_LOCKOUT, SENSOR_FAULT, E_STOP.",
  },
  {
    tag: "S2",
    signal: "Low-sump float switch (hardwired backup)",
    pins: "In series with K1 coil — no GPIO",
    dir: "HW NC",
    band: "24 VDC",
    note: "Opens when the sump is below the suction. Independent of firmware and the relay.",
  },
  {
    tag: "S3",
    signal: "High-high tank float switch (hardwired backup)",
    pins: "In series with K1 coil — no GPIO",
    dir: "HW NC",
    band: "24 VDC",
    note: "Opens at ~97 % level, the last line of defence against a welded relay or stuck firmware.",
  },
  {
    tag: "F2",
    signal: "Thermal overload / motor protective relay",
    pins: "NC contact in K1 coil chain + main poles",
    dir: "HW NC",
    band: "24 VDC / 230 VAC",
    note: "DOL starter protection: set to motor FLA (~2.4 A at 230 V for 0.37 kW).",
  },
  {
    tag: "M-101",
    signal: "Pump motor, 0.37 kW, 230 VAC 1~",
    pins: "K1 main contacts → F2 → M-101",
    dir: "LOAD",
    band: "230 VAC",
    note: "Never switched by the ESP32 directly. RCD 30 mA, MCB C6, PE bonded to the motor frame.",
  },
];

/* ──────────────────────────────────────────────────────────────
   Power and safety chain schematic data
   ────────────────────────────────────────────────────────────── */
export const SAFETY_CHAIN = [
  { order: "24 V +", tag: "24 VDC", kind: "source" },
  { order: "S0", tag: "E-stop NC", kind: "nc" },
  { order: "S2", tag: "Low-sump float NC", kind: "nc" },
  { order: "S3", tag: "High-high float NC", kind: "nc" },
  { order: "K1A", tag: "Relay NO contact", kind: "no" },
  { order: "F2", tag: "Overload NC", kind: "nc" },
  { order: "K1", tag: "Contactor coil", kind: "coil" },
  { order: "0 V", tag: "0 VDC", kind: "source" },
];

/* ──────────────────────────────────────────────────────────────
   Bill of materials
   ────────────────────────────────────────────────────────────── */
export interface BomItem {
  group: string;
  part: string;
  spec: string;
  qty: number;
  unitUsd: number;
  note: string;
}

export const BOM_GROUPS = ["Control & sensing", "Power & protection", "Pump & installation"] as const;

export const BOM: BomItem[] = [
  {
    group: "Control & sensing",
    part: "ESP32 DevKit V1",
    spec: "ESP32-WROOM-32, 30-pin, Wi-Fi/BT, 3.3 V logic",
    qty: 1,
    unitUsd: 8.5,
    note: "Main controller; USB used for flashing and serial monitor.",
  },
  {
    group: "Control & sensing",
    part: "Tank level sensor LT-101",
    spec: "HC-SR04 ultrasonic, 5 V, 2–400 cm (or RCWL-1601 3.3 V)",
    qty: 1,
    unitUsd: 2.2,
    note: "Mounted 8 cm above the 100 % mark, facing the water.",
  },
  {
    group: "Control & sensing",
    part: "Sump level sensor LT-102",
    spec: "HC-SR04 ultrasonic, 5 V (or RCWL-1601 3.3 V)",
    qty: 1,
    unitUsd: 2.2,
    note: "In a ventilated stilling tube above the sump high-water line.",
  },
  {
    group: "Control & sensing",
    part: "Flow sensor FT-101",
    spec: "YF-S201 Hall flow meter, 1–30 L/min, 7.5 Hz per L/min",
    qty: 1,
    unitUsd: 6.5,
    note: "Fitted in the discharge line before the tank inlet.",
  },
  {
    group: "Control & sensing",
    part: "Relay driver board",
    spec: "5 V SPDT relay, 10 A contacts + 2N7002, 1N4007, 10 kΩ pull-down",
    qty: 1,
    unitUsd: 3.5,
    note: "Build it or buy an active-high driver module. Do not use a bare active-low module without a pull-down.",
  },
  {
    group: "Control & sensing",
    part: "Passives & hookup set",
    spec: "1 kΩ × 3, 2 kΩ × 3, 10 kΩ × 4, 100 nF, 100 µF, wire, ferrules",
    qty: 1,
    unitUsd: 2.0,
    note: "Echo dividers, gate/base resistors, pull-downs, decoupling.",
  },
  {
    group: "Power & protection",
    part: "Logic SMPS",
    spec: "Enclosed 5 VDC 2 A, 100–240 VAC input",
    qty: 1,
    unitUsd: 7.5,
    note: "Powers the ESP32, sensors and relay coil. Fuse at 1 A.",
  },
  {
    group: "Power & protection",
    part: "Control PSU",
    spec: "DIN-rail 24 VDC 0.5 A, SELV",
    qty: 1,
    unitUsd: 9.0,
    note: "K1 coil, float chain and E-stop chain only.",
  },
  {
    group: "Power & protection",
    part: "K1 contactor",
    spec: "3-pole 9 A AC-3 (or 25 A), 24 VDC coil, 1 NO auxiliary",
    qty: 1,
    unitUsd: 14.0,
    note: "The only component that switches the pump motor.",
  },
  {
    group: "Power & protection",
    part: "Thermal overload F2",
    spec: "Motor protective relay, 1.6–2.5 A, 1 NO + 1 NC",
    qty: 1,
    unitUsd: 11.0,
    note: "Set to the pump nameplate FLA (about 2.4 A).",
  },
  {
    group: "Power & protection",
    part: "MCB",
    spec: "C6, 1P+N, 6 kA",
    qty: 1,
    unitUsd: 5.0,
    note: "Pump final circuit protection.",
  },
  {
    group: "Power & protection",
    part: "RCD",
    spec: "25 A, 30 mA, 2-pole, type A",
    qty: 1,
    unitUsd: 18.0,
    note: "May already exist at the distribution board; otherwise add a 30 mA RCD.",
  },
  {
    group: "Power & protection",
    part: "Emergency stop S0",
    spec: "40 mm mushroom, twist release, 2 × NC contacts",
    qty: 1,
    unitUsd: 9.0,
    note: "One NC in the K1 coil chain, one aux NC to GPIO35.",
  },
  {
    group: "Power & protection",
    part: "Reset pushbutton S1",
    spec: "22 mm flush green, 1 NO",
    qty: 1,
    unitUsd: 2.0,
    note: "Door-front reset after E-stop or NO_FLOW.",
  },
  {
    group: "Power & protection",
    part: "Float switches S2, S3",
    spec: "NC, cable float or vertical micro-float, 24 V rated",
    qty: 2,
    unitUsd: 3.5,
    note: "Low-sump backup and high-high tank backup. Wired in series; no firmware dependency.",
  },
  {
    group: "Power & protection",
    part: "Buzzer BZ-101",
    spec: "3.3 V active sounder, 85 dB, panel mount",
    qty: 1,
    unitUsd: 1.2,
    note: "Alarm only; silenced by RESET after the cause is clear.",
  },
  {
    group: "Pump & installation",
    part: "Pump P-101 / M-101",
    spec: "0.37 kW (0.5 hp) monoblock, 230 VAC 1~, 51 L/min at 20 m head",
    qty: 1,
    unitUsd: 70.0,
    note: "Existing pump may be reused if its flow and head match the installation.",
  },
  {
    group: "Pump & installation",
    part: "Enclosure",
    spec: "IP65 ABS, 300 × 400 × 150 mm, DIN rail, lockable",
    qty: 1,
    unitUsd: 20.0,
    note: "Keep 230 VAC and ELV terminals at opposite ends with a partition.",
  },
  {
    group: "Pump & installation",
    part: "DIN rail, terminals, trunking",
    spec: "35 mm rail, 2.5 mm² terminals, slotted trunking, markers",
    qty: 1,
    unitUsd: 12.0,
    note: "Number every core to match the I/O schedule.",
  },
  {
    group: "Pump & installation",
    part: "Cable glands & ferrules",
    spec: "PG7/PG9/PG11 glands, bootlace ferrules, crimp set",
    qty: 1,
    unitUsd: 6.0,
    note: "Separate gland entries for mains, sensors and the pump cable.",
  },
  {
    group: "Pump & installation",
    part: "Sensor mounts",
    spec: "PVC/brass bracket, 32 mm bulkhead fittings, stilling tube",
    qty: 1,
    unitUsd: 8.0,
    note: "Keep the ultrasonic face clear of foam, condensation and inlet splash.",
  },
  {
    group: "Pump & installation",
    part: "32 mm uPVC pipe set",
    spec: "Suction and discharge pipe, unions, foot valve with strainer, ball valves",
    qty: 1,
    unitUsd: 15.0,
    note: "Foot valve holds prime; include a priming plug at the pump.",
  },
  {
    group: "Pump & installation",
    part: "Earthing kit",
    spec: "4 mm² green/yellow, ring lugs, earth stud, bonding washers",
    qty: 1,
    unitUsd: 4.0,
    note: "Bond the motor frame, enclosure door and metal parts to PE.",
  },
];

export const BOM_TOTAL_USD = BOM.reduce((sum, item) => sum + item.qty * item.unitUsd, 0);

/* ──────────────────────────────────────────────────────────────
   FMEA (indicative, IEC 60812 method)
   ────────────────────────────────────────────────────────────── */
export interface FmeaRow {
  id: string;
  item: string;
  failure: string;
  effect: string;
  severity: number;
  occurrence: number;
  detection: number;
  control: string;
}

export const FMEA: FmeaRow[] = [
  {
    id: "FM-01",
    item: "Relay contact",
    failure: "Contacts welded closed",
    effect: "Pump keeps running at 100 %; tank overflows",
    severity: 8,
    occurrence: 2,
    detection: 2,
    control:
      "S3 high-high float opens the K1 coil chain at about 97 %; overflow pipe to drain. Flow switch detects flow with relay off and alarms.",
  },
  {
    id: "FM-02",
    item: "K1 contactor / PLC output",
    failure: "Contactor held in or output stuck HIGH",
    effect: "Continuous filling; overflow risk",
    severity: 8,
    occurrence: 2,
    detection: 3,
    control:
      "De-energise-to-run, S3 NC float in series with the coil, overflow pipe sized above pump flow, periodic E-stop proof test.",
  },
  {
    id: "FM-03",
    item: "LT-102 sump sensor",
    failure: "Stuck high reading while sump is empty",
    effect: "Pump runs dry; destroys seal and overheats motor",
    severity: 6,
    occurrence: 3,
    detection: 2,
    control:
      "FT-101 no-flow trip after 4 s (2 s dwell), S2 low-sump float opens the coil chain, F2 thermal overload, dry-run warning on buzzer and serial.",
  },
  {
    id: "FM-04",
    item: "LT-101 tank sensor",
    failure: "Stuck low reading or constant echo loss",
    effect: "Overfill, or no start and eventual water shortage",
    severity: 7,
    occurrence: 3,
    detection: 2,
    control:
      "Range and stability checks; echo invalid > 1 s gives SENSOR_FAULT and fails the pump off; S3 float and overflow pipe; median + debounce reject condensation spikes.",
  },
  {
    id: "FM-05",
    item: "LT-101 tank sensor",
    failure: "Stuck high reading",
    effect: "Pump never starts; tank empties",
    severity: 5,
    occurrence: 2,
    detection: 5,
    control:
      "Stuck-high watchdog is not in rev A firmware: add a cycle-time or rate-of-change monitor in rev B. Manual override and low-level alarm are recommended.",
  },
  {
    id: "FM-06",
    item: "ESP32 firmware",
    failure: "Task hang or boot loop",
    effect: "Loss of automatic filling; or relay stuck on if output latches",
    severity: 7,
    occurrence: 2,
    detection: 3,
    control:
      "External pull-down holds the relay off during reset; hardware float chain stops the pump at the tank limit; enable the task watchdog; buzzer/serial heartbeat.",
  },
  {
    id: "FM-07",
    item: "Supply / power",
    failure: "Mains failure",
    effect: "Pump stops; tank level stays put",
    severity: 3,
    occurrence: 3,
    detection: 2,
    control:
      "On restore the firmware starts in INIT, checks both sensors and re-enters IDLE. E-stop latch is not cleared by a power cycle; it is re-read from the NC contact.",
  },
  {
    id: "FM-08",
    item: "Pump hydraulics",
    failure: "Closed valve, air-lock or blocked suction",
    effect: "Pump runs dead-headed; overheating, no delivery",
    severity: 6,
    occurrence: 3,
    detection: 2,
    control:
      "NO_FLOW trip (4 s proving, 2 s dwell) → DRY_LOCKOUT latch, F2 thermal overload, bypass/priming arrangement.",
  },
  {
    id: "FM-09",
    item: "Electrical",
    failure: "Insulation failure in the wet area",
    effect: "Electric shock, fire",
    severity: 9,
    occurrence: 2,
    detection: 2,
    control:
      "30 mA RCD, MCB, PE bonding of the motor frame and enclosure, 24 VDC control chain, IP65 enclosure and cable glands; sensor cable enters through a separate gland.",
  },
];

/* ──────────────────────────────────────────────────────────────
   Requirements traceability
   ────────────────────────────────────────────────────────────── */
export interface RequirementRow {
  id: string;
  requirement: string;
  response: string;
  verification: string;
  derived?: boolean;
}

export const REQUIREMENTS: RequirementRow[] = [
  {
    id: "R-01",
    requirement: "Start the pump when the tank is below 20 %.",
    response:
      "IDLE → FILLING when the median-filtered LT-101 level is ≤ 20.0 % for 0.6 s, LT-102 ≥ 5 %, MIN_OFF has elapsed and no fault is latched. K1 is energised through GPIO26.",
    verification: "Live check R1: record LT-101 at the start transition. Must be ≤ 20.0 %.",
  },
  {
    id: "R-02",
    requirement: "Stop the pump when the tank reaches 90 %.",
    response:
      "FILLING → IDLE when LT-101 is ≥ 90.0 % for 0.6 s and run time is ≥ 20 s. In a normal cycle the fill from 20 % to 90 % takes about 100 s, so the level guard is the binding stop condition.",
    verification: "Live check R2: record LT-101 at the stop transition. Must be ≥ 90.0 %.",
  },
  {
    id: "R-03",
    requirement: "Prevent rapid switching of the pump.",
    response:
      "Two hard timers: MIN_ON 20 s before a level-requested stop and MIN_OFF 15 s before a restart. Added to a 5-sample median filter and 0.6 s debounce on both thresholds. 20 % / 90 % gives a 70 % hysteresis band.",
    verification: "Live checks R3a and R3b: a forced early stop request and a forced early restart request must be held.",
  },
  {
    id: "R-04",
    requirement: "Stop the pump if the water source is empty.",
    response:
      "LT-102 < 5.0 % for 0.35 s → K1 de-energised immediately, state DRY_LOCKOUT; MIN_ON is overridden. Re-arm only at LT-102 ≥ 15.0 % for 1.0 s. An independent NC low-sump float S2 is in series with the K1 coil.",
    verification: "Live check R4: trip from FILLING with LT-102 forced to 3 %; relay must be OFF and state DRY_LOCKOUT.",
  },
  {
    id: "R-05",
    requirement: "Display the tank level through the serial monitor.",
    response:
      "UART0 at 115200 8N1: a structured [LEVEL] line every 2 s with TANK, SRC, FLOW, STATE, RELAY and RUN, plus an event log for every state transition, hold, alarm and re-arm.",
    verification: "Live check R5: telemetry observed during the run.",
  },
  {
    id: "D-01",
    requirement: "Derived: invalid level signal must fail safe.",
    response:
      "Echo timeout or out-of-range value persisting 1.0 s → SENSOR_FAULT, K1 de-energised; normal control resumes only after 1.5 s of valid samples and a full median buffer.",
    verification: "Live check R6: inject LT-101 echo loss for 6 s.",
    derived: true,
  },
  {
    id: "D-02",
    requirement: "Derived: emergency stop must fail safe and latch.",
    response:
      "S0 NC loop opens the 24 V K1 coil chain directly. The auxiliary NC contact on GPIO35 is read with fail-safe polarity (LOW = trip) and enters the latched E_STOP state. Reset requires the mushroom to be released and S1 pressed.",
    verification: "Live check R7: press E-stop under load; relay must be OFF, state E_STOP, reset rejected until release.",
    derived: true,
  },
];

/* ──────────────────────────────────────────────────────────────
   Engineering frameworks
   ────────────────────────────────────────────────────────────── */
export const FRAMEWORKS = [
  {
    code: "V-MODEL",
    name: "Requirements traceability",
    how: "Each requirement carries a design response, a firmware guard and a live verification check. The commissioning register on this page is driven by the same simulation you just operated.",
  },
  {
    code: "IEC 61131-3",
    name: "Structured control language",
    how: "The guard specification is written in ST notation before it is implemented in C++. One state register is the single source of truth for every output.",
  },
  {
    code: "ISA-5.1",
    name: "Instrument tag conventions",
    how: "LT-101, LT-102, FT-101, P-101, K1 and S0–S3 are tagged instruments with an I/O schedule, not anonymous GPIOs.",
  },
  {
    code: "IEC 60204-1 · IEC 60364",
    name: "Electrical installation practice",
    how: "230 VAC power, 24 VDC control and 3.3 V logic are kept separate. The motor is switched only by K1; the ESP32 never touches mains. PE bonding, RCD and MCB protect the wet-area installation.",
  },
  {
    code: "IEC 60812",
    name: "Failure Mode & Effects Analysis",
    how: "Failure modes are scored S × O × D. The highest-RPN items get independent hardware controls rather than more firmware, because software cannot protect against itself.",
  },
  {
    code: "IEC 61508 · concepts",
    name: "Functional safety thinking",
    how: "Fail-safe polarity, de-energise-to-stop, independent protection layers, manual reset of latched trips and proof testing at commissioning. This reference design is not certified.",
  },
];
