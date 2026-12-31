import { SectionIntro } from "@/components/ui";
import { OperatorConsole } from "@/components/sim/OperatorConsole";
import { PlantTwin } from "@/components/sim/PlantTwin";
import { SerialMonitor } from "@/components/sim/SerialMonitor";
import { TrendChart } from "@/components/sim/TrendChart";
import type { PlantSim } from "@/hooks/usePlantSim";

export function SimulatorSection({ sim }: { sim: PlantSim }) {
  return (
    <section
      id="plant"
      className="relative scroll-mt-16 overflow-hidden bg-ink py-20 text-[#E9F0EA] sm:py-28"
    >
      <div className="tech-grid pointer-events-none absolute inset-0 opacity-60" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 82% -5%, rgba(43,181,177,0.22), transparent 70%), radial-gradient(ellipse 50% 40% at 5% 100%, rgba(226,163,60,0.07), transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="01"
          kicker="Live process"
          dark
          title={
            <>
              A working plant, not a slide.
              <br />
              <span className="text-white/45">Operate it. Break it. Watch the guards hold.</span>
            </>
          }
          lead={
            <>
              This bench runs the same state machine as the ESP32 firmware: litres in, litres out,
              real timers, real thresholds. The sensors are sampled at 5 Hz and the controller scans
              twenty times per second in plant time. Draw the tank down, force an early stop, empty
              the sump or pull the E-stop — the serial log records exactly what the controller did
              and why.
            </>
          }
        />

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <PlantTwin sim={sim} />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <OperatorConsole sim={sim} />
          </div>
          <div className="min-w-0 lg:col-span-7">
            <TrendChart sim={sim} />
          </div>
          <div className="min-w-0 lg:col-span-5">
            <SerialMonitor sim={sim} />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 font-mono text-[9.5px] leading-relaxed text-white/30 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Model: 120 L tank · 300 L sump · P-101 0.85 L/s (51 L/min) · make-up 18 L/min · default
            draw 8.4 L/min.
          </span>
          <span>
            Timers in the browser run on plant time, not wall time. The serial stream is generated
            by the same state transitions.
          </span>
        </div>
      </div>
    </section>
  );
}
