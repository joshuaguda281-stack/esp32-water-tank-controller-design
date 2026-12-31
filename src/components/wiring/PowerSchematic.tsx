const MONO = "var(--font-mono)";
const WIRE = "rgba(233,243,238,0.8)";

/** NC or NO contact drawn around a chain wire; wires are drawn by the parent. */
function ChainContact({
  x,
  y,
  tag,
  nc = false,
}: {
  x: number;
  y: number;
  tag: string;
  nc?: boolean;
}) {
  return (
    <g>
      <line
        x1={x - 8.5}
        y1={y - 11}
        x2={x - 8.5}
        y2={y + 11}
        stroke="#e9f3ee"
        strokeOpacity="0.88"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1={x + 8.5}
        y1={y - 11}
        x2={x + 8.5}
        y2={y + 11}
        stroke="#e9f3ee"
        strokeOpacity="0.88"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {nc ? (
        <line
          x1={x - 12}
          y1={y + 10}
          x2={x + 11}
          y2={y - 10}
          stroke="#e2a33c"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ) : null}
      <text
        x={x}
        y={y + 29}
        textAnchor="middle"
        fill="rgba(233,243,238,0.62)"
        fontSize="10"
        fontFamily={MONO}
      >
        {tag}
      </text>
    </g>
  );
}

function LoadBlock({
  x,
  y,
  w,
  h,
  lines,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="7"
        fill="#0b2124"
        stroke="rgba(233,243,238,0.3)"
        strokeWidth="1.3"
      />
      {lines.map((line, index) => (
        <text
          key={line}
          x={x + w / 2}
          y={y + h / 2 - ((lines.length - 1) * 11) / 2 + index * 11 + 3.5}
          textAnchor="middle"
          fill={index === 0 ? "#e9f3ee" : "rgba(233,243,238,0.5)"}
          fontSize={index === 0 ? 10 : 8.5}
          fontFamily={MONO}
          letterSpacing={index === 0 ? "0.04em" : undefined}
        >
          {line}
        </text>
      ))}
    </g>
  );
}

export function PowerSchematic() {
  const cy = 230;
  const centers = { s0: 104, s2: 180, relay: 256, s3: 332, f2: 408, coil: 492 };
  const halfContact = 8.5;
  const halfCoil = 25;
  const segments: Array<[number, number]> = [
    [36, centers.s0 - halfContact],
    [centers.s0 + halfContact, centers.s2 - halfContact],
    [centers.s2 + halfContact, centers.relay - halfContact],
    [centers.relay + halfContact, centers.s3 - halfContact],
    [centers.s3 + halfContact, centers.f2 - halfContact],
    [centers.f2 + halfContact, centers.coil - halfCoil],
    [centers.coil + halfCoil, 596],
  ];

  return (
    <div className="flex h-full flex-col rounded-[22px] border border-ink/10 bg-white/55 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="label-mono text-ink/45">
          Power circuit <span className="text-ink/25">+</span> 24 V safety chain
        </div>
        <div className="label-mono text-[8px] text-ink/35">IEC-style single-line · rev A</div>
      </div>

      <div className="scroll-light mt-4 w-full max-w-full overflow-x-auto pb-1">
        <div className="min-w-[700px]">
          <svg
            viewBox="0 0 860 340"
            className="h-auto w-full"
            role="img"
            aria-label="Electrical single-line diagram: 230 VAC pump circuit with RCD, MCB, contactor K1, thermal overload F2 and motor M-101, plus the 24 VDC K1 coil safety chain with E-stop, low-sump float, relay contact, high-high float and overload contacts in series."
          >
            <rect
              x="1"
              y="1"
              width="858"
              height="338"
              rx="16"
              fill="rgba(7,21,24,0.96)"
            />

            {/* ── 230 VAC power train ── */}
            <text
              x="22"
              y="24"
              fill="rgba(233,243,238,0.38)"
              fontSize="9.5"
              fontFamily={MONO}
              letterSpacing="0.12em"
            >
              230 VAC · PUMP FINAL CIRCUIT
            </text>

            <g strokeWidth="2" fill="none">
              <path d="M 62 58 H 404" stroke="#e2654f" />
              <path d="M 62 86 H 404" stroke="#7fb3c9" />
              <path d="M 62 118 H 512" stroke="#9bd47a" />
            </g>

            <g fontFamily={MONO} fontWeight="600" fontSize="11">
              <text x="44" y="62" textAnchor="middle" fill="#f08a76">
                L
              </text>
              <text x="44" y="90" textAnchor="middle" fill="#9dc7d8">
                N
              </text>
              <text x="44" y="122" textAnchor="middle" fill="#b3e095">
                PE
              </text>
            </g>
            <g stroke="rgba(233,243,238,0.7)" strokeWidth="1.4">
              <path d="M 52 58 H 62" stroke="#e2654f" />
              <path d="M 52 86 H 62" stroke="#7fb3c9" />
              <path d="M 52 118 H 62" stroke="#9bd47a" />
            </g>

            <LoadBlock x={84} y={40} w={68} h={64} lines={["RCD", "30 mA"]} />
            <LoadBlock x={170} y={42} w={46} h={32} lines={["MCB", "C6"]} />
            <LoadBlock x={234} y={38} w={82} h={68} lines={["K1 MAIN", "2 × NO · 25 A"]} />
            <LoadBlock x={334} y={40} w={56} h={64} lines={["F2", "overload"]} />

            {/* motor */}
            <circle
              cx="436"
              cy="72"
              r="30"
              fill="#12343a"
              stroke="rgba(233,243,238,0.55)"
              strokeWidth="1.6"
            />
            <text
              x="436"
              y="72"
              textAnchor="middle"
              fill="#e9f3ee"
              fontSize="17"
              fontFamily={MONO}
              fontWeight="600"
            >
              M
            </text>
            <text
              x="436"
              y="86"
              textAnchor="middle"
              fill="rgba(233,243,238,0.55)"
              fontSize="8.5"
              fontFamily={MONO}
            >
              1~
            </text>
            <g stroke="#e2654f" strokeWidth="2" fill="none">
              <path d="M 390 58 H 401" />
            </g>
            <g stroke="#7fb3c9" strokeWidth="2" fill="none">
              <path d="M 390 86 H 401" />
            </g>
            <text
              x="436"
              y="140"
              textAnchor="middle"
              fill="rgba(233,243,238,0.55)"
              fontSize="9.5"
              fontFamily={MONO}
            >
              M-101 · P-101 · 0.37 kW · 2.4 A
            </text>

            {/* protective earth + bond */}
            <line
              x1="436"
              y1="102"
              x2="436"
              y2="118"
              stroke="#9bd47a"
              strokeWidth="1.6"
            />
            <line
              x1="512"
              y1="118"
              x2="512"
              y2="128"
              stroke="#9bd47a"
              strokeWidth="1.6"
            />
            <g stroke="#9bd47a" strokeWidth="1.6" strokeLinecap="round">
              <line x1="500" y1="128" x2="524" y2="128" />
              <line x1="504" y1="133" x2="520" y2="133" />
              <line x1="508" y1="138" x2="516" y2="138" />
            </g>
            <text
              x="548"
              y="116"
              fill="rgba(155,212,122,0.8)"
              fontSize="9"
              fontFamily={MONO}
            >
              PE → frame, door, earth stud
            </text>

            <line
              x1="22"
              y1="158"
              x2="838"
              y2="158"
              stroke="rgba(233,243,238,0.12)"
              strokeDasharray="4 6"
            />

            {/* ── 24 VDC control chain ── */}
            <text
              x="22"
              y="182"
              fill="rgba(233,243,238,0.38)"
              fontSize="9.5"
              fontFamily={MONO}
              letterSpacing="0.12em"
            >
              24 VDC · K1 COIL SAFETY CHAIN
            </text>

            <g stroke={WIRE} strokeWidth="1.8" strokeLinecap="round">
              {segments.map(([from, to], index) => (
                <line key={index} x1={from} y1={cy} x2={to} y2={cy} />
              ))}
            </g>

            <circle cx="36" cy={cy} r="4.5" fill="#5fded6" />
            <circle cx="596" cy={cy} r="4.5" fill="rgba(233,243,238,0.35)" />
            <text
              x="28"
              y={cy - 15}
              fill="rgba(233,243,238,0.7)"
              fontSize="10"
              fontFamily={MONO}
            >
              24 V+
            </text>
            <text
              x="604"
              y={cy - 15}
              fill="rgba(233,243,238,0.5)"
              fontSize="10"
              fontFamily={MONO}
            >
              0 V
            </text>

            <ChainContact x={centers.s0} y={cy} tag="S0 E-stop" nc />
            <ChainContact x={centers.s2} y={cy} tag="S2 low sump" nc />
            <ChainContact x={centers.relay} y={cy} tag="K1A relay NO" />
            <ChainContact x={centers.s3} y={cy} tag="S3 high-high" nc />
            <ChainContact x={centers.f2} y={cy} tag="F2 overload" nc />

            {/* K1 coil */}
            <g>
              <rect
                x={centers.coil - 25}
                y={cy - 13}
                width="50"
                height="26"
                rx="7"
                fill="rgba(95,222,214,0.12)"
                stroke="#5fded6"
                strokeWidth="1.8"
              />
              <text
                x={centers.coil}
                y={cy + 4}
                textAnchor="middle"
                fill="#e9f3ee"
                fontSize="11"
                fontFamily={MONO}
                fontWeight="600"
              >
                K1
              </text>
              <text
                x={centers.coil}
                y={cy + 29}
                textAnchor="middle"
                fill="rgba(233,243,238,0.62)"
                fontSize="10"
                fontFamily={MONO}
              >
                coil 24 VDC
              </text>
            </g>

            {/* relay driver module */}
            <line
              x1={centers.relay}
              y1={cy + 14}
              x2={centers.relay}
              y2={284}
              stroke="rgba(95,222,214,0.55)"
              strokeWidth="1.3"
              strokeDasharray="3 4"
            />
            <g>
              <rect
                x={centers.relay - 56}
                y={284}
                width="112"
                height="42"
                rx="8"
                fill="rgba(95,222,214,0.07)"
                stroke="rgba(95,222,214,0.3)"
                strokeWidth="1.2"
              />
              <text
                x={centers.relay}
                y={300}
                textAnchor="middle"
                fill="#a9f2ea"
                fontSize="9"
                fontFamily={MONO}
                letterSpacing="0.06em"
              >
                K1 RELAY MODULE
              </text>
              <text
                x={centers.relay}
                y={312}
                textAnchor="middle"
                fill="rgba(233,243,238,0.55)"
                fontSize="8"
                fontFamily={MONO}
              >
                GPIO26 → 2N7002 → 5 V coil
              </text>
              <text
                x={centers.relay}
                y={321}
                textAnchor="middle"
                fill="rgba(233,243,238,0.38)"
                fontSize="8"
                fontFamily={MONO}
              >
                dry NO contact closes the chain
              </text>
            </g>

            {/* why it matters */}
            <g>
              <rect
                x="628"
                y="178"
                width="210"
                height="148"
                rx="12"
                fill="rgba(95,222,214,0.05)"
                stroke="rgba(95,222,214,0.25)"
                strokeDasharray="4 5"
              />
              <text
                x="642"
                y="199"
                fill="#a9f2ea"
                fontSize="9"
                fontFamily={MONO}
                letterSpacing="0.12em"
              >
                INDEPENDENT PROTECTION LAYER
              </text>
              {[
                "K1A closes: firmware asks for water.",
                "S0, S2, S3, F2 close: plant is safe.",
                "Any one contact opens → coil drops.",
                "The ESP32 cannot override this chain.",
              ].map((line, index) => (
                <text
                  key={line}
                  x="642"
                  y={221 + index * 20}
                  fill="rgba(233,243,238,0.62)"
                  fontSize="9.5"
                  fontFamily={MONO}
                >
                  {line}
                </text>
              ))}
              <text
                x="642"
                y="312"
                fill="rgba(233,243,238,0.35)"
                fontSize="8.5"
                fontFamily={MONO}
              >
                NC = closed when healthy.
              </text>
            </g>
          </svg>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[9px] text-ink/45">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#e2654f]" /> L
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#7fb3c9]" /> N
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#9bd47a]" /> PE
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-ink/60" /> contact
        </span>
        <span className="flex items-center gap-1.5">
          <span className="font-mono text-amber">/</span> NC, opens on fault
        </span>
        <span className="ml-auto">not simulated · installation reference</span>
      </div>

      <div className="mt-5 grid gap-x-7 gap-y-2.5 border-t border-ink/10 pt-5 sm:grid-cols-2">
        {[
          "Mains enters through a dedicated gland: RCD 30 mA first, then MCB C6, then the contactor and overload.",
          "The ESP32, sensors and relay coil are SELV. The relay's dry contact is the only bridge into the 24 V coil chain.",
          "HC-SR04 ECHO and the YF-S201 pulse are 5 V signals. Divide them to 3.3 V before the GPIO; never rely on the clamp diodes.",
          "Keep 230 VAC and ELV terminals at opposite ends of the DIN rail. Bond PE to the motor frame, enclosure door and earth stud.",
        ].map((rule, index) => (
          <div key={rule} className="flex gap-2.5">
            <span className="mt-[1px] font-mono text-[9px] text-teal/70">
              {String(index + 1).padStart(2, "0")}
            </span>
            <p className="text-[12px] leading-relaxed text-ink/60">{rule}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
