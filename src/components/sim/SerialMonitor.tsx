import { useEffect, useRef, useState } from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import type { PlantSim } from "@/hooks/usePlantSim";
import type { SerialKind } from "@/sim/engine";
import { cn } from "@/utils/cn";
import { copyText } from "@/utils/clipboard";

const KIND_CLASS: Record<SerialKind, string> = {
  sys: "text-white/35",
  info: "text-white/55",
  level: "text-[#7fe0d8]/85",
  state: "text-[#a9f2ea]",
  pump: "text-[#f3e4c2]",
  warn: "text-[#f0c069]",
  alarm: "text-[#ff9b88]",
  ok: "text-[#98e6ab]",
  test: "text-[#c8b6ff]",
};

function stamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}

export function SerialMonitor({ sim }: { sim: PlantSim }) {
  const terminalRef = useRef<HTMLDivElement | null>(null);
  const [follow, setFollow] = useState(true);
  const [copied, setCopied] = useState(false);
  const lines = sim.serial;
  const lastId = lines.length > 0 ? lines[lines.length - 1].id : 0;

  useEffect(() => {
    if (!follow) return;
    const el = terminalRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId, follow]);

  const copyLog = async () => {
    const text = lines.map((line) => `[${stamp(line.t)}] ${line.text}`).join("\n");
    if (await copyText(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const onScroll = () => {
    const el = terminalRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (atBottom !== follow) setFollow(atBottom);
  };

  return (
    <div className="flex h-full flex-col rounded-[22px] border border-white/10 bg-white/[0.025] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label-mono flex items-center gap-2 text-white/50">
            <span className="soft-pulse h-1.5 w-1.5 rounded-full bg-[#8de3a4]" />
            Serial monitor
          </div>
          <div className="mt-1 font-mono text-[9.5px] tracking-[0.06em] text-white/35">
            UART0 · 115200 8N1 · COM port stream
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFollow((value) => !value)}
            className={cn(
              "rounded-md border px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] transition-colors",
              follow
                ? "border-aqua/30 bg-aqua/10 text-aqua"
                : "border-white/10 text-white/45 hover:border-white/25 hover:text-white/75",
            )}
            title="Follow the newest lines"
          >
            {follow ? "Following" : "Follow"}
          </button>
          <button
            type="button"
            onClick={copyLog}
            disabled={lines.length === 0}
            className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/55 transition-colors hover:border-white/25 hover:text-white disabled:opacity-30"
            title="Copy the visible log"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => sim.clearSerial()}
            disabled={lines.length === 0}
            className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/55 transition-colors hover:border-white/25 hover:text-white disabled:opacity-30"
            title="Clear the log buffer"
          >
            <Trash2 size={11} />
            Clear
          </button>
        </div>
      </div>

      <div
        ref={terminalRef}
        onScroll={onScroll}
        className="scroll-dark mt-3 h-[300px] overflow-y-auto rounded-xl border border-white/10 bg-[#040d0f] p-3 font-mono text-[10.5px] leading-[1.65] sm:h-[340px] sm:text-[11px]"
        role="log"
        aria-live="off"
        aria-label="ESP32 serial monitor output"
      >
        {lines.length === 0 ? (
          <div className="font-mono text-[10.5px] text-white/30">
            — log cleared. The controller is still running; new events will appear here. —
          </div>
        ) : (
          lines.map((line) => (
            <div key={line.id} className="flex gap-2 whitespace-pre-wrap break-words">
              <span className="shrink-0 select-none text-white/22">{stamp(line.t)}</span>
              <span className={KIND_CLASS[line.kind]}>{line.text}</span>
            </div>
          ))
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3 font-mono text-[9px] text-white/30">
        <span>{lines.length} lines buffered · newest at the bottom</span>
        <span className="nums">t = {sim.clock.toFixed(1)} s</span>
      </div>
    </div>
  );
}
