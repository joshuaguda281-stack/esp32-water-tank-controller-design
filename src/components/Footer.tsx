import { Brand } from "@/components/Brand";

const LINKS = [
  { href: "#plant", label: "Live plant" },
  { href: "#logic", label: "Control logic" },
  { href: "#wiring", label: "Wiring & I/O" },
  { href: "#firmware", label: "Firmware" },
  { href: "#hardware", label: "Hardware" },
  { href: "#safety", label: "Safety & FMEA" },
];

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-ink text-[#E9F0EA]">
      <div className="mx-auto max-w-[1320px] px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Brand light />
            <p className="mt-5 text-[13.5px] leading-relaxed text-white/45">
              An open engineering reference: one ESP32, two ultrasonic sensors, one foolproof set of
              guards, and enough documentation to build it for real.
            </p>
            <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] leading-relaxed text-white/30">
              Rev A · 120 L tank · 0.37 kW monoblock · 24 VDC safety chain
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-12 gap-y-2">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[13px] text-white/55 underline-offset-4 transition-colors hover:text-white hover:underline"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 font-mono text-[9px] uppercase leading-relaxed tracking-[0.13em] text-white/30">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>Lowline WT-01 · automatic water tank controller</span>
            <span>Simulation runs entirely in your browser · no data leaves this page</span>
          </div>
          <p className="max-w-4xl normal-case tracking-normal text-[10.5px] text-white/25">
            Educational reference design. Not a certified safety device. Mains-voltage wiring,
            protective earth, RCD selection and motor protection must be installed and inspected by
            a competent person under the local wiring regulations. Bill-of-materials prices are
            indicative.
          </p>
        </div>
      </div>
    </footer>
  );
}
