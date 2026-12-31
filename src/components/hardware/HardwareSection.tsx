import { SectionIntro } from "@/components/ui";
import { BOM, BOM_GROUPS, BOM_TOTAL_USD, type BomItem } from "@/data/engineering";

function usd(value: number): string {
  return `$${value.toFixed(2)}`;
}

function groupSubtotal(group: string): number {
  return BOM.filter((item) => item.group === group).reduce(
    (sum, item) => sum + item.qty * item.unitUsd,
    0,
  );
}

function BomGroupCard({ group }: { group: string }) {
  const items: BomItem[] = BOM.filter((item) => item.group === group);
  const subtotal = groupSubtotal(group);

  return (
    <div className="overflow-hidden rounded-[22px] border border-ink/10 bg-white/55">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ink/10 px-5 py-4 sm:px-6">
        <div className="label-mono text-ink/50">{group}</div>
        <div className="font-mono text-[10px] text-ink/45">
          {items.length} line items · subtotal{" "}
          <span className="nums text-ink/80">{usd(subtotal)}</span>
        </div>
      </div>

      <div className="scroll-light w-full max-w-full overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-ink/10">
              <th className="label-mono px-5 py-2.5 font-medium text-ink/35 sm:px-6">Part / specification</th>
              <th className="label-mono px-3 py-2.5 text-center font-medium text-ink/35">Qty</th>
              <th className="label-mono px-3 py-2.5 text-right font-medium text-ink/35">Unit</th>
              <th className="label-mono px-3 py-2.5 text-right font-medium text-ink/35">Line</th>
              <th className="label-mono px-5 py-2.5 font-medium text-ink/35 sm:px-6">Why it is there</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.part} className="border-b border-ink/[0.06] align-top last:border-b-0">
                <td className="px-5 py-3 sm:px-6">
                  <div className="text-[13px] font-medium leading-snug text-ink/85">{item.part}</div>
                  <div className="mt-1 max-w-[28ch] text-[11.5px] leading-snug text-ink/45">
                    {item.spec}
                  </div>
                </td>
                <td className="nums px-3 py-3 text-center font-mono text-[11px] text-ink/60">
                  {item.qty}
                </td>
                <td className="nums px-3 py-3 text-right font-mono text-[11px] whitespace-nowrap text-ink/55">
                  {usd(item.unitUsd)}
                </td>
                <td className="nums px-3 py-3 text-right font-mono text-[11px] whitespace-nowrap text-ink/80">
                  {usd(item.qty * item.unitUsd)}
                </td>
                <td className="max-w-[36ch] px-5 py-3 text-[12px] leading-relaxed text-ink/55 sm:px-6">
                  {item.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HardwareSection() {
  return (
    <section
      id="hardware"
      className="relative scroll-mt-16 border-y border-ink/[0.06] bg-[#e9e4d9] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="05"
          kicker="Hardware & BOM"
          title={
            <>
              A short, boring
              <br />
              <span className="text-ink/40">parts list.</span>
            </>
          }
          lead={
            <>
              The interesting work is in the guards, not the parts count. One controller, two level
              sensors, one flow meter, one contactor and a handful of protection devices. Prices are
              indicative so you can see where the money goes: mostly into the pump and the
              electrical protection, as it should be.
            </>
          }
        />

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            {
              label: "Indicative BOM",
              value: `≈ $${BOM_TOTAL_USD.toFixed(0)}`,
              sub: "USD, 2025-ish, excl. labour, tax and the existing tank",
            },
            {
              label: "Controller I/O",
              value: "9",
              sub: "GPIO used · 4 DO · 4 DI · 1 pulse input",
            },
            {
              label: "Voltage domains",
              value: "3",
              sub: "230 VAC power · 24 VDC control · 5 / 3.3 V logic",
            },
            {
              label: "Enclosure",
              value: "IP65",
              sub: "300 × 400 × 150 mm · DIN rail · lockable door",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[18px] border border-ink/10 bg-white/50 px-4 py-4 sm:px-5 sm:py-5"
            >
              <div className="label-mono text-[8px] text-ink/40">{stat.label}</div>
              <div className="nums mt-2.5 text-[clamp(1.7rem,2.7vw,2.3rem)] font-medium leading-none tracking-[-0.035em] text-ink">
                {stat.value}
              </div>
              <div className="mt-2.5 text-[11.5px] leading-relaxed text-ink/50">{stat.sub}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {BOM_GROUPS.map((group) => (
            <BomGroupCard key={group} group={group} />
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="rounded-[22px] border border-ink/10 bg-ink p-5 text-[#E9F0EA] sm:p-6 lg:col-span-7">
            <div className="label-mono text-white/40">BOM total</div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="nums text-[clamp(2.2rem,4vw,3.2rem)] font-medium leading-none tracking-[-0.04em] text-white">
                {usd(BOM_TOTAL_USD)}
              </span>
              <span className="font-mono text-[10px] text-white/40">
                ≈ USD · {BOM.length} lines · controller, protection, pump and installation kit
              </span>
            </div>
            <p className="mt-4 max-w-[62ch] text-[12.5px] leading-relaxed text-white/50">
              The pump, contactor, overload, RCD and enclosure account for about three quarters of
              the cost. If the installation already has a protected final circuit and a DOL starter,
              reuse them and the controller-only spend drops to roughly US$55–70. The BOM assumes a
              new 0.37 kW monoblock pump and an existing 120 L tank; change either and you must
              re-check flow, fill time and the size of the overflow pipe.
            </p>
          </div>

          <div className="rounded-[22px] border border-ink/10 bg-white/55 p-5 sm:p-6 lg:col-span-5">
            <div className="label-mono text-ink/45">Where to spend, where to save</div>
            <ul className="mt-4 space-y-3">
              {[
                "Spend on protection: RCD, MCB, thermal overload and the hardwired floats are what let the controller fail safely.",
                "Save on displays and Wi-Fi widgets. The serial monitor is the required HMI; a cloud dashboard adds attack surface, not reliability.",
                "Do not omit FT-101. It is the only sensor that notices a pump that is spinning but not moving water.",
                "Use a 3.3 V ultrasonic if you want to drop the level dividers; keep the divider on the YF-S201 pulse line either way.",
              ].map((line) => (
                <li key={line} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink/60">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-teal/60" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-5 font-mono text-[9px] leading-relaxed text-ink/35">
          Indicative pricing only; region, brand and certification affect cost substantially. Not a
          quotation. Verify all component ratings, cable sizes and protective-device coordination
          for the actual installation.
        </p>
      </div>
    </section>
  );
}
