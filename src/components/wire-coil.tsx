export default function WireCoil({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`wire-coil relative aspect-square ${className}`}
    >
      <div className="absolute inset-[16%] rounded-full bg-copper/20 blur-3xl" />
      <svg
        viewBox="0 0 480 480"
        fill="none"
        className="wire-coil__float relative h-full w-full overflow-visible"
      >
        <circle cx="240" cy="240" r="220" stroke="#94a3b8" strokeOpacity=".16" />
        <circle
          cx="240"
          cy="240"
          r="190"
          stroke="#94a3b8"
          strokeOpacity=".1"
          strokeDasharray="2 12"
        />
        <g className="wire-coil__rotor">
          <path
            d="M240 20a220 220 0 0 1 184 99"
            stroke="#ffb26c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2 9"
          />
          <circle cx="424" cy="119" r="5" fill="#ffb26c" />
          <circle cx="240" cy="20" r="3" fill="#e34832" />
        </g>
        <g className="wire-coil__winding">
          <circle cx="240" cy="240" r="151" fill="#252d37" stroke="#614235" strokeWidth="34" />
          <circle cx="240" cy="240" r="151" stroke="#e34832" strokeWidth="25" />
          <circle cx="240" cy="240" r="116" stroke="#f97316" strokeWidth="22" />
          <circle cx="240" cy="240" r="82" stroke="#ffb26c" strokeWidth="22" />
          <circle cx="240" cy="240" r="48" stroke="#ffd0aa" strokeWidth="21" />
          <circle cx="240" cy="240" r="25" fill="#161c24" stroke="#fff3e7" strokeWidth="3" />
          <path
            d="M113 144a151 151 0 0 1 54-45"
            stroke="#ffd0aa"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M147 169a116 116 0 0 1 42-35"
            stroke="#fff3e7"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
        <path
          d="M343 344c33 19 67 34 85 61 14 21 3 48-23 51-31 4-55-23-73-48"
          stroke="#614235"
          strokeWidth="32"
          strokeLinecap="round"
        />
        <path
          d="M343 344c33 19 67 34 85 61 14 21 3 48-23 51-31 4-55-23-73-48"
          stroke="#e34832"
          strokeWidth="23"
          strokeLinecap="round"
        />
        <path
          className="wire-coil__signal"
          d="M343 344c33 19 67 34 85 61 14 21 3 48-23 51-31 4-55-23-73-48"
          stroke="#ffd0aa"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="4 28"
        />
      </svg>
    </div>
  );
}
