export default function ResultCard({ result }) {
  if (!result) return null;

  if (result.status === "not_found") {
    return (
      <div
        className="result-box"
        style={{ background: "#fff8e6", border: "1px solid var(--amber)" }}
      >
        <strong>Not Found</strong>
        <p>No matching certificate exists in our records.</p>
      </div>
    );
  }

  const isGenuine = result.status === "genuine";

  // NAYA -- tamper badge ke liye color/label mapping
  const tamperBadgeStyle = {
    likely_genuine: {
      bg: "#e6f7ed",
      border: "var(--green, #2e7d32)",
      color: "#1b5e20",
      label: "Likely genuine",
    },
    uncertain: {
      bg: "#fff8e6",
      border: "var(--amber)",
      color: "#8a6100",
      label: "Uncertain -- review recommended",
    },
    likely_tampered: {
      bg: "#fdeaea",
      border: "var(--coral)",
      color: "#8a1f1f",
      label: "Likely tampered",
    },
  }[result.tamperVerdict];

  return (
    <div
      className={`result-box ${isGenuine ? "result-genuine" : "result-tampered"}`}
    >
      <strong>{isGenuine ? "Genuine ✓" : "Tampered ⚠"}</strong>
      <p className="trust-score">{result.trustScore} / 100</p>

      {/* NAYA -- tamper detection badge, sirf tab dikhega jab check available ho */}
      {tamperBadgeStyle && (
        <div
          style={{
            display: "inline-block",
            marginTop: "0.4rem",
            padding: "0.25rem 0.6rem",
            borderRadius: "6px",
            fontSize: "0.8rem",
            fontWeight: 600,
            background: tamperBadgeStyle.bg,
            border: `1px solid ${tamperBadgeStyle.border}`,
            color: tamperBadgeStyle.color,
          }}
        >
          AI tamper check: {tamperBadgeStyle.label}
          {typeof result.tamperProbability === "number" && (
            <span style={{ fontWeight: 400 }}>
              {" "}
              ({Math.round(result.tamperProbability)}% risk)
            </span>
          )}
        </div>
      )}

      {result.certificate && (
        <div style={{ fontSize: "0.9rem", marginTop: "0.5rem" }}>
          <p>
            <strong>Student:</strong> {result.certificate.studentName}
          </p>
          <p>
            <strong>Institution:</strong> {result.certificate.institutionName}
          </p>
          {result.certificate.course && (
            <p>
              <strong>Course:</strong> {result.certificate.course}
            </p>
          )}
          <p>
            <strong>Issue Date:</strong> {result.certificate.issueDate}
          </p>
        </div>
      )}

      {Array.isArray(result.reasons) && result.reasons.length > 0 && (
        <div style={{ marginTop: "0.9rem" }}>
          <strong style={{ fontSize: "0.85rem" }}>Why this score:</strong>
          <ul
            style={{
              margin: "0.4rem 0 0",
              paddingLeft: "1.2rem",
              fontSize: "0.85rem",
            }}
          >
            {result.reasons.map((reason, i) => (
              <li key={i} style={{ marginBottom: "0.25rem" }}>
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.fraudFlag && (
        <p
          style={{
            marginTop: "0.75rem",
            color: "var(--coral)",
            fontWeight: 600,
          }}
        >
          ⚠ {result.fraudFlag}
        </p>
      )}
    </div>
  );
}
