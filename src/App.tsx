import { memo } from "react";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { HardwareSection } from "@/components/hardware/HardwareSection";
import { FirmwareSection } from "@/components/firmware/FirmwareSection";
import { ControlLogicSection } from "@/components/logic/ControlLogicSection";
import { Nav } from "@/components/Nav";
import { SafetySection } from "@/components/safety/SafetySection";
import { SimulatorSection } from "@/components/sim/SimulatorSection";
import { WiringSection } from "@/components/wiring/WiringSection";
import { usePlantSim } from "@/hooks/usePlantSim";

// Static sections are memoised so the 10 Hz plant snapshot does not re-render
// the code viewer, BOM tables and schematics.
const NavStatic = memo(Nav);
const WiringStatic = memo(WiringSection);
const FirmwareStatic = memo(FirmwareSection);
const HardwareStatic = memo(HardwareSection);
const FooterStatic = memo(Footer);

export default function App() {
  const sim = usePlantSim();

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#plant"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-[12px] focus:text-paper"
      >
        Skip to the live simulator
      </a>

      <NavStatic />

      <main>
        <Hero sim={sim} />
        <SimulatorSection sim={sim} />
        <ControlLogicSection sim={sim} />
        <WiringStatic />
        <FirmwareStatic />
        <HardwareStatic />
        <SafetySection sim={sim} />
      </main>

      <FooterStatic />
    </div>
  );
}
