const assert = require("assert");
const {
  escapeRegex,
  normalizeText,
  normalizeRollNumber,
  canonicalRollNumber,
  similarityScore,
  normalizeMarks,
  normalizeDate,
} = require("./utils/normalization");

const {
  calculateReadingQuality,
  calculateRegisteredTrustScore,
  calculateUnregisteredRiskLevel,
  evaluateFieldMatches,
  generateReasons,
} = require("./utils/trustScoreCalculator");

console.log("=== RUNNING BACKEND UNIT TESTS ===");

// 1. Normalization & Escaping
assert.strictEqual(escapeRegex("univ.*(test)+"), "univ\\.\\*\\(test\\)\\+");
assert.strictEqual(normalizeRollNumber("  cs-2023 / 001 "), "CS-2023/001");
assert.strictEqual(canonicalRollNumber("CS-2023/O01"), "C5-2023/001"); // O->0, S->5
assert.strictEqual(canonicalRollNumber("IT-I01"), "1T-101"); // I->1
assert.strictEqual(normalizeMarks("88.50 %"), "88.5");
assert.strictEqual(normalizeMarks("90"), "90");
assert.strictEqual(normalizeDate("12/07/2024"), "2024-07-12");
assert.strictEqual(normalizeDate("2024-07-12"), "2024-07-12");
console.log("✓ Normalization & regex escaping tests passed.");

// 2. Similarity Score
const simExact = similarityScore("Rahul Sharma", "Rahul Sharma");
assert.strictEqual(simExact, 1.0);
const simClose = similarityScore("Priya Sharma", "Priya Sharrma");
assert.ok(simClose > 0.85, `Similarity ${simClose} should be > 0.85`);
const simDiff = similarityScore("Priya Sharma", "Aarav Patel");
assert.ok(simDiff < 0.5, `Similarity ${simDiff} should be < 0.5`);
console.log("✓ Fuzzy similarity scoring tests passed.");

// 3. Status Decision Logic: Genuine Case
const mockRecord = {
  certificateId: "cert-123",
  studentName: "Priya Sharma",
  rollNumber: "DTU/2020/4582",
  marks: "88.5",
  issueDate: "2024-07-12",
  institutionName: "Delhi Technological University",
};

const genuineOcr = {
  institutionName: "Delhi Technological University",
  rollNumber: "DTU/2020/4582",
  studentName: "Priya Sharma",
  marks: "88.5 %",
  issueDate: "12/07/2024",
  fields: {
    studentName: { value: "Priya Sharma", confidence: 0.95 },
    marks: { value: "88.5 %", confidence: 0.92 },
    issueDate: { value: "12/07/2024", confidence: 0.90 },
    institutionName: { value: "Delhi Technological University", confidence: 0.95 },
  },
};

const evalGenuine = evaluateFieldMatches(genuineOcr, mockRecord);
assert.strictEqual(evalGenuine.overallStatus, "genuine", "Should evaluate to genuine");
assert.strictEqual(evalGenuine.isFullMatch, true);
assert.ok(evalGenuine.dbMatchScore >= 0.9);
console.log("✓ Genuine evaluation test passed.");

// 4. Status Decision Logic: Tampered Case (Marks altered from 88.5 to 99)
const tamperedOcr = {
  ...genuineOcr,
  marks: "99 %",
  fields: {
    ...genuineOcr.fields,
    marks: { value: "99 %", confidence: 0.95 },
  },
};

const evalTampered = evaluateFieldMatches(tamperedOcr, mockRecord);
assert.strictEqual(evalTampered.overallStatus, "tampered", "Should evaluate to tampered");
assert.strictEqual(evalTampered.fieldResults.marks.status, "mismatched");
assert.ok(evalTampered.reasons.some((r) => r.includes("Marks differ") || r.includes("mismatched")));
console.log("✓ Tampered detection with exact field named passed.");

// 5. Status Decision Logic: Partially Readable / Needs Review Case
const blurryOcr = {
  institutionName: null,
  rollNumber: "DTU/2020/4582",
  studentName: null,
  marks: null,
  issueDate: "12/07/2024",
  fields: {
    studentName: { value: null, confidence: 0.0 },
    marks: { value: null, confidence: 0.0 },
    issueDate: { value: "12/07/2024", confidence: 0.85 },
    institutionName: { value: null, confidence: 0.0 },
  },
};

const evalBlurry = evaluateFieldMatches(blurryOcr, mockRecord);
assert.strictEqual(evalBlurry.overallStatus, "needs_review", "Partially readable genuine cert should be needs_review, not tampered");
console.log("✓ Blurry/uncertain evaluation (needs_review) test passed.");

// 6. Registered Trust Score Semantics (95-100 for full match, no drop for OCR/image quality)
const regScore1 = calculateRegisteredTrustScore({ dbMatchScore: 1, isFullMatch: true });
assert.ok(regScore1 >= 95 && regScore1 <= 100, `Expected 95-100, got ${regScore1}`);

// 7. Reading Quality Calculation
assert.strictEqual(calculateReadingQuality(0.9, 0.9), "high");
assert.strictEqual(calculateReadingQuality(0.65, 0.6), "medium");
assert.strictEqual(calculateReadingQuality(0.3, 0.3), "low");
console.log("✓ Reading quality calculation tests passed.");

// 8. Unregistered Risk Level Semantics
const riskLow = calculateUnregisteredRiskLevel(15, { marks: "85%" });
assert.strictEqual(riskLow, "low");
const riskHigh = calculateUnregisteredRiskLevel(85, { marks: "85%" });
assert.strictEqual(riskHigh, "high");
console.log("✓ Unregistered risk level calculation tests passed.");

console.log("\nALL BACKEND UNIT TESTS PASSED SUCCESSFULLY! ✓✓✓");
