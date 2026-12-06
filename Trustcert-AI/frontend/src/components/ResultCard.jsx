export default function ResultCard({ result }) {
  if (!result) return null;

  // 1. Unregistered Status
  if (result.status === "unregistered" || result.status === "not_found") {
    const riskLevel = result.riskLevel || "medium";
    const riskClass = `risk-level-${riskLevel}`;

    return (
      <div className="result-box result-unregistered">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <strong style={{ fontSize: "1.2rem", color: "#f8fafc" }}>
            Unregistered Certificate
          </strong>
        </div>

        {/* Risk Level & Experimental Signal */}
        <div style={{ marginTop: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#cbd5e1" }}>
            Experimental signal:
          </span>
          {typeof result.tamperProbability === "number" ? (
            <span className={`meta-pill ${riskClass}`}>
              Risk Level: {riskLevel}
            </span>
          ) : (
            <span
              style={{
                background: "rgba(148, 163, 184, 0.15)",
                border: "1px solid #64748b",
                color: "#94a3b8",
                padding: "0.2rem 0.6rem",
                borderRadius: "9999px",
                fontSize: "0.8rem",
                fontWeight: 600,
              }}
            >
              AI analysis unavailable
            </span>
          )}
        </div>

        {/* Disclaimer that authenticity cannot be confirmed without an issuer record */}
        <div
          style={{
            marginTop: "0.6rem",
            padding: "0.6rem 0.8rem",
            borderRadius: "6px",
            background: "rgba(229, 169, 59, 0.12)",
            border: "1px solid var(--amber)",
            color: "#f7ce76",
            fontSize: "0.86rem",
          }}
        >
          <strong>Notice:</strong> {result.disclaimer || "Authenticity cannot be confirmed without an official issuer record in the registry."}
        </div>

        {/* Reading Quality badge if present */}
        {result.readingQuality && (
          <div style={{ marginTop: "0.6rem" }}>
            <span className={`meta-pill reading-quality-${result.readingQuality}`}>
              Reading Quality: {result.readingQuality}
            </span>
          </div>
        )}

        {/* Tamper probability numerical display or unavailable message */}
        <div style={{ marginTop: "0.5rem", fontSize: "0.86rem", color: "#cbd5e1" }}>
          {typeof result.tamperProbability === "number" ? (
            <span>
              Tamper probability: <strong>{Math.round(result.tamperProbability)}%</strong>
            </span>
          ) : (
            <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
              AI analysis unavailable
            </span>
          )}
        </div>

        {/* Localized Tampering Heatmap Overlay if returned */}
        {result.tamperHeatmap && (
          <div style={{ marginTop: "0.75rem" }}>
            <strong style={{ fontSize: "0.85rem", color: "#e2e8f0" }}>Suspicious Region Localization (Heatmap):</strong>
            <div style={{ marginTop: "0.4rem", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(255, 255, 255, 0.12)", maxWidth: "340px" }}>
              <img
                src={`data:image/jpeg;base64,${result.tamperHeatmap}`}
                alt="Tamper Heatmap"
                style={{ width: "100%", height: "auto", display: "block" }}
              />
            </div>
          </div>
        )}

        {result.extractedDetails && (
          <div
            style={{
              fontSize: "0.88rem",
              marginTop: "0.75rem",
              padding: "0.65rem",
              borderRadius: "8px",
              background: "rgba(0, 0, 0, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <p style={{ margin: "0.15rem 0", color: "#94a3b8" }}>
              <strong>Extracted Fields (Not in registry):</strong>
            </p>
            <p style={{ margin: "0.15rem 0" }}>
              Student:{" "}
              {result.extractedDetails.studentName ? (
                <span>
                  <strong>{result.extractedDetails.studentName}</strong>
                  {result.fields?.studentName?.confidence ? (
                    <span style={{ color: "#94a3b8", fontSize: "0.8rem" }}>
                      {" "}({Math.round(result.fields.studentName.confidence * 100)}% conf)
                    </span>
                  ) : null}
                </span>
              ) : (
                <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                  Not found / unreadable
                </span>
              )}
            </p>
            <p style={{ margin: "0.15rem 0" }}>
              Roll / Reg No:{" "}
              {result.extractedDetails.rollNumber ? (
                <span>
                  <strong>{result.extractedDetails.rollNumber}</strong>
                  {result.fields?.rollNumber?.confidence ? (
                    <span style={{ color: "#94a3b8", fontSize: "0.8rem" }}>
                      {" "}({Math.round(result.fields.rollNumber.confidence * 100)}% conf)
                    </span>
                  ) : null}
                </span>
              ) : (
                <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                  Not found / unreadable
                </span>
              )}
            </p>
            {result.extractedDetails.institutionName && (
              <p style={{ margin: "0.15rem 0" }}>
                Institution: <strong>{result.extractedDetails.institutionName}</strong>
              </p>
            )}
            {result.extractedDetails.marks && (
              <p style={{ margin: "0.15rem 0" }}>
                Marks: <strong>{result.extractedDetails.marks}</strong>
              </p>
            )}
            {result.extractedDetails.issueDate && (
              <p style={{ margin: "0.15rem 0" }}>
                Date: <strong>{result.extractedDetails.issueDate}</strong>
              </p>
            )}
          </div>
        )}

        {Array.isArray(result.reasons) && result.reasons.length > 0 && (
          <div style={{ marginTop: "0.85rem" }}>
            <strong style={{ fontSize: "0.88rem" }}>Analysis Details:</strong>
            <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.2rem", fontSize: "0.85rem", lineHeight: "1.4" }}>
              {result.reasons.map((r, i) => (
                <li key={i} style={{ marginBottom: "0.2rem" }}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // 2. Unreadable Status
  if (result.status === "unreadable") {
    return (
      <div className="result-box result-unreadable">
        <strong style={{ fontSize: "1.1rem" }}>Could Not Read Certificate Clearly</strong>
        <p style={{ marginTop: "0.4rem" }}>{result.message}</p>

        {result.missingFields && result.missingFields.length > 0 && (
          <div style={{ marginTop: "0.75rem", fontSize: "0.88rem" }}>
            <strong>Missing / Unreadable Key Fields:</strong>
            <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.2rem", color: "#fca5a5" }}>
              {result.missingFields.map((field, i) => (
                <li key={i}>{field}</li>
              ))}
            </ul>
          </div>
        )}

        {result.suggestions && result.suggestions.length > 0 && (
          <div style={{ marginTop: "0.75rem", fontSize: "0.85rem" }}>
            <strong>Helpful Tips:</strong>
            <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.2rem", color: "var(--text-muted)" }}>
              {result.suggestions.map((tip, i) => (
                <li key={i} style={{ marginBottom: "0.2rem" }}>{tip}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // 3. Registered Certificate: Genuine / Needs Review / Tampered
  const isGenuine = result.status === "genuine";
  const isNeedsReview = result.status === "needs_review";

  let statusClass = "result-tampered";
  let statusTitle = "Tampered / Mismatched ⚠";
  if (isGenuine) {
    statusClass = "result-genuine";
    statusTitle = "Genuine ✓";
  } else if (isNeedsReview) {
    statusClass = "result-needs_review";
    statusTitle = "Needs Review 🔍";
  }

  const tamperBadgeStyle = {
    likely_genuine: {
      bg: "rgba(63, 176, 131, 0.15)",
      border: "var(--green, #2e7d32)",
      color: "var(--green-soft, #4ade80)",
      label: "Likely genuine (no tampering detected)",
    },
    uncertain: {
      bg: "rgba(229, 169, 59, 0.15)",
      border: "var(--amber)",
      color: "#f7ce76",
      label: "Uncertain forensic check -- secondary manual review recommended",
    },
    likely_tampered: {
      bg: "rgba(232, 93, 78, 0.15)",
      border: "var(--coral)",
      color: "var(--coral-soft, #f87171)",
      label: "Forensics flagged digital compression anomaly",
    },
  }[result.tamperVerdict];

  return (
    <div className={`result-box ${statusClass}`}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <strong style={{ fontSize: "1.2rem" }}>{statusTitle}</strong>
        {result.readingQuality && (
          <span className={`meta-pill reading-quality-${result.readingQuality}`}>
            Reading Quality: {result.readingQuality}
          </span>
        )}
      </div>

      {/* Trust score reflects match certainty */}
      {typeof result.trustScore === "number" && (
        <p className="trust-score">{result.trustScore} / 100</p>
      )}

      {/* Tamper detection badge */}
      {tamperBadgeStyle && (
        <div
          style={{
            display: "inline-block",
            marginTop: "0.4rem",
            padding: "0.3rem 0.65rem",
            borderRadius: "6px",
            fontSize: "0.8rem",
            fontWeight: 600,
            background: tamperBadgeStyle.bg,
            border: `1px solid ${tamperBadgeStyle.border}`,
            color: tamperBadgeStyle.color,
          }}
        >
          AI Tamper Check: {tamperBadgeStyle.label}
          {typeof result.tamperProbability === "number" && (
            <span style={{ fontWeight: 400 }}>
              {" "}
              ({Math.round(result.tamperProbability)}% risk)
            </span>
          )}
        </div>
      )}

      {result.certificate && (
        <div
          style={{
            fontSize: "0.9rem",
            marginTop: "0.8rem",
            padding: "0.75rem",
            borderRadius: "8px",
            background: "rgba(0, 0, 0, 0.2)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <p style={{ margin: "0.2rem 0" }}>
            <strong>Student:</strong> {result.certificate.studentName}
          </p>
          <p style={{ margin: "0.2rem 0" }}>
            <strong>Institution:</strong> {result.certificate.institutionName}
          </p>
          {result.certificate.rollNumber && (
            <p style={{ margin: "0.2rem 0" }}>
              <strong>Roll Number:</strong> {result.certificate.rollNumber}
            </p>
          )}
          {result.certificate.course && (
            <p style={{ margin: "0.2rem 0" }}>
              <strong>Course:</strong> {result.certificate.course}
            </p>
          )}
          {result.certificate.marks && (
            <p style={{ margin: "0.2rem 0" }}>
              <strong>Marks / Grade:</strong> {result.certificate.marks}
            </p>
          )}
          <p style={{ margin: "0.2rem 0" }}>
            <strong>Issue Date:</strong> {result.certificate.issueDate}
          </p>
        </div>
      )}

      {Array.isArray(result.reasons) && result.reasons.length > 0 && (
        <div style={{ marginTop: "1rem" }}>
          <strong style={{ fontSize: "0.88rem" }}>Verification Breakdown & Reasons:</strong>
          <ul
            style={{
              margin: "0.4rem 0 0",
              paddingLeft: "1.2rem",
              fontSize: "0.85rem",
              lineHeight: "1.45",
            }}
          >
            {result.reasons.map((reason, i) => (
              <li
                key={i}
                style={{
                  marginBottom: "0.35rem",
                  color: reason.startsWith("✗")
                    ? "var(--coral-soft, #f87171)"
                    : reason.startsWith("✓")
                    ? "var(--green-soft, #4ade80)"
                    : reason.startsWith("?")
                    ? "#f7ce76"
                    : "inherit",
                }}
              >
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.fraudFlag && (
        <p
          style={{
            marginTop: "0.85rem",
            color: "var(--coral)",
            fontWeight: 600,
            fontSize: "0.9rem",
          }}
        >
          ⚠ {result.fraudFlag}
        </p>
      )}
    </div>
  );
}
