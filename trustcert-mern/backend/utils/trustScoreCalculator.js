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

module.exports = { calculateTrustScore, WEIGHTS };
