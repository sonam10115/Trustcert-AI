// Simple, transparent weighted formula -- no black box.
// Each factor is a 0-1 confidence value; weights sum to 1 when all factors
// are present.
const WEIGHTS = {
  ocrMatch: 0.25,
  imageQuality: 0.15,
  dbMatch: 0.25,
  verificationHistory: 0.10,
  tamperScore: 0.25, // NEW -- AI forensic (ELA+CNN) tamper-detection signal
};

function calculateTrustScore(factors) {
  const {
    ocrMatch = 1,
    imageQuality = 1,
    dbMatch = 1,
    verificationHistory = 1,
    tamperScore = null, // null = tamper check unavailable (model not deployed
    // yet, or PNG-only image), NOT "assume genuine"
  } = factors;

  // tamperScore is the one factor that can legitimately be missing (the
  // CNN model file might not be deployed on the OCR service yet). When
  // it's missing, we don't default it to 1 -- that would let an absent
  // check silently inflate the trust score. Instead we redistribute its
  // weight across whichever factors ARE available this run, so the score
  // stays a fair 0-100 no matter which signals fired.
  const available = { ocrMatch, imageQuality, dbMatch, verificationHistory };
  if (tamperScore !== null && tamperScore !== undefined) {
    available.tamperScore = tamperScore;
  }

  const activeWeightSum = Object.keys(available).reduce(
    (sum, key) => sum + WEIGHTS[key],
    0
  );

  const score = Object.entries(available).reduce((sum, [key, value]) => {
    const normalizedWeight = WEIGHTS[key] / activeWeightSum;
    return sum + value * normalizedWeight;
  }, 0);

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
    tamperScore = null,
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

  // NEW -- explains the AI forensic signal in the same plain-language style
  if (tamperScore === null || tamperScore === undefined) {
    reasons.push("AI tamper-detection check was not available for this verification.");
  } else if (tamperScore < 0.4) {
    reasons.push("Image forensics (ELA analysis) found strong signs of digital tampering.");
  } else if (tamperScore < 0.6) {
    reasons.push("Image forensics found some inconsistencies -- manual review recommended.");
  } else if (tamperScore >= 0.9) {
    reasons.push("Image forensics found no signs of digital tampering.");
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

