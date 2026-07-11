// Simple, transparent weighted formula -- no black box.
// Each factor is a 0-1 confidence value; weights sum to 1.
const WEIGHTS = {
  ocrMatch: 0.4,
  imageQuality: 0.2,
  dbMatch: 0.25,
  verificationHistory: 0.15,
};

function calculateTrustScore(factors) {
  const {
    ocrMatch = 1,
    imageQuality = 1,
    dbMatch = 1,
    verificationHistory = 1,
  } = factors;

  const score =
    ocrMatch * WEIGHTS.ocrMatch +
    imageQuality * WEIGHTS.imageQuality +
    dbMatch * WEIGHTS.dbMatch +
    verificationHistory * WEIGHTS.verificationHistory;

  return Math.round(score * 100);
}

// Rule-based explainability: turns the same factors used for the score into
// short, human-readable reasons. This is deliberately simple and
// deterministic -- not an LLM call -- so the demo is fast and reliable, but
// it still gives a genuine "why" instead of just a bare number.
function generateReasons(factors, context = {}) {
  const {
    ocrMatch = 1,
    imageQuality = 1,
    dbMatch = 1,
    verificationHistory = 1,
  } = factors;
  const reasons = [];

  if (dbMatch === 1) {
    reasons.push("All extracted fields match the institution's stored record.");
  } else {
    reasons.push("Extracted data does not match the hash stored at issuance -- possible tampering.");
  }

  if (ocrMatch < 1) {
    reasons.push(
      `Only ${Math.round(ocrMatch * 100)}% of expected fields (roll number, name, date) were clearly readable from the image.`
    );
  }

  if (imageQuality < 0.6) {
    reasons.push("Image quality is low (blurry or low-resolution), which can reduce extraction accuracy.");
  } else if (imageQuality >= 0.9) {
    reasons.push("Image quality is high, giving strong confidence in the extracted text.");
  }

  if (verificationHistory < 1 && context.distinctRequesterCount >= 4) {
    reasons.push(
      `This certificate has been verified by ${context.distinctRequesterCount} different requesters recently -- unusual reuse pattern.`
    );
  }

  if (context.method === "qr") {
    reasons.push("Verified via QR code -- certificate ID and hash decoded directly, no OCR involved.");
  }

  return reasons;
}

module.exports = { calculateTrustScore, generateReasons, WEIGHTS };