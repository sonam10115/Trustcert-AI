const {
  normalizeText,
  similarityScore,
  normalizeMarks,
  normalizeDate,
} = require("./normalization");

/**
 * Calculates readingQuality based on validated fields, OCR confidence, and image quality.
 * Returns: "high" | "medium" | "low"
 */
function calculateReadingQuality(ocrConfidence = 0.8, imageQuality = 0.8, fields = null) {
  if (fields) {
    const rollValid = fields.rollNumber?.valid ?? Boolean(fields.rollNumber?.value);
    const nameValid = fields.studentName?.valid ?? Boolean(fields.studentName?.value);
    if (!rollValid && !nameValid) {
      return "low";
    }
  }

  const composite = (ocrConfidence * 0.6) + (imageQuality * 0.4);
  if (composite >= 0.78) return "high";
  if (composite >= 0.55) return "medium";
  return "low";
}

/**
 * Calculates trustScore for registered certificates.
 * Reflects ONLY match certainty (95-100 for a full match).
 * Does NOT reduce score for OCR confidence or image quality.
 */
function calculateRegisteredTrustScore({ dbMatchScore = 1, isFullMatch = true, hasSuspiciousReuse = false, tamperProbability = null }) {
  let score;

  if (isFullMatch) {
    // Full match certainty: 95 - 100
    score = 98;
    if (tamperProbability !== null && tamperProbability !== undefined && tamperProbability <= 20) {
      score = 100;
    } else if (tamperProbability !== null && tamperProbability > 50) {
      score = 95;
    }
  } else if (dbMatchScore >= 0.7) {
    // Partial high match (e.g. 1 field unreadable but remaining matched)
    score = 85;
  } else if (dbMatchScore > 0) {
    score = 65;
  } else {
    // Mismatched / tampered
    score = 0;
  }

  // Penalty only for suspicious verification burst
  if (hasSuspiciousReuse) {
    score = Math.max(0, score - 25);
  }

  return score;
}

/**
 * Calculates riskLevel for unregistered certificates.
 * Returns: "low" | "medium" | "high"
 */
function calculateUnregisteredRiskLevel(tamperProbability, extracted = {}) {
  // If impossible marks detected (e.g. > 100 or < 0)
  const normMarks = normalizeMarks(extracted.marks);
  if (normMarks) {
    const num = parseFloat(normMarks);
    if (num > 100 || num < 0) {
      return "high";
    }
  }

  if (typeof tamperProbability === "number") {
    if (tamperProbability >= 65) return "high";
    if (tamperProbability <= 30) return "low";
    return "medium";
  }

  return "medium";
}

/**
 * Compare extracted OCR fields against the DB record:
 * - name similarity >= 0.85
 * - marks numeric equality after normalization
 * - date equality after normalization
 * - institution name similarity >= 0.70
 */
function evaluateFieldMatches(extracted, record) {
  const fieldResults = {};
  const reasons = [];
  const fields = extracted.fields || {};

  // 1. Student Name
  const extName = fields.studentName?.value || extracted.studentName;
  if (!extName || extName.length < 2) {
    fieldResults.studentName = { status: "unreadable", label: "Student Name", message: "Student name could not be read clearly." };
  } else {
    const sim = similarityScore(extName, record.studentName);
    const confidence = fields.studentName?.confidence ?? 0.8;
    if (sim >= 0.85) {
      fieldResults.studentName = { status: "matched", label: "Student Name", message: `Student name matched ("${record.studentName}").` };
    } else if (confidence > 0.65 && sim < 0.60) {
      fieldResults.studentName = { status: "mismatched", label: "Student Name", message: `Student name differs (read "${extName}", record has "${record.studentName}").` };
    } else {
      fieldResults.studentName = { status: "unreadable", label: "Student Name", message: `Student name partially read ("${extName}") with low certainty.` };
    }
  }

  // 2. Marks / Percentage / CGPA
  const extMarks = fields.marks?.value || extracted.marks;
  const normExtMarks = normalizeMarks(extMarks);
  const normRecMarks = normalizeMarks(record.marks);
  if (!extMarks || !normExtMarks) {
    fieldResults.marks = { status: "unreadable", label: "Marks / Grade", message: "Marks/grade could not be read from image." };
  } else if (!normRecMarks) {
    fieldResults.marks = { status: "matched", label: "Marks / Grade", message: `Marks read ("${extMarks}").` };
  } else {
    const confidence = fields.marks?.confidence ?? 0.8;
    if (normExtMarks === normRecMarks) {
      fieldResults.marks = { status: "matched", label: "Marks / Grade", message: `Marks matched ("${record.marks}").` };
    } else if (confidence >= 0.70) {
      fieldResults.marks = { status: "mismatched", label: "Marks / Grade", message: `Marks differ (read "${extMarks}", record has "${record.marks}").` };
    } else {
      fieldResults.marks = { status: "unreadable", label: "Marks / Grade", message: `Marks read with uncertainty ("${extMarks}").` };
    }
  }

  // 3. Issue Date
  const extDate = fields.issueDate?.value || extracted.issueDate;
  const normExtDate = normalizeDate(extDate);
  const normRecDate = normalizeDate(record.issueDate);
  if (!extDate || !normExtDate) {
    fieldResults.issueDate = { status: "unreadable", label: "Issue Date", message: "Issue date was not legible." };
  } else if (!normRecDate) {
    fieldResults.issueDate = { status: "matched", label: "Issue Date", message: `Issue date read ("${extDate}").` };
  } else {
    const confidence = fields.issueDate?.confidence ?? 0.8;
    if (normExtDate === normRecDate || extDate.includes(String(record.issueDate))) {
      fieldResults.issueDate = { status: "matched", label: "Issue Date", message: `Issue date matched ("${record.issueDate}").` };
    } else if (confidence >= 0.70) {
      fieldResults.issueDate = { status: "mismatched", label: "Issue Date", message: `Issue date differs (read "${extDate}", record has "${record.issueDate}").` };
    } else {
      fieldResults.issueDate = { status: "unreadable", label: "Issue Date", message: `Issue date read with uncertainty ("${extDate}").` };
    }
  }

  // 4. Institution Name (if read)
  const extInst = fields.institutionName?.value || extracted.institutionName;
  if (!extInst || extInst.length < 3) {
    fieldResults.institutionName = { status: "unreadable", label: "Institution", message: "Institution header was not clearly labeled or extracted." };
  } else {
    const instSim = similarityScore(extInst, record.institutionName);
    if (instSim >= 0.70 || extInst.toLowerCase().includes(record.institutionName.toLowerCase()) || record.institutionName.toLowerCase().includes(extInst.toLowerCase())) {
      fieldResults.institutionName = { status: "matched", label: "Institution", message: `Institution matched ("${record.institutionName}").` };
    } else {
      fieldResults.institutionName = { status: "unreadable", label: "Institution", message: `Institution header detected ("${extInst}").` };
    }
  }

  // Evaluate Overall Status
  let matchedCount = 0;
  let mismatchedCount = 0;
  let unreadableCount = 0;

  for (const [key, res] of Object.entries(fieldResults)) {
    if (res.status === "matched") {
      matchedCount++;
      reasons.push(`✓ ${res.message}`);
    } else if (res.status === "mismatched") {
      mismatchedCount++;
      reasons.push(`✗ ${res.message}`);
    } else {
      unreadableCount++;
      reasons.push(`? ${res.message}`);
    }
  }

  let overallStatus = "genuine";
  let isFullMatch = false;

  if (mismatchedCount > 0) {
    overallStatus = "tampered";
  } else if (unreadableCount >= 2 || matchedCount < 1) {
    overallStatus = "needs_review";
  } else {
    overallStatus = "genuine";
    isFullMatch = true;
  }

  const totalVerifiable = matchedCount + mismatchedCount;
  const dbMatchScore = totalVerifiable > 0 ? (matchedCount / totalVerifiable) : (matchedCount > 0 ? 0.7 : 0.4);

  return {
    overallStatus,
    isFullMatch,
    dbMatchScore,
    fieldResults,
    reasons,
  };
}

function generateReasons(factors, context = {}) {
  const reasons = [];

  // Pass-through field level human reasons if available
  if (Array.isArray(context.fieldReasons) && context.fieldReasons.length > 0) {
    reasons.push(...context.fieldReasons);
  } else if (factors.dbMatch === 1) {
    reasons.push("All extracted fields match the institution's stored record.");
  } else if (factors.dbMatch === 0) {
    reasons.push("Extracted field values do not match the stored record -- tampering detected.");
  }

  // Reading quality explanation
  if (context.readingQuality) {
    if (context.readingQuality === "high") {
      reasons.push("Document reading quality is high (sharp image and clear text extraction).");
    } else if (context.readingQuality === "medium") {
      reasons.push("Document reading quality is moderate -- text was readable.");
    } else {
      reasons.push("Document reading quality is low -- image lighting, blur, or angles lowered OCR clarity.");
    }
  }

  // AI tamper-detection signal reason (supporting signal)
  const tamperScore = factors.tamperScore;
  if (tamperScore === null || tamperScore === undefined) {
    reasons.push("AI forensic tamper check was not available.");
  } else if (tamperScore < 0.3) {
    reasons.push("Image forensics (ELA analysis) indicated potential digital manipulation.");
  } else if (tamperScore < 0.65) {
    reasons.push("Image forensics showed slight compression variation -- manual review recommended.");
  } else {
    reasons.push("Image forensics showed consistent compression patterns (no tampering detected).");
  }

  if (context.distinctRequesterCount >= 4) {
    reasons.push(
      `This certificate has been verified by ${context.distinctRequesterCount} different requesters recently -- unusual reuse pattern.`
    );
  }

  if (context.method === "qr") {
    reasons.push("Verified via QR code -- certificate ID and cryptographic hash matched directly.");
  }

  return reasons;
}

module.exports = {
  calculateReadingQuality,
  calculateRegisteredTrustScore,
  calculateUnregisteredRiskLevel,
  evaluateFieldMatches,
  generateReasons,
};
