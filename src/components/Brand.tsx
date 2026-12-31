import { cn } from "@/utils/cn";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      href="#top"
      className={cn(
        "group inline-flex items-center gap-2.5",
        light ? "text-paper" : "text-ink",
      )}
      aria-label="Lowline WT-01 — back to top"
    >
      <span
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[9px]",
          light ? "bg-paper text-ink" : "bg-ink text-aqua",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3.2c3.4 4.1 5.4 6.9 5.4 9.5A5.4 5.4 0 0 1 12 18.1a5.4 5.4 0 0 1-5.4-5.4c0-2.6 2-5.4 5.4-9.5Z" />
          <path d="M7.6 15.8c1.3 1 2.8 1.5 4.4 1.5s3.1-.5 4.4-1.5" />
        </svg>
      </span>
      <span className="leading-none">
        <span className="block text-[15px] font-semibold tracking-[0.16em]">LOWLINE</span>
        <span
          className={cn(
            "mt-1 block font-mono text-[8px] tracking-[0.16em]",
            light ? "text-paper/45" : "text-ink/45",
          )}
        >
          WT-01 / ESP32
        </span>
      </span>
    </a>
  );
}
