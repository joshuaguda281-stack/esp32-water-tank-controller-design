import { useId } from "react";
import type { CtrlState } from "@/sim/engine";

export const SCENE = { w: 820, h: 540 } as const;
export const TANK_SURFACE = { topY: 130, bottomY: 428 } as const;
export const SUMP_SURFACE = { topY: 404, bottomY: 500 } as const;

export function tankSurfaceY(pct: number): number {
  const p = Math.min(100, Math.max(0, pct));
  return TANK_SURFACE.bottomY - (p / 100) * (TANK_SURFACE.bottomY - TANK_SURFACE.topY);
}

export function sumpSurfaceY(pct: number): number {
  const p = Math.min(100, Math.max(0, pct));
  return SUMP_SURFACE.bottomY - (p / 100) * (SUMP_SURFACE.bottomY - SUMP_SURFACE.topY);
}

/** A 40 px-periodic wave surface, filled down to `depth` px. */
function wavePath(y: number, amp: number, depth: number): string {
  const xFrom = -200;
  const xTo = 960;
  let d = `M ${xFrom} ${y}`;
  for (let x = xFrom; x < xTo; x += 40) {
    d += ` q10,-${amp} 20,0 t20,0`;
  }
  return `${d} L ${xTo} ${y + depth} L ${xFrom} ${y + depth} Z`;
}

interface PlantSceneProps {
  tankPct: number;
  sourcePct: number;
  pumpOn: boolean;
  flowing: boolean;
  state: CtrlState;
  echoFault?: boolean;
  className?: string;
}

/**
 * Hand-built process drawing (no raster assets). Text is intentionally not
 * drawn here except tiny threshold ticks: all readouts are HTML overlays so
 * they stay legible on small screens.
 */
export function PlantScene({
  tankPct,
  sourcePct,
  pumpOn,
  flowing,
  state,
  echoFault = false,
  className,
}: PlantSceneProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (name: string) => `${name}-${rawId}`;
  const url = (name: string) => `url(#${id(name)})`;

  const tankY = tankSurfaceY(tankPct);
  const sumpY = sumpSurfaceY(sourcePct);
  const alarm = state === "DRY_LOCKOUT" || state === "SENSOR_FAULT" || state === "E_STOP";

  const discharge =
    "M 388 424 L 388 96 Q 388 78 406 78 L 578 78 Q 596 78 596 96 L 596 138";
  const suction = "M 298 458 L 356 458";

  return (
    <svg
      viewBox={`0 0 ${SCENE.w} ${SCENE.h}`}
      className={className}
      role="img"
      aria-label={`Water tank plant: tank ${tankPct.toFixed(1)} percent, sump ${sourcePct.toFixed(
        1,
      )} percent, pump ${pumpOn ? "running" : "stopped"}`}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <defs>
        <linearGradient id={id("water")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9af4ec" stopOpacity="0.95" />
          <stop offset="0.18" stopColor="#4ad4cf" stopOpacity="0.9" />
          <stop offset="0.55" stopColor="#177f86" stopOpacity="0.92" />
          <stop offset="1" stopColor="#083e48" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id={id("tankShell")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0c2023" />
          <stop offset="0.16" stopColor="#17383b" />
          <stop offset="0.5" stopColor="#0a1b1e" />
          <stop offset="0.86" stopColor="#173a3d" />
          <stop offset="1" stopColor="#0c2023" />
        </linearGradient>
        <linearGradient id={id("sumpShell")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#153539" />
          <stop offset="1" stopColor="#081a1c" />
        </linearGradient>
        <linearGradient id={id("metal")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#93a9a8" />
          <stop offset="0.35" stopColor="#dbe6e2" />
          <stop offset="0.62" stopColor="#7a9494" />
          <stop offset="1" stopColor="#33494c" />
        </linearGradient>
        <linearGradient id={id("motor")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9bdbc" />
          <stop offset="0.42" stopColor="#e3ece8" />
          <stop offset="0.7" stopColor="#7b9394" />
          <stop offset="1" stopColor="#2e4447" />
        </linearGradient>
        <linearGradient id={id("pipe")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a1a1c" />
          <stop offset="0.45" stopColor="#264a4e" />
          <stop offset="1" stopColor="#0d2225" />
        </linearGradient>
        <radialGradient id={id("halo")} cx="0.5" cy="0.45" r="0.62">
          <stop offset="0" stopColor="#2bb5b1" stopOpacity="0.16" />
          <stop offset="1" stopColor="#2bb5b1" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("tankClip")}>
          <rect x="552" y="116" width="180" height="316" rx="18" />
        </clipPath>
        <clipPath id={id("sumpClip")}>
          <rect x="52" y="396" width="246" height="100" rx="5" />
        </clipPath>
      </defs>

      {/* soft ambient halo */}
      <rect x="0" y="0" width={SCENE.w} height={SCENE.h} fill={url("halo")} />

      {/* floor datum */}
      <line
        x1="18"
        y1="506"
        x2="802"
        y2="506"
        stroke="rgba(233,243,238,0.16)"
        strokeDasharray="3 7"
      />
      <g stroke="rgba(233,243,238,0.08)" strokeWidth="1">
        {Array.from({ length: 26 }, (_, i) => (
          <line key={i} x1={30 + i * 30} y1="506" x2={22 + i * 30} y2="516" />
        ))}
      </g>

      {/* ───────────── sump / water source ───────────── */}
      <g>
        <rect
          x="46"
          y="392"
          width="258"
          height="114"
          rx="10"
          fill={url("sumpShell")}
          stroke="rgba(233,243,238,0.28)"
          strokeWidth="1.5"
        />
        <rect x="46" y="392" width="258" height="8" fill="rgba(233,243,238,0.12)" />
        <g clipPath={url("sumpClip")}>
          <rect
            x="52"
            y={sumpY}
            width="246"
            height={Math.max(0, 502 - sumpY)}
            fill={url("water")}
            opacity="0.92"
          />
          <path
            d={wavePath(sumpY + 2.5, 4, 150)}
            fill={url("water")}
            opacity="0.55"
            className="wave-b"
          />
          <path d={wavePath(sumpY, 4.5, 150)} fill={url("water")} className="wave-a" />
          <path
            d={wavePath(sumpY, 4.5, 150)}
            fill="none"
            stroke="rgba(196,255,248,0.5)"
            strokeWidth="1"
            className="wave-a"
          />
          <rect x="64" y="400" width="8" height="92" rx="4" fill="rgba(255,255,255,0.06)" />
        </g>
        <line
          x1="62"
          y1="396"
          x2="62"
          y2="502"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="2"
        />
        {/* make-up inlet */}
        <path
          d="M 26 374 L 52 374 L 52 392"
          fill="none"
          stroke="rgba(233,243,238,0.3)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="20" y="368" width="12" height="12" rx="2" fill={url("metal")} />
        {/* sump low-level tick */}
        <g stroke="rgba(233,243,238,0.35)" strokeWidth="1">
          <line x1="280" y1="495" x2="296" y2="495" />
          <line x1="280" y1="476" x2="290" y2="476" />
        </g>
      </g>

      {/* ───────────── tank stand ───────────── */}
      <g stroke="rgba(233,243,238,0.28)" strokeWidth="4" strokeLinecap="round">
        <line x1="574" y1="430" x2="574" y2="505" />
        <line x1="708" y1="430" x2="708" y2="505" />
        <line x1="560" y1="490" x2="722" y2="490" strokeWidth="3" />
        <line x1="560" y1="452" x2="722" y2="452" strokeWidth="2" opacity="0.55" />
      </g>
      <g fill="#0a1b1d" stroke="rgba(233,243,238,0.25)">
        <rect x="564" y="499" width="22" height="7" rx="2" />
        <rect x="698" y="499" width="22" height="7" rx="2" />
      </g>

      {/* ───────────── tank ───────────── */}
      <g>
        <rect
          x="548"
          y="104"
          width="188"
          height="330"
          rx="24"
          fill={url("tankShell")}
          stroke="rgba(233,243,238,0.36)"
          strokeWidth="1.6"
        />
        <g clipPath={url("tankClip")}>
          <rect
            x="552"
            y={tankY}
            width="180"
            height={Math.max(0, 434 - tankY)}
            fill={url("water")}
            opacity="0.94"
          />
          <path
            d={wavePath(tankY + 3, 4.5, 180)}
            fill={url("water")}
            opacity="0.55"
            className="wave-b"
          />
          <path d={wavePath(tankY, 5, 180)} fill={url("water")} className="wave-a" />
          <path
            d={wavePath(tankY, 5, 180)}
            fill="none"
            stroke="rgba(196,255,248,0.55)"
            strokeWidth="1.1"
            className="wave-a"
          />
          <rect x="558" y="128" width="9" height="284" rx="4.5" fill="rgba(255,255,255,0.07)" />
          <rect x="722" y="128" width="4" height="284" rx="2" fill="rgba(0,0,0,0.22)" />
          {/* start / stop threshold rules */}
          <g strokeDasharray="3 5" strokeWidth="1">
            <line
              x1="552"
              x2="738"
              y1={tankSurfaceY(20)}
              y2={tankSurfaceY(20)}
              stroke="rgba(242,239,232,0.42)"
            />
            <line
              x1="552"
              x2="738"
              y1={tankSurfaceY(90)}
              y2={tankSurfaceY(90)}
              stroke="rgba(154,244,236,0.55)"
            />
          </g>
        </g>

        {/* shell edge + glass highlight */}
        <rect
          x="548"
          y="104"
          width="188"
          height="330"
          rx="24"
          fill="none"
          stroke="rgba(233,243,238,0.38)"
          strokeWidth="1.6"
        />
        <path
          d="M 566 120 Q 558 130 558 148 L 558 396"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* lid */}
        <ellipse
          cx="642"
          cy="106"
          rx="92"
          ry="13"
          fill="#0c2023"
          stroke="rgba(233,243,238,0.34)"
          strokeWidth="1.4"
        />
        <ellipse cx="642" cy="104" rx="70" ry="8" fill="none" stroke="rgba(233,243,238,0.12)" />
        {/* tick marks */}
        <g stroke="rgba(233,243,238,0.6)" strokeWidth="1.4">
          <line x1="728" y1={tankSurfaceY(90)} x2="744" y2={tankSurfaceY(90)} stroke="#9af4ec" />
          <line x1="728" y1={tankSurfaceY(20)} x2="744" y2={tankSurfaceY(20)} />
          <line x1="728" y1={tankSurfaceY(50)} x2="736" y2={tankSurfaceY(50)} opacity="0.5" />
          <line x1="728" y1={tankSurfaceY(100)} x2="736" y2={tankSurfaceY(100)} opacity="0.5" />
        </g>
      </g>

      {/* ───────────── ultrasonic sensor LT-101 ───────────── */}
      <g>
        <line x1="642" y1="60" x2="642" y2="84" stroke="rgba(233,243,238,0.35)" strokeWidth="2" />
        <rect x="628" y="48" width="28" height="7" rx="2" fill={url("metal")} opacity="0.8" />
        <rect
          x="626"
          y="82"
          width="32"
          height="15"
          rx="3.5"
          fill="#0f2b2e"
          stroke="rgba(233,243,238,0.5)"
          strokeWidth="1.2"
        />
        <rect x="630" y="96" width="9" height="7" rx="2.5" fill="#93a9a8" />
        <rect x="645" y="96" width="9" height="7" rx="2.5" fill="#93a9a8" />
        <circle cx="634.5" cy="99.5" r="2" fill="#0a1819" />
        <circle cx="649.5" cy="99.5" r="2" fill="#0a1819" />
        {echoFault ? (
          <g>
            <line x1="620" y1="76" x2="686" y2="76" stroke="#ff9a8a" strokeWidth="2" />
            <text x="690" y="80" fill="#ff9a8a" fontSize="12" fontFamily="monospace">
              !
            </text>
          </g>
        ) : null}
        {/* ranging pulses, drawn downward into the open lid */}
        <g fill="none" stroke="#7de9e1" strokeWidth="1.6" strokeLinecap="round">
          <path
            d="M 632 112 A 14 14 0 0 0 652 112"
            className="sensor-ping"
            opacity="0.7"
          />
          <path
            d="M 624 112 A 25 25 0 0 0 660 112"
            className="sensor-ping sensor-ping-2"
            opacity="0.5"
          />
          <path
            d="M 616 112 A 36 36 0 0 0 668 112"
            className="sensor-ping sensor-ping-3"
            opacity="0.35"
          />
        </g>
      </g>

      {/* ───────────── discharge pipe: pump → tank inlet ───────────── */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={discharge} stroke="#061214" strokeWidth="22" />
        <path d={discharge} stroke={url("pipe")} strokeWidth="15" />
        <path
          d={discharge}
          stroke="rgba(233,243,238,0.14)"
          strokeWidth="2"
          transform="translate(-4 -4)"
        />
        <path
          d={discharge}
          stroke="#5fded6"
          strokeWidth="5.5"
          strokeDasharray="6 11"
          className={flowing ? "flow-dash" : undefined}
          opacity={flowing ? 0.95 : 0.14}
        />
        {/* pipe clamps */}
        <g fill="#0a1b1d" stroke="rgba(233,243,238,0.3)" strokeWidth="1.2">
          <rect x="384" y="250" width="9" height="18" rx="2" />
          <rect x="384" y="348" width="9" height="18" rx="2" />
          <rect x="466" y="74" width="18" height="9" rx="2" />
          <rect x="520" y="74" width="18" height="9" rx="2" />
        </g>
        {/* inlet flange */}
        <rect x="582" y="130" width="28" height="8" rx="2.5" fill={url("metal")} />
        <rect x="382" y="112" width="12" height="26" rx="3" fill={url("metal")} opacity="0.85" />
      </g>

      {/* ───────────── suction pipe: sump → pump ───────────── */}
      <g fill="none" strokeLinecap="round">
        <path d={suction} stroke="#061214" strokeWidth="22" />
        <path d={suction} stroke={url("pipe")} strokeWidth="15" />
        <path
          d={suction}
          stroke="#5fded6"
          strokeWidth="5.5"
          strokeDasharray="6 11"
          className={flowing ? "flow-dash" : undefined}
          opacity={flowing ? 0.95 : 0.14}
        />
        <rect x="292" y="444" width="10" height="28" rx="2.5" fill={url("metal")} />
      </g>

      {/* ───────────── pump P-101 / motor M-101 ───────────── */}
      <g>
        <rect
          x="336"
          y="491"
          width="194"
          height="11"
          rx="3.5"
          fill="#0a1b1d"
          stroke="rgba(233,243,238,0.26)"
        />
        {/* motor body */}
        <rect
          x="434"
          y="430"
          width="78"
          height="55"
          rx="9"
          fill={url("motor")}
          stroke="rgba(233,243,238,0.32)"
          strokeWidth="1.2"
        />
        <g stroke="rgba(4,16,18,0.38)" strokeWidth="2">
          {Array.from({ length: 9 }, (_, i) => (
            <line key={i} x1={444 + i * 7} y1="438" x2={444 + i * 7} y2="478" />
          ))}
        </g>
        <rect
          x="510"
          y="436"
          width="9"
          height="43"
          rx="3"
          fill="#0b1d20"
          stroke="rgba(233,243,238,0.25)"
        />
        <rect
          x="463"
          y="417"
          width="27"
          height="15"
          rx="3"
          fill="#103034"
          stroke="rgba(233,243,238,0.36)"
        />
        <circle cx="469" cy="424.5" r="2.2" fill={alarm ? "#ff9a8a" : "#5fded6"} />
        <rect x="441" y="485" width="12" height="8" rx="2" fill="#0c2225" />
        <rect x="492" y="485" width="12" height="8" rx="2" fill="#0c2225" />

        {/* volute casing */}
        <circle
          cx="392"
          cy="458"
          r="42"
          fill={url("metal")}
          stroke="rgba(4,16,18,0.65)"
          strokeWidth="2"
        />
        <circle cx="392" cy="458" r="33" fill="#0c2225" stroke="rgba(233,243,238,0.28)" />
        <g fill="rgba(8,22,24,0.55)">
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i * 60 * Math.PI) / 180;
            return (
              <circle
                key={i}
                cx={392 + Math.cos(a) * 37.5}
                cy={458 + Math.sin(a) * 37.5}
                r="2.1"
              />
            );
          })}
        </g>
        {/* impeller */}
        <g transform="translate(392 458)">
          <g className={pumpOn ? "impeller spin" : "impeller"}>
            {Array.from({ length: 6 }, (_, i) => (
              <path
                key={i}
                d="M 2 0 C 10 -9 22 -8 26 1"
                fill="none"
                stroke={pumpOn ? "#5fded6" : "#5d7f81"}
                strokeWidth="4.6"
                strokeLinecap="round"
                transform={`rotate(${i * 60})`}
              />
            ))}
            <circle r="5.5" fill="#c7d8d5" stroke="#122b2e" strokeWidth="1.5" />
          </g>
        </g>
        <circle cx="392" cy="458" r="42" fill="none" stroke="rgba(233,243,238,0.16)" />
      </g>

      {/* status halo under the pump when running */}
      {pumpOn ? (
        <ellipse
          cx="430"
          cy="506"
          rx="132"
          ry="7"
          fill="rgba(95,222,214,0.16)"
          className="soft-pulse"
        />
      ) : null}
    </svg>
  );
}
