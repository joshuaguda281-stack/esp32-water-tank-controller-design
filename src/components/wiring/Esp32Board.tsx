import { useState } from "react";
import {
  BOARD_LEFT,
  BOARD_RIGHT,
  PIN_USES,
  type BoardPin,
  type PinUse,
} from "@/data/engineering";
import { cn } from "@/utils/cn";

const DIR_STYLE: Record<PinUse["direction"], string> = {
  DO: "border-aqua/30 bg-aqua/10 text-aqua",
  DI: "border-[#9dc7d8]/30 bg-[#9dc7d8]/10 text-[#b8d9e7]",
  PULSE: "border-[#c8b6ff]/30 bg-[#c8b6ff]/10 text-[#d6c9ff]",
  POWER: "border-amber/30 bg-amber/10 text-amber",
  GND: "border-white/15 bg-white/5 text-white/55",
};

function PinColumn({
  pins,
  side,
  selected,
  onSelect,
}: {
  pins: BoardPin[];
  side: "left" | "right";
  selected: string;
  onSelect: (key: string) => void;
}) {
  const isLeft = side === "left";
  return (
    <div className="flex flex-col justify-between gap-[2px]">
      {pins.map((pin) => {
        const use = pin.key ? PIN_USES[pin.key] : undefined;
        const selectedNow = pin.key !== null && pin.key === selected;
        const clickable = Boolean(pin.key && use);
        const tagStyle =
          use?.direction === "POWER" || use?.direction === "GND"
            ? "border-amber/25 bg-amber/[0.08] text-amber/90"
            : "border-aqua/20 bg-aqua/[0.07] text-aqua/85";

        return (
          <button
            key={`${side}-${pin.label}`}
            type="button"
            disabled={!clickable}
            onClick={() => pin.key && onSelect(pin.key)}
            title={use ? `${pin.label} · ${use.tag} · ${use.title}` : `${pin.label} · not used`}
            className={cn(
              "flex h-[22px] items-center gap-1.5 rounded-md px-1.5 font-mono text-[9.5px] leading-none transition-colors",
              clickable ? "text-white/80 hover:bg-white/[0.06]" : "cursor-default text-white/22",
              selectedNow && "bg-aqua/15 text-white ring-1 ring-inset ring-aqua/40",
              isLeft ? "text-left" : "text-right",
            )}
          >
            {isLeft ? (
              <>
                <span className={cn("font-medium", selectedNow && "text-aqua")}>{pin.label}</span>
                <span className="flex-1" />
                {use ? (
                  <span
                    className={cn(
                      "rounded border px-1 py-[2px] text-[7.5px] leading-none tracking-[0.05em]",
                      tagStyle,
                    )}
                  >
                    {use.tag}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    use ? "bg-aqua" : "bg-white/10",
                  )}
                />
              </>
            ) : (
              <>
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    use ? "bg-aqua" : "bg-white/10",
                  )}
                />
                {use ? (
                  <span
                    className={cn(
                      "rounded border px-1 py-[2px] text-[7.5px] leading-none tracking-[0.05em]",
                      tagStyle,
                    )}
                  >
                    {use.tag}
                  </span>
                ) : null}
                <span className="flex-1" />
                <span className={cn("font-medium", selectedNow && "text-aqua")}>{pin.label}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Esp32Board() {
  const [selected, setSelected] = useState("26");
  const use = PIN_USES[selected];

  return (
    <div className="flex h-full flex-col rounded-[22px] border border-ink/10 bg-ink p-5 text-[#E9F0EA] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="label-mono text-white/50">I/O assignment · live pin map</div>
        <div className="label-mono text-[8px] text-white/30">ESP32 DevKit V1 · 30-pin</div>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-white/45">
        Tap an aqua pin to see its divider values, GPIO mode and firmware hook. Grey pins are free.
        Silkscreen differs between clones: GPIO17 is often marked TX2.
      </p>

      <div className="scroll-dark mt-5 w-full max-w-full overflow-x-auto pb-1">
        <div className="mx-auto min-w-[420px] max-w-[480px]">
          <div className="grid grid-cols-[minmax(0,1fr)_84px_minmax(0,1fr)] items-stretch gap-x-3">
            <PinColumn
              pins={BOARD_LEFT}
              side="left"
              selected={selected}
              onSelect={setSelected}
            />

            {/* board */}
            <div className="relative flex min-h-[360px] flex-col items-center justify-between overflow-hidden rounded-[10px] border border-white/15 bg-gradient-to-b from-[#0f3539] to-[#082024] px-2 py-3 shadow-[inset_0_0_28px_rgba(0,0,0,0.4)]">
              <div className="absolute bottom-3 left-2 top-3 w-px bg-white/10" />
              <div className="absolute bottom-3 right-2 top-3 w-px bg-white/10" />

              {/* PCB antenna */}
              <div className="relative w-full">
                <div className="mx-auto h-[26px] w-full max-w-[64px] rounded-[3px] border border-white/10 bg-[#07181a] p-1">
                  <svg viewBox="0 0 60 20" className="h-full w-full text-aqua/70" aria-hidden="true">
                    <path
                      d="M3 17 V4 H9 V13 H15 V4 H21 V13 H27 V4 H33 V13 H39 V4 H45 V13 H51 V4 H57 V17"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="square"
                    />
                  </svg>
                </div>
              </div>

              {/* shield can */}
              <div className="my-2 w-full rounded-[4px] border border-black/30 bg-gradient-to-b from-[#d3dedb] via-[#a9b8b7] to-[#7d9091] px-1.5 py-2 text-center text-[#192b2d] shadow-[0_2px_5px_rgba(0,0,0,0.45)]">
                <div className="font-mono text-[6.5px] font-semibold leading-tight tracking-[0.02em]">
                  ESP32-WROOM-32
                </div>
                <div className="mt-0.5 font-mono text-[5.5px] leading-tight opacity-60">
                  Wi-Fi + BT · 3.3 V
                </div>
              </div>

              {/* small SMD decoration */}
              <div className="grid w-full grid-cols-6 gap-1 px-1 opacity-70">
                {Array.from({ length: 12 }, (_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 rounded-[1px]",
                      i % 5 === 0 ? "bg-amber/70" : i % 3 === 0 ? "bg-aqua/50" : "bg-white/15",
                    )}
                  />
                ))}
              </div>

              <div className="mt-2 flex w-full items-center justify-between px-1 font-mono text-[5.5px] text-white/35">
                <span>EN</span>
                <span>BOOT</span>
              </div>
              <div className="mt-0.5 flex w-full items-center justify-between px-1">
                <span className="h-2 w-2 rounded-full border border-white/25" />
                <span className="h-2 w-2 rounded-full border border-white/25" />
              </div>

              {/* USB connector */}
              <div className="mt-2 flex w-full flex-col items-center">
                <span className="h-2.5 w-8 rounded-b-[3px] rounded-t-[2px] border border-white/25 bg-gradient-to-b from-[#c6d2d0] to-[#778b8d]" />
                <span className="mt-1 font-mono text-[5.5px] tracking-[0.08em] text-white/35">
                  MICRO-USB
                </span>
              </div>
            </div>

            <PinColumn
              pins={BOARD_RIGHT}
              side="right"
              selected={selected}
              onSelect={setSelected}
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[9px] text-white/30">
        <span>Top view · not to scale · USB at the bottom</span>
        <span className="hidden sm:inline">14 of 30 pins free</span>
      </div>

      {/* selected pin detail */}
      <div className="mt-4 flex-1 rounded-xl border border-white/10 bg-black/25 p-4">
        {use ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="label-mono text-white/40">Selected pin · {use.gpio}</div>
              <span
                className={cn(
                  "rounded-md border px-2 py-1 font-mono text-[8.5px] tracking-[0.08em]",
                  DIR_STYLE[use.direction],
                )}
              >
                {use.direction}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
              <span className="rounded-md border border-aqua/25 bg-aqua/10 px-2 py-1 font-mono text-[9.5px] text-aqua">
                {use.tag}
              </span>
              <span className="text-[15px] font-medium text-white">{use.title}</span>
            </div>
            <dl className="mt-3 space-y-2.5 text-[11.5px] leading-relaxed">
              <div>
                <dt className="label-mono text-[8px] text-white/30">Signal</dt>
                <dd className="mt-0.5 text-white/65">{use.signal}</dd>
              </div>
              <div>
                <dt className="label-mono text-[8px] text-white/30">Wiring</dt>
                <dd className="mt-0.5 text-white/65">{use.wiring}</dd>
              </div>
              <div>
                <dt className="label-mono text-[8px] text-white/30">Firmware</dt>
                <dd className="mt-0.5 text-white/65">{use.firmware}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="text-[12px] text-white/40">
            Select an aqua pin on the board to see its electrical notes.
          </p>
        )}
      </div>
    </div>
  );
}
