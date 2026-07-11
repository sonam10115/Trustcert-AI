// Brand mark for TrustCert AI — a shield (trust/security) with a checkmark
// and a small "scan" arc to nod at the AI/verification angle.
export default function Logo({
  size = 30,
  withWordmark = true,
  className = "",
}) {
  return (
    <span
      className={`brand-mark ${className}`}
      style={{ display: "inline-flex", alignItems: "center", gap: 10 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="tc-shield-grad"
            x1="4"
            y1="2"
            x2="36"
            y2="38"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#3fb083" />
            <stop offset="100%" stopColor="#7a67b8" />
          </linearGradient>
        </defs>
        <path
          d="M20 2.5L34.5 8v10.4c0 9.6-6.1 17.9-14.5 21.1C11.6 36.3 5.5 28 5.5 18.4V8L20 2.5z"
          fill="url(#tc-shield-grad)"
          fillOpacity="0.16"
          stroke="url(#tc-shield-grad)"
          strokeWidth="1.6"
        />
        <path
          d="M20 20.6a7.4 7.4 0 1 0 0-14.8 7.4 7.4 0 0 0 0 14.8z"
          stroke="#3fb083"
          strokeWidth="0"
          fill="none"
        />
        <path
          d="M13.6 19.4l4.3 4.3 8.5-9.4"
          stroke="#eae7e0"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 28.5a13 13 0 0 0 21 0"
          stroke="#3fb083"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeDasharray="2.2 3.4"
          opacity="0.85"
        />
      </svg>
      {withWordmark && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "baseline",
            gap: 6,
            lineHeight: 1,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-display, inherit)",
              fontWeight: 600,
              fontSize: 18,
              letterSpacing: "-0.01em",
              color: "#eae7e0",
            }}
          >
            TrustCert
          </span>
          <span
            style={{
              fontFamily: "var(--font-data, monospace)",
              fontSize: 10.5,
              fontWeight: 600,
              letterSpacing: "0.08em",
              color: "#0a0a0c",
              background: "linear-gradient(120deg, #3fb083, #7a67b8)",
              padding: "3px 6px",
              borderRadius: 5,
              transform: "translateY(-1px)",
            }}
          >
            AI
          </span>
        </span>
      )}
    </span>
  );
}
