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

  return (
    <div
      className={`result-box ${isGenuine ? "result-genuine" : "result-tampered"}`}
    >
      <strong>{isGenuine ? "Genuine ✓" : "Tampered ⚠"}</strong>
      <p className="trust-score">{result.trustScore} / 100</p>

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
