export const FIRMWARE_FILES = [
  { id: "ino", name: "water_tank_controller.ino", language: "C++ / Arduino-ESP32" },
] as const;

export const FIRMWARE_INO = String.raw`/*
 *  WT-01  Automatic Water Tank Controller
 *  Board : ESP32-WROOM-32 (Arduino core 2.x)
 *
 *  Control requirements
 *    R-01  Start the pump when tank level falls to / below 20 %.
 *    R-02  Stop the pump when tank level reaches 90 %.
 *    R-03  Prevent rapid switching: MIN_ON 20 s, MIN_OFF 15 s, 0.6 s debounce.
 *    R-04  Stop the pump if the water source is empty.
 *    R-05  Print tank level and state on the serial monitor.
 *
 *  Derived fail-safe behaviour
 *    D-01  Invalid echo for 1.0 s  -> relay OFF, SENSOR_FAULT, settle 1.5 s.
 *    D-02  E-stop NC loop opened   -> relay OFF, E_STOP latched, reset required.
 *    D-03  Pump energised, no flow -> relay OFF, DRY_LOCKOUT (NO_FLOW latch).
 *
 *  Safety chain (hardwired, independent of this program)
 *    24 V+ -> S0 E-stop (NC) -> S2 low-sump float (NC)
 *          -> S3 high-high tank float (NC) -> F2 overload (NC)
 *          -> K1 coil -> 0 V, with the dry contact of the 5 V relay in series.
 *
 *  Wiring notes
 *    - The relay is driven by a 2N7002 MOSFET with a 10 k pull-down. GPIO26
 *      therefore starts LOW at reset and the pump stays off until commanded.
 *    - HC-SR04 ECHO is 5 V. Use 1 k series + 2 k to GND on every ECHO line.
 *    - GPIO35 is input-only: use an external 10 k pull-down. HIGH = E-stop
 *      released and safety chain healthy; LOW = open, broken wire or pressed.
 *    - This is a reference design, not a certified safety device. Mains wiring
 *      must be installed and inspected by a competent person.
 */

#include <Arduino.h>

// ---------------------------------------------------------------- pin map
static constexpr uint8_t PIN_TANK_TRIG   = 17;  // LT-101 ultrasonic trigger
static constexpr uint8_t PIN_TANK_ECHO   = 18;  // LT-101 echo via 1k/2k divider
static constexpr uint8_t PIN_SRC_TRIG    = 19;  // LT-102 sump ultrasonic trigger
static constexpr uint8_t PIN_SRC_ECHO    = 21;  // LT-102 echo via 1k/2k divider
static constexpr uint8_t PIN_FLOW        = 27;  // FT-101 YF-S201 pulse, 5 V -> divider
static constexpr uint8_t PIN_BUZZER      = 25;  // BZ-101 via NPN / MOSFET
static constexpr uint8_t PIN_RELAY       = 26;  // K1 relay driver, HIGH = pump allowed
static constexpr uint8_t PIN_RESET_BTN   = 32;  // S1 reset, internal pull-up, active LOW
static constexpr uint8_t PIN_ESTOP_SENSE = 35;  // S0 aux NC, external 10 k pull-down

// ------------------------------------------------------- plant calibration
static constexpr float TANK_SENSOR_OFFSET_M = 0.08f;  // sensor face to 100 % mark
static constexpr float TANK_DEPTH_M         = 1.00f;  // 100 % to 0 % distance
static constexpr float SRC_SENSOR_OFFSET_M  = 0.06f;  // sump
static constexpr float SRC_DEPTH_M          = 0.70f;
static constexpr float FLOW_HZ_PER_LPM      = 7.5f;   // YF-S201 datasheet

// ---------------------------------------------------------- control rules
static constexpr float    TANK_START_PCT    = 20.0f;
static constexpr float    TANK_STOP_PCT     = 90.0f;
static constexpr uint32_t MIN_ON_MS         = 20000UL;
static constexpr uint32_t MIN_OFF_MS        = 15000UL;
static constexpr uint32_t START_DEBOUNCE_MS = 600UL;
static constexpr uint32_t STOP_DEBOUNCE_MS  = 600UL;
static constexpr uint8_t  MEDIAN_SAMPLES    = 5;
static constexpr uint32_t SAMPLE_INTERVAL_MS = 200UL;

static constexpr float    SRC_EMPTY_PCT     = 5.0f;   // trip below this
static constexpr float    SRC_REARM_PCT     = 15.0f;  // re-arm at / above this
static constexpr uint32_t SRC_DEBOUNCE_MS   = 350UL;
static constexpr uint32_t SRC_REARM_MS      = 1000UL;

static constexpr uint32_t FAULT_CONFIRM_MS  = 1000UL;
static constexpr uint32_t FAULT_SETTLE_MS   = 1500UL;
static constexpr uint32_t INIT_SETTLE_MS    = 1500UL;

static constexpr uint32_t FLOW_PROVE_MS     = 4000UL;
static constexpr uint32_t FLOW_FAULT_MS     = 2000UL;
static constexpr float    FLOW_MIN_LPM      = 2.0f;
static constexpr uint32_t TELEMETRY_MS      = 2000UL;

// ------------------------------------------------------------------ types
enum class State : uint8_t { INIT, IDLE, FILLING, DRY_LOCKOUT, SENSOR_FAULT, E_STOP };
enum class DryCause : uint8_t { NONE, SOURCE_EMPTY, NO_FLOW };

static const char* stateName(State s) {
  switch (s) {
    case State::INIT:         return "INIT";
    case State::IDLE:         return "IDLE";
    case State::FILLING:      return "FILLING";
    case State::DRY_LOCKOUT:  return "DRY_LOCKOUT";
    case State::SENSOR_FAULT: return "SENSOR_FAULT";
    case State::E_STOP:       return "E_STOP";
  }
  return "?";
}

struct MedianFilter {
  float v[MEDIAN_SAMPLES];
  uint8_t n = 0;
  uint8_t head = 0;

  void clear() { n = 0; head = 0; }

  void add(float x) {
    v[head] = x;
    head = (uint8_t)((head + 1) % MEDIAN_SAMPLES);
    if (n < MEDIAN_SAMPLES) n++;
  }

  float value() const {
    if (n == 0) return NAN;
    float t[MEDIAN_SAMPLES];
    for (uint8_t i = 0; i < n; i++) t[i] = v[i];
    for (uint8_t i = 1; i < n; i++) {          // insertion sort, n <= 5
      float key = t[i];
      int8_t j = (int8_t)i - 1;
      while (j >= 0 && t[j] > key) { t[j + 1] = t[j]; j--; }
      t[j + 1] = key;
    }
    return t[n / 2];
  }
};

// ---------------------------------------------------------------- globals
static State     g_state        = State::INIT;
static DryCause  g_dryCause     = DryCause::NONE;
static uint32_t  g_bootMs       = 0;
static uint32_t  g_stateSince   = 0;
static uint32_t  g_pumpStartAt  = 0;
static uint32_t  g_lastStopAt   = 0;
static bool      g_hasStopped   = false;
static bool      g_estopLatched = false;

static MedianFilter g_tankFilter;
static MedianFilter g_srcFilter;
static bool  g_tankOk = false;           // current sample valid?
static bool  g_srcOk  = false;
static float g_tankPct = NAN;            // median-filtered, NaN if invalid now
static float g_srcPct  = NAN;

static volatile uint32_t g_flowPulses = 0;
static uint32_t g_flowWindowMs = 0;
static uint32_t g_flowWindowPulses = 0;
static float    g_flowLpm = 0.0f;

static uint32_t g_lastSampleMs = 0;
static uint32_t g_lastTelemetryMs = 0;

static uint32_t g_startSince = 0; static bool g_startTiming = false, g_startHoldLogged = false;
static uint32_t g_stopSince  = 0; static bool g_stopTiming  = false, g_stopHoldLogged  = false;
static uint32_t g_srcLowSince = 0; static bool g_srcLowTiming = false;
static uint32_t g_srcOkSince  = 0; static bool g_srcOkTiming  = false;
static uint32_t g_invalidSince = 0; static bool g_invalidTiming = false;
static uint32_t g_validSince   = 0; static bool g_validTiming   = false;
static uint32_t g_flowLowSince = 0; static bool g_flowLowTiming = false;

// ------------------------------------------------------------ prototypes
static void IRAM_ATTR onFlowPulse();
static void sampleSensors();
static void updateFlow(uint32_t now);
static void controlLoop(uint32_t now);
static void driveOutputs();
static void startPump(uint32_t now, const char* why);
static void stopPump(State next, uint32_t now, const char* cause, const char* why);
static void changeState(State next, uint32_t now, const char* why);
static void logLevel(uint32_t now);

// -------------------------------------------------------------- sensor IO
static float readDistanceM(uint8_t trigPin, uint8_t echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(3);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  const uint32_t us = pulseIn(echoPin, HIGH, 30000UL);  // ~5 m ceiling
  if (us == 0) return NAN;                              // echo timeout
  return (float)us * 0.0001715f;                        // 343 m/s round trip
}

static float distanceToPct(float distanceM, float offsetM, float depthM) {
  return (1.0f - (distanceM - offsetM) / depthM) * 100.0f;
}

static void sampleSensors() {
  // LT-101 : tank
  const float dTank = readDistanceM(PIN_TANK_TRIG, PIN_TANK_ECHO);
  if (!isnan(dTank)) {
    const float pct = distanceToPct(dTank, TANK_SENSOR_OFFSET_M, TANK_DEPTH_M);
    if (pct >= -2.0f && pct <= 105.0f) {
      g_tankOk = true;
      g_tankFilter.add(constrain(pct, -2.0f, 102.0f));
    } else {
      g_tankOk = false;                                   // out of range
    }
  } else {
    g_tankOk = false;                                     // echo lost
  }

  // LT-102 : sump
  const float dSrc = readDistanceM(PIN_SRC_TRIG, PIN_SRC_ECHO);
  if (!isnan(dSrc)) {
    const float pct = distanceToPct(dSrc, SRC_SENSOR_OFFSET_M, SRC_DEPTH_M);
    if (pct >= -2.0f && pct <= 105.0f) {
      g_srcOk = true;
      g_srcFilter.add(constrain(pct, -2.0f, 102.0f));
    } else {
      g_srcOk = false;
    }
  } else {
    g_srcOk = false;
  }

  g_tankPct = g_tankOk ? g_tankFilter.value() : NAN;
  g_srcPct  = g_srcOk  ? g_srcFilter.value()  : NAN;

  // continuity of sensor health, used by the fault state
  const uint32_t now = millis();
  if (g_tankOk && g_srcOk) {
    if (!g_validTiming) { g_validSince = now; g_validTiming = true; }
    g_invalidTiming = false;
  } else {
    if (!g_invalidTiming) { g_invalidSince = now; g_invalidTiming = true; }
    g_validTiming = false;
  }
}

// --------------------------------------------------------------- flow meter
static void IRAM_ATTR onFlowPulse() {
  g_flowPulses++;
}

static void updateFlow(uint32_t now) {
  const uint32_t windowMs = now - g_flowWindowMs;
  if (windowMs < 500UL) return;

  noInterrupts();
  const uint32_t pulses = g_flowPulses;
  interrupts();

  const uint32_t delta = pulses - g_flowWindowPulses;
  g_flowLpm = ((float)delta / FLOW_HZ_PER_LPM) * (1000.0f / (float)windowMs);
  g_flowWindowPulses = pulses;
  g_flowWindowMs = now;
}

// ---------------------------------------------------------- state logging
static void changeState(State next, uint32_t now, const char* why) {
  const State prev = g_state;
  if (prev == next) return;
  g_state = next;
  g_stateSince = now;
  Serial.printf("[STATE] %s -> %s | %s\n", stateName(prev), stateName(next), why);
}

static void startPump(uint32_t now, const char* why) {
  const State prev = g_state;
  g_state = State::FILLING;
  g_stateSince = now;
  g_pumpStartAt = now;
  g_stopTiming = false;
  g_stopHoldLogged = false;
  g_startTiming = false;
  g_startHoldLogged = false;
  g_flowLowTiming = false;
  Serial.printf("[STATE] %s -> FILLING | %s\n", stateName(prev), why);
  Serial.printf("[PUMP] K1 energised | start=TANK_LOW | run timer %.0fs armed | flow proving %.0fs\n",
                MIN_ON_MS / 1000.0f, FLOW_PROVE_MS / 1000.0f);
}

static void stopPump(State next, uint32_t now, const char* cause, const char* why) {
  if (g_state != State::FILLING) {
    changeState(next, now, why);
    return;
  }
  const State prev = g_state;
  const uint32_t runMs = now - g_pumpStartAt;
  g_hasStopped = true;
  g_lastStopAt = now;
  g_state = next;
  g_stateSince = now;
  g_stopTiming = false;
  g_flowLowTiming = false;
  Serial.printf("[STATE] %s -> %s | %s\n", stateName(prev), stateName(next), why);
  Serial.printf("[PUMP] K1 de-energised | stop=%s | run=%.1fs | MIN_ON %s\n",
                cause, runMs / 1000.0f, (runMs >= MIN_ON_MS) ? "satisfied" : "overridden by safety");
}

static void driveOutputs() {
  const bool pump = (g_state == State::FILLING);
  digitalWrite(PIN_RELAY, pump ? HIGH : LOW);

  const bool alarm = (g_state == State::DRY_LOCKOUT) ||
                     (g_state == State::SENSOR_FAULT) ||
                     (g_state == State::E_STOP);
  digitalWrite(PIN_BUZZER, alarm ? HIGH : LOW);
}

// --------------------------------------------------------- control scan
static void controlLoop(uint32_t now) {
  // 1) S0 emergency stop: dominant, latched, never auto-reset
  const bool estopOpen = (digitalRead(PIN_ESTOP_SENSE) == LOW);  // fail-safe polarity
  if (estopOpen) {
    if (!g_estopLatched) {
      g_estopLatched = true;
      Serial.println(F("[ALARM] E-stop opened (S0 NC loop) | pump output forced OFF"));
    }
    if (g_state != State::E_STOP) {
      if (g_state == State::FILLING) {
        stopPump(State::E_STOP, now, "ESTOP", "S0 opened | safety chain dominates MIN_ON");
      } else {
        changeState(State::E_STOP, now, "S0 opened | pump inhibited | RESET required");
      }
    }
    return;
  }

  const bool resetNow = (digitalRead(PIN_RESET_BTN) == LOW);
  static bool resetPrev = HIGH;
  const bool resetPressed = resetNow && !resetPrev;
  resetPrev = resetNow;

  if (g_state == State::E_STOP) {
    if (resetPressed) {
      g_estopLatched = false;
      g_startTiming = false; g_startHoldLogged = false;
      g_stopTiming = false;  g_stopHoldLogged = false;
      changeState(State::IDLE, now, "E-stop released + RESET pressed | MIN_OFF enforced");
    }
    return;
  }

  // 2) invalid / out-of-range transmitter data -> fail safe
  if (g_invalidTiming && (now - g_invalidSince >= FAULT_CONFIRM_MS)) {
    if (g_state != State::SENSOR_FAULT) {
      if (g_state == State::FILLING) {
        stopPump(State::SENSOR_FAULT, now, "SENSOR_FAULT",
                 "LT-101/LT-102 invalid >= 1.0s | pump de-energised");
      } else {
        changeState(State::SENSOR_FAULT, now,
                    "LT-101/LT-102 invalid >= 1.0s | pump inhibited");
      }
    }
    return;
  }

  if (g_state == State::SENSOR_FAULT) {
    if (!g_invalidTiming && g_validTiming &&
        (now - g_validSince >= FAULT_SETTLE_MS) &&
        g_tankFilter.n >= MEDIAN_SAMPLES && g_srcFilter.n >= MEDIAN_SAMPLES) {
      g_startTiming = false; g_startHoldLogged = false;
      g_stopTiming = false;  g_stopHoldLogged = false;
      changeState(State::IDLE, now, "sensors valid and stable for 1.5s");
    }
    return;
  }

  // 3) source-low conditioning with hysteresis and debounce
  const bool sourceReadable = g_srcOk && !isnan(g_srcPct);
  const bool sourceBelow = sourceReadable && (g_srcPct < SRC_EMPTY_PCT);
  if (sourceBelow) {
    if (!g_srcLowTiming) { g_srcLowSince = now; g_srcLowTiming = true; }
  } else {
    g_srcLowTiming = false;
  }
  const bool sourceEmpty = g_srcLowTiming && (now - g_srcLowSince >= SRC_DEBOUNCE_MS);

  const bool sourceAbove = sourceReadable && (g_srcPct >= SRC_REARM_PCT);
  if (sourceAbove) {
    if (!g_srcOkTiming) { g_srcOkSince = now; g_srcOkTiming = true; }
  } else {
    g_srcOkTiming = false;
  }

  if (sourceEmpty && g_state != State::DRY_LOCKOUT) {
    g_dryCause = DryCause::SOURCE_EMPTY;
    if (g_state == State::FILLING) {
      stopPump(State::DRY_LOCKOUT, now, "SOURCE_EMPTY",
               "LT-102 below 5% | low-sump float backup opens");
    } else {
      changeState(State::DRY_LOCKOUT, now, "LT-102 below 5% | pump start inhibited");
    }
    Serial.println(F("[LOCKOUT] source empty | re-arm at LT-102 >= 15.0% for 1.0s"));
    return;
  }

  // 4) state machine
  switch (g_state) {
    case State::INIT:
      if ((now - g_bootMs) >= INIT_SETTLE_MS && g_validTiming &&
          g_tankFilter.n >= MEDIAN_SAMPLES && g_srcFilter.n >= MEDIAN_SAMPLES) {
        changeState(State::IDLE, now, "sensors settled | AUTO mode");
      }
      break;

    case State::IDLE: {
      if (!g_validTiming || isnan(g_tankPct)) break;

      const bool low = (g_tankPct <= TANK_START_PCT);
      if (!low) {
        g_startTiming = false;
        g_startHoldLogged = false;
        break;
      }
      if (!g_startTiming) { g_startSince = now; g_startTiming = true; }
      if ((now - g_startSince) < START_DEBOUNCE_MS) break;

      const bool offOk = (!g_hasStopped) || ((now - g_lastStopAt) >= MIN_OFF_MS);
      if (!offOk) {
        if (!g_startHoldLogged) {
          g_startHoldLogged = true;
          Serial.printf("[HOLD] start blocked by MIN_OFF | %.1fs remaining\n",
                        (MIN_OFF_MS - (now - g_lastStopAt)) / 1000.0f);
        }
        break;
      }

      startPump(now, "LT-101 <= 20.0% | start debounce met | MIN_OFF elapsed");
      break;
    }

    case State::FILLING: {
      if (!g_validTiming || isnan(g_tankPct)) break;  // fault state follows after 1.0 s

      const bool high = (g_tankPct >= TANK_STOP_PCT);
      if (!high) {
        g_stopTiming = false;
        g_stopHoldLogged = false;
      } else {
        if (!g_stopTiming) { g_stopSince = now; g_stopTiming = true; }

        if ((now - g_stopSince) >= STOP_DEBOUNCE_MS) {
          const uint32_t runMs = now - g_pumpStartAt;
          if (runMs >= MIN_ON_MS) {
            stopPump(State::IDLE, now, "TANK_FULL",
                     "LT-101 >= 90.0% | stop debounce met | MIN_ON satisfied");
          } else if (!g_stopHoldLogged) {
            g_stopHoldLogged = true;
            Serial.printf("[HOLD] stop blocked by MIN_ON | %.1fs remaining\n",
                          (MIN_ON_MS - runMs) / 1000.0f);
          }
        }
      }

      // pump energised but no flow proven -> dry-run / mechanical fault
      if (g_state == State::FILLING) {
        const uint32_t runMs = now - g_pumpStartAt;
        if (runMs >= FLOW_PROVE_MS) {
          if (g_flowLpm < FLOW_MIN_LPM) {
            if (!g_flowLowTiming) { g_flowLowSince = now; g_flowLowTiming = true; }
            else if ((now - g_flowLowSince) >= FLOW_FAULT_MS) {
              g_dryCause = DryCause::NO_FLOW;
              stopPump(State::DRY_LOCKOUT, now, "NO_FLOW",
                       "pump energised but FT-101 flow not proven");
              Serial.println(F("[LOCKOUT] NO_FLOW latch | RESET required"));
            }
          } else {
            g_flowLowTiming = false;
          }
        }
      }
      break;
    }

    case State::DRY_LOCKOUT:
      if (g_dryCause == DryCause::SOURCE_EMPTY) {
        if (sourceAbove && g_srcOkTiming && (now - g_srcOkSince) >= SRC_REARM_MS) {
          g_dryCause = DryCause::NONE;
          g_startTiming = false;
          g_startHoldLogged = false;
          changeState(State::IDLE, now,
                      "LT-102 >= 15.0% for 1.0s | source re-armed | MIN_OFF enforced");
        }
      } else if (g_dryCause == DryCause::NO_FLOW) {
        if (resetPressed) {
          g_dryCause = DryCause::NONE;
          changeState(State::IDLE, now, "NO_FLOW latch cleared by operator");
        }
      }
      break;

    case State::SENSOR_FAULT:
    case State::E_STOP:
      break;
  }
}

// -------------------------------------------------------------- telemetry
static void logLevel(uint32_t now) {
  const float runS = (g_state == State::FILLING) ? (now - g_pumpStartAt) / 1000.0f : 0.0f;
  Serial.printf("[LEVEL] TANK=%.1f%% SRC=%.1f%% FLOW=%.1fL/min STATE=%s RELAY=%s RUN=%.0fs\n",
                g_tankPct, g_srcPct, g_flowLpm, stateName(g_state),
                (g_state == State::FILLING) ? "ON " : "OFF", runS);
}

// ------------------------------------------------------------------- setup
void setup() {
  Serial.begin(115200);

  pinMode(PIN_TANK_TRIG, OUTPUT);
  pinMode(PIN_TANK_ECHO, INPUT);
  pinMode(PIN_SRC_TRIG, OUTPUT);
  pinMode(PIN_SRC_ECHO, INPUT);
  pinMode(PIN_FLOW, INPUT);                 // external divider; see wiring notes
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);             // driver pull-down keeps K1 off at reset
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  pinMode(PIN_RESET_BTN, INPUT_PULLUP);
  pinMode(PIN_ESTOP_SENSE, INPUT);          // external 10 k pull-down

  attachInterrupt(digitalPinToInterrupt(PIN_FLOW), onFlowPulse, RISING);

  const uint32_t now = millis();
  g_bootMs = now;
  g_stateSince = now;
  g_flowWindowMs = now;
  g_lastSampleMs = now;
  g_lastTelemetryMs = now;
  g_state = State::INIT;
  g_dryCause = DryCause::NONE;
  g_hasStopped = false;
  g_estopLatched = false;
  g_tankFilter.clear();
  g_srcFilter.clear();

  Serial.println();
  Serial.println(F("[BOOT] WT-01 Automatic Water Tank Controller | rev A"));
  Serial.println(F("[BOOT] ESP32-WROOM-32 | UART0 115200 8N1 | relays de-energised"));
  Serial.println(F("[GUARD] START <= 20.0% | STOP >= 90.0% | MIN_ON 20s | MIN_OFF 15s | debounce 0.6s"));
  Serial.println(F("[GUARD] source < 5.0% trip | echo invalid > 1.0s trip | NC safety chain in K1 coil"));
}

// -------------------------------------------------------------------- loop
void loop() {
  const uint32_t now = millis();

  if ((now - g_lastSampleMs) >= SAMPLE_INTERVAL_MS) {
    g_lastSampleMs = now;
    sampleSensors();
  }

  updateFlow(now);
  controlLoop(now);
  driveOutputs();

  if ((now - g_lastTelemetryMs) >= TELEMETRY_MS) {
    g_lastTelemetryMs = now;
    logLevel(now);
  }

  delay(2);   // yield; sampling blocks at most ~2 x 30 ms every 200 ms
}
`;

export const ST_EXCERPT = String.raw`(*
  WT-01 | guard specification, IEC 61131-3 style ST
  Function block: FB_WT01_Controller
  Assumes timers:
    TON_start    PT = T600ms   (tank <= 20 % must persist)
    TON_stop     PT = T600ms   (tank >= 90 % must persist)
    TON_minOn    PT = T20s     (drives from pumpStartAt)
    TON_off      PT = T15s     (drives from lastStopAt)
    TON_srcLow   PT = T350ms   (source < 5 %)
    TON_srcOk    PT = T1s      (source >= 15 %)
    TON_invalid  PT = T1s      (echo lost / out of range)
    TON_valid    PT = T1.5s    (sensor recovery)
    TON_flow     PT = T2s      (flow < 2 L/min after proving delay)
*)

CASE state OF
  INIT:
    IF initTimer.Q AND sensorsValid THEN state := IDLE; END_IF;

  IDLE:
    TON_start(IN := (tankPct <= 20.0), PT := T600ms);
    IF tankPct <= 20.0 AND TON_start.Q AND TON_off.Q
       AND (sourcePct >= 5.0) AND estopHealthy THEN
      state := FILLING;                      (* K1 relay := TRUE *)
    END_IF;

  FILLING:
    TON_stop(IN := (tankPct >= 90.0), PT := T600ms);

    (* safety overrides ignore the minimum run time *)
    IF NOT sensorsValid AND TON_invalid.Q THEN
      state := SENSOR_FAULT;
    ELSIF (sourcePct < 5.0) AND TON_srcLow.Q THEN
      dryCause := SOURCE_EMPTY; state := DRY_LOCKOUT;
    ELSIF flowProvenDelayDone AND NOT flowProven AND TON_flow.Q THEN
      dryCause := NO_FLOW; state := DRY_LOCKOUT;
    ELSIF (tankPct >= 90.0) AND TON_stop.Q AND TON_minOn.Q THEN
      state := IDLE;                         (* normal stop at 90 % *)
    END_IF;

  DRY_LOCKOUT:
    TON_srcOk(IN := (sourcePct >= 15.0), PT := T1s);
    IF dryCause = SOURCE_EMPTY AND TON_srcOk.Q THEN
      dryCause := NONE; state := IDLE;
    ELSIF dryCause = NO_FLOW AND resetPressed THEN
      dryCause := NONE; state := IDLE;
    END_IF;

  SENSOR_FAULT:
    TON_valid(IN := sensorsValid, PT := T1.5s);
    IF TON_valid.Q THEN state := IDLE; END_IF;

  E_STOP:
    IF NOT estopOpen AND resetPressed THEN state := IDLE; END_IF;
END_CASE;

(* K1 relay output is derived, never written outside this block *)
K1_Relay := (state = FILLING);
BZ_Alarm := (state = DRY_LOCKOUT) OR (state = SENSOR_FAULT) OR (state = E_STOP);
`;
