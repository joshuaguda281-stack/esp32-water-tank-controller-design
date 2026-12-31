import { useState } from "react";
import { ArrowDown, Menu, X } from "lucide-react";
import { Brand } from "@/components/Brand";
import { cn } from "@/utils/cn";

const LINKS = [
  { href: "#plant", label: "Live plant" },
  { href: "#logic", label: "Control logic" },
  { href: "#wiring", label: "Wiring & I/O" },
  { href: "#firmware", label: "Firmware" },
  { href: "#hardware", label: "Hardware" },
  { href: "#safety", label: "Safety" },
];

export function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-ink/[0.08] bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <Brand />

        <nav className="hidden items-center gap-7 xl:flex" aria-label="Primary">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13px] font-medium text-ink/60 transition-colors hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#firmware"
            className="hidden items-center gap-2 rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-paper transition-colors hover:bg-ink-2 lg:inline-flex"
          >
            Read the firmware
            <ArrowDown size={13} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 text-ink/70 transition-colors hover:border-ink/35 hover:text-ink xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? <X size={17} aria-hidden="true" /> : <Menu size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-nav"
          className="rise max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-ink/10 bg-paper xl:hidden"
        >
          <nav
            className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-6 gap-y-1 px-5 py-4 sm:px-8 lg:px-12"
            aria-label="Mobile"
          >
            {LINKS.map((link, index) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-baseline gap-3 border-b border-ink/[0.07] py-3 text-[15px] font-medium text-ink/80 transition-colors hover:text-ink",
                )}
              >
                <span className="font-mono text-[9px] text-ink/35">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mx-auto max-w-[1320px] px-5 pb-5 sm:px-8 lg:px-12">
            <a
              href="#firmware"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[12.5px] font-medium text-paper"
            >
              Read the firmware
              <ArrowDown size={13} aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
