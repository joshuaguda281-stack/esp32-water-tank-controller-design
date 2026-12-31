import { useMemo, useState, type ReactNode } from "react";
import { Check, Code2, Copy, Download } from "lucide-react";
import { SectionIntro } from "@/components/ui";
import { FIRMWARE_INO } from "@/data/firmware";
import { cn } from "@/utils/cn";
import { copyText } from "@/utils/clipboard";

const TOKEN_RE =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b(?:static|constexpr|const|void|bool|float|uint8_t|uint16_t|uint32_t|int8_t|enum|struct|class|return|if|else|switch|case|break|default|for|while|true|false|nullptr|NAN|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|RISING|F|volatile|IRAM_ATTR|unsigned|inline|extern)\b)|(\b\d+(?:\.\d+)?(?:[uUlLfF]+)?\b)|(\b[A-Za-z_]\w*(?=\s*\())/g;

function highlight(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(code)) !== null) {
    if (match.index > last) {
      nodes.push(<span key={key++}>{code.slice(last, match.index)}</span>);
    }
    let cls = "text-[#a9f2ea]";
    if (match[1]) cls = "text-white/30";
    else if (match[2]) cls = "text-[#e9c87c]";
    else if (match[3]) cls = "text-[#8bd5ff]";
    else if (match[4]) cls = "text-[#f0b27a]";

    nodes.push(
      <span key={key++} className={cls}>
        {match[0]}
      </span>,
    );
    last = match.index + match[0].length;
  }
  if (last < code.length) nodes.push(<span key={key++}>{code.slice(last)}</span>);
  return nodes;
}

const LINE_COUNT = FIRMWARE_INO.trimEnd().split("\n").length;
const LINE_NUMBERS = Array.from({ length: LINE_COUNT }, (_, index) => String(index + 1)).join("\n");

const SMALL_BTN =
  "flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/55 transition-colors hover:border-white/25 hover:text-white";

export function FirmwareSection() {
  const [copied, setCopied] = useState(false);
  const nodes = useMemo(() => highlight(FIRMWARE_INO), []);

  const copyCode = async () => {
    if (await copyText(FIRMWARE_INO)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const downloadCode = () => {
    const blob = new Blob([FIRMWARE_INO], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "water_tank_controller.ino";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="firmware" className="relative scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <SectionIntro
          index="04"
          kicker="Firmware"
          title={
            <>
              The whole controller,
              <br />
              <span className="text-ink/40">in one readable sketch.</span>
            </>
          }
          lead={
            <>
              One Arduino-ESP32 file. No libraries beyond the core. A state register, hard timers
              built from <code className="rounded bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] text-teal">millis()</code>,
              median-of-five sensor conditioning, and a serial log that explains every decision.
              The browser bench above follows the same rules, transition for transition.
            </>
          }
        />

        <div className="overflow-hidden rounded-[22px] border border-white/10 bg-[#061214] text-[#E9F0EA] shadow-[0_30px_80px_-50px_rgba(11,28,30,0.6)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-aqua">
                <Code2 size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="truncate font-mono text-[11px] text-white/85">
                  water_tank_controller.ino
                </div>
                <div className="mt-0.5 font-mono text-[9px] text-white/35">
                  Arduino-ESP32 core 2.x · {LINE_COUNT} lines · {FIRMWARE_INO.length.toLocaleString("en-US")} bytes · no external libraries
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={copyCode} className={SMALL_BTN} title="Copy the sketch">
                {copied ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                {copied ? "Copied" : "Copy code"}
              </button>
              <button
                type="button"
                onClick={downloadCode}
                className={cn(SMALL_BTN, "border-aqua/25 bg-aqua/10 text-aqua hover:border-aqua/50 hover:text-white")}
                title="Download water_tank_controller.ino"
              >
                <Download size={11} aria-hidden="true" />
                Download .ino
              </button>
            </div>
          </div>

          <div
            className="scroll-dark max-h-[620px] overflow-auto"
            role="region"
            aria-label="Firmware source code, water_tank_controller.ino"
            tabIndex={0}
          >
            <div className="flex min-w-max">
              <pre
                aria-hidden="true"
                className="sticky left-0 z-10 select-none border-r border-white/[0.06] bg-[#061214] px-4 py-5 text-right font-mono text-[10.5px] leading-[1.75] text-white/20 sm:text-[11px]"
              >
                {LINE_NUMBERS}
              </pre>
              <pre className="px-5 py-5 font-mono text-[10.5px] leading-[1.75] text-white/75 sm:text-[11px]">
                <code>{nodes}</code>
              </pre>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 border-t border-white/10 px-5 py-3.5 font-mono text-[9px] leading-relaxed text-white/30 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>pin modes are set before any output is driven · the relay driver is de-energised at reset</span>
            <span>scan ≈ 20 Hz · sampling 5 Hz · telemetry 0.5 Hz</span>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            {
              title: "No delay() in the control loop",
              body: "Every interval is a millis() comparison. The only blocking calls are the two ultrasonic reads: pulseIn() waits at most 30 ms each, once per 200 ms sample. A late scan delays a decision by milliseconds, never by a second — and the timers themselves are all measured in elapsed milliseconds.",
            },
            {
              title: "Flash & monitor",
              body: "Board: ESP32 DevKit V1. Upload at 115200, then open the serial monitor at 115200 8N1. The sketch uses no external libraries, so there is nothing to install beyond the ESP32 core. Verify GPIO17 is broken out (often labelled TX2) and that the ECHO divider is wired before powering the sensor rail.",
            },
            {
              title: "Known limits · rev B backlog",
              body: "Rev A does not detect a sensor stuck at a plausible constant value; the hardwired high-high float S3 and the overflow pipe cover that case. Rev B should add a cycle-time / rate-of-change watchdog, an external watchdog IC, and flow-total logging to NVS. A local LCD is optional and deliberately left out.",
            },
          ].map((card) => (
            <div key={card.title} className="rounded-[18px] border border-ink/10 bg-white/45 p-5">
              <h3 className="text-[15px] font-medium tracking-[-0.01em] text-ink">{card.title}</h3>
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink/60">{card.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
