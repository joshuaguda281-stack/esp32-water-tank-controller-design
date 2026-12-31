import { SectionIntro } from "@/components/ui";
import { Esp32Board } from "@/components/wiring/Esp32Board";
import { PowerSchematic } from "@/components/wiring/PowerSchematic";
import { IO_ROWS } from "@/data/engineering";
import { cn } from "@/utils/cn";

const DIR_BADGE: Record<string, string> = {
  "DO / DI": "border-aqua/25 bg-teal/[0.07] text-teal",
  PULSE: "border-[#b7a4f5]/40 bg-[#b7a4f5]/10 text-[#5b47a8]",
  DI: "border-[#9dc7d8]/50 bg-[#9dc7d8]/15 text-[#3d6b80]",
  DO: "border-aqua/25 bg-teal/[0.07] text-teal",
  "HW NC": "border-amber/40 bg-amber/15 text-[#8a5b12]",
  LOAD: "border-coral/35 bg-coral/10 text-[#a8432f]",
};

export function WiringSection() {
  return (
    <section id="wiring" className="relative scroll-mt-16 border-y border-ink/[0.06] bg-[#e9e4d9] py-20 sm:py-28">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="03"
          kicker="Hardware & wiring"
          title={
            <>
              Sense at 5 volts.
              <br />
              <span className="text-ink/40">Switch at 24. Pump at 230.</span>
            </>
          }
          lead={
            <>
              Three voltage domains, one boundary each. The ESP32 only ever sees 3.3 V signals. A
              relay dry contact bridges into a 24 VDC chain of normally-closed safety contacts,
              and that chain — not software — is the last thing standing between a welded output
              and an overflow.
            </>
          }
        />

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <PowerSchematic />
          </div>
          <div className="min-w-0 lg:col-span-5">
            <Esp32Board />
          </div>

          {/* I/O schedule */}
          <div className="min-w-0 rounded-[22px] border border-ink/10 bg-white/55 p-5 sm:p-6 lg:col-span-12">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="label-mono text-ink/45">I/O schedule · field terminals</div>
              <div className="label-mono text-[8px] text-ink/35">
                tags per ISA-5.1 convention · rev A
              </div>
            </div>

            <div className="scroll-light mt-4 -mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-ink/10">
                    {["Tag", "Signal", "Connection", "Dir", "Voltage band", "Engineering note"].map(
                      (heading) => (
                        <th
                          key={heading}
                          className="label-mono py-2.5 pr-4 font-medium text-ink/35 last:pr-0"
                        >
                          {heading}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {IO_ROWS.map((row) => (
                    <tr key={row.tag} className="border-b border-ink/[0.06] align-top last:border-b-0">
                      <td className="py-3 pr-4">
                        <span className="rounded-md bg-ink/[0.06] px-2 py-1 font-mono text-[10px] font-medium text-ink/80">
                          {row.tag}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[12.5px] leading-snug text-ink/75">
                        {row.signal}
                      </td>
                      <td className="py-3 pr-4 font-mono text-[10px] leading-relaxed text-ink/55">
                        {row.pins}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={cn(
                            "inline-flex whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[9px]",
                            DIR_BADGE[row.dir] ?? "border-ink/15 text-ink/55",
                          )}
                        >
                          {row.dir}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 font-mono text-[10px] leading-relaxed text-ink/55">
                        {row.band}
                      </td>
                      <td className="py-3 text-[12px] leading-relaxed text-ink/55">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 border-t border-ink/10 pt-4 font-mono text-[9.5px] leading-relaxed text-ink/40">
              GPIO budget: 9 signal pins used (17, 18, 19, 21, 25, 26, 27, 32, 35) plus 5 V, 3V3 and
              GND. GPIO4 or GPIO13 could replace GPIO35 if you want an input with an internal
              pull-up instead of a hard-wired pull-down; GPIO34–39 are input-only with no internal
              pull-ups, so they suit fail-safe pull-down sensing like S0. GPIO 6–11 are reserved for
              the SPI flash. Avoid GPIO5 and GPIO15 as outputs: they are boot-strapping pins.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
