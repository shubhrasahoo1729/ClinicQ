const MARKS = {
  ticket: (
    <>
      <g transform="translate(24 24) scale(.8) translate(-24 -24)">
        <path
          d="M10 12H38a4 4 0 0 1 4 4v4a4 4 0 0 0 0 8v4a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-4a4 4 0 0 0 0-8v-4a4 4 0 0 1 4-4z"
          fill="none"
          stroke="#fff"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
      </g>
      <path
        d="M24 19v10M19 24h10"
        stroke="#fff"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </>
  ),
  qcross: (
    <>
      <circle
        cx="24"
        cy="24"
        r="11"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
      />
      <path
        d="M31.5 31.5L37.5 37.5"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M24 19.5v9M19.5 24h9"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  dots: (
    <>
      <circle cx="10" cy="31" r="3.2" fill="#fff" fillOpacity=".45" />
      <circle cx="20" cy="27" r="4.6" fill="#fff" fillOpacity=".7" />
      <circle cx="33" cy="21" r="7.4" fill="#fff" />
      <path
        d="M33 17.2v7.6M29.2 21h7.6"
        className="stroke-brand-600"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
};

export function LogoMark({ size = 32, variant = "ticket" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="ClinicQ"
    >
      <rect width="48" height="48" rx="12" className="fill-brand-600" />
      {MARKS[variant]}
    </svg>
  );
}

export default function Logo({ size = 32, variant = "ticket", light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} variant={variant} />
      <span
        style={{ fontSize: size * 0.95 }}
        className={`font-display font-extrabold leading-none tracking-wide ${light ? "text-white" : "text-ink"}`}
      >
        Clinic
        <span className={light ? "text-brand-300" : "text-brand-600"}>Q</span>
      </span>
    </span>
  );
}
