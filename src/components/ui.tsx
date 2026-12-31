import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function SectionIntro({
  index,
  kicker,
  title,
  lead,
  dark = false,
  right,
}: {
  index: string;
  kicker: string;
  title: ReactNode;
  lead?: ReactNode;
  dark?: boolean;
  right?: ReactNode;
}) {
  return (
    <div className="mb-10 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between md:gap-12">
      <div className="max-w-3xl">
        <div
          className={cn(
            "label-mono flex items-center gap-3",
            dark ? "text-white/45" : "text-ink/45",
          )}
        >
          <span className={dark ? "text-aqua" : "text-teal"}>{index}</span>
          <span className={cn("h-px w-8", dark ? "bg-white/20" : "bg-ink/20")} />
          {kicker}
        </div>
        <h2
          className={cn(
            "mt-4 text-pretty text-[clamp(2rem,4vw,3.45rem)] font-medium leading-[1.02] tracking-[-0.035em]",
            dark ? "text-white" : "text-ink",
          )}
        >
          {title}
        </h2>
      </div>
      <div className={cn("md:max-w-[22rem] md:shrink", dark ? "text-white/50" : "text-ink/60")}>
        {right ?? (
          <p className="text-[14.5px] leading-relaxed">{lead}</p>
        )}
      </div>
    </div>
  );
}

export function InlineCode({
  children,
  dark = false,
}: {
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <code
      className={cn(
        "rounded px-1.5 py-0.5 font-mono text-[0.88em]",
        dark ? "bg-white/[0.07] text-aqua" : "bg-ink/[0.06] text-teal",
      )}
    >
      {children}
    </code>
  );
}
