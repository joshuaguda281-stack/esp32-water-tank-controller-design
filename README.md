# WT-01 ESP32 Water Tank Controller

WT-01 is an interactive engineering reference for an ESP32-controlled water tank system. It combines a live browser-based plant simulator with control logic, wiring diagrams, firmware, hardware notes, and safety documentation.

The page is built around a 120 L tank and 300 L sump plant using a 0.37 kW pump. The pump starts at 20% tank level and stops at 90%, with hard timers and independent safety interlocks preventing rapid switching and unsafe operation.

## Features

- Live digital twin of the tank, sump, pump, flow, and controller states
- Interactive fault injection and acceptance-test sequence
- Control logic with 20-second minimum run time and 15-second minimum off time
- Median-of-five ultrasonic sensor filtering
- ESP32 firmware with copy and download actions
- ESP32 I/O schedule and wiring schematics
- Bill of materials and cost estimates
- Safety, FMEA, and commissioning information
- Responsive single-page interface

## Quick Start

Requirements:

- Node.js 20 or later
- npm

Install and run the development server:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

Create a production build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Plant and Control Rules

| Rule | Behaviour |
| --- | --- |
| Start level | Start filling after tank level remains at or below 20% for 600 ms |
| Stop level | Stop filling after tank level remains at or above 90% for 600 ms |
| Minimum on time | 20 seconds |
| Minimum off time | 15 seconds |
| Source protection | Stop the pump when the sump falls below 5% |
| Flow protection | Stop and latch after low or missing flow is proven |
| Echo fault | Stop safely after invalid echo data is present for 1 second |
| E-stop | Immediately stop and latch until released and manually reset |

The browser simulation and the Arduino firmware follow the same controller states:

- `INIT`
- `IDLE`
- `FILLING`
- `DRY_LOCKOUT`
- `SENSOR_FAULT`
- `E_STOP`

## Firmware

The firmware is included as an embedded Arduino-ESP32 sketch in [`src/data/firmware.ts`](src/data/firmware.ts). It can be copied or downloaded as `water_tank_controller.ino` from the firmware section of the app.

The reference firmware uses:

- ESP32 DevKit V1
- Arduino-ESP32 core 2.x
- No external libraries
- 115200 8N1 serial telemetry
- `millis()`-based timers
- A median-of-five sensor filter
- `pulseIn()` for ultrasonic echo timing
- An interrupt-based flow pulse counter

### Pin Summary

| Signal | GPIO | Function |
| --- | --- | --- |
| LT-101 trigger | 17 | Tank ultrasonic trigger |
| LT-101 echo | 18 | Tank ultrasonic echo |
| LT-102 trigger | 19 | Sump ultrasonic trigger |
| LT-102 echo | 21 | Sump ultrasonic echo |
| FT-101 | 27 | Flow meter pulse input |
| BZ-101 | 25 | Alarm buzzer |
| K1 relay | 26 | Pump relay command |
| S1 reset | 32 | Manual reset pushbutton |
| S0 E-stop sense | 35 | E-stop auxiliary contact |

HC-SR04 echo signals must be divided before connection to 3.3 V logic. The flow sensor pulse input must also use an appropriate divider. Do not connect mains wiring directly to the ESP32 or its sensor inputs.

## Technology

- React 19
- TypeScript
- Vite 7
- Tailwind CSS 4
- Lucide React

## Project Structure

```text
src/
  components/       Interface sections and visual diagrams
  data/             Firmware source and engineering data
  hooks/            Plant simulation lifecycle
  sim/              Browser plant and controller engine
  utils/            Shared utilities
```

## Safety Notice

This is an educational reference design, not a certified safety device. The software is not a substitute for hardwired safety controls.

Before building or energizing a physical system:

- Have mains wiring installed and inspected by a competent person
- Verify local electrical codes and wiring regulations
- Use correctly rated RCD, MCB, overload, contactor, cabling, and protective earth
- Preserve the independent hardwired safety chain
- Verify ultrasonic mounting, echo clearance, pump flow, and overflow protection
- Commission and test the start, stop, dry-source, no-flow, echo-fault, and E-stop sequences

## Reference

Revision: A

Plant:

- 120 L tank
- 300 L sump
- 51 L/min pump flow
- 0.37 kW monoblock pump
- 24 VDC safety chain
